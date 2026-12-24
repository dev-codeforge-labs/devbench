import { describe, expect, it } from 'vitest';
import { analyzeHeaders } from './rules';

const ids = (input: string, sensitive = false) =>
  analyzeHeaders(input, sensitive).findings.map(({ id }) => id);

describe('response header rules', () => {
  it('HSTS short max-age and missing includeSubDomains', () => {
    expect(ids('Strict-Transport-Security: max-age=86400; preload')).toEqual(
      expect.arrayContaining(['shortHsts', 'hstsSubDomains', 'preloadRequirements']),
    );
    expect(
      ids('Strict-Transport-Security: max-age="31536000"; includeSubDomains; preload'),
    ).toContain('preloadDeployment');
    expect(ids('Strict-Transport-Security: max-age=31536000; max-age=0')).toContain('invalidHsts');
  });

  it('cookie __Host- prefix requires Secure, Path=/ and no Domain', () => {
    const cookie = (attributes: string) => ids('Set-Cookie: __Host-theme=dark; ' + attributes);
    for (const invalid of ['Path=/', 'Secure; Path=/app', 'Secure; Path=/; Domain=example.test']) {
      expect(cookie(invalid)).toContain('cookieHost');
    }
    expect(
      cookie('Path=/; Secure; HttpOnly; SameSite=Lax').filter((id) => id.startsWith('cookie')),
    ).toEqual([]);
    expect(ids('Set-Cookie: theme=dark; SameSite=None')).toEqual(
      expect.arrayContaining(['cookieSecure', 'cookieNoneSecure', 'cookieHttpOnly']),
    );
    expect(ids('Set-Cookie: invalid')).toContain('invalidCookie');
  });

  it('treats report-only CSP as advisory and evaluates the enforced policy independently', () => {
    const reportOnly = "Content-Security-Policy-Report-Only: script-src 'unsafe-inline'";
    const report = analyzeHeaders(reportOnly);
    expect(report.findings.map(({ id }) => id)).toContain('reportOnly');
    expect(report.policies[0]).toMatchObject({ mode: 'report' });
    expect(report.policies[0].findings).toContainEqual(
      expect.objectContaining({ id: 'unsafeInlineScript' }),
    );
    const enforced = "Content-Security-Policy: default-src 'none'; frame-ancestors 'none'";
    const both = analyzeHeaders([enforced, reportOnly].join('\n'));
    expect(both.findings.map(({ id }) => id)).not.toContain('reportOnly');
    expect(both.score).toBe(analyzeHeaders(enforced).score);
    expect(analyzeHeaders(enforced + ", script-src 'none'").policies).toHaveLength(2);
  });

  it('checks framing precedence, MIME sniffing and the last recognized referrer policy', () => {
    const report = ids(
      [
        "Content-Security-Policy: frame-ancestors 'none'",
        'X-Frame-Options: DENY',
        'X-Content-Type-Options: nosniff',
        'Referrer-Policy: unsafe-url, no-referrer, future-policy',
      ].join('\n'),
    );
    expect(report).toContain('frameOptionsPrecedence');
    expect(report).not.toContain('frameOptions');
    expect(report).not.toContain('contentTypeOptions');
    expect(report).not.toContain('referrerPolicy');
    expect(ids('X-Frame-Options: ALLOW-FROM https://example.test')).toContain('frameOptions');
    expect(ids('Referrer-Policy: no-referrer, unsafe-url')).toContain('referrerPolicy');
  });

  it('checks Permissions-Policy syntax, isolation and credentialed CORS', () => {
    const valid = ids(
      [
        'Permissions-Policy: camera=(), geolocation=(self "https://example.test"), fullscreen=*;report-to=default',
        'Cross-Origin-Opener-Policy: same-origin; report-to="coep"',
        'Cross-Origin-Embedder-Policy: require-corp',
        'Cross-Origin-Resource-Policy: same-site',
      ].join('\n'),
    );
    for (const id of [
      'permissionsSyntax',
      'permissionsMissing',
      'coop',
      'coep',
      'corp',
      'isolation',
    ]) {
      expect(valid).not.toContain(id);
    }
    const invalid = ids(
      [
        'Permissions-Policy: camera *; geolocation=none',
        'Cross-Origin-Opener-Policy: unsafe-none',
        'Cross-Origin-Embedder-Policy: unsafe-none',
        'Cross-Origin-Resource-Policy: cross-origin',
        'Access-Control-Allow-Origin: *',
        'Access-Control-Allow-Credentials: true',
      ].join('\n'),
    );
    expect(invalid).toEqual(
      expect.arrayContaining(['permissionsSyntax', 'coop', 'coep', 'corp', 'corsCredentials']),
    );
    expect(ids('Access-Control-Allow-Origin: *')).not.toContain('corsCredentials');
  });

  it('checks storage only on sensitive responses and detects version disclosure', () => {
    expect(ids('Cache-Control: no-cache, private', true)).toContain('sensitiveCache');
    expect(ids('Cache-Control: extension="x, no-store, y"', true)).toContain('sensitiveCache');
    expect(ids('Cache-Control: private, no-store', true)).not.toContain('sensitiveCache');
    expect(ids('Cache-Control: public, max-age=60')).not.toContain('sensitiveCache');
    expect(ids('Server: sample/1.2\nX-Powered-By: example')).toEqual(
      expect.arrayContaining(['serverVersion', 'poweredBy']),
    );
    expect(ids('Server: sample')).not.toContain('serverVersion');
  });
});
