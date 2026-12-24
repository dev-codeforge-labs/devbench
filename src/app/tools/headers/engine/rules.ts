import { parseCsp } from './csp';
import { analyzeCsp } from './csp-rules';
import { type Finding, finding, gradeFindings, sortFindings } from './findings';
import { parseHeaders } from './headers-parser';

function hstsFindings(value: string | undefined): Finding[] {
  const header = 'Strict-Transport-Security';
  if (value === undefined) return [finding('missingHsts', header)];
  const parts = value
    .toLowerCase()
    .split(';')
    .map((part) => part.trim());
  const maxAge = parts.filter((part) => /^max-age\b/.test(part));
  const age = /^max-age\s*=\s*(?:"(\d+)"|(\d+))$/.exec(maxAge[0] ?? '');
  const subdomains = parts.filter((part) => /^includesubdomains\b/.test(part));
  const include = subdomains.length === 1 && subdomains[0] === 'includesubdomains';
  const valid = maxAge.length === 1 && age && (!subdomains.length || include);
  const long = valid && Number(age[1] ?? age[2]) >= 31_536_000;
  const findings: Finding[] = [];
  if (!valid) findings.push(finding('invalidHsts', header));
  else if (!long) findings.push(finding('shortHsts', header));
  if (!include) findings.push(finding('hstsSubDomains', header));
  const preload = parts.filter((part) => /^preload\b/.test(part));
  if (preload.length) {
    findings.push(
      finding(
        long && include && preload.length === 1 && preload[0] === 'preload'
          ? 'preloadDeployment'
          : 'preloadRequirements',
        header,
      ),
    );
  }
  return findings;
}

const cookiePair = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+)=/;

function cookieFindings(value: string): Finding[] {
  const [pair, ...attributes] = value.split(';');
  const name = cookiePair.exec(pair.trim())?.[1];
  if (!name) return [finding('invalidCookie', 'Set-Cookie')];
  const flags = new Map<string, string>();
  for (const attribute of attributes) {
    const equals = attribute.indexOf('=');
    const key = equals < 0 ? attribute : attribute.slice(0, equals);
    flags.set(key.trim().toLowerCase(), equals < 0 ? '' : attribute.slice(equals + 1).trim());
  }
  const secure = flags.has('secure');
  const sameSite = flags.get('samesite')?.toLowerCase();
  const subject = 'Set-Cookie · ' + name;
  const findings: Finding[] = [];
  if (!secure) findings.push(finding('cookieSecure', subject));
  if (!flags.has('httponly')) findings.push(finding('cookieHttpOnly', subject));
  if (sameSite !== 'strict' && sameSite !== 'lax' && sameSite !== 'none') {
    findings.push(finding('cookieSameSite', subject));
  }
  if (sameSite === 'none' && !secure) findings.push(finding('cookieNoneSecure', subject));
  if (/^__host-/i.test(name) && (!secure || flags.get('path') !== '/' || flags.has('domain'))) {
    findings.push(finding('cookieHost', subject));
  }
  return findings;
}

const referrerPolicies = new Set([
  'no-referrer',
  'no-referrer-when-downgrade',
  'same-origin',
  'origin',
  'strict-origin',
  'origin-when-cross-origin',
  'strict-origin-when-cross-origin',
  'unsafe-url',
]);
const safeReferrerPolicies = new Set([
  'no-referrer',
  'same-origin',
  'strict-origin',
  'strict-origin-when-cross-origin',
]);

// Permissions-Policy uses comma-separated dictionary members and space-separated inner lists.
function validPermissions(value: string): boolean {
  const member =
    /^[a-z][a-z0-9-]*[ \t]*=[ \t]*(\*|\([^)]*\))(?:[ \t]*;[ \t]*report-to=[a-zA-Z*][\w.*:/-]*)?$/;
  const origin = /^"https?:\/\/(?:\[[a-f\d:.]+\]|(?:\*\.)?[\w.-]+)(?::(?:\d+|\*))?"$/i;
  return value.split(',').every((part) => {
    const allowlist = member.exec(part.trim())?.[1];
    if (!allowlist) return false;
    if (allowlist === '*') return true;
    const sources = allowlist.slice(1, -1).trim();
    return (
      !sources ||
      sources.split(/[ \t]+/).every((source) => source === 'self' || origin.test(source))
    );
  });
}

function policyReport(value: string, mode: 'enforced' | 'report' | 'meta') {
  const policy = parseCsp(value);
  return {
    mode,
    policy,
    findings: analyzeCsp(policy, mode === 'meta'),
  };
}

