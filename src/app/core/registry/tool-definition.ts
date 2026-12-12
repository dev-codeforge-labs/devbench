import type { Type } from '@angular/core';
import type { Lang } from '../i18n/detect-language';

export type { Lang } from '../i18n/detect-language';

export const categories = ['everyday', 'java', 'security', 'data'] as const;
export type ToolCategory = (typeof categories)[number];

export const payloadKinds = [
  'text',
  'json',
  'yaml',
  'jwt',
  'pem',
  'thread-dump',
  'stack-trace',
  'dependency-tree',
  'gc-log',
  'properties',
  'sql',
  'curl',
  'binary',
] as const;
export type PayloadKind = (typeof payloadKinds)[number];

export interface Detection {
  toolId: string;
  confidence: number;
  reasonKey: string;
}

export interface ToolDefinition {
  id: string;
  category: ToolCategory;
  icon: string;
  keywords: string[];
  sensitive: boolean;
  accepts: PayloadKind[];
  produces: PayloadKind[];
  detect?: (input: string) => Detection | null;
  loadComponent: () => Promise<Type<unknown>>;
  loadTranslations: (lang: Lang) => Promise<Record<string, unknown>>;
}
