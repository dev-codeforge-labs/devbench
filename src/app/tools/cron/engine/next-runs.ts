import { canonicalTimeZone, offsetReader } from '../../../shared/time/zoned';
import type { Cron, DayRule, Dialect } from './parse';

const dayMs = 86_400_000;

function matchesRelative(
  rule: DayRule,
  day: number,
  weekday: number,
  length: number,
  dialect: Dialect,
) {
  switch (rule.kind) {
    case 'last':
      return day === length - rule.value;
    case 'lastDow':
      return weekday === rule.value && day + 7 > length;
    case 'nthDow':
      return weekday === rule.value && Math.ceil(day / 7) === rule.ordinal;
    default: {
      const target = rule.kind === 'nearest' ? rule.value : length - rule.value;
      if (target < 1 || target > length) return false;
      const targetDow = (((weekday + target - day) % 7) + 7) % 7;
      let nearest = target;
      if (targetDow === 6) nearest += target === 1 ? 2 : -1;
      if (targetDow === 0) {
        const keepInMonth = dialect === 'quartz' || rule.kind === 'lastWeekday';
        nearest += target === length && keepInMonth ? -2 : 1;
      }
      return day === nearest;
    }
  }
}

function matchesDay(cron: Cron, date: Date, length: number) {
  const day = date.getUTCDate(),
    weekday = date.getUTCDay();
  const match = (rule: DayRule) => matchesRelative(rule, day, weekday, length, cron.dialect);
  const { dom, dow } = cron.fields;
  const byDate = dom.values.includes(day) || dom.rules.some(match);
  const byWeek = dow.values.includes(weekday) || dow.rules.some(match);
  return cron.dayMode === 'or' ? byDate || byWeek : byDate && byWeek;
}

// Split a local date into constant-offset windows, ordered by instant.
// Windows overlap on the wall clock in autumn and leave a gap in spring.
function windows(day: number, offsetAt: (ms: number) => number, quartz: boolean) {
  const early = offsetAt(day - dayMs),
    late = offsetAt(day + 2 * dayMs);
  if (early === late) return [{ start: day, end: day + dayMs, offset: early }];
  let lo = (day - dayMs) / 1000,
    hi = (day + 2 * dayMs) / 1000;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (offsetAt(mid * 1000) === early) lo = mid;
    else hi = mid;
  }
  const transition = hi * 1000;
  return [
    {
      start: day,
      end: Math.min(day + dayMs, transition + (quartz ? Math.min(early, late) : early)),
      offset: early,
    },
    { start: Math.max(day, transition + late), end: day + dayMs, offset: late },
  ];
}

export function nextRuns(cron: Cron, from: Date, zone: string, n: number): Date[] {
  if (!Number.isFinite(from.getTime()) || !Number.isSafeInteger(n) || n < 0)
    throw new RangeError('Invalid cron search');
  const canonical = canonicalTimeZone(zone);
  const offsetAt = canonical === 'UTC' ? () => 0 : offsetReader(canonical);
  const after = (Math.floor(from.getTime() / 1000) + 1) * 1000;
  const start = after + offsetAt(after);
  const date = new Date(Math.floor(start / dayMs) * dayMs);
  const { year, month, hour, minute, second } = cron.fields;
  const runs: Date[] = [];
  // A Gregorian calendar repeats after 400 years. Restart the horizon on a match.
  let horizon = date.getUTCFullYear() + 400;
  const quartz = cron.dialect === 'quartz';
  while (runs.length < n && date.getUTCFullYear() <= horizon) {
    const y = date.getUTCFullYear(),
      m = date.getUTCMonth() + 1;
    if (quartz && !year.values.includes(y)) {
      const next = year.values.find((value) => value > y);
      if (next === undefined) break;
      date.setUTCFullYear(next, 0, 1);
      continue;
    }
    if (!month.values.includes(m)) {
      date.setUTCMonth(m, 1);
      continue;
    }
    const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (matchesDay(cron, date, length)) {
      const day = date.getTime();
      for (const window of windows(day, offsetAt, quartz)) {
        const lower = Math.max(window.start, after + window.offset);
        if (lower >= window.end) continue;
        for (const h of hour.values) {
          const hourStart = day + h * 3_600_000;
          if (hourStart + 3_600_000 <= lower || hourStart >= window.end) continue;
          for (const m of minute.values) {
            const minuteStart = hourStart + m * 60_000;
            if (minuteStart + 60_000 <= lower || minuteStart >= window.end) continue;
            for (const s of second.values) {
              const wall = minuteStart + s * 1000;
              if (wall < lower || wall >= window.end) continue;
              runs.push(new Date(wall - window.offset));
              if (runs.length === n) return runs;
              horizon = y + 400;
            }
          }
        }
      }
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return runs;
}
