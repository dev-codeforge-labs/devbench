import type { ToolDefinition } from '../../core/registry/tool-definition';
import { detectJwt } from './jwt.detector';

export const jwt: ToolDefinition = {
  id: 'jwt',
  category: 'everyday',
  icon: 'code',
  keywords: ['jwt', 'jws', 'jwe', 'jose', 'token', 'claims', 'signature', 'oidc'],
  sensitive: true,
  accepts: ['jwt', 'text'],
  produces: ['json'],
  detect: detectJwt,
  loadComponent: () => import('./jwt.component').then((module) => module.JwtInspector),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
