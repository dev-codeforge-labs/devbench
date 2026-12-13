import type { ToolDefinition } from '../../core/registry/tool-definition';

export const hash: ToolDefinition = {
  id: 'hash',
  category: 'everyday',
  icon: 'code',
  keywords: ['hash', 'checksum', 'md5', 'sha', 'sha256', 'sha512', 'crc32', 'hmac', 'digest'],
  sensitive: true,
  accepts: ['text', 'binary'],
  produces: ['text'],
  loadComponent: () => import('./hash.component').then((module) => module.Hash),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
