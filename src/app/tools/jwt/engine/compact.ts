const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function isBase64Url(value: string): boolean {
  const remainder = value.length % 4;
  if (remainder === 1 || /[^A-Za-z0-9_-]/.test(value)) return false;
  if (remainder === 0) return true;
  const unusedBits = remainder === 2 ? 15 : 3;
  return (alphabet.indexOf(value.at(-1)!) & unusedBits) === 0;
}

export function decodeBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function decodeObject(segment: string) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(decodeBase64(segment));
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) throw new TypeError('Expected a JSON object');
  return { text, value };
}
