import type { ToolDefinition } from '../../core/registry/tool-definition';

export const jvmFlags: ToolDefinition = {
  id: 'jvm-flags',
  category: 'java',
  icon: 'settings',
  keywords: ['hotspot', 'heap', 'jvm', 'flags', 'gc'],
  sensitive: true,
  accepts: ['text'],
  produces: ['text'],
  loadComponent: () => import('./jvm-flags.component').then((module) => module.JvmFlags),
  loadTranslations: (lang) => {
    const translations = {
      en: () => import('./i18n/en.json'), es: () => import('./i18n/es.json'),
      fr: () => import('./i18n/fr.json'), de: () => import('./i18n/de.json'),
      it: () => import('./i18n/it.json'), pt: () => import('./i18n/pt.json'),
    };
    return translations[lang as keyof typeof translations]().then((module) => module.default);
  },
};
