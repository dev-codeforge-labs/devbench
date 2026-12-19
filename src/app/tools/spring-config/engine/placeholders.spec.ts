import { expect, it } from 'vitest';
import { resolvePlaceholders } from './placeholders';

it('resolves defaults and reports cycles', () => {
  const { values, cycles } = resolvePlaceholders(
    new Map([
      ['host', 'localhost'],
      ['uri', 'http://${host}:${port:${fallback:8080}}'],
      ['missing', '${absent}'],
      ['a', '${b}'],
      ['b', '${a}'],
    ]),
  );
  expect(values.get('uri')).toBe('http://localhost:8080');
  expect(values.get('missing')).toBe('${absent}');
  expect(cycles).toEqual(['a → b → a']);
});
