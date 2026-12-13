import { decodeObject, isBase64Url } from './compact';

interface JwtHeader {
  header: Record<string, unknown>;
  headerText: string;
}

export type ParsedJwt =
  | (JwtHeader & { kind: 'jwe' })
  | (JwtHeader & {
      kind: 'jws';
      payload: Record<string, unknown>;
      payloadText: string;
      signingInput: string;
      signature: string;
    });

export function parseJwt(token: string): ParsedJwt {
  const compact = token.trim();
  // Limit the split so arbitrary input full of dots cannot allocate an array of empty strings.
  const parts = compact.split('.', 6);
  if ((parts.length !== 3 && parts.length !== 5) || !parts[0] || !parts.every(isBase64Url)) {
    throw new TypeError('Invalid JWT compact serialization');
  }

  const header = decodeObject(parts[0]);
  const common = { header: header.value, headerText: header.text };
  if (parts.length === 5 && parts[2] && parts[4]) return { ...common, kind: 'jwe' };
  if (parts.length !== 3 || header.value['b64'] === false) {
    throw new TypeError('Invalid JWT compact serialization');
  }

  const payload = decodeObject(parts[1]);
  return {
    ...common,
    kind: 'jws',
    payload: payload.value,
    payloadText: payload.text,
    signingInput: compact.slice(0, compact.lastIndexOf('.')),
    signature: parts[2],
  };
}
