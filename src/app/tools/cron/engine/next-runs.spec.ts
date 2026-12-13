import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCron } from './parse';
import { nextRuns } from './next-runs';

describe('nextRuns', () => {
  for (const [dialect, title] of [
    ['spring', 'Spring'],
    ['quartz', 'Quartz'],
  ] as const) {
    it('matches ' + title + ' CronExpression reference fixture', () => {
      const file = 'fixtures/cron/' + dialect + '.tsv';
      const meta = JSON.parse(readFileSync(file + '.meta.json', 'utf8'));
      expect(meta.synthetic).toBe(false);
      expect(meta.toolVersion).toMatch(/^\d+\.\d+\.\d+$/);
      const rows = readFileSync(file, 'utf8').trimEnd().split(/\r?\n/);
      expect(rows.length).toBeGreaterThanOrEqual(40);
      for (const row of rows) {
        const [expression, zone, from, ...expected] = row.split('\t');
        const result = nextRuns(parseCron(expression, dialect), new Date(from), zone, 5);
        expect(
          result.map((d) => d.getTime()),
          row,
        ).toEqual(expected.map((s) => Date.parse(s)));
      }
    });
  }
  it('unix dom/dow OR semantics', () => {
    const dates = nextRuns(
      parseCron('0 0 13 * 5', 'unix'),
      new Date('2024-06-07T00:00Z'),
      'UTC',
      3,
    );
    expect(dates.map((d) => d.getUTCDate())).toEqual([13, 14, 21]);
  });
  it('skips nonexistent DST times in Europe/Madrid', () => {
    const dates = nextRuns(
      parseCron('30 2 * * *', 'unix'),
      new Date('2024-03-29T02:00Z'),
      'Europe/Madrid',
      2,
    );
    expect(dates.map((d) => d.toISOString())).toEqual([
      '2024-03-30T01:30:00.000Z',
      '2024-04-01T00:30:00.000Z',
    ]);
  });
  it('finds the second copy of an earlier wall time when starting inside an overlap', () => {
    const dates = nextRuns(
      parseCron('0 30 2 * * *', 'spring'),
      new Date('2024-10-27T00:45Z'),
      'Europe/Madrid',
      1,
    );
    expect(dates[0].toISOString()).toBe('2024-10-27T01:30:00.000Z');
  });
  it('terminates on impossible dates and expired years', () => {
    expect(nextRuns(parseCron('0 0 31 FEB *', 'unix'), new Date(), 'UTC', 1)).toEqual([]);
    expect(
      nextRuns(parseCron('0 0 0 * * ? 2001', 'quartz'), new Date('2002-01-01'), 'UTC', 5),
    ).toEqual([]);
  });
});
