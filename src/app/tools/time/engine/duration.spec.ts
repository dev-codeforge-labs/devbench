import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatHumanAmount, formatIsoAmount, formatJavaAmount, parseAmount } from './duration';

describe('duration and period conversion', () => {
  it('parses and formats PT1H30M, P1DT2H, PT0.5S, negative durations', () => {
    for (const [input, java, iso, human] of [
      ['PT1H30M', 'PT1H30M', 'PT1H30M', '1 hour 30 minutes'],
      ['P1DT2H', 'PT26H', 'P1DT2H', '1 day 2 hours'],
      ['PT0.5S', 'PT0.5S', 'PT0.5S', '0.5 seconds'],
      ['-PT1H30M0.5S', 'PT-1H-30M-0.5S', '-PT1H30M0.5S', '-1 hour -30 minutes -0.5 seconds'],
    ]) {
      const result = parseAmount(input);
      expect(formatJavaAmount(result)).toBe(java);
      expect(formatIsoAmount(result)).toBe(iso);
      expect(formatHumanAmount(result, 'en')).toBe(human);
      expect(parseAmount(human)).toEqual(result);
      expect(parseAmount(java)).toEqual(result);
    }
  });

  it('Java Duration.toString compatibility table', () => {
    const path = 'fixtures/time/java-time-amounts.tsv';
    const rows = readFileSync(path, 'utf8').trimEnd().split(/\r?\n/);
    const meta = JSON.parse(readFileSync(path + '.meta.json', 'utf8'));
    expect(meta.synthetic).toBe(false);
    expect(meta.toolVersion).toMatch(/^21\./);
    expect(rows.length).toBeGreaterThanOrEqual(26);
    for (const row of rows) {
      const [kind, input, expected] = row.split('\t');
      const mode = kind === 'period' ? 'period' : 'duration';
      const value = parseAmount(input, 'en', mode);
      expect(value.kind, input).toBe(kind);
      expect(formatJavaAmount(value), input).toBe(expected);
      expect(parseAmount(expected, 'en', mode), input).toEqual(value);
    }
  });

  it('keeps years and months as calendar units and supports localized human input', () => {
    const result = parseAmount('1 Jahr 2 Monate', 'de');
    expect(formatJavaAmount(result)).toBe('P1Y2M');
    expect(formatIsoAmount(result)).toBe('P1Y2M');
    expect(formatHumanAmount(result, 'de')).toBe('1 Jahr 2 Monate');
    const fractional = parseAmount('0,500000001 seconde', 'fr');
    expect(formatJavaAmount(fractional)).toBe('PT0.500000001S');
    expect(parseAmount(formatHumanAmount(fractional, 'fr'), 'fr')).toEqual(fractional);
    expect(formatIsoAmount(parseAmount('P1Y-2M'))).toBeNull();
    expect(formatJavaAmount(parseAmount('P3D', 'en', 'period'))).toBe('P3D');
    expect(formatJavaAmount(parseAmount('P3D'))).toBe('PT72H');
    expect(formatJavaAmount(parseAmount('P0.5D'))).toBe('PT12H');
  });

  it.each(['P', 'PT', 'P1DT', 'PT0.5H30M', 'PT1.0000000001S', '1 year 3 hours', '1 day trailing'])(
    'rejects malformed or mixed amounts (%s)',
    (input) => expect(() => parseAmount(input)).toThrow(RangeError),
  );
});
