import { describe, expect, it } from 'vitest';
import { classify, details, formatCidr, parseCidr } from './cidr';

describe('IPv6', () => {
  it('canonical form per RFC 5952 examples', () => {
    for (const [input, canonical] of [
      ['2001:0DB8:0:0:0:0:2:1', '2001:db8::2:1'],
      ['2001:db8:0:0:1:0:0:1', '2001:db8::1:0:0:1'],
      ['2001:db8:0:1:1:1:1:1', '2001:db8:0:1:1:1:1:1'],
      ['2001:db8:0:1:0:0:0:1', '2001:db8:0:1::1'],
      ['0:0:0:0:0:0:0:0', '::'],
      ['::ffff:c000:201', '::ffff:192.0.2.1'],
      ['2001:db8::192.0.2.1', '2001:db8::c000:201'],
    ]) {
      expect(formatCidr(parseCidr(input))).toBe(`${canonical}/128`);
    }
  });

  it('/127 has two usable addresses per RFC 6164', () => {
    const block = parseCidr('2001:db8::1/127');
    const info = details(block);
    expect(formatCidr(block)).toBe('2001:db8::/127');
    expect(info.firstHost).toBe(block.network);
    expect(info.lastHost).toBe(block.network + 1n);
    expect(info.hostCount).toBe(2n);
    expect(info.broadcast).toBeUndefined();
    expect(details(parseCidr('::1/128')).hostCount).toBe(1n);
    expect(details(parseCidr('2001:db8::/64')).hostCount).toBe((1n << 64n) - 1n);
  });

  it('rejects zone IDs with a specific message', () => {
    expect(() => parseCidr('fe80::1%eth0/64')).toThrow('IPv6 zone IDs');
  });

  it.each(['1:::2/64', '::1::2/64', '1:2:3:4:5:6:7:8::/64', '192.0.2.1::/64', '::/129'])(
    'rejects malformed input %s',
    (input) => expect(() => parseCidr(input)).toThrow('invalid'),
  );

  it('classifies special IPv6 ranges', () => {
    expect(classify(parseCidr('fc00::/7'))).toEqual(['ula']);
    expect(classify(parseCidr('fe80::/10'))).toEqual(['linkLocal']);
    expect(classify(parseCidr('3fff::/20'))).toEqual(['documentation']);
    expect(classify(parseCidr('ff00::/8'))).toEqual(['multicast']);
  });
});
