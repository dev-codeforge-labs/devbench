import { JSON_SCHEMA, loadAll } from 'js-yaml';
import type { ConfigDocument } from './properties-parser';

export function parseYaml(text: string): ConfigDocument[] {
  return loadAll(text, { schema: JSON_SCHEMA, maxAliases: 100 }).map((root) => {
    if (root !== null && (typeof root !== 'object' || Array.isArray(root))) {
      throw new SyntaxError('Expected a configuration mapping');
    }
    const values = new Map<string, string>();
    const parents = new Set<object>();
    let visited = 0;
    function flatten(key: string, value: unknown, depth: number) {
      if (++visited > 100000 || depth > 100) throw new RangeError('Configuration too large');
      if (value === null || typeof value !== 'object') {
        values.set(key, String(value ?? ''));
        return;
      }
      if (parents.has(value)) throw new SyntaxError('Recursive YAML alias');
      parents.add(value);
      for (const [part, child] of Object.entries(value)) {
        const path = Array.isArray(value)
          ? key + '[' + part + ']'
          : depth
            ? key + '.' + part
            : part;
        flatten(path, child, depth + 1);
      }
      parents.delete(value);
    }
    if (root) flatten('', root, 0);
    return { values, duplicates: [] };
  });
}
