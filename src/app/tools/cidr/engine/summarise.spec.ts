import { expect, it } from 'vitest';
import {
  contains,
  formatCidr,
  overlapGroups,
  overlaps,
  parseCidr,
  parseList,
  subtract,
  summarise,
} from './cidr';

it('aggregates adjacent blocks and removes contained ones', () => {
  expect(
    summarise(
      parseList(
        '10.1.0.0/16, 2001:db8:8000::/33\n10.0.0.0/16 10.1.200.0/24 2001:db8::/33 10.1.0.0/16',
      ),
    ).map(formatCidr),
  ).toEqual(['10.0.0.0/15', '2001:db8::/32']);
});

it('keeps gaps and handles the whole address space', () => {
  expect(summarise(parseList('0.0.0.0/1 128.0.0.0/1 ::1/128 ::3/128')).map(formatCidr)).toEqual([
    '0.0.0.0/0',
    '::1/128',
    '::3/128',
  ]);
});

it('checks containment and groups overlaps independently of address family', () => {
  const [a, b, c, d] = parseList('10.0.0.0/24 10.0.0.128/25 10.0.1.0/24 ::ffff:10.0.0.0/120');
  expect(contains(a, b)).toBe(true);
  expect(contains(b, a)).toBe(false);
  expect(overlaps(a, c)).toBe(false);
  expect(overlaps(a, d)).toBe(false);
  expect(overlapGroups([d, b, c, b, a])).toEqual([[a, b, b]]);
});

it('subtracts overlapping exclusions and leaves disjoint ranges alone', () => {
  const block = parseCidr('10.0.0.0/24');
  expect(
    subtract(block, parseList('10.0.0.0/26 10.0.0.32/27 10.0.0.224/27 2001:db8::/32')).map(
      formatCidr,
    ),
  ).toEqual(['10.0.0.64/26', '10.0.0.128/26', '10.0.0.192/27']);
  expect(subtract(block, parseList('10.0.0.0/8'))).toEqual([]);
  expect(subtract(parseCidr('::/127'), parseList('::/128')).map(formatCidr)).toEqual(['::1/128']);
});
