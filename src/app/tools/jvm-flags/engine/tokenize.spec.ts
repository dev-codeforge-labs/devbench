import { describe, expect, it } from 'vitest';
import { tokenize } from './tokenize';

const values = (source: string) => [...tokenize(source)].map((token) => token.value);

describe('command line tokenizer', () => {
  it('handles quotes and -D properties with spaces', () => {
    expect(values(`java -Da="one two" '-Db=three four' -Dc=five\\ six "-Dd=say \\"hi\\""`)).toEqual([
      'java',
      '-Da=one two',
      '-Db=three four',
      '-Dc=five six',
      '-Dd=say "hi"',
    ]);
    expect([...tokenize('-Da="one two"')][0].raw).toBe('-Da="one two"');
  });

  it('joins continued lines and preserves Windows paths', () => {
    expect(values('java \\\n  -Xmx1g \\\r\n -cp C:\\app\\lib')).toEqual([
      'java',
      '-Xmx1g',
      '-cp',
      'C:\\app\\lib',
    ]);
  });
});
