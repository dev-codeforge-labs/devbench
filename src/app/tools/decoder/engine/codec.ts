export const codecIds = [
  'base64',
  'hex',
  'percent',
  'html',
  'unicode',
  'json-string',
  'json',
  'gzip',
  'zlib',
  'deflate-raw',
  'jwt',
  'timestamp',
  'uuid',
  'ulid',
  'pem',
] as const;
export type CodecId = (typeof codecIds)[number];
export type Value = string | Uint8Array<ArrayBuffer>;
export interface Codec {
  id: CodecId;
  detect(value: Value): number;
  decode(value: Value, signal?: AbortSignal): Value | Promise<Value>;
  terminal?: boolean;
  tool?: string;
}

export function asText(value: Value): string {
  if (typeof value !== 'string') throw new TypeError('Expected text');
  return value;
}

export function readableText(bytes: Uint8Array, partial = false): string | undefined {
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes, {
      stream: partial,
    });
    // Valid UTF-8 can still be binary (for example, a file full of NUL bytes).
    for (const match of text.matchAll(/\p{Cc}/gu)) {
      if (!'\t\n\r\f'.includes(match[0])) return undefined;
    }
    return text;
  } catch {
    return undefined;
  }
}
export function gzipHeader(bytes: Uint8Array): boolean {
  return bytes[0] === 31 && bytes[1] === 139;
}
export function zlibHeader(bytes: Uint8Array): boolean {
  return (bytes[0] & 15) === 8 && bytes[0] >>> 4 <= 7 && (bytes[0] * 256 + bytes[1]) % 31 === 0;
}
