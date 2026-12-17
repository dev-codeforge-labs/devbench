import { describe, expect, it } from 'vitest';
import { fromJavaLiteral, toJavaLiteral } from './java-escape';
describe('Java string literals',()=>{it('round-trips control chars, quotes, backslashes and emoji',()=>{const text='quote " slash \\ line\nreturn\rtab\tback\bform\f '+String.fromCodePoint(0x1f680);expect(fromJavaLiteral(toJavaLiteral(text))).toBe(text);});it('reads octal and Java 15 space escapes',()=>{expect(fromJavaLiteral('"\\101\\7\\s"')).toBe('A\x07 ');});});
