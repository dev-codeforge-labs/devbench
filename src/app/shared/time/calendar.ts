export interface LocalDateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond?: number;
}

export function localDateTimeMilliseconds(local: LocalDateTime): number {
  const { year, month, day, hour, minute, second, millisecond = 0 } = local;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second ||
    date.getUTCMilliseconds() !== millisecond
  ) {
    throw new RangeError('Invalid local date-time');
  }
  return date.getTime();
}

export function offsetMilliseconds(offset: string): number {
  if (/^(?:z|gmt)$/i.test(offset)) return 0;
  const match = /^([+-])(\d{2})(?::?(\d{2}))?(?::?(\d{2}))?$/.exec(offset);
  if (!match) throw new RangeError('Invalid UTC offset');
  const [, sign, hours, minutes = '0', seconds = '0'] = match;
  if (+hours > 23 || +minutes > 59 || +seconds > 59) throw new RangeError('Invalid UTC offset');
  return (sign === '-' ? -1 : 1) * ((+hours * 60 + +minutes) * 60 + +seconds) * 1000;
}

export function parseIsoDateTime(text: string) {
  const match =
    /^(\d{4}|[+-]\d{6})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?(Z|[+-]\d{2}(?::?\d{2})?)?)?$/i.exec(
      text,
    );
  if (!match) return null;
  const [, year, month, day, hour = '0', minute = '0', second = '0', fraction = '', offset] = match;
  const local = {
    year: +year,
    month: +month,
    day: +day,
    hour: +hour,
    minute: +minute,
    second: +second,
  };
  return {
    local,
    wallMilliseconds: localDateTimeMilliseconds(local),
    fraction: BigInt(fraction.padEnd(9, '0')),
    offset: offset === undefined ? undefined : offsetMilliseconds(offset),
  };
}
