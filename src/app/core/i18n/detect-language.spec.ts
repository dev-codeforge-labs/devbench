import { expect, it } from 'vitest';
import { detectLanguage } from './detect-language';

it('picks first supported primary subtag', () => {
  expect(detectLanguage(['pt-BR', 'en'], null)).toBe('pt');
  expect(detectLanguage(['zh-CN', 'de-AT'], null)).toBe('de');
  expect(detectLanguage(['FR-ca'], 'constructor')).toBe('fr');
});

it('falls back to en', () => {
  expect(detectLanguage(['zh', 'ja'], null)).toBe('en');
  expect(detectLanguage([], null)).toBe('en');
});

it('stored choice wins over the browser', () => {
  expect(detectLanguage(['es-ES', 'en'], 'it')).toBe('it');
});
