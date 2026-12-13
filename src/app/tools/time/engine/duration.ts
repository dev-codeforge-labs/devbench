import { formatEpoch, nanosecondsPerSecond } from '../../../shared/time/epoch';

const hour = 3600n * nanosecondsPerSecond;
const minute = 60n * nanosecondsPerSecond;
const day = 24n * hour;
const week = 7n * day;

export type AmountMode = 'auto' | 'duration' | 'period';
export type TimeAmount =
  | { kind: 'duration'; nanoseconds: bigint }
  | { kind: 'period'; years: bigint; months: bigint; days: bigint };

const decimal = /^[+-]?\d{1,20}(?:[.,]\d{1,9})?$/;

function scaled(value: string | undefined, multiplier: bigint): bigint {
  if (value === undefined) return 0n;
  if (!decimal.test(value)) throw new RangeError('Invalid amount');
  const [whole, fraction = ''] = value.split(/[.,]/);
  const divisor = 10n ** BigInt(fraction.length);
  const remainder = BigInt(fraction || '0') * multiplier;
  if (remainder % divisor) throw new RangeError('Amount has sub-nanosecond precision');
  return BigInt(whole) * multiplier + (whole.startsWith('-') ? -1n : 1n) * (remainder / divisor);
}

function duration(nanoseconds: bigint): TimeAmount {
  const limit = (1n << 63n) * nanosecondsPerSecond;
  if (nanoseconds < -limit || nanoseconds >= limit) throw new RangeError('Duration is too large');
  return { kind: 'duration', nanoseconds };
}

function period(years: bigint, months: bigint, days: bigint): TimeAmount {
  const limit = 1n << 31n;
  if ([years, months, days].some((value) => value < -limit || value >= limit)) {
    throw new RangeError('Period is too large');
  }
  return { kind: 'period', years, months, days };
}

const durationPattern =
  /^([+-])?P(?:([+-]?\d+(?:[.,]\d+)?)W|(?:([+-]?\d+(?:[.,]\d+)?)D)?(T(?:(?:([+-]?\d+(?:[.,]\d+)?)H)?(?:([+-]?\d+(?:[.,]\d+)?)M)?(?:([+-]?\d+(?:[.,]\d*)?)S)?))?)$/i;
const periodPattern = /^([+-])?P(?:([+-]?\d+)Y)?(?:([+-]?\d+)M)?(?:([+-]?\d+)W)?(?:([+-]?\d+)D)?$/i;

function parseFixedDuration(text: string): TimeAmount {
  const match = durationPattern.exec(text);
  if (!match) throw new RangeError('Invalid duration');
  const [, sign, weeks, days, time, hours, minutes, seconds] = match;
  const fields = [weeks, days, hours, minutes, seconds];
  const last = fields.map((field) => field !== undefined).lastIndexOf(true);
  if (
    last < 0 ||
    (time && last < 2) ||
    fields.slice(0, last).some((field) => /[.,]/.test(field ?? ''))
  ) {
    throw new RangeError('Invalid duration fields');
  }
  const wholeSign = sign === '-' ? -1n : 1n;
  return duration(
    wholeSign *
      (scaled(weeks, week) +
        scaled(days, day) +
        scaled(hours, hour) +
        scaled(minutes, minute) +
        scaled(seconds?.replace(/[.,]$/, ''), nanosecondsPerSecond)),
  );
}

function parsePeriod(text: string): TimeAmount {
  const match = periodPattern.exec(text);
  if (!match || !match.slice(2).some(Boolean)) throw new RangeError('Invalid period');
  const [, sign, years, months, weeks, days] = match;
  const factor = sign === '-' ? -1n : 1n;
  return period(
    factor * scaled(years, 1n),
    factor * scaled(months, 1n),
    factor * (scaled(weeks, 7n) + scaled(days, 1n)),
  );
}

const unitNames = {
  year: ['y', 'yr', 'yrs', 'year', 'years'],
  month: ['mo', 'month', 'months'],
  week: ['w', 'wk', 'week', 'weeks'],
  day: ['d', 'day', 'days'],
  hour: ['h', 'hr', 'hrs', 'hour', 'hours'],
  minute: ['m', 'min', 'mins', 'minute', 'minutes'],
  second: ['s', 'sec', 'secs', 'second', 'seconds'],
} as const;
type Unit = keyof typeof unitNames;
const units = Object.keys(unitNames) as Unit[];

function unitFormatter(locale: string, unit: Unit): Intl.NumberFormat {
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'long',
    useGrouping: false,
    maximumFractionDigits: 9,
  });
}

