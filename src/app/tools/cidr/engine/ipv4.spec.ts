import { describe, expect, it } from 'vitest';
import { formatAddress } from './address';
import { classify, details, formatCidr, parseCidr } from './cidr';

describe('IPv4', () => {
  it('10.0.0.0/8 details and /31 /32 semantics', () => {
    const block = parseCidr('10.42.23.9/8');
    expect(formatCidr(block)).toBe('10.0.0.0/8');
    const info = details(block);
    expect(info.hostCount).toBe(16_777_214n);
    expect(
      [info.network, info.broadcast!, info.mask, info.wildcard, info.firstHost, info.lastHost].map(
        (value) => formatAddress(4, value),
      ),
    ).toEqual([
      '10.0.0.0',
      '10.255.255.255',
      '255.0.0.0',
      '0.255.255.255',
      '10.0.0.1',
      '10.255.255.254',
    ]);
    const pair = details(parseCidr('192.0.2.1/31'));
    expect(pair.firstHost).toBe(pair.network);
    expect(pair.lastHost).toBe(pair.broadcast);
    expect(pair.hostCount).toBe(2n);
    const single = details(parseCidr('192.0.2.1/32'));
    expect(single.firstHost).toBe(single.lastHost);
    expect(single.firstHost).toBe(single.network);
    expect(single.hostCount).toBe(1n);
  });

  it.each([
    ['172.16.0.0/12', 'private'],
    ['100.64.0.0/10', 'cgnat'],
    ['127.1.2.3', 'loopback'],
    ['169.254.0.0/16', 'linkLocal'],
    ['198.51.100.0/24', 'documentation'],
    ['224.0.0.0/4', 'multicast'],
  ])('classifies %s as %s', (input, label) => {
    expect(classify(parseCidr(input))).toEqual([label]);
  });

  it.each(['256.0.0.1/8', '10.00.0.1/8', '10.0.0/8', '10.0.0.1/33', '10.0.0.1/'])(
    'rejects malformed input %s',
    (input) => expect(() => parseCidr(input)).toThrow('invalid'),
  );
});
