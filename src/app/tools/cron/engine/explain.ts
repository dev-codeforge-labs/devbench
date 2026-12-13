import { fieldNames, months, weekdays, type Cron, type Field, type Term } from './parse';

export interface Phrase {
  key: string;
  params: Record<string, string | number>;
}
function phrase(key: string, params: Phrase['params'] = {}): Phrase {
  return { key, params };
}

function describeTerm(term: Term, field: Field, cron: Cron, locale: string): Phrase {
  function label(value: string) {
    if (field.name === 'dow') {
      const day = weekdays.includes(value)
        ? weekdays.indexOf(value)
        : (Number(value) - (cron.dialect === 'quartz' ? 1 : 0)) % 7;
      return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
        Date.UTC(2023, 0, 1 + day),
      );
    }
    if (field.name === 'month') {
      const m = months.includes(value) ? months.indexOf(value) : Number(value) - 1;
      return new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
        Date.UTC(2024, m, 1),
      );
    }
    return value;
  }
  switch (term.kind) {
    case 'last':
      return term.value ? phrase('lastOffset', { n: term.value }) : phrase('last');
    case 'lastWeekday':
      return term.value ? phrase('lastOffsetWeekday', { n: term.value }) : phrase('lastWeekday');
    case 'nearest':
      return phrase('nearest', { n: term.value });
    case 'lastDow':
      return phrase('lastDow', { day: label(weekdays[term.value]) });
    case 'nthDow':
      return phrase('nthDow', { day: label(weekdays[term.value]), n: term.ordinal! });
  }
  const { start: first, end: last, step } = term;
  if (first === '?') return phrase('unspecified');
  if (first === '*') return step ? phrase('step', { n: step }) : phrase('any');
  if (last)
    return phrase(step ? 'rangeStep' : 'between', {
      first: label(first),
      last: label(last),
      n: step ?? 1,
    });
  if (step) return phrase('fromStep', { first: label(first), n: step });
  return phrase('value', { value: label(first) });
}

export function explain(cron: Cron, locale: string) {
  const fields = fieldNames.filter(
    (name) =>
      !(name === 'second' && cron.dialect === 'unix') &&
      !(name === 'year' && cron.fields.year.raw === '*'),
  );
  const summary: Phrase[] = [];
  if (cron.macro) summary.push(phrase('macro', { macro: cron.macro }));
  if (!['*', '?'].includes(cron.fields.dom.raw) && !['*', '?'].includes(cron.fields.dow.raw))
    summary.push(phrase(cron.dayMode));
  return {
    summary,
    fields: fields.map((name) => ({
      name,
      terms: cron.fields[name].terms.map((term) =>
        describeTerm(term, cron.fields[name], cron, locale),
      ),
    })),
  };
}
