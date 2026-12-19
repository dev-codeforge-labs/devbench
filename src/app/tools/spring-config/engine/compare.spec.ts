import { randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { compare, masked } from './compare';

it('compares original values and masks each entire sensitive result', () => {
  const values = [0, 1].map(
    () =>
      new Map([
        ['db.password', randomBytes(12).toString('hex')],
        ['service.url', 'https://user:' + randomBytes(10).toString('hex') + '@internal.test'],
        ['server.name', 'public'],
      ]),
  );
  expect(compare(values).map((row) => row.status)).toEqual(['different', 'same', 'different']);
  const rows = compare(values.map(masked));
  expect(rows.map((row) => row.cells)).toEqual([
    ['[REDACTED]', '[REDACTED]'],
    ['public', 'public'],
    ['[REDACTED]', '[REDACTED]'],
  ]);
});
