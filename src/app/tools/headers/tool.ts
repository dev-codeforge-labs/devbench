import type { ToolDefinition } from '../../core/registry/tool-definition';
import { detectHeaders } from './headers.detector';

export const headers: ToolDefinition = {
  id: 'headers',
  category: 'security',
  icon: 'lock',
  keywords: ['http', 'headers', 'response', 'csp', 'cors', 'cookies', 'hsts', 'permissions'],
  sensitive: true,
  accepts: ['text'],
  produces: [],
  detect: detectHeaders,
  loadComponent: () => import('./headers.component').then((module) => module.Headers),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
