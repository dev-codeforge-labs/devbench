import { expect, it } from 'vitest';
import { fromUnicodeEscapes, toUnicodeEscapes } from './java-escape';
it('encodes surrogate pairs as two escapes',()=>{const escaped=toUnicodeEscapes(String.fromCodePoint(0x1f680));expect(escaped).toBe('\\ud83d\\ude80');expect(fromUnicodeEscapes(escaped)).toBe(String.fromCodePoint(0x1f680));});
