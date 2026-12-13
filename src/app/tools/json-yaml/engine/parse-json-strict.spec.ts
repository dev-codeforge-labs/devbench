import { describe, expect, it } from 'vitest';
import { parseJsonStrict } from './parse-json-strict';

describe('parseJsonStrict', () => {
  it('reports line and column of a trailing comma', () => {
    expect(() => parseJsonStrict('{\r\n  "a": [1,\r\n  ]\r\n}')).toThrow(
      expect.objectContaining({
        line: 2,
        column: 10,
        hint: 'trailingComma',
        message: 'Unexpected trailing comma',
      }),
    );
  });

  it('strips BOM with a warning', () => {
    expect(parseJsonStrict('\uFEFF{"ok":true}')).toEqual({ value: { ok: true }, bom: true });
    expect(() => parseJsonStrict('\uFEFF[1,]')).toThrow(
      expect.objectContaining({ line: 1, column: 4 }),
    );
  });

  it.each([
    ["{'name': 1}", 'singleQuotes'],
    ['{ /* comment */ "name": 1 }', 'comments'],
    ['[1 // comment\n]', 'comments'],
  ])('provides a hint for %s', (source, hint) => {
    expect(() => parseJsonStrict(source)).toThrow(expect.objectContaining({ hint }));
  });

  it.each([
    ['[true, null', 12],
    ['{"n" 1}', 6],
    ['"\\u00z0"', 6],
    ['[1e+]', 5],
    ['{"n": 01}', 8],
  ])('locates invalid syntax in %s', (source, column) => {
    expect(() => parseJsonStrict(source)).toThrow(expect.objectContaining({ line: 1, column }));
  });
});
