import { describe, expect, it } from 'vitest';
import { cron } from '../tool';
import { explain } from './explain';
import { parseCron, type Dialect } from './parse';

describe('explain', () => {
  it('explanations exist for every dialect feature in all six languages', async () => {
    const expressions: [Dialect, string][] = [
      ['spring', '@weekly'],
      ['spring', '0 0 0 * JUL *'],
      ['spring', '0 0 12 13 * FRI'],
      ['unix', '*/3 4-9/2 4,5 JAN-MAR 5'],
      ['quartz', '0/5 0 0 ? * 3#2 2029'],
      ['quartz', '0 0 6 L-2W * ?'],
      ['spring', '0 0 0 L,L-3,LW,1W * *'],
      ['spring', '0 0 12 ? * THUL'],
    ];
    for (const locale of ['en', 'es', 'fr', 'de', 'it', 'pt'] as const) {
      const dict = await cron.loadTranslations(locale);
      const keys = new Set<string>();
      for (const [dialect, exp] of expressions) {
        const { summary, fields } = explain(parseCron(exp, dialect), locale);
        for (const { key, params } of [...summary, ...fields.flatMap((f) => f.terms)]) {
          keys.add(key);
          expect(dict[key]).toBeTypeOf('string');
          const rendered = (dict[key] as string).replace(/\{\{(\w+)\}\}/g, (_, k: string) =>
            String(params[k]),
          );
          expect(rendered).not.toContain('undefined');
          expect(rendered.length).toBeGreaterThan(0);
        }
        for (const f of fields) expect(dict[f.name]).toBeTruthy();
      }
      expect([...keys].sort()).toEqual(
        'macro any value and or step between rangeStep fromStep unspecified last lastOffset lastWeekday lastOffsetWeekday nearest nthDow lastDow'
          .split(' ')
          .sort(),
      );
      const monday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
        new Date('2024-01-01'),
      );
      expect(
        explain(parseCron('0 0 12 * * MON', 'spring'), locale).fields.at(-1)?.terms[0].params[
          'value'
        ],
      ).toBe(monday);
    }
  });
});
