import { describe, expect, it } from 'vitest';
import { JsonPathError, queryJsonPath } from './jsonpath';

describe('queryJsonPath', () => {
  const data = {
    name: 'root',
    'key.with.dot': 'quoted',
    "a'b": 'escaped',
    list: [
      { name: 'first', kind: 'x' },
      { name: 'second', kind: 'y' },
    ],
  };

  it.each([
    ['root', '$', [data]],
    ['dot key', '$.name', ['root']],
    ['quoted key', "$['key.with.dot']", ['quoted']],
    ['index', '$.list[1].name', ['second']],
    ['wildcard', '$.list[*].name', ['first', 'second']],
    ['recursive key', '$..name', ['root', 'first', 'second']],
    ['filter', "$.list[?(@.kind=='x')].name", ['first']],
  ])('supports the documented subset (%s)', (_operator, path, expected) => {
    expect(queryJsonPath(data, path)).toEqual(expected);
  });

  it('supports escaped quotes and limits lookup to own properties', () => {
    expect(queryJsonPath(data, "$['a\\'b']")).toEqual(['escaped']);
    expect(queryJsonPath(data, '$.constructor')).toEqual([]);
    expect(queryJsonPath(data, '$.list[4]')).toEqual([]);
  });

  it('rejects unsupported query syntax', () => {
    expect(() => queryJsonPath(data, '$.list[0:1]')).toThrow(JsonPathError);
  });
});
