import { webcrypto } from 'node:crypto';
import { expect, it } from 'vitest';
import { formatDigest } from './hash';
import { Sha256 } from './sha256-incremental';

it('FIPS 180-4 vectors and matches WebCrypto on random chunks', async () => {
  for (const [message, expected] of [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    [
      'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    ],
    ['a'.repeat(1_000_000), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0'],
  ]) {
    const sha = new Sha256();
    sha.update(new TextEncoder().encode(message));
    expect(formatDigest(sha.digest(), 'hex')).toBe(expected);
  }
  for (const length of [1, 55, 56, 63, 64, 65, 119, 120, 128, 4099, 65536]) {
    const bytes = webcrypto.getRandomValues(new Uint8Array(length));
    const sizes = webcrypto.getRandomValues(new Uint8Array(length));
    const sha = new Sha256();
    for (let offset = 0; offset < length;) {
      const end = offset + 1 + sizes[offset];
      sha.update(bytes.subarray(offset, end));
      offset = end;
    }
    const expected = new Uint8Array(await webcrypto.subtle.digest('SHA-256', bytes));
    expect(sha.digest()).toEqual(expected);
  }
});
