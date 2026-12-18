import type { ToolDefinition } from '../../core/registry/tool-definition';
import { detectThreadDump } from './thread-dump.detector';

export const threadDump: ToolDefinition = {
  id: 'thread-dump',
  category: 'java',
  icon: 'data_object',
  keywords: ['java', 'threads', 'jstack', 'jcmd', 'deadlock', 'virtual threads', 'locks'],
  sensitive: true,
  accepts: ['thread-dump', 'text', 'json'],
  produces: [],
  detect: detectThreadDump,
  loadComponent: () =>
    import('./thread-dump.component').then((module) => module.ThreadDumpAnalyzer),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
