import type { ToolDefinition } from '../../core/registry/tool-definition';

export const hibernateLog: ToolDefinition = {
  id: 'hibernate-log',
  category: 'java',
  icon: 'data_object',
  keywords: ['hibernate', 'sql', 'jdbc', 'p6spy', 'datasource-proxy', 'n+1'],
  sensitive: true,
  accepts: ['text'],
  produces: ['sql'],
  detect: (input) =>
    /(?:\b(?:org|o)\.hibernate\.SQL\b|\bbinding parameter\s*[[(]|\bp6spy\b|\bQuery:\s*\[|\|(?:statement|batch)\|connection \d+\|)/i.test(
      input,
    )
      ? { toolId: 'hibernate-log', confidence: 0.95, reasonKey: 'hibernate-log.match' }
      : null,
  loadComponent: () => import('./hibernate-log.component').then((module) => module.HibernateLog),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
