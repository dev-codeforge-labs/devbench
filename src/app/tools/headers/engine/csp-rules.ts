import { type CspPolicy, effectiveSource, fetchDirectives, isBroadSource, sourceKind } from './csp';
import { type Finding, finding, sortFindings } from './findings';

const inlineTypes = ['script-src-elem', 'script-src-attr', 'style-src-elem', 'style-src-attr'];

export function restrictsFraming(policy: CspPolicy): boolean {
  const values = policy.directives.get('frame-ancestors');
  if (!values) return false;
  if (!values.length) return true;
  return (
    !values.some(isBroadSource) &&
    values.some((value) =>
      /^(?:'none'|'self'|(?:https?:\/\/)?[a-z0-9][a-z0-9.-]*(?::\d+)?\/?$)/i.test(value),
    )
  );
}

function isAnchor(source: string): boolean {
  const kind = sourceKind(source);
  return kind === 'nonce' || kind === 'hash';
}

export function analyzeCsp(policy: CspPolicy, meta: boolean): Finding[] {
  const findings: Finding[] = [];
  if (!policy.directives.size || policy.invalidDirectives.length) {
    findings.push(finding('cspSyntax', policy.invalidDirectives.join(', ')));
  }
  for (const name of new Set(policy.duplicates)) findings.push(finding('cspDuplicate', name));

  const blocksAll = (sources: readonly string[] | undefined) =>
    sources && (!sources.length || (sources.length === 1 && sources[0].toLowerCase() === "'none'"));
  if (!blocksAll(effectiveSource(policy, 'object-src')?.sources)) {
    findings.push(finding('objectSource', 'object-src'));
  } else if (!policy.directives.has('object-src')) {
    findings.push(finding('objectFallback', 'object-src'));
  }
  for (const name of ['base-uri', 'form-action'] as const) {
    const sources = policy.directives.get(name);
    if (!sources?.length || sources.some(isBroadSource)) {
      findings.push(finding(name === 'base-uri' ? 'baseUri' : 'formAction', name));
    }
  }
  if (meta) {
    findings.push(finding('metaLimits', '<meta>'));
  } else if (!restrictsFraming(policy)) {
    findings.push(finding('frameAncestors', 'frame-ancestors'));
  }

  const addOnce = (item: Finding) => {
    if (!findings.some(({ id, subject }) => id === item.id && subject === item.subject)) {
      findings.push(item);
    }
  };
  for (const type of inlineTypes) {
    const effective = effectiveSource(policy, type);
    const script = type.startsWith('script');
    if (!effective) {
      if (script) addOnce(finding('noScriptPolicy', 'script-src'));
      continue;
    }
    const { name, sources } = effective;
    const keywords = sources.map((source) => source.toLowerCase());
    const strict = script && keywords.includes("'strict-dynamic'");
    const hasAnchor = sources.some(isAnchor);
    if (hasAnchor) addOnce(finding('nonceOrHash', name));
    if (strict) {
      addOnce(finding(hasAnchor ? 'strictDynamic' : 'strictDynamicAnchor', name));
    }
    if (keywords.includes("'unsafe-inline'")) {
      addOnce(
        finding(
          strict || hasAnchor
            ? 'ignoredInline'
            : script
              ? 'unsafeInlineScript'
              : 'unsafeInlineStyle',
          name,
        ),
      );
    }
  }
  const evalSource = effectiveSource(policy, 'script-src');
  if (evalSource?.sources.some((source) => source.toLowerCase() === "'unsafe-eval'")) {
    findings.push(finding('unsafeEval', evalSource.name));
  }

  for (const type of fetchDirectives) {
    const effective = effectiveSource(policy, type);
    if (!effective?.sources.some(isBroadSource)) continue;
    const script = type === 'script-src-elem' || type === 'script-src-attr';
    if (script && effective.sources.some((source) => source.toLowerCase() === "'strict-dynamic'")) {
      continue;
    }
    if (type !== 'script-src' && type !== 'style-src') {
      addOnce(finding(script ? 'broadScript' : 'broadSource', effective.name));
    }
  }
  for (const name of ['block-all-mixed-content', 'plugin-types']) {
    if (policy.directives.has(name)) findings.push(finding('deprecated', name));
  }
  if (policy.directives.has('report-uri')) findings.push(finding('reportUri', 'report-uri'));
  return sortFindings(findings);
}
