import { globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function translationEntries(value, path = '') {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value);
    if (entries.length) {
      return entries.flatMap(([key, child]) =>
        translationEntries(child, path ? `${path}.${key}` : key),
      );
    }
  }
  return [[path, value]];
}

export function checkTranslationFiles(languages, cwd = process.cwd()) {
  const toolFolders = new Set(
    globSync(['src/app/tools/*/tool.ts', 'src/app/tools/*/i18n'], { cwd }).map(dirname),
  );
  const scopes = ['src/i18n', ...[...toolFolders].sort().map((folder) => join(folder, 'i18n'))];
  const keyErrors = [];
  const valueErrors = [];

  for (const scope of scopes) {
    const dictionaries = new Map();
    for (const language of languages) {
      const file = join(scope, `${language}.json`);
      try {
        const dictionary = JSON.parse(readFileSync(join(cwd, file), 'utf8'));
        const entries = translationEntries(dictionary);
        dictionaries.set(language, new Map(entries));
        for (const [key, value] of entries) {
          if (!key || typeof value !== 'string' || !value.trim()) {
            valueErrors.push(`${file}: ${key || '<root>'} must be a non-empty translation`);
          }
        }
      } catch (error) {
        keyErrors.push(`${file}: ${error.message}`);
      }
    }

    const english = dictionaries.get('en');
    if (!english) {
      continue;
    }
    for (const [language, entries] of dictionaries) {
      const file = join(scope, `${language}.json`);
      for (const key of english.keys()) {
        if (!entries.has(key)) {
          keyErrors.push(`${file}: missing key ${key}`);
        }
      }
      for (const key of entries.keys()) {
        if (!english.has(key)) {
          keyErrors.push(`${file}: extra key ${key}`);
        }
      }
    }
  }

  return { keyErrors, valueErrors };
}

if (
  import.meta.url?.startsWith('file:') &&
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { keyErrors, valueErrors } = checkTranslationFiles(
    ['en', 'es', 'fr', 'de', 'it', 'pt'],
    fileURLToPath(new URL('../', import.meta.url)),
  );
  const errors = [...keyErrors, ...valueErrors];
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Translation keys and values match in all six languages.');
  }
}
