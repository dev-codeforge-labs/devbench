import type { ToolDefinition } from '../../core/registry/tool-definition';
import { detectDecoder } from './decoder.detector';
export const decoder: ToolDefinition = {
  id: 'decoder',
  category: 'everyday',
  icon: 'code',
  keywords: ['decode', 'base64', 'hex', 'gzip', 'text', 'file'],
  sensitive: false,
  accepts: ['text', 'binary', 'json', 'jwt', 'pem'],
  produces: ['text', 'binary', 'json'],
  detect: detectDecoder,
  loadComponent: () => import('./decoder.component').then((module) => module.Decoder),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
