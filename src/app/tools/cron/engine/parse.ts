export const dialects = ['unix', 'quartz', 'spring'] as const;
export type Dialect = (typeof dialects)[number];
export const fieldNames = ['second', 'minute', 'hour', 'dom', 'month', 'dow', 'year'] as const;
export type FieldName = (typeof fieldNames)[number];
export const weekdays = 'SUN MON TUE WED THU FRI SAT'.split(' ');
export const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
const macros = new Map(
  Object.entries({
    '@yearly': '0 0 0 1 1 *',
    '@annually': '0 0 0 1 1 *',
    '@monthly': '0 0 0 1 * *',
    '@weekly': '0 0 0 * * 0',
    '@daily': '0 0 0 * * *',
    '@midnight': '0 0 0 * * *',
    '@hourly': '0 0 * * * *',
  }),
);
export interface DayRule {
  kind: 'last' | 'lastWeekday' | 'nearest' | 'lastDow' | 'nthDow';
  value: number;
  ordinal?: number;
}
export type Term = DayRule | { kind: 'sequence'; start: string; end?: string; step?: number };
export interface Field {
  terms: Term[];
  name: FieldName;
  raw: string;
  position: number;
  values: number[];
  rules: DayRule[];
}
export interface Cron {
  dialect: Dialect;
  fields: Record<FieldName, Field>;
  macro?: string;
  dayMode: 'or' | 'and';
}
export class CronError extends Error {
  constructor(
    readonly code: 'fieldCount' | 'syntax' | 'range' | 'question' | 'tooLong',
    readonly position: number,
  ) {
    super(code);
  }
}
function limits(name: FieldName, dialect: Dialect): [number, number] {
  switch (name) {
    case 'year':
      return [1970, 2099];
    case 'dom':
      return [1, 31];
    case 'month':
      return [1, 12];
    case 'dow':
      return [dialect === 'quartz' ? 1 : 0, 7];
    case 'hour':
      return [0, 23];
    default:
      return [0, 59];
  }
}
function numberOf(token: string, field: Field, dialect: Dialect, position: number): number {
  const [min, max] = limits(field.name, dialect);
  let value: number;
  if (/^\d+$/.test(token)) value = Number(token);
  else if (field.name === 'month' && months.includes(token)) value = months.indexOf(token) + 1;
  else if (field.name === 'dow' && weekdays.includes(token)) {
    value = weekdays.indexOf(token);
    if (dialect === 'quartz') value++;
    else if (dialect === 'spring' && value === 0) value = 7;
  } else throw new CronError('syntax', position);
  if (value < min || value > max) throw new CronError('range', position);
  return value;
}
function weekday(value: number, dialect: Dialect) {
  return dialect === 'quartz' ? value - 1 : value % 7;
}
function dayRule(token: string, field: Field, dialect: Dialect, pos: number): DayRule | undefined {
  if (dialect === 'unix') return;
  if (field.name === 'dom') {
    const last = /^L(?:-(\d+))?(W)?$/.exec(token);
    if (last) {
      const offset = Number(last[1] ?? 0);
      if (offset > 30) throw new CronError('range', pos + 2);
      if (dialect === 'spring' && last[1] && (last[2] || !offset))
        throw new CronError('syntax', pos);
      return { kind: last[2] ? 'lastWeekday' : 'last', value: offset };
    }
    const nearest = /^(\d+)W$/.exec(token);
    if (nearest) return { kind: 'nearest', value: numberOf(nearest[1], field, dialect, pos) };
  }
  if (field.name === 'dow') {
    const relative = /^(\d+|[A-Z]{3})(?:L|#([1-5]))$/.exec(token);
    if (relative) {
      const value = weekday(numberOf(relative[1], field, dialect, pos), dialect);
      return {
        kind: relative[2] ? 'nthDow' : 'lastDow',
        value,
        ordinal: relative[2] ? Number(relative[2]) : undefined,
      };
    }
  }
  return;
}
function addTerm(
  field: Field,
  token: string,
  dialect: Dialect,
  pos: number,
  values: Set<number>,
): Term {
  if (dialect === 'quartz' && field.name === 'dow' && token === 'L') {
    values.add(6);
    return { kind: 'sequence', start: 'SAT' };
  }
  const rule = dayRule(token, field, dialect, pos);
  if (rule) {
    field.rules.push(rule);
    return rule;
  }
  const match = /^(\*|\?|\d+|[A-Z]{3})(?:-(\d+|[A-Z]{3}))?(?:\/(\d+))?$/.exec(token);
  if (!match) throw new CronError('syntax', pos);
  const [, start, end, interval] = match;
  const any = start === '*' || start === '?';
  if (
    start === '?' &&
    (dialect === 'unix' || !['dom', 'dow'].includes(field.name) || field.raw !== '?')
  )
    throw new CronError('question', pos);
  if (any && end) throw new CronError('syntax', pos);
  // Quartz reads a month or weekday name and ignores any increment after it.
  const increment = dialect === 'quartz' && /^[A-Z]/.test(start) ? undefined : interval;
  const [min, max] = limits(field.name, dialect);
  let first = any ? min : numberOf(start, field, dialect, pos);
  if (any && field.name === 'dow' && dialect === 'spring') first = 1;
  let last = end
    ? numberOf(end, field, dialect, pos + start.length + 1)
    : any || increment
      ? max
      : first;
  if (field.name === 'dow' && dialect === 'spring' && end && first === 7 && last !== 7) first = 0;
  const width = max - min + 1;
  if (last < first) {
    if (dialect !== 'quartz' || field.name === 'year') throw new CronError('range', pos);
    last += width;
  }
  const step = Number(increment ?? 1);
  if (
    !Number.isSafeInteger(step) ||
    step < 1 ||
    (dialect === 'quartz' && increment && step > max && field.name !== 'year')
  )
    throw new CronError('range', pos + token.indexOf('/') + 1);
  for (let i = first; i <= last; i += step) {
    const value = i > max ? i - width : i;
    values.add(field.name === 'dow' ? weekday(value, dialect) : value);
  }
  return { kind: 'sequence', start, end, step: increment ? step : undefined };
}
function parseField(raw: string, position: number, name: FieldName, dialect: Dialect): Field {
  const field: Field = { raw, position, name, terms: [], values: [], rules: [] };
  const values = new Set<number>();
  let pos = position;
  for (const token of raw.split(',')) {
    field.terms.push(addTerm(field, token, dialect, pos, values));
    pos += token.length + 1;
  }
  if (dialect === 'quartz' && name === 'dow' && field.rules.length && raw.includes(','))
    throw new CronError('syntax', position);
  field.values = [...values].sort((a, b) => a - b);
  return field;
}
export function parseCron(input: string, dialect: Dialect): Cron {
  if (input.length > 4096) throw new CronError('tooLong', 4096);
  const macro = input.trim().toLowerCase();
  const expansion = dialect === 'spring' ? macros.get(macro) : undefined;
  const tokens = [...(expansion ?? input).matchAll(/\S+/g)];
  const min = dialect === 'unix' ? 5 : 6;
  const max = dialect === 'quartz' ? 7 : min;
  if (tokens.length < min || tokens.length > max)
    throw new CronError('fieldCount', tokens[max]?.index ?? input.length);
  const fields = {} as Record<FieldName, Field>;
  for (const [i, name] of fieldNames.entries()) {
    const token = tokens[i - (dialect === 'unix' ? 1 : 0)];
    fields[name] = parseField(
      token?.[0].toUpperCase() ?? (name === 'second' ? '0' : '*'),
      token?.index ?? 0,
      name,
      dialect,
    );
  }
  const { dom, dow } = fields;
  if (dialect === 'quartz' && (dom.raw === '?') === (dow.raw === '?'))
    throw new CronError('question', dow.position);
  const restricted = !dom.raw.startsWith('*') && !dow.raw.startsWith('*');
  return {
    dialect,
    fields,
    macro: expansion ? macro : undefined,
    dayMode: dialect === 'unix' && restricted ? 'or' : 'and',
  };
}
