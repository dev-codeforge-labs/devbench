import { expect, it } from 'vitest';
import { formatIsoInstant } from '../../../shared/time/epoch';
import { detectTime } from '../time.detector';
import { parseInstant } from './instant';

it('parses ISO, RFC 1123 and log dates with their stated offsets', () => {
  for (const text of [
    '2024-01-01T04:30:00+04:30',
    'Mon, 01 Jan 2024 00:00:00 GMT',
    '01/Jan/2024:05:45:00 +0545',
  ]) {
    expect(parseInstant(text, 'America/New_York').nanoseconds).toBe(1704067200000000000n);
  }
  expect(formatIsoInstant(parseInstant('2024-01-01T00:00:00.123456789Z', 'UTC').nanoseconds)).toBe(
    '2024-01-01T00:00:00.123456789Z',
  );
  expect(() => parseInstant('2026-02-29T04:30:00Z', 'UTC')).toThrow(RangeError);
  expect(() => parseInstant('2024-01-01T04:30:00+03:60', 'UTC')).toThrow(RangeError);
});

it('applies the selected zone to local inputs and keeps subsecond precision across a gap', () => {
  const result = parseInstant('2026-03-29 02:30:00.000000019', 'Europe/Madrid');
  expect(result.kind).toBe('gap');
  expect(formatIsoInstant(result.nanoseconds)).toBe('2026-03-29T01:30:00.000000019Z');
});

it('detects plausible epochs and valid ISO dates', () => {
  for (const text of ['1704067200', '1704067200000', '1704067200000000', '1704067200000000000']) {
    expect(detectTime(text)?.reasonKey).toBe('time.matchEpoch');
  }
  expect(detectTime('2026-03-29')?.reasonKey).toBe('time.matchIso');
  expect(detectTime('2026-02-29')).toBeNull();
  expect(detectTime('9999999999999999999')).toBeNull();
  expect(detectTime('x'.repeat(65_536))).toBeNull();
});
