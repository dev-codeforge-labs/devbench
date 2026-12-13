/// <reference lib="es2023.intl" />

export const epochUnits = ['s', 'ms', 'µs', 'ns'] as const;
export type EpochUnit = (typeof epochUnits)[number];

export const nanosecondsPerSecond = 1_000_000_000n;
export const nanosecondsPerMillisecond = 1_000_000n;
export const dateLimitMilliseconds = 8_640_000_000_000_000;
const dateLimit = BigInt(dateLimitMilliseconds) * nanosecondsPerMillisecond;
const unitDecimals: Record<EpochUnit, number> = { s: 9, ms: 6, µs: 3, ns: 0 };

export function inferEpochUnit(digits: number): EpochUnit {
  if (digits <= 10) return 's';
  if (digits <= 13) return 'ms';
  if (digits <= 16) return 'µs';
  return 'ns';
}

export function checkInstant(nanoseconds: bigint): bigint {
  if (nanoseconds < -dateLimit || nanoseconds > dateLimit) {
    throw new RangeError('Instant is outside the Date range');
  }
  return nanoseconds;
}

export function parseEpoch(text: string, unit: EpochUnit | 'auto' = 'auto') {
  const match = /^([+-]?)(\d{1,22})(?:\.(\d{1,9}))?$/.exec(text.trim());
  if (!match) throw new RangeError('Invalid epoch');
  const [, sign, whole, fraction = ''] = match;
  const resolvedUnit =
    unit === 'auto' ? inferEpochUnit(whole.replace(/^0+(?=\d)/, '').length) : unit;
  const decimals = unitDecimals[resolvedUnit];
  if (/[1-9]/.test(fraction.slice(decimals))) {
    throw new RangeError('Epoch has sub-nanosecond precision');
  }
  const magnitude = BigInt(whole + fraction.slice(0, decimals).padEnd(decimals, '0'));
  return {
    unit: resolvedUnit,
    nanoseconds: checkInstant(sign === '-' ? -magnitude : magnitude),
  };
}

export function formatEpoch(nanoseconds: bigint, unit: EpochUnit): Intl.StringNumericLiteral {
  const decimals = unitDecimals[unit];
  if (!decimals) return String(nanoseconds) as Intl.StringNumericLiteral;
  const sign = nanoseconds < 0n ? '-' : '';
  const digits = (nanoseconds < 0n ? -nanoseconds : nanoseconds)
    .toString()
    .padStart(decimals + 1, '0');
  const fraction = digits.slice(-decimals).replace(/0+$/, '');
  const whole = digits.slice(0, -decimals);
  return (sign + whole + (fraction ? '.' + fraction : '')) as Intl.StringNumericLiteral;
}

export function epochMilliseconds(nanoseconds: bigint): number {
  const remainder = nanoseconds % nanosecondsPerMillisecond;
  return Number(nanoseconds / nanosecondsPerMillisecond) - Number(remainder < 0n);
}

export function formatIsoInstant(nanoseconds: bigint): string {
  const date = new Date(epochMilliseconds(nanoseconds)).toISOString();
  const fraction = (
    ((nanoseconds % nanosecondsPerSecond) + nanosecondsPerSecond) %
    nanosecondsPerSecond
  )
    .toString()
    .padStart(9, '0')
    .replace(/0{1,6}$/, '');
  return date.replace(/\.\d{3}Z$/, '.' + fraction + 'Z');
}