function parseHuman(text: string, locale: string, mode: AmountMode): TimeAmount {
  const aliases = new Map<string, Unit>();
  for (const unit of units) {
    const formatter = unitFormatter(locale, unit);
    const labels = [0, 1, 2, 1.5, 1_000_000].flatMap((value) =>
      formatter
        .formatToParts(value)
        .filter(({ type }) => type === 'unit')
        .map(({ value }) => value),
    );
    for (const alias of [...unitNames[unit], ...labels]) {
      aliases.set(alias.toLocaleLowerCase(locale), unit);
    }
  }

  const amounts = new Map<Unit, string>();
  const token = /\s*([+-]?\d+(?:[.,]\d+)?)\s*(\p{L}+\.?)/uy;
  while (token.lastIndex < text.length) {
    const match = token.exec(text);
    const unit = match && aliases.get(match[2].toLocaleLowerCase(locale));
    if (!match || !unit || amounts.has(unit)) throw new RangeError('Invalid human duration');
    amounts.set(unit, match[1]);
  }

  const get = (unit: Unit, multiplier: bigint) => scaled(amounts.get(unit), multiplier);
  const calendar = amounts.has('year') || amounts.has('month');
  const clock = amounts.has('hour') || amounts.has('minute') || amounts.has('second');
  if (mode === 'period' || (mode === 'auto' && (calendar || (amounts.has('week') && !clock)))) {
    if (clock) throw new RangeError('Calendar periods cannot contain time fields');
    return period(get('year', 1n), get('month', 1n), get('week', 7n) + get('day', 1n));
  }
  if (calendar) throw new RangeError('Fixed durations cannot contain years or months');
  return duration(
    get('week', week) +
      get('day', day) +
      get('hour', hour) +
      get('minute', minute) +
      get('second', nanosecondsPerSecond),
  );
}

export function parseAmount(text: string, locale = 'en', mode: AmountMode = 'auto'): TimeAmount {
  const input = text.trim();
  if (!input || input.length > 512) throw new RangeError('Invalid amount');
  if (!/^[+-]?P/i.test(input)) return parseHuman(input, locale, mode);
  if (mode === 'period' || (mode === 'auto' && periodPattern.test(input) && /[YMW]/i.test(input))) {
    return parsePeriod(input);
  }
  return parseFixedDuration(input);
}

function durationFields(nanoseconds: bigint) {
  return {
    hours: nanoseconds / hour,
    minutes: (nanoseconds % hour) / minute,
    seconds: nanoseconds % minute,
  };
}

function clockText(nanoseconds: bigint): string {
  const { hours, minutes, seconds } = durationFields(nanoseconds);
  return (
    (hours ? hours + 'H' : '') +
    (minutes ? minutes + 'M' : '') +
    (seconds || (!hours && !minutes) ? formatEpoch(seconds, 's') + 'S' : '')
  );
}

function periodText(years: bigint, months: bigint, days: bigint): string {
  return (
    'P' +
    (years ? years + 'Y' : '') +
    (months ? months + 'M' : '') +
    (days || (!years && !months) ? days + 'D' : '')
  );
}

export function formatJavaAmount(amount: TimeAmount): string {
  return amount.kind === 'period'
    ? periodText(amount.years, amount.months, amount.days)
    : 'PT' + clockText(amount.nanoseconds);
}

export function formatIsoAmount(amount: TimeAmount): string | null {
  if (amount.kind === 'period') {
    const { years, months, days } = amount;
    const values = [years, months, days];
    const negative = values.some((value) => value < 0n);
    if (negative && values.some((value) => value > 0n)) return null;
    return negative ? '-' + periodText(-years, -months, -days) : periodText(years, months, days);
  }
  const sign = amount.nanoseconds < 0n ? '-' : '';
  const magnitude = amount.nanoseconds < 0n ? -amount.nanoseconds : amount.nanoseconds;
  const days = magnitude / day;
  const subday = magnitude % day;
  return sign + 'P' + (days ? days + 'D' : '') + (subday || !days ? 'T' + clockText(subday) : '');
}

export function formatHumanAmount(amount: TimeAmount, locale: string): string {
  const fields: [Unit, bigint | Intl.StringNumericLiteral][] = [];
  if (amount.kind === 'period') {
    const { years, months, days } = amount;
    if (years) fields.push(['year', years]);
    if (months) fields.push(['month', months]);
    if (days || !fields.length) fields.push(['day', days]);
  } else {
    const days = amount.nanoseconds / day;
    const { hours, minutes, seconds } = durationFields(amount.nanoseconds % day);
    if (days) fields.push(['day', days]);
    if (hours) fields.push(['hour', hours]);
    if (minutes) fields.push(['minute', minutes]);
    if (seconds || !fields.length) fields.push(['second', formatEpoch(seconds, 's')]);
  }
  return fields.map(([unit, value]) => unitFormatter(locale, unit).format(value)).join(' ');
}
