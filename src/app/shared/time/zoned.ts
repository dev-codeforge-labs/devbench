import { localDateTimeMilliseconds, offsetMilliseconds, type LocalDateTime } from './calendar';
import { dateLimitMilliseconds } from './epoch';

const dayMilliseconds = 86_400_000;

export function canonicalTimeZone(zone: string): string {
  if (!/^[a-z][a-z0-9_+-]*(?:\/[a-z0-9_+-]+)*$/i.test(zone)) {
    throw new RangeError('Expected an IANA time zone name');
  }
  return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
}

export function offsetReader(zone: string): (epochMilliseconds: number) => number {
  const formatter = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'longOffset' });
  return (milliseconds) => {
    const name = formatter.formatToParts(milliseconds).find(({ type }) => type === 'timeZoneName');
    return offsetMilliseconds(name?.value === 'GMT' ? 'GMT' : (name?.value.slice(3) ?? ''));
  };
}

export function getZoneOffset(epochMilliseconds: number, zone: string): number {
  return offsetReader(zone)(epochMilliseconds);
}

export function resolveZonedDateTime(local: LocalDateTime, zone: string) {
  const wall = localDateTimeMilliseconds(local);
  const offsetAt = offsetReader(zone);
  // Sample on either side of the wall time to include both offsets at a transition.
  const offsets = new Set(
    [-dayMilliseconds, 0, dayMilliseconds].map((delta) =>
      offsetAt(Math.max(-dateLimitMilliseconds, Math.min(dateLimitMilliseconds, wall + delta))),
    ),
  );
  const candidates = Array.from(offsets, (offset) => {
    const epochMilliseconds = wall - offset;
    if (Math.abs(epochMilliseconds) > dateLimitMilliseconds) return null;
    const offsetMilliseconds = offsetAt(epochMilliseconds);
    return {
      epochMilliseconds,
      offsetMilliseconds,
      shiftMilliseconds: offsetMilliseconds - offset,
    };
  }).filter((candidate) => candidate !== null);
  const exact = candidates
    .filter(({ shiftMilliseconds }) => shiftMilliseconds === 0)
    .sort((a, b) => a.epochMilliseconds - b.epochMilliseconds);
  if (exact.length) return { ...exact[0], kind: exact.length > 1 ? 'overlap' : 'exact' } as const;

  const forward = candidates
    .filter(({ shiftMilliseconds }) => shiftMilliseconds > 0)
    .sort((a, b) => a.shiftMilliseconds - b.shiftMilliseconds)[0];
  if (!forward) throw new RangeError('Cannot resolve local date-time in this zone');
  return { ...forward, kind: 'gap' } as const;
}
