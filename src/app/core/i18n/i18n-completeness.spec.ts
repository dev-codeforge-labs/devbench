import { expect, it } from 'vitest';
import { checkTranslationFiles } from '../../../../scripts/check-i18n.mjs';
import { languageNames } from './detect-language';

it('every language has exactly the keys of en', () => {
  const { keyErrors } = checkTranslationFiles(Object.keys(languageNames), process.cwd());
  expect(keyErrors).toEqual([]);
});

it('no empty translation values', () => {
  const { valueErrors } = checkTranslationFiles(Object.keys(languageNames), process.cwd());
  expect(valueErrors).toEqual([]);
});
