import { expect, it } from 'vitest';
import { escapeProperties, unescapeProperties } from './java-escape';
it('escapes separators and leading whitespace',()=>{const text=' key=value: #tag\nnext';const escaped=escapeProperties(text);expect(escaped).toBe('\\ key\\=value\\: \\#tag\\nnext');expect(unescapeProperties(escaped)).toBe(text);});
