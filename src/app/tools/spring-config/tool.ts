import type { ToolDefinition } from '../../core/registry/tool-definition';

export function springFormat(text: string) {
  return /^(?:spring|server):(?:[ \t]*(?:#.*)?$|[ \t])/m.test(text) ? 'yaml' : 'properties';
}

export const springConfig: ToolDefinition = {
  id: 'spring-config',
  category: 'java',
  icon: 'data_object',
  sensitive: true,
  keywords: ['spring', 'configuration', 'properties', 'yaml', 'profiles'],
  accepts: ['text', 'properties', 'yaml'],
  produces: ['properties', 'yaml'],
  detect: (text) =>
    springFormat(text) === 'yaml' || (text.match(/^[\w-]+(?:\.[\w-]+)+[ \t]*=/gm)?.length ?? 0) >= 2
      ? { toolId: 'spring-config', confidence: 0.9, reasonKey: 'spring-config.match' }
      : null,
  loadComponent: () => import('./spring-config.component').then((m) => m.SpringConfig),
  loadTranslations: async (lang) => (await import('./i18n/' + lang + '.json')).default,
};
