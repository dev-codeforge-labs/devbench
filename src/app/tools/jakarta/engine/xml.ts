export interface Edit {
  start: number;
  end: number;
  value: string;
}

export interface ElementRange {
  name: string;
  start: number;
  contentStart: number;
  contentEnd: number;
  children: ElementRange[];
}

// Track ranges so edits preserve the original formatting and never resolve entities.
export function xmlTree(text: string): ElementRange | undefined {
  const tokens =
    /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>|</g;
  const stack: ElementRange[] = [];
  let root: ElementRange | undefined;
  for (const token of text.matchAll(tokens)) {
    const [tag, closing, name] = token;
    if (tag === '<') return undefined;
    if (!name) continue;
    if (closing) {
      const current = stack.pop();
      if (current?.name !== name) return undefined;
      current.contentEnd = token.index;
      continue;
    }
    const end = token.index + tag.length;
    const element = { name, start: token.index, contentStart: end, contentEnd: end, children: [] };
    const parent = stack.at(-1);
    if (parent) parent.children.push(element);
    else if (root) return undefined;
    else root = element;
    if (!tag.endsWith('/>')) stack.push(element);
  }
  return stack.length ? undefined : root;
}

export function localName(name: string): string {
  return name.slice(name.lastIndexOf(':') + 1);
}

export function applyEdits(text: string, edits: Edit[]): string {
  const parts: string[] = [];
  let cursor = 0;
  for (const edit of edits.sort((a, b) => a.start - b.start)) {
    parts.push(text.slice(cursor, edit.start), edit.value);
    cursor = edit.end;
  }
  parts.push(text.slice(cursor));
  return parts.join('');
}
