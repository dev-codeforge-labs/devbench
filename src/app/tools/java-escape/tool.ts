import type { Lang } from '../../core/i18n/detect-language';
import type { ToolDefinition } from '../../core/registry/tool-definition';
async function loadTranslations(lang: Lang): Promise<Record<string, unknown>> {
  switch (lang) {
    case 'en': return (await import('./i18n/en.json')).default;
    case 'es': return (await import('./i18n/es.json')).default;
    case 'fr': return (await import('./i18n/fr.json')).default;
    case 'de': return (await import('./i18n/de.json')).default;
    case 'it': return (await import('./i18n/it.json')).default;
    case 'pt': return (await import('./i18n/pt.json')).default;
  }
}
export const javaEscape: ToolDefinition = {
  id: 'java-escape', category: 'everyday', icon: 'data_object', keywords: ['java','string','escape','literal','text block','properties','unicode'], sensitive: false, accepts: ['text','properties'], produces: ['text'],
  detect: (text) => /^(?:\\u[\da-fA-F]{4}){2,}$/.test(text.trim()) ? { toolId: 'java-escape', confidence: 0.8, reasonKey: 'javaEscape.match' } : null,
  loadComponent: () => import('./java-escape.component').then((m) => m.JavaEscape), loadTranslations,
};
