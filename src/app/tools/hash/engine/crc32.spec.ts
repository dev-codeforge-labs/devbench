import { expect, it } from 'vitest';
import { Crc32 } from './crc32';
import { formatDigest } from './hash';

it('standard check value 0xCBF43926 for "123456789"', () => {
  const crc = new Crc32();
  const bytes = new TextEncoder().encode('123456789');
  crc.update(bytes.subarray(0, 4));
  crc.update(bytes.subarray(4));
  expect(formatDigest(crc.digest(), 'HEX')).toBe('CBF43926');
});
