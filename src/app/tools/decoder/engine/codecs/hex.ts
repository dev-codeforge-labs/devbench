import { asText, gzipHeader, readableText, zlibHeader, type Codec } from '../codec';
function clean(text: string): string {
  const compact = text.trim().replace(/^0x/i, '').replace(/\s/g, '');
  if (!compact || compact.length % 2 || /[^\da-f]/i.test(compact))
    throw new TypeError('Invalid hex');
  return compact;
}
function unpack(text: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(text.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}
export const hex: Codec = {
  id: 'hex',
  detect(value) {
    if (typeof value !== 'string' || /[^\s\da-fx]/i.test(value)) return 0;
    try {
      const text = clean(value);
      const bytes = unpack(text.slice(0, 512));
      return readableText(bytes, text.length > 512) !== undefined ||
        gzipHeader(bytes) ||
        zlibHeader(bytes)
        ? 0.96
        : 0.72;
    } catch {
      return 0;
    }
  },
  decode: (value) => unpack(clean(asText(value))),
};
