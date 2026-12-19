import type { ToolDefinition } from '../../core/registry/tool-definition';

export const secrets: ToolDefinition = {
  id: 'secrets',
  category: 'security',
  icon: 'lock',
  keywords: ['secrets', 'credentials', 'password', 'token', 'redact', 'mask'],
  sensitive: true,
  accepts: ['text', 'properties', 'yaml', 'json', 'pem', 'jwt'],
  produces: ['text'],
  loadComponent: () => import('./secrets.component').then((module) => module.Secrets),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
