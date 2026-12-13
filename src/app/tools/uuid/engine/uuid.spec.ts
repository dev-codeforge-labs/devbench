import { describe, expect, it } from 'vitest';
import { decodeId, generateUuidV7 } from './uuid';

describe('UUID generation and decoding', () => {
  it('v7 embeds the given timestamp and sets version and variant bits', () => {
    const value = generateUuidV7(1_700_000_000_123);
    expect(value.slice(0, 13)).toBe('018bcfe5-687b');
    expect(value[14]).toBe('7');
    expect('89ab').toContain(value[19]);
  });
  it('v7 is monotonic within the same millisecond', () => {
    const values = Array.from({ length: 100 }, () => generateUuidV7(1_800_000_000_000));
    expect(values).toEqual([...values].sort());
    expect(new Set(values).size).toBe(values.length);
  });
  it('decodes RFC examples for v1, v6 and v7', () => {
    expect(decodeId('f47ac10b-58cc-11cf-a447-0016730b0f31')).toMatchObject({
      version: 1,
      variant: 'RFC 4122',
      clockSequence: 0x2447,
      node: '0016730b0f31',
      timestamp: 822762351529,
    });
    expect(decodeId('1ec9414c-232a-6b00-b3c8-9f6bde6f82a5')).toMatchObject({
      version: 6,
      timestamp: 1645557742000,
    });
    expect(decodeId('01890f3e-7c00-7000-8000-000000000000')).toMatchObject({
      version: 7,
      timestamp: 1688177900544,
    });
    expect(decodeId('550e8400-e29b-41d4-a716-446655440000').timestamp).toBeUndefined();
  });
});
