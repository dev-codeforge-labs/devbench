type Selector =
  | { kind: 'key' | 'recursive'; key: string }
  | { kind: 'index'; index: number }
  | { kind: 'wildcard' }
  | { kind: 'filter'; key: string; value: string };

export class JsonPathError extends SyntaxError {
  constructor(readonly column: number) {
    super('Unsupported or invalid JSONPath');
  }
}

const identifier = String.raw`[\p{ID_Start}_$][\p{ID_Continue}$-]*`;
const quoted = String.raw`'(?:[^'\\\r\n]|\\.)*'`;
const selector = new RegExp(
  String.raw`(?<dot>\.\.?)(?<key>${identifier})|\[\s*(?:(?<name>${quoted})|(?<index>0|[1-9]\d*)|(?<wildcard>\*)|\?\(\s*@\.(?<field>${identifier})\s*==\s*(?<value>${quoted})\s*\))\s*\]`,
  'uy',
);

function unquote(token: string, column: number): string {
  try {
    // Translate single-quoted strings to JSON strings while preserving JSON escapes.
    return JSON.parse(
      '"' +
        token
          .slice(1, -1)
          .replace(/\\.|"/g, (char) => (char === "\\'" ? "'" : char === '"' ? '\\"' : char)) +
        '"',
    );
  } catch {
    throw new JsonPathError(column);
  }
}

function parsePath(path: string): Selector[] {
  if (path[0] !== '$') throw new JsonPathError(1);
  const steps: Selector[] = [];
  let offset = 1;
  while (offset < path.length) {
    selector.lastIndex = offset;
    const groups = selector.exec(path)?.groups;
    if (!groups) throw new JsonPathError(offset + 1);
    const { dot, key, name, index, wildcard, field, value } = groups;
    if (key !== undefined) steps.push({ kind: dot === '..' ? 'recursive' : 'key', key });
    else if (name !== undefined) steps.push({ kind: 'key', key: unquote(name, offset + 1) });
    else if (index !== undefined) steps.push({ kind: 'index', index: Number(index) });
    else if (wildcard) steps.push({ kind: 'wildcard' });
    else steps.push({ kind: 'filter', key: field, value: unquote(value, offset + 1) });
    offset = selector.lastIndex;
  }
  return steps;
}

function isMapping(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function children(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  return isMapping(value) ? Object.values(value) : [];
}

function recursiveMatches(value: unknown, key: string, matches: unknown[]): void {
  const stack = [[value][Symbol.iterator]()];
  while (stack.length) {
    const next = stack[stack.length - 1].next();
    if (next.done) {
      stack.pop();
      continue;
    }
    const node = next.value;
    if (isMapping(node) && Object.hasOwn(node, key)) matches.push(node[key]);
    const descendants = children(node);
    if (descendants.length) stack.push(descendants[Symbol.iterator]());
  }
}

export function queryJsonPath(value: unknown, path: string): unknown[] {
  let matches = [value];
  for (const step of parsePath(path)) {
    const next: unknown[] = [];
    for (const node of matches) {
      switch (step.kind) {
        case 'key':
          if (isMapping(node) && Object.hasOwn(node, step.key)) next.push(node[step.key]);
          break;
        case 'index':
          if (Array.isArray(node) && step.index < node.length) next.push(node[step.index]);
          break;
        case 'wildcard':
          for (const item of children(node)) next.push(item);
          break;
        case 'recursive':
          recursiveMatches(node, step.key, next);
          break;
        case 'filter':
          for (const item of children(node)) {
            if (isMapping(item) && Object.hasOwn(item, step.key) && item[step.key] === step.value)
              next.push(item);
          }
          break;
      }
    }
    matches = next;
  }
  return matches;
}
