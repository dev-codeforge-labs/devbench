import type { Detection, ToolDefinition } from '../../core/registry/tool-definition';

export function detectJsonYaml(text: string): Detection | null {
  const source = text.trim();
  if (source.startsWith('{') || source.startsWith('[')) {
    try {
      JSON.parse(source);
      return { toolId: 'json-yaml', confidence: 0.95, reasonKey: 'json-yaml.matchJson' };
    } catch {
      // Flow YAML may also start with an opening brace or bracket.
    }
  }
  if (/^[ \t]*(?:-[ \t]+)?[\w.-]+:[ \t]+[^ \t\r\n#]/m.test(source)) {
    return { toolId: 'json-yaml', confidence: 0.6, reasonKey: 'json-yaml.matchYaml' };
  }
  return null;
}

export const jsonYaml: ToolDefinition = {
  id: 'json-yaml',
  category: 'everyday',
  icon: 'code',
  keywords: ['json', 'yaml', 'yml', 'jsonpath', 'format', 'minify', 'validate', 'convert'],
  sensitive: false,
  accepts: ['json', 'yaml', 'text'],
  produces: ['json', 'yaml'],
  detect: detectJsonYaml,
  loadComponent: () => import('./json-yaml.component').then((module) => module.JsonYaml),
  loadTranslations: (lang) => import(`./i18n/${lang}.json`).then((module) => module.default),
};
