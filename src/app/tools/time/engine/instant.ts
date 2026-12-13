import {
  localDateTimeMilliseconds,
  offsetMilliseconds,
  parseIsoDateTime,
} from '../../../shared/time/calendar';
import {
  checkInstant,
  nanosecondsPerMillisecond,
  parseEpoch,
  type EpochUnit,
} from '../../../shared/time/epoch';
import { resolveZonedDateTime } from '../../../shared/time/zoned';

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const weekdays = 'sun mon tue wed thu fri sat'.split(' ');
const rfc =
  /^(?:(Mon|Tue|Wed|Thu|Fri|Sat|Sun), )?(\d{1,2}) ([a-z]{3}) (\d{4}) (\d{2}):(\d{2}):(\d{2}) (GMT|[+-]\d{4})$/i;
const log = /^(\d{2})\/([a-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})$/i;

export function parseInstant(text: string, zone: string, unit: EpochUnit | 'auto' = 'auto') {
  const input = text.trim();
  if (/^[+-]?\d+(?:[.,]\d+)?$/.test(input)) {
    return { ...parseEpoch(input.replace(',', '.'), unit), kind: 'exact' } as const;
  }
  const iso = parseIsoDateTime(input);
  if (iso) {
    if (iso.offset !== undefined) {
      return {
        nanoseconds: checkInstant(
          BigInt(iso.wallMilliseconds - iso.offset) * nanosecondsPerMillisecond + iso.fraction,
        ),
        kind: 'exact',
      } as const;
    }
    const resolved = resolveZonedDateTime(iso.local, zone);
    return {
      nanoseconds: checkInstant(
        BigInt(resolved.epochMilliseconds) * nanosecondsPerMillisecond + iso.fraction,
      ),
      kind: resolved.kind,
    };
  }
  const match = rfc.exec(input);
  const fields = match?.slice(2) ?? log.exec(input)?.slice(1);
  if (!fields) throw new RangeError('Unrecognized timestamp');
  const [day, month, year, hour, minute, second, offset] = fields;
  const wall = localDateTimeMilliseconds({
    year: +year,
    month: months.indexOf(month.toLowerCase()) + 1,
    day: +day,
    hour: +hour,
    minute: +minute,
    second: +second,
  });
  if (match?.[1] && weekdays[new Date(wall).getUTCDay()] !== match[1].toLowerCase()) {
    throw new RangeError('Timestamp weekday does not match the date');
  }
  return {
    nanoseconds: checkInstant(
      BigInt(wall - offsetMilliseconds(offset)) * nanosecondsPerMillisecond,
    ),
    kind: 'exact',
  } as const;
}
