import { describe, expect, it } from 'vitest';
import { semanticDiff } from './semantic-diff';

describe('semantic diff', () => {
  it('reordered keys produce no changes', () => {
    const before = '{"a":{"x":1,"y":2},"b":[true,null]}';
    const after = 'b: [true, null]\na:\n  y: 2\n  x: 1\n';
    expect(semanticDiff(before, after)).toEqual({ kind: 'semantic', changes: [] });
  });

  it('array items matched by key field', () => {
    const before = '[{"id":1,"value":"old"},{"id":2,"value":"same"},{"id":3}]';
    const after = '- {id: 2, value: same}\n- {id: 1, value: new}\n- {id: 4}\n';
    expect(semanticDiff(before, after, 'id')).toEqual({
      kind: 'semantic',
      changes: [
        { kind: 'changed', path: '$["id"=1]["value"]', before: 'old', after: 'new' },
        { kind: 'removed', path: '$["id"=3]', before: { id: 3 } },
        { kind: 'added', path: '$["id"=4]', after: { id: 4 } },
      ],
    });
  });

  it('uses array indexes by default and when the requested key is ambiguous', () => {
    const before = '[{"id":1,"a.b":1},{"id":1,"a.b":2}]';
    const after = '[{"id":1,"a.b":2},{"id":1,"a.b":1}]';
    const expected = {
      kind: 'semantic',
      changes: [
        { kind: 'changed', path: '$[0]["a.b"]', before: 1, after: 2 },
        { kind: 'changed', path: '$[1]["a.b"]', before: 2, after: 1 },
      ],
    };
    expect(semanticDiff(before, after)).toEqual(expected);
    expect(semanticDiff(before, after, 'id')).toEqual(expected);
  });

  it('reports the side that could not be parsed', () => {
    expect(semanticDiff('x: 1', '{')).toEqual({ kind: 'invalid', side: 'right' });
    expect(semanticDiff('[', 'x: 1')).toEqual({ kind: 'invalid', side: 'left' });
  });

  it('treats special object keys as data', () => {
    expect(semanticDiff('{"__proto__":1}', '{"constructor":2}')).toEqual({
      kind: 'semantic',
      changes: [
        { kind: 'removed', path: '$["__proto__"]', before: 1 },
        { kind: 'added', path: '$["constructor"]', after: 2 },
      ],
    });
  });
});
