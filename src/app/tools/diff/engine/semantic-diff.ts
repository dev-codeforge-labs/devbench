import { parseAny } from '../../json-yaml/engine/parse-any';

export type SemanticChange =
  | { kind: 'added'; path: string; after: unknown }
  | { kind: 'removed'; path: string; before: unknown }
  | { kind: 'changed'; path: string; before: unknown; after: unknown };

export type SemanticResult =
  { kind: 'semantic'; changes: SemanticChange[] } | { kind: 'invalid'; side: 'left' | 'right' };

type RecordValue = Record<string, unknown>;
type ItemKey = string | number | boolean;

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function keyItems(array: unknown[], key: string): Map<ItemKey, unknown> | undefined {
  const items = new Map<ItemKey, unknown>();
  for (const item of array) {
    if (!isRecord(item) || !Object.hasOwn(item, key)) return;
    const value = item[key];
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean')
      return;
    if (typeof value === 'number' && !Number.isFinite(value)) return;
    if (items.has(value)) return;
    items.set(value, item);
  }
  return items;
}

export function semanticDiff(before: string, after: string, key = ''): SemanticResult {
  let left: unknown;
  let right: unknown;
  try {
    left = parseAny(before).value;
  } catch {
    return { kind: 'invalid', side: 'left' };
  }
  try {
    right = parseAny(after).value;
  } catch {
    return { kind: 'invalid', side: 'right' };
  }

  const changes: SemanticChange[] = [];
  function compare(oldValue: unknown, newValue: unknown, path: string) {
    if (oldValue === newValue || Object.is(oldValue, newValue)) return;
    if (Array.isArray(oldValue) && Array.isArray(newValue)) {
      const oldItems = key && keyItems(oldValue, key);
      const newItems = key && keyItems(newValue, key);
      if (oldItems && newItems) {
        const selector = (id: ItemKey) =>
          path + '[' + JSON.stringify(key) + '=' + JSON.stringify(id) + ']';
        for (const [id, item] of oldItems) {
          if (newItems.has(id)) compare(item, newItems.get(id), selector(id));
          else changes.push({ kind: 'removed', path: selector(id), before: item });
        }
        for (const [id, item] of newItems) {
          if (!oldItems.has(id)) changes.push({ kind: 'added', path: selector(id), after: item });
        }
      } else {
        for (let index = 0; index < Math.max(oldValue.length, newValue.length); index++) {
          const child = path + '[' + index + ']';
          if (index >= oldValue.length)
            changes.push({ kind: 'added', path: child, after: newValue[index] });
          else if (index >= newValue.length)
            changes.push({ kind: 'removed', path: child, before: oldValue[index] });
          else compare(oldValue[index], newValue[index], child);
        }
      }
    } else if (isRecord(oldValue) && isRecord(newValue)) {
      for (const name of Object.keys(oldValue).sort()) {
        const child = path + '[' + JSON.stringify(name) + ']';
        if (Object.hasOwn(newValue, name)) compare(oldValue[name], newValue[name], child);
        else changes.push({ kind: 'removed', path: child, before: oldValue[name] });
      }
      for (const name of Object.keys(newValue).sort()) {
        if (!Object.hasOwn(oldValue, name)) {
          changes.push({
            kind: 'added',
            path: path + '[' + JSON.stringify(name) + ']',
            after: newValue[name],
          });
        }
      }
    } else {
      changes.push({ kind: 'changed', path, before: oldValue, after: newValue });
    }
  }
  compare(left, right, '$');
  return { kind: 'semantic', changes };
}
