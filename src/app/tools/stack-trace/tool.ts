import type { ToolDefinition } from '../../core/registry/tool-definition';
import { detectStackTrace } from './stack-trace.detector';

export const stackTrace: ToolDefinition = {
  id: 'stack-trace',
  category: 'java',
  icon: 'data_object',
  keywords: ['java', 'exception', 'stack trace', 'cause', 'suppressed', 'log'],
  sensitive: true,
  accepts: ['stack-trace', 'text'],
  produces: [],
  detect: detectStackTrace,
  loadComponent: () =>
    import('./stack-trace.component').then((module) => module.StackTraceAnalyzer),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
