import { expect, it } from 'vitest';
import { formatJson, workbench } from './operations';

it('sorts nested keys and keeps array order', () => {
  const data = { z: [{ z: 1, a: 2 }, 3], a: { y: 1, b: null }, '2': 2, '10': 10 };
  expect(formatJson(data, undefined, true)).toBe(
    '{"10":10,"2":2,"a":{"b":null,"y":1},"z":[{"a":2,"z":1},3]}',
  );
  expect(JSON.stringify(data)).toContain('"z":[{"z":1,"a":2},3]');
  const yaml = workbench('z:\n  - z: 1\n    a: 2\n  - 3\na: 0', {
    format: 'yaml',
    operation: 'sort',
    path: '$',
    indent: 2,
  }).output;
  expect(yaml).toMatch(/^a: 0\nz:\n {2}- a: 2\n {4}z: 1\n {2}- 3\n$/);
});
