import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseProperties } from './properties-parser';

it('matches java.util.Properties on a reference fixture', () => {
  const { input, expected } = JSON.parse(
    readFileSync('fixtures/spring-config/reference.json', 'utf8'),
  );
  const parsed = parseProperties(input);
  expect(Object.fromEntries(parsed.values)).toEqual(expected);
  expect(parsed.duplicates).toEqual(['repeated']);
});
it('rejects malformed active Unicode escapes and accepts escaped backslashes', () => {
  expect(() => parseProperties('a=\\u123')).toThrow();
  expect(parseProperties('a=\\\\uXYZ').values.get('a')).toBe('\\uXYZ');
});
