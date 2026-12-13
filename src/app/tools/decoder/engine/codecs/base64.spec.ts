import { describe, expect, it } from 'vitest';
import { base64 } from './base64';
describe('base64', () => {
  it('decodes standard and url-safe, with and without padding', () => {
    const bytes = Uint8Array.of(251, 255);
    const standard = btoa(String.fromCharCode(...bytes));
    const safe = standard.replaceAll('+', '-').replaceAll('/', '_');
    for (const input of [standard, safe, standard.slice(0, -1), safe.slice(0, -1)]) {
      expect(base64.decode(input)).toEqual(bytes);
    }
    for (const invalid of ['ab===', 'a', 'ab=c', 'ab!', 'ab=', '+_=='])
      expect(() => base64.decode(invalid)).toThrow();
  });
  it('does not claim plain english words', () => {
    for (const word of ['Hello', 'test', 'ordinary words'])
      expect(base64.detect(word)).toBeLessThan(0.3);
  });
});
