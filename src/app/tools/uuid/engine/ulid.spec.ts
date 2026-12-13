import { describe, expect, it } from 'vitest';
import { decodeId, generateUlid } from './uuid';
describe('ULID', () => {
  it('encodes and decodes timestamp and randomness from spec example', () => {
    expect(decodeId('01AN4Z07BY79KA1307SR9X4MV3')).toMatchObject({
      kind: 'ulid',
      timestamp: 1465824320894,
      randomness: '79KA1307SR9X4MV3',
    });
  });
  it('generates monotonic values', () => {
    const values = Array.from({ length: 10 }, () => generateUlid(1_900_000_000_000));
    expect(values).toEqual([...values].sort());
  });
});
