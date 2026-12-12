import type { ToolDefinition } from '../../core/registry/tool-definition';

export const echo: ToolDefinition = {
  id: 'echo',
  category: 'everyday',
  icon: 'code',
  keywords: ['echo', 'repeat', 'text'],
  sensitive: false,
  accepts: ['text'],
  produces: ['text'],
  detect: (input) =>
    input.startsWith('echo:') ? { toolId: 'echo', confidence: 1, reasonKey: 'echo.prefix' } : null,
  loadComponent: () => import('./echo.component').then((module) => module.Echo),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
