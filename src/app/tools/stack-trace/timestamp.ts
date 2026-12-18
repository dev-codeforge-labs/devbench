const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatLogTimestamp(raw: string, locale: string): string {
  const jul = /^([A-Za-z]{3}) (\d{1,2}), (\d{4}) (\d{1,2}):(\d{2}):(\d{2}) ([AP])M$/.exec(raw);
  const timeOnly = /^\d{2}:/.test(raw);
  const zoned = !jul && /(?:Z|[+-]\d{2}:?\d{2})$/.test(raw);
  let instant: number;
  if (jul) {
    const [, month, day, year, hour, minute, second, period] = jul;
    const monthIndex = months.indexOf(month);
    if (monthIndex === -1) return raw;
    instant = Date.UTC(
      +year,
      monthIndex,
      +day,
      (+hour % 12) + (period === 'P' ? 12 : 0),
      +minute,
      +second,
    );
  } else {
    let iso = raw
      .replace(' ', 'T')
      .replace(',', '.')
      .replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
    if (timeOnly) iso = '1970-01-01T' + iso;
    instant = Date.parse(zoned ? iso : iso + 'Z');
  }
  if (!Number.isFinite(instant)) return raw;
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    ...(!timeOnly && { year: 'numeric', month: 'short', day: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    ...(!jul && /[.,]\d/.test(raw) && { fractionalSecondDigits: 3 }),
    ...(zoned && { timeZoneName: 'short' }),
  }).format(instant);
}
