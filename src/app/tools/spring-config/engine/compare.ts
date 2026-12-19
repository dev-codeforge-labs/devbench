import { scanSecrets } from '../../../core/secrets/scan';
import { bindingId, kebabKey } from './relaxed-binding';

export function masked(values: ReadonlyMap<string, string>): Map<string, string> {
  return new Map(
    [...values].map(([key, value]) => {
      const assignment = JSON.stringify({ [key]: value });
      const sensitive = scanSecrets(assignment).length || scanSecrets(value).length;
      return [key, sensitive ? '[REDACTED]' : value];
    }),
  );
}

export function compare(columns: Map<string, string>[]) {
  const names = new Map<string, string>();
  const indexed = columns.map(
    (column) =>
      new Map(
        [...column].map(([key, value]) => {
          const id = bindingId(key),
            name = kebabKey(key);
          if (!names.has(id) || name.includes('-')) names.set(id, name);
          return [id, value];
        }),
      ),
  );
  return [...names]
    .map(([id, key]) => {
      const cells = indexed.map((col) => col.get(id));
      const status = cells.includes(undefined)
        ? 'missing'
        : new Set(cells).size > 1
          ? 'different'
          : 'same';
      return { key, cells, status };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}
