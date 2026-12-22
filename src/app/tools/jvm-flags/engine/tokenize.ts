export interface Token {
  raw: string;
  value: string;
}

/**
 * Tokenize argument text without expanding variables or executing shell syntax.
 * Preserve ordinary backslashes so unquoted Windows paths work as well.
 */
export function* tokenize(source: string): Generator<Token, boolean> {
  let start = -1;
  let value = '';
  let quote = '';
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (!quote && /\s/.test(char)) {
      if (start >= 0) yield { raw: source.slice(start, i), value };
      start = -1;
      value = '';
      continue;
    }

    const next = source[i + 1];
    if (char === '\\' && quote !== "'" && next !== undefined) {
      if (next === '\n' || (next === '\r' && source[i + 2] === '\n')) {
        i += next === '\r' ? 2 : 1;
        continue;
      }
      const escapes = quote ? next === quote : /[\s'"]/.test(next);
      if (escapes) {
        if (start < 0) start = i;
        value += next;
        i++;
        continue;
      }
    }

    if (start < 0) start = i;
    if (char === quote) quote = '';
    else if (!quote && (char === '"' || char === "'")) quote = char;
    else value += char;
  }
  if (start >= 0) yield { raw: source.slice(start), value };
  return quote !== '';
}
