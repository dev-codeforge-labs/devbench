import { describe, expect, it } from 'vitest';
import { parseCron } from './parse';
import { convert } from './convert';
import { nextRuns } from './next-runs';

describe('convert', () => {
  it('unix to quartz and spring, flags unconvertible L in unix target', () => {
    const ast = parseCron('*/10 9-17 * JAN,MAR 1-5', 'unix');
    for (const target of ['spring', 'quartz'] as const) {
      const result = convert(ast, target);
      expect(result.issues).toEqual([]);
      const converted = parseCron(result.expression!, target);
      expect(converted.fields.dow.values).toEqual([1, 2, 3, 4, 5]);
      const start = new Date('2025-01-31T16:30Z');
      expect(nextRuns(converted, start, 'Europe/Madrid', 25)).toEqual(
        nextRuns(ast, start, 'Europe/Madrid', 25),
      );
    }
    expect(convert(parseCron('0 0 0 L * ?', 'quartz'), 'unix')).toEqual({
      issues: ['relativeLoss'],
    });
  });
  it('reports seconds, years and incompatible day constraints', () => {
    expect(convert(parseCron('5 0 1 * * ? 2030', 'quartz'), 'unix').issues).toEqual([
      'secondsLoss',
      'yearLoss',
    ]);
    expect(convert(parseCron('0 0 13 * 5', 'unix'), 'spring').issues).toEqual(['dayLoss']);
    expect(convert(parseCron('0 0 0 13 * FRI', 'spring'), 'quartz').issues).toEqual(['dayLoss']);
  });
  it('flags W when the dialects disagree on a Sunday at month end', () => {
    expect(convert(parseCron('0 0 0 31W * ?', 'quartz'), 'spring').issues).toEqual(['weekdayLoss']);
    expect(convert(parseCron('0 0 0 28W JUL *', 'spring'), 'quartz').issues).toEqual([]);
  });
  it('preserves nth weekdays and expands wrapping Quartz hour ranges', () => {
    const ast = parseCron('0 0 23-2 ? * 2#1', 'quartz');
    const result = parseCron(convert(ast, 'spring').expression!, 'spring');
    expect(result.fields.hour.values).toEqual([0, 1, 2, 23]);
    expect(result.fields.dow.rules).toEqual(ast.fields.dow.rules);
  });
  it('keeps every month when Quartz ignores an increment after a name', () => {
    const ast = parseCron('0 0 0 1 JAN-DEC/5 ?', 'quartz');
    expect(ast.fields.month.values).toHaveLength(12);
    const result = convert(ast, 'spring');
    expect(parseCron(result.expression!, 'spring').fields.month.values).toHaveLength(12);
  });
});
