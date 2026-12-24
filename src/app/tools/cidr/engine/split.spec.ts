import { expect, it } from 'vitest';
import { formatCidr, parseCidr, splitByCount, splitByPrefix } from './cidr';

it('split /16 into 4 and by /20', () => {
  const block = parseCidr('10.0.0.0/16');
  expect(splitByCount(block, 4).map(formatCidr)).toEqual([
    '10.0.0.0/18',
    '10.0.64.0/18',
    '10.0.128.0/18',
    '10.0.192.0/18',
  ]);
  expect(splitByPrefix(block, 20).map(formatCidr)).toEqual(
    Array.from({ length: 16 }, (_, index) => `10.0.${index * 16}.0/20`),
  );
});

it('covers the parent with exactly three IPv6 blocks', () => {
  expect(splitByCount(parseCidr('2001:db8::/64'), 3).map(formatCidr)).toEqual([
    '2001:db8::/66',
    '2001:db8:0:0:4000::/66',
    '2001:db8:0:0:8000::/65',
  ]);
});

it('rejects impossible splits and limits output before allocation', () => {
  expect(() => splitByCount(parseCidr('::/127'), 3)).toThrow('splitRange');
  expect(() => splitByPrefix(parseCidr('::/0'), 128)).toThrow('splitLimit');
});
