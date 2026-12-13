import { describe, expect, it } from 'vitest';
import { formatEpoch, formatIsoInstant, parseEpoch } from './epoch';

describe('epoch', () => {
  it('detects seconds, millis, micros and nanos by magnitude', () => {
    expect(parseEpoch('1700000000')).toEqual({ unit: 's', nanoseconds: 1700000000000000000n });
    expect(parseEpoch('1700000000123')).toEqual({ unit: 'ms', nanoseconds: 1700000000123000000n });
    expect(parseEpoch('1700000000123456')).toEqual({
      unit: 'µs',
      nanoseconds: 1700000000123456000n,
    });
    expect(parseEpoch('1700000000123456789')).toEqual({
      unit: 'ns',
      nanoseconds: 1700000000123456789n,
    });
  });

  it('preserves negative and sub-millisecond instants in each unit', () => {
    expect(formatIsoInstant(-1n)).toBe('1969-12-31T23:59:59.999999999Z');
    expect(parseEpoch(formatEpoch(-1n, 's'), 's').nanoseconds).toBe(-1n);
    expect(parseEpoch(formatEpoch(-1n, 'ms'), 'ms').nanoseconds).toBe(-1n);
    expect(parseEpoch(formatEpoch(-1n, 'µs'), 'µs').nanoseconds).toBe(-1n);
    expect(parseEpoch(formatEpoch(-1n, 'ns'), 'ns').nanoseconds).toBe(-1n);
    expect(() => parseEpoch('1.0001', 'µs')).toThrow(RangeError);
  });
});
