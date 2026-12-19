import type { ToolDefinition } from '../../core/registry/tool-definition';
import { migratablePackage } from './engine/mappings';

function detectsLegacyInput(text: string): boolean {
  if (/<artifactId>\s*javax\.servlet-api\s*<\/artifactId>/.test(text)) return true;
  const imports = /^[ \t]*import[ \t]+(?:static[ \t]+)?(javax(?:\.[\w$]+)+)(?:\.\*)?[ \t]*;/gm;
  for (const entry of text.matchAll(imports)) {
    if (migratablePackage(entry[1])) return true;
  }
  return false;
}

export const jakarta: ToolDefinition = {
  id: 'jakarta',
  category: 'java',
  icon: 'data_object',
  keywords: ['javax', 'jakarta', 'java ee', 'maven', 'servlet', 'migration'],
  sensitive: true,
  accepts: ['text'],
  produces: ['text'],
  detect: (text) =>
    detectsLegacyInput(text)
      ? { toolId: 'jakarta', confidence: 0.94, reasonKey: 'jakarta.match' }
      : null,
  loadComponent: () => import('./jakarta.component').then((m) => m.Jakarta),
  loadTranslations: async (lang) => (await import('./i18n/' + lang + '.json')).default,
};
