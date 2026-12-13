import { createHash, webcrypto } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { formatDigest, hashBytes, matchesDigest } from './hash';

afterEach(() => vi.unstubAllGlobals());

it.each(['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const)(
  'hashes bytes using %s',
  async (algorithm) => {
    vi.stubGlobal('crypto', webcrypto);
    const text = 'DevBench ' + String.fromCodePoint(0x1f680);
    const expected = createHash(algorithm).update(text).digest('hex');
    expect(
      formatDigest(await hashBytes(algorithm, new TextEncoder().encode(text), ''), 'hex'),
    ).toBe(expected);
  },
);

it('formats and compares digests using the selected encoding', () => {
  const bytes = Uint8Array.of(0xab, 0x01);
  expect(formatDigest(bytes, 'hex')).toBe('ab01');
  expect(formatDigest(bytes, 'HEX')).toBe('AB01');
  expect(formatDigest(bytes, 'base64')).toBe('qwE=');
  expect(matchesDigest('ab01', ' AB01 ', 'hex')).toBe(true);
  expect(matchesDigest('ab01', 'ab01ab01', 'hex')).toBe(false);
  expect(matchesDigest('ab01', 'ab00', 'HEX')).toBe(false);
  expect(matchesDigest('qwE=', 'qwE=', 'base64')).toBe(true);
  expect(matchesDigest('qwE=', 'QwE=', 'base64')).toBe(false);
});
