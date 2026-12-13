import { describe, expect, it } from 'vitest';
import { fuzzyScore } from './fuzzy';

describe('fuzzyScore', () => {
  it('scores consecutive and word-start matches higher', () => {
    expect(fuzzyScore('abc', 'abc')).toBeGreaterThan(fuzzyScore('abc', 'axbxc'));
    expect(fuzzyScore('ab', 'alpha beta')).toBeGreaterThan(fuzzyScore('ab', 'zazb'));
    expect(fuzzyScore('xyz', 'alpha beta')).toBe(0);
  });

  it('is accent insensitive', () => {
    expect(fuzzyScore('conversion', 'Conversi\u00f3n')).toBe(
      fuzzyScore('conversion', 'Conversion'),
    );
  });
});
