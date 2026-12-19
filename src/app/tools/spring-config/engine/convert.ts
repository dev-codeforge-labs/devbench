import { dump, JSON_SCHEMA } from 'js-yaml';
import { escapeProperties } from '../../java-escape/engine/java-escape';

export function toProperties(values: ReadonlyMap<string, string>): string {
  return Array.from(values, ([key, value]) => {
    const name = escapeProperties(key)
      .replace(/^\\ /, ' ')
      .replaceAll(' ', '\\ ')
      .replaceAll('\f', '\\f');
    return name + '=' + escapeProperties(value).replaceAll('\f', '\\f');
  }).join('\n');
}

interface Node {
  children: Map<string, Node>;
  value?: string;
}
export function toYaml(values: ReadonlyMap<string, string>): string {
  const root: Node = { children: new Map() };
  let ambiguous = false;
  for (const [key, value] of values) {
    const parts = key.match(/[^.[\]]+|\[(?:0|[1-9]\d*)\]/g) ?? [];
    if (!parts.length || parts.join('.').replace(/\.\[/g, '[') !== key || parts.length > 100) {
      ambiguous = true;
      break;
    }
    let node = root;
    for (const part of parts) {
      let child = node.children.get(part);
      if (!child) node.children.set(part, (child = { children: new Map() }));
      node = child;
    }
    node.value = value;
  }
  function materialize(node: Node): unknown {
    if (node.value !== undefined) {
      if (node.children.size) ambiguous = true;
      return node.value;
    }
    if ([...node.children.keys()].some((part) => part.startsWith('['))) {
      const list = [];
      for (let i = 0; i < node.children.size; i++) {
        const child = node.children.get('[' + i + ']');
        if (!child || node === root) {
          ambiguous = true;
          break;
        }
        list.push(materialize(child));
      }
      return list;
    }
    return Object.fromEntries([...node.children].map(([key, child]) => [key, materialize(child)]));
  }
  const tree = materialize(root);
  // Dotted YAML keys preserve sparse indices and scalar/branch collisions losslessly.
  return dump(ambiguous ? Object.fromEntries(values) : tree, { schema: JSON_SCHEMA });
}
