import { asText, gzipHeader, readableText, zlibHeader, type Codec } from '../codec';

function unpack(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function clean(value: string): string {
  const text = value.trim().replace(/[\r\n]/g, '');
  if (
    !/^[\w/+-]+={0,2}$/.test(text) ||
    (/[+/]/.test(text) && /[-_]/.test(text)) ||
    (text.includes('=') && text.length % 4 !== 0) ||
    text.length % 4 === 1
  ) {
    throw new TypeError('Invalid Base64');
  }
  return text;
}
export const base64: Codec = {
  id: 'base64',
  detect(value) {
    if (typeof value !== 'string') return 0;
    try {
      const text = clean(value);
      const sample = unpack(text.slice(0, 512));
      if (
        gzipHeader(sample) ||
        zlibHeader(sample) ||
        readableText(sample, text.length > 512) !== undefined
      )
        return 0.94;
      // Explicit padding or alphabet punctuation is also evidence for encoded binary.
      return /[=+/_-]/.test(text) ? 0.7 : 0.2;
    } catch {
      return 0;
    }
  },
  decode: (value) => unpack(clean(asText(value))),
};
