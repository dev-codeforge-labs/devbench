export const languageNames = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  pt: 'Português',
} as const;

export type Lang = keyof typeof languageNames;

export function isLanguage(value: string): value is Lang {
  return Object.hasOwn(languageNames, value);
}

export function detectLanguage(navigatorLanguages: readonly string[], stored: string | null): Lang {
  if (stored !== null && isLanguage(stored)) {
    return stored;
  }
  for (const locale of navigatorLanguages) {
    const primary = locale.split('-')[0].toLowerCase();
    if (isLanguage(primary)) {
      return primary;
    }
  }
  return 'en';
}
