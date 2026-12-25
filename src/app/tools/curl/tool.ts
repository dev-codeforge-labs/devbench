import type { ToolDefinition } from '../../core/registry/tool-definition';

export const curl: ToolDefinition = {
  id: 'curl',
  category: 'security',
  icon: 'terminal',
  keywords: ['curl', 'fetch', 'http', 'httpclient', 'spring', 'restclient', 'resttemplate', 'webclient'],
  sensitive: true,
  accepts: ['curl', 'text'],
  produces: ['curl', 'text'],
  detect: (input) =>
    /^[\t ]*(?:curl(?:\.exe)?[\t ]+|(?:await[\t ]+)?fetch\([\t ]*["']https?:)/im.test(input)
      ? { toolId: 'curl', confidence: 0.99, reasonKey: 'curl.match' }
      : null,
  loadComponent: () => import('./curl.component').then((module) => module.CurlConverter),
  loadTranslations: (lang) => import('./i18n/' + lang + '.json').then((module) => module.default),
};
