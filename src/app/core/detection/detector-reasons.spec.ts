import { globSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../../tools/java-escape/i18n/en.json';
import { javaEscape } from '../../tools/java-escape/tool';

describe('paste detector reasons', () => {
  it('every reason key names its tool scope and an existing translation', () => {
    const files = globSync('src/app/tools/*/{tool,*.detector}.ts');
    let checked = 0;
    for (const file of files) {
      const folder = dirname(file);
      const id = folder.split(/[\\/]/).at(-1)!;
      const translations = JSON.parse(readFileSync(`${folder}/i18n/en.json`, 'utf8')) as Record<
        string,
        unknown
      >;
      const source = readFileSync(file, 'utf8');
      for (const [, key, composed] of source.matchAll(/reasonKey:\s*'([^']+)'(\s*\+)?/g)) {
        expect(key.startsWith(`${id}.`), `${file}: ${key}`).toBe(true);
        checked++;
        // The decoder appends the codec name at run time, so only its prefix is fixed.
        if (composed) continue;
        expect(translations[key.slice(id.length + 1)], `${file}: ${key}`).toEqual(
          expect.any(String),
        );
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('explains a Java Unicode escape suggestion', () => {
    const detection = javaEscape.detect!('\\u0048\\u0069');
    expect(detection?.reasonKey).toBe('java-escape.match');
    expect(en.match).toBe('Looks like Java Unicode escapes');
  });
});
