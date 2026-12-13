import type { ToolDefinition } from '../../core/registry/tool-definition';

export const cron: ToolDefinition = {
  id: 'cron',
  category: 'everyday',
  icon: 'schedule',
  keywords: ['cron', 'crontab', 'schedule', 'quartz', 'spring'],
  sensitive: false,
  accepts: ['text'],
  produces: ['text'],
  detect: (text) => {
    if (text.length > 4096) return null;
    const value = text.trim();
    const tokens = value.split(/\s+/);
    const macro = /^@(yearly|annually|monthly|weekly|daily|midnight|hourly)$/i.test(value);
    const field =
      /^(?:[\d*?,/#LW-]|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|SUN|MON|TUE|WED|THU|FRI|SAT)+$/i;
    return macro || (tokens.length >= 5 && tokens.length <= 7 && tokens.every((t) => field.test(t)))
      ? { toolId: 'cron', confidence: 0.96, reasonKey: 'cron.match' }
      : null;
  },
  loadComponent: () => import('./cron.component').then((module) => module.CronTool),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
