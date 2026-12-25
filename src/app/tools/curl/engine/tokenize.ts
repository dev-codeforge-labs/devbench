export type Shell = 'posix' | 'cmd' | 'powershell';

export function detectShell(source: string): Shell {
  if (/\^["\r\n]|\^[&|<>]/.test(source)) return 'cmd';
  if (/^\s*curl\.exe\b/i.test(source) || /\x60(?:\r?\n|")/.test(source)) return 'powershell';
  return 'posix';
}

const ansiEscapes: Record<string, string> = {
  a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', n: '\n', r: '\r',
  t: '\t', v: '\v', '\\': '\\', "'": "'", '"': '"', '?': '?',
};
const psEscapes: Record<string, string> = {
  '0': '\0', a: '\x07', b: '\b', e: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v',
};

function ansiEscape(source: string, start: number): [string, number] {
  const char = source[start];
  if (Object.hasOwn(ansiEscapes, char)) return [ansiEscapes[char], 1];
  const hex = /^[xuU]/.test(char);
  const max = char === 'U' ? 8 : char === 'u' ? 4 : char === 'x' ? 2 : 3;
  const offset = hex ? 1 : 0;
  const digits = source.slice(start + offset, start + offset + max)
    .match(hex ? /^[\da-f]+/i : /^[0-7]+/)?.[0];
  if (!digits) return ['\\' + char, 1];
  const code = parseInt(digits, hex ? 16 : 8);
  if (code > 0x10ffff) throw new SyntaxError();
  return [String.fromCodePoint(code), digits.length + offset];
}

function cmdPreprocess(source: string): string {
  let result = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '^' && !quoted) {
      const next = source[++i];
      if (next === undefined) throw new SyntaxError();
      if (next === '\n') {
        // DevTools uses two newlines for a literal newline in an argument.
        if (source[i + 1] === '\n') result += source[++i];
      } else {
        result += next;
      }
    } else {
      if (char === '"') quoted = !quoted;
      if (!quoted && /[&|<>]/.test(char)) throw new SyntaxError();
      result += char;
    }
  }
  return result;
}

export function tokenize(input: string, shell: Shell = detectShell(input)): string[] {
  const source = input.replace(/\r\n/g, '\n').trim();
  const text = shell === 'cmd' ? cmdPreprocess(source) : source;
  const chromeCmd = shell === 'cmd' && /(?:^|\s)\^"/.test(source);
  const tokens: string[] = [];
  let word = '';
  let active = false;
  let quote: "'" | '"' | 'ansi' | undefined;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];
    if (!quote && /\s/.test(char)) {
      if (char === '\n') throw new SyntaxError();
      if (active) tokens.push(word);
      word = '';
      active = false;
      continue;
    }

    if (shell === 'cmd' && char === '\\') {
      let end = i + 1;
      while (text[end] === '\\') end++;
      const count = end - i;
      if (text[end] === '"') {
        word += '\\'.repeat(Math.floor(count / 2));
        if (count % 2) {
          word += '"';
          end++;
        }
      } else {
        // Chrome doubles backslashes throughout caret-quoted values.
        word += '\\'.repeat(chromeCmd && quote ? Math.ceil(count / 2) : count);
      }
      active = true;
      i = end - 1;
      continue;
    }

    if (shell === 'posix' && !quote && char === '$' && next === "'") {
      quote = 'ansi';
      active = true;
      i++;
      continue;
    }
    const escape = shell === 'posix' ? '\\' : shell === 'powershell' ? '\x60' : '';
    if (char === escape && quote !== "'") {
      if (next === undefined) throw new SyntaxError();
      if (quote === 'ansi') {
        const [decoded, length] = ansiEscape(text, i + 1);
        word += decoded;
        i += length;
      } else if (next === '\n') {
        i++;
        continue;
      } else if (shell === 'posix' && quote === '"' && !/[$\x60"\\]/.test(next)) {
        word += char;
      } else {
        word += shell === 'powershell' && Object.hasOwn(psEscapes, next) ? psEscapes[next] : next;
        i++;
      }
      active = true;
      continue;
    }

    if (!quote && (char === '"' || (char === "'" && shell !== 'cmd'))) {
      quote = char;
    } else if (char === quote || (quote === 'ansi' && char === "'")) {
      if (shell !== 'posix' && next === char) {
        word += char;
        i++;
      } else {
        quote = undefined;
      }
    } else {
      if (shell !== 'cmd' && !quote && /[;&|<>]/.test(char)) throw new SyntaxError();
      if ((shell !== 'cmd' && (quote === '"' || !quote)) &&
          (char === '$' && /[{(\w?]/.test(next ?? '') || shell === 'posix' && char === '\x60')) {
        throw new SyntaxError();
      }
      word += char;
    }
    active = true;
  }
  if (quote) throw new SyntaxError();
  if (active) tokens.push(word);
  return tokens;
}
