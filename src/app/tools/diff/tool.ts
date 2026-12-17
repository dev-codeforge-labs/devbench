import type { ToolDefinition } from '../../core/registry/tool-definition';

export const diff: ToolDefinition = {
  id: 'diff',
  category: 'everyday',
  icon: 'difference',
  keywords: ['diff', 'compare', 'text', 'json', 'yaml', 'patch'],
  sensitive: false,
  accepts: ['text', 'json', 'yaml'],
  produces: ['text'],
  loadComponent: () => import('./diff.component').then((module) => module.Diff),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
