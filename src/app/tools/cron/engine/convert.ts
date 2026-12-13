import {
  CronError,
  fieldNames,
  parseCron,
  weekdays,
  type Cron,
  type Dialect,
  type Field,
} from './parse';

function render(field: Field) {
  if (field.raw === '*' || field.raw === '?') return '*';
  const tokens = field.values.map((value) =>
    field.name === 'dow' ? weekdays[value] : String(value),
  );
  for (const rule of field.rules) {
    switch (rule.kind) {
      case 'nearest':
        tokens.push(rule.value + 'W');
        break;
      case 'last':
      case 'lastWeekday':
        tokens.push(
          'L' + (rule.value ? '-' + rule.value : '') + (rule.kind === 'lastWeekday' ? 'W' : ''),
        );
        break;
      case 'lastDow':
        tokens.push(weekdays[rule.value] + 'L');
        break;
      case 'nthDow':
        tokens.push(weekdays[rule.value] + '#' + rule.ordinal);
        break;
    }
  }
  return tokens.join(',');
}

export function convert(cron: Cron, target: Dialect): { expression?: string; issues: string[] } {
  const { second, year, dom, dow } = cron.fields;
  const names = fieldNames.filter(
    (name) =>
      !(target === 'unix' && name === 'second') &&
      !(name === 'year' && (target !== 'quartz' || year.raw === '*')),
  );
  if (target === cron.dialect)
    return { expression: cron.macro ?? names.map((n) => cron.fields[n].raw).join(' '), issues: [] };
  const issues: string[] = [];
  if (target === 'unix' && (second.values.length !== 1 || second.values[0] !== 0))
    issues.push('secondsLoss');
  if (target !== 'quartz' && year.raw !== '*') issues.push('yearLoss');
  // Spring and Quartz differ when nW names a Sunday at the end of a month.
  const monthEnds = cron.fields.month.values.flatMap((month) =>
    month === 2 ? [28, 29] : [new Date(Date.UTC(2024, month, 0)).getUTCDate()],
  );
  if (
    target !== 'unix' &&
    dom.rules.some((rule) => rule.kind === 'nearest' && monthEnds.includes(rule.value))
  )
    issues.push('weekdayLoss');
  let domText = render(dom),
    dowText = render(dow);
  const allDom = dom.values.length === 31,
    allDow = dow.values.length === 7;
  if (cron.dayMode === 'or' && (allDom || allDow)) {
    domText = dowText = '*';
  } else {
    if (allDom) domText = '*';
    if (allDow) dowText = '*';
    if (domText !== '*' && dowText !== '*' && (target !== 'spring' || cron.dayMode === 'or'))
      issues.push('dayLoss');
    if (target === 'unix' && (dom.rules.length || dow.rules.length)) issues.push('relativeLoss');
  }
  if (target === 'quartz') {
    if (dowText === '*') dowText = '?';
    else if (domText === '*') domText = '?';
  }
  if (issues.length) return { issues };
  const fields = names.map((name) => {
    if (name === 'dom') return domText;
    if (name === 'dow') return dowText;
    return cron.fields[name].raw;
  });
  // Overflowing Quartz ranges and dialect-specific steps need the expanded form.
  const expanded = names.map((name, i) =>
    ['dom', 'dow'].includes(name) ? fields[i] : render(cron.fields[name]),
  );
  for (const candidate of [fields, expanded]) {
    const expression = candidate.join(' ');
    try {
      const parsed = parseCron(expression, target);
      const same = names.every(
        (name) =>
          ['dom', 'dow'].includes(name) ||
          parsed.fields[name].values.join() === cron.fields[name].values.join(),
      );
      if (same) return { expression, issues };
    } catch (error) {
      if (!(error instanceof CronError)) throw error;
    }
  }
  return { issues: ['relativeLoss'] };
}
