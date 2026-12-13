import { Crc32 } from './crc32';
import { Md5 } from './md5';
import { Sha256 } from './sha256-incremental';

const shaAlgorithms = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;
type ShaAlgorithm = (typeof shaAlgorithms)[number];
export type HashAlgorithm = 'MD5' | 'CRC32' | ShaAlgorithm | `HMAC-${ShaAlgorithm}`;
export const algorithms: readonly HashAlgorithm[] = [
  'MD5',
  ...shaAlgorithms,
  'CRC32',
  ...shaAlgorithms.map((sha) => `HMAC-${sha}` as const),
];

export const formats = ['hex', 'HEX', 'base64'] as const;
export type HashFormat = (typeof formats)[number];

export function createFileHasher(algorithm: HashAlgorithm): Md5 | Crc32 | Sha256 | undefined {
  switch (algorithm) {
    case 'MD5':
      return new Md5();
    case 'CRC32':
      return new Crc32();
    case 'SHA-256':
      return new Sha256();
    default:
      return undefined;
  }
}

export async function hmac(
  algorithm: ShaAlgorithm,
  bytes: Uint8Array<ArrayBuffer>,
  key: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  // A single zero byte and an empty key produce the same zero-padded HMAC key block.
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key.length ? key : new Uint8Array(1),
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, bytes));
}

export async function hashBytes(
  algorithm: HashAlgorithm,
  bytes: Uint8Array<ArrayBuffer>,
  key: string,
): Promise<Uint8Array<ArrayBuffer>> {
  if (algorithm === 'MD5' || algorithm === 'CRC32') {
    const hasher = algorithm === 'MD5' ? new Md5() : new Crc32();
    hasher.update(bytes);
    return hasher.digest();
  }
  if (
    algorithm === 'SHA-1' ||
    algorithm === 'SHA-256' ||
    algorithm === 'SHA-384' ||
    algorithm === 'SHA-512'
  ) {
    return new Uint8Array(await crypto.subtle.digest(algorithm, bytes));
  }
  return hmac(algorithm.slice(5) as ShaAlgorithm, bytes, new TextEncoder().encode(key));
}

export function formatDigest(bytes: Uint8Array, format: HashFormat): string {
  if (format === 'base64') return btoa(String.fromCharCode(...bytes));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return format === 'HEX' ? hex.toUpperCase() : hex;
}

export function matchesDigest(actual: string, expected: string, format: HashFormat): boolean {
  const candidate = expected.trim();
  const normalized = format === 'base64' ? candidate : candidate.toLowerCase();
  const digest = format === 'base64' ? actual : actual.toLowerCase();

  // Always traverse the digest, including when the candidate length differs.
  let difference = digest.length ^ normalized.length;
  for (let index = 0; index < digest.length; index++) {
    difference |= digest.charCodeAt(index) ^ (normalized.charCodeAt(index) || 0);
  }
  return difference === 0;
}
