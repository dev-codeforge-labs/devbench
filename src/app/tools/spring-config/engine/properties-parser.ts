import { unescapeProperties } from '../../java-escape/engine/java-escape';

export interface ConfigDocument {
  values: Map<string, string>;
  duplicates: string[];
}

function decode(text: string): string {
  // Validate only active escapes. An escaped backslash before 'u' is literal.
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && text[++i] === 'u' && !/^[0-9a-f]{4}/i.test(text.slice(i + 1))) {
      throw new SyntaxError('Malformed Unicode escape');
    }
  }
  return unescapeProperties(text);
}

function* logicalLines(text: string): Generator<string> {
  let line = '';
  let offset = 0;
  while (offset < text.length) {
    let end = offset;
    while (end < text.length && text[end] !== '\r' && text[end] !== '\n') end++;
    const part = text.slice(offset, end).replace(/^[ \t\f]+/, '');
    offset = end + (text.startsWith('\r\n', end) ? 2 : 1);
    if (!line && (!part || /^[#!]/.test(part))) continue;
    line += part;
    let slash = line.length;
    while (slash && line[slash - 1] === '\\') slash--;
    if ((line.length - slash) % 2) {
      line = line.slice(0, -1);
      // At EOF the JDK returns even an empty logical line after dropping its last slash.
      if (end + 1 >= text.length) yield line;
      else if (offset >= text.length && line) yield line;
      continue;
    }
    yield line;
    line = '';
  }
}

export function parseProperties(text: string): ConfigDocument {
  const values = new Map<string, string>();
  const duplicates: string[] = [];
  for (const line of logicalLines(text)) {
    let end = 0;
    while (end < line.length && !/[ \t\f=:]/.test(line[end])) {
      end += line[end] === '\\' ? 2 : 1;
    }
    const key = decode(line.slice(0, end));
    const value = decode(line.slice(end).replace(/^[ \t\f]*(?:[:=][ \t\f]*)?/, ''));
    if (values.has(key)) duplicates.push(key);
    values.set(key, value);
  }
  return { values, duplicates };
}
