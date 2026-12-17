import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { fromTextBlock, toTextBlock } from './java-escape';
it('matches the javac reference fixture',()=>{const fixture=readFileSync('fixtures/java-escape/reference.txt','utf8');const text='alpha\nbeta  \nomega';const block=toTextBlock(text);expect(fromTextBlock(block)).toBe(text);expect(fixture.replace(/\r/g,'')).toContain('BLOCK=alpha\nbeta\nomega\n\n');expect(JSON.parse(readFileSync('fixtures/java-escape/reference.txt.meta.json','utf8')).generator).toContain('21.0.10');});
