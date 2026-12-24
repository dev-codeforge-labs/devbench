const fetchFallbacks = {
  'child-src': ['default-src'],
  'connect-src': ['default-src'],
  'font-src': ['default-src'],
  'frame-src': ['child-src', 'default-src'],
  'img-src': ['default-src'],
  'manifest-src': ['default-src'],
  'media-src': ['default-src'],
  'object-src': ['default-src'],
  'script-src': ['default-src'],
  'script-src-elem': ['script-src', 'default-src'],
  'script-src-attr': ['script-src', 'default-src'],
  'style-src': ['default-src'],
  'style-src-elem': ['style-src', 'default-src'],
  'style-src-attr': ['style-src', 'default-src'],
  'worker-src': ['child-src', 'script-src', 'default-src'],
} as const;

export const fetchDirectives = Object.keys(fetchFallbacks);

export interface CspPolicy {
  directives: ReadonlyMap<string, readonly string[]>;
  duplicates: string[];
  invalidDirectives: string[];
}

export function parseCsp(text: string): CspPolicy {
  const directives = new Map<string, string[]>();
  const duplicates: string[] = [];
  const invalidDirectives: string[] = [];
  for (const segment of text.split(';')) {
    if (!segment.trim()) continue;
    const [rawName, ...values] = segment.trim().split(/[ \t\r\n\f]+/);
    const name = rawName.toLowerCase();
    if (!/^[a-z0-9-]+$/.test(name)) {
      invalidDirectives.push(rawName);
    } else if (directives.has(name)) {
      duplicates.push(name);
    } else {
      directives.set(name, values);
    }
  }
  return { directives, duplicates, invalidDirectives };
}

export function effectiveSource(policy: CspPolicy, directive: string) {
  const fallbacks = Object.hasOwn(fetchFallbacks, directive)
    ? fetchFallbacks[directive as keyof typeof fetchFallbacks]
    : [];
  for (const name of [directive, ...fallbacks]) {
    const sources = policy.directives.get(name);
    if (sources) return { name, sources };
  }
  return undefined;
}

export function sourceKind(source: string) {
  if (/^'nonce-[a-z0-9+/_-]+=*'$/i.test(source)) return 'nonce';
  if (/^'sha(?:256|384|512)-[a-z0-9+/_-]+=*'$/i.test(source)) return 'hash';
  if (/^'[a-z-]+'$/i.test(source)) return 'keyword';
  if (/^[a-z][a-z0-9+.-]*:$/i.test(source)) return 'scheme';
  return 'host';
}

export function isBroadSource(source: string): boolean {
  return /^(?:(?:[a-z][a-z0-9+.-]*:\/\/)?\*(?:[.:/]|$)|https?:$)/i.test(source);
}
