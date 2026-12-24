import type { ToolDefinition } from '../../core/registry/tool-definition';
import { detectCidr } from './cidr.detector';

export const cidr: ToolDefinition = {
  id: 'cidr',
  category: 'security',
  icon: 'settings',
  keywords: ['cidr', 'ip', 'ipv4', 'ipv6', 'subnet', 'network', 'vpc'],
  sensitive: true,
  accepts: ['text'],
  produces: ['text'],
  detect: detectCidr,
  loadComponent: () => import('./cidr.component').then((module) => module.Cidr),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
