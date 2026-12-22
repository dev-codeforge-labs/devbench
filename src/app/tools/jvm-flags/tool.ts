import type { ToolDefinition } from '../../core/registry/tool-definition';

export const jvmFlags: ToolDefinition = {
  id: 'jvm-flags',
  category: 'java',
  icon: 'settings',
  keywords: ['hotspot', 'heap', 'jvm', 'flags', 'gc'],
  sensitive: true,
  accepts: ['text'],
  produces: [],
  loadComponent: () => import('./jvm-flags.component').then((module) => module.JvmFlags),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
