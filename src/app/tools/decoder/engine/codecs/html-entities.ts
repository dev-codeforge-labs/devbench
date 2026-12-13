import names from './entity-names.json';
import { asText, type Codec } from '../codec';

// Semicolon-terminated HTML5 names from Python's html.entities.html5.
const named: Record<string, string> = names;
const reference = /&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi;
const legacyNumbers = new TextDecoder('windows-1252');
function replacement(match: string, name: string): string {
  if (!name.startsWith('#')) return Object.hasOwn(named, name) ? named[name] : match;
  const point = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  if (!point || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) return '\ufffd';
  if (point >= 0x80 && point <= 0x9f) return legacyNumbers.decode(Uint8Array.of(point));
  return String.fromCodePoint(point);
}
export const htmlEntities: Codec = {
  id: 'html',
  detect(value) {
    if (typeof value === 'string') {
      for (const [match, name] of value.matchAll(reference)) {
        if (replacement(match, name) !== match) return 0.88;
      }
    }
    return 0;
  },
  decode: (value) => asText(value).replace(reference, replacement),
};
