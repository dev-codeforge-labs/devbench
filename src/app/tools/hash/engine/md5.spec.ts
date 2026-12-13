import { expect, it } from 'vitest';
import { formatDigest } from './hash';
import { Md5 } from './md5';

it.each([
  ['', 'd41d8cd98f00b204e9800998ecf8427e'],
  ['a', '0cc175b9c0f1b6a831c399e269772661'],
  ['abc', '900150983cd24fb0d6963f7d28e17f72'],
  ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
  ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
  [
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    'd174ab98d277d9f5a5611c2c9f419d9f',
  ],
  ['1234567890'.repeat(8), '57edf4a22be3c955ac49da2e2107b67a'],
])('RFC 1321 test suite: %s', (message, expected) => {
  const bytes = new TextEncoder().encode(message);
  const md5 = new Md5();
  for (let offset = 0; offset < bytes.length; offset += 3)
    md5.update(bytes.subarray(offset, offset + 3));
  expect(formatDigest(md5.digest(), 'hex')).toBe(expected);
  expect(() => md5.update(bytes)).toThrow('Digest already finalized');
  expect(() => md5.digest()).toThrow('Digest already finalized');
});
