import type { Lang } from '../../core/i18n/detect-language';
import type { ToolDefinition } from '../../core/registry/tool-definition';
import { detectUuid } from './uuid.detector';
async function loadTranslations(lang: Lang): Promise<Record<string, unknown>> {
  switch (lang) {
    case 'en':
      return (await import('./i18n/en.json')).default;
    case 'es':
      return (await import('./i18n/es.json')).default;
    case 'fr':
      return (await import('./i18n/fr.json')).default;
    case 'de':
      return (await import('./i18n/de.json')).default;
    case 'it':
      return (await import('./i18n/it.json')).default;
    case 'pt':
      return (await import('./i18n/pt.json')).default;
  }
}
export const uuid: ToolDefinition = {
  id: 'uuid',
  category: 'everyday',
  icon: 'fingerprint',
  keywords: ['uuid', 'ulid'],
  sensitive: false,
  accepts: ['text'],
  produces: ['text'],
  detect: detectUuid,
  loadComponent: () => import('./uuid.component').then((m) => m.Uuid),
  loadTranslations,
};
