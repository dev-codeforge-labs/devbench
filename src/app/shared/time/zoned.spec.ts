import { describe, expect, it } from 'vitest';
import { getZoneOffset, resolveZonedDateTime } from './zoned';

describe('zoned date-time', () => {
  it('Europe/Madrid 2026-03-29 02:30 resolves to 03:30 +02:00 (gap)', () => {
    const result = resolveZonedDateTime(
      { year: 2026, month: 3, day: 29, hour: 2, minute: 30, second: 0 },
      'Europe/Madrid',
    );
    expect(result).toEqual({
      epochMilliseconds: Date.UTC(2026, 2, 29, 1, 30),
      offsetMilliseconds: 7_200_000,
      shiftMilliseconds: 3_600_000,
      kind: 'gap',
    });
  });

  it('Europe/Madrid 2026-10-25 02:30 picks the earlier offset (overlap)', () => {
    const result = resolveZonedDateTime(
      { year: 2026, month: 10, day: 25, hour: 2, minute: 30, second: 0 },
      'Europe/Madrid',
    );
    expect(result).toEqual({
      epochMilliseconds: Date.UTC(2026, 9, 25, 0, 30),
      offsetMilliseconds: 7_200_000,
      shiftMilliseconds: 0,
      kind: 'overlap',
    });
    expect(getZoneOffset(result.epochMilliseconds + 3_600_000, 'Europe/Madrid')).toBe(3_600_000);
  });

  it('moves through half-hour and skipped-day gaps by their actual length', () => {
    const lordHowe = resolveZonedDateTime(
      { year: 2026, month: 10, day: 4, hour: 2, minute: 15, second: 0 },
      'Australia/Lord_Howe',
    );
    expect(lordHowe.shiftMilliseconds).toBe(1_800_000);
    const apia = resolveZonedDateTime(
      { year: 2011, month: 12, day: 30, hour: 12, minute: 0, second: 0 },
      'Pacific/Apia',
    );
    expect(apia.shiftMilliseconds).toBe(86_400_000);
    expect(apia.epochMilliseconds).toBe(Date.UTC(2011, 11, 30, 22));
  });
});