export function analyzeMetaPolicy(text: string) {
  const policy = policyReport(text, 'meta');
  return {
    ...gradeFindings(policy.findings),
    findings: [],
    policies: [policy],
  };
}

export function analyzeHeaders(text: string, sensitive = false) {
  const response = parseHeaders(text);
  const all = (name: string) => response.fields.get(name) ?? [];
  const first = (name: string) => all(name)[0];
  const lower = (name: string) => all(name).join(',').toLowerCase();
  const policies = [
    ...all('content-security-policy').flatMap((value) =>
      value.split(',').map((item) => policyReport(item, 'enforced')),
    ),
    ...all('content-security-policy-report-only').flatMap((value) =>
      value.split(',').map((item) => policyReport(item, 'report')),
    ),
  ];
  const enforced = policies.filter(({ mode }) => mode === 'enforced');
  const findings = hstsFindings(first('strict-transport-security'));
  if (response.invalidLines.length) {
    findings.push(finding('malformedHeaders', response.invalidLines.join(', ')));
  }
  if (!enforced.some(({ policy }) => policy.directives.size)) {
    findings.push(
      finding(policies.some(({ mode }) => mode === 'report') ? 'reportOnly' : 'missingCsp'),
    );
  }

  const frameOptions = lower('x-frame-options');
  if (enforced.some(({ policy }) => policy.directives.has('frame-ancestors'))) {
    if (frameOptions) findings.push(finding('frameOptionsPrecedence', 'X-Frame-Options'));
  } else if (frameOptions !== 'deny' && frameOptions !== 'sameorigin') {
    findings.push(finding('frameOptions', 'X-Frame-Options'));
  }
  if (lower('x-content-type-options') !== 'nosniff') {
    findings.push(finding('contentTypeOptions', 'X-Content-Type-Options'));
  }
  const referrers = lower('referrer-policy')
    .split(',')
    .map((part) => part.trim());
  const referrer = referrers.reverse().find((policy) => referrerPolicies.has(policy));
  if (!referrer || !safeReferrerPolicies.has(referrer)) {
    findings.push(finding('referrerPolicy', 'Referrer-Policy'));
  }

  const permissions = all('permissions-policy');
  if (!permissions.length) findings.push(finding('permissionsMissing', 'Permissions-Policy'));
  else if (!validPermissions(permissions.join(','))) {
    findings.push(finding('permissionsSyntax', 'Permissions-Policy'));
  }

  const coop = first('cross-origin-opener-policy');
  const coep = first('cross-origin-embedder-policy');
  const corp = first('cross-origin-resource-policy');
  const isolationChecks = [
    [
      'coop',
      'Cross-Origin-Opener-Policy',
      coop,
      ['same-origin', 'same-origin-allow-popups', 'noopener-allow-popups'],
    ],
    ['coep', 'Cross-Origin-Embedder-Policy', coep, ['require-corp', 'credentialless']],
    ['corp', 'Cross-Origin-Resource-Policy', corp, ['same-origin', 'same-site']],
  ] as const;
  for (const [id, name, value, allowed] of isolationChecks) {
    // COOP and COEP allow structured field parameters such as report-to.
    const token = id === 'corp' ? value : value?.split(';', 1)[0].trim();
    if (value !== undefined && !new Set<string>(allowed).has(token ?? '')) {
      findings.push(finding(id, name));
    }
  }
  if (!coop || !coep || !corp) findings.push(finding('isolation'));

  if (
    all('access-control-allow-origin').includes('*') &&
    all('access-control-allow-credentials').includes('true')
  ) {
    findings.push(finding('corsCredentials', 'Access-Control-Allow-Origin'));
  }
  const cacheControls = lower('cache-control').match(/(?:[^",]+|"(?:[^"\\]|\\.)*")+/g) ?? [];
  if (sensitive && !cacheControls.some((value) => value.trim() === 'no-store')) {
    findings.push(finding('sensitiveCache', 'Cache-Control'));
  }
  if (all('server').some((value) => /(?:\/\s*\d|\b\d+\.\d+)/.test(value))) {
    findings.push(finding('serverVersion', 'Server'));
  }
  if (response.fields.has('x-powered-by')) findings.push(finding('poweredBy', 'X-Powered-By'));
  for (const value of all('set-cookie')) findings.push(...cookieFindings(value));

  return {
    ...gradeFindings(findings.concat(enforced.flatMap((policy) => policy.findings))),
    findings: sortFindings(findings),
    policies,
    response,
  };
}
