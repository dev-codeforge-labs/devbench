export type JsonHint = 'trailingComma' | 'singleQuotes' | 'comments';

export class JsonSyntaxError extends SyntaxError {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
    readonly hint?: JsonHint,
  ) {
    super(message);
  }
}

export function parseJsonStrict(source: string): { value: unknown; bom: boolean } {
  const bom = source.startsWith('\uFEFF');
  const text = bom ? source.slice(1) : source;
  try {
    return { value: JSON.parse(text), bom };
  } catch {
    // Native parsing handles the successful path. Scan only failures for a portable location.
    throw locateError(text, bom);
  }
}

type Expected = 'value' | 'key' | 'colon' | 'arrayEnd' | 'objectEnd' | 'end';

function locateError(text: string, bom: boolean): JsonSyntaxError {
  let index = 0;
  const whitespace = /[ \t\r\n]*/y;
  const number = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const expected: Expected[] = ['end', 'value'];

  function skipWhitespace(): void {
    whitespace.lastIndex = index;
    whitespace.exec(text);
    index = whitespace.lastIndex;
  }

  function error(message: string, hint?: JsonHint): JsonSyntaxError {
    const lines = text.slice(0, index).split(/\r\n|\n|\r/);
    const column = lines[lines.length - 1].length + 1 + Number(bom && lines.length === 1);
    return new JsonSyntaxError(message, lines.length, column, hint);
  }

  function readString(): void {
    index++;
    for (; index < text.length; index++) {
      if (text[index] === '"') {
        index++;
        return;
      }
      if (text.charCodeAt(index) < 32) throw error('Unescaped control character in string');
      if (text[index] !== '\\') continue;
      index++;
      if (text[index] === 'u') {
        for (let digit = 0; digit < 4; digit++) {
          index++;
          if (!/^[\da-f]$/i.test(text[index] ?? '')) throw error('Invalid Unicode escape');
        }
      } else if (!/^["\\/bfnrt]$/.test(text[index] ?? '')) {
        throw error('Invalid string escape');
      }
    }
    throw error('Unterminated string');
  }

  try {
    while (expected.length) {
      skipWhitespace();
      const token = text[index];
      const next = expected.pop();
      if (token === "'") return error('Unexpected single quote', 'singleQuotes');
      if (token === '/' && (text[index + 1] === '/' || text[index + 1] === '*')) {
        return error('Unexpected comment', 'comments');
      }
      switch (next) {
        case 'end':
          return error('Expected end of input');
        case 'key':
          if (token !== '"') return error('Expected a double-quoted property name');
          readString();
          expected.push('value', 'colon');
          break;
        case 'colon':
          if (token !== ':') return error('Expected a colon');
          index++;
          break;
        case 'arrayEnd':
        case 'objectEnd': {
          const close = next === 'arrayEnd' ? ']' : '}';
          if (token === close) {
            index++;
            break;
          }
          if (token !== ',') return error('Expected a comma or closing delimiter');
          const comma = index++;
          skipWhitespace();
          if (text[index] === close) {
            index = comma;
            return error('Unexpected trailing comma', 'trailingComma');
          }
          expected.push(next, next === 'arrayEnd' ? 'value' : 'key');
          break;
        }
        case 'value': {
          if (token === '{' || token === '[') {
            index++;
            skipWhitespace();
            const object = token === '{';
            if (text[index] === (object ? '}' : ']')) index++;
            else expected.push(object ? 'objectEnd' : 'arrayEnd', object ? 'key' : 'value');
          } else if (token === '"') {
            readString();
          } else if (token === 't' || token === 'f' || token === 'n') {
            const literal = token === 't' ? 'true' : token === 'f' ? 'false' : 'null';
            for (const char of literal) {
              if (text[index] !== char) return error('Invalid literal');
              index++;
            }
          } else {
            number.lastIndex = index;
            if (!number.exec(text)) return error('Expected a JSON value');
            index = number.lastIndex;
            if (/[.eE]/.test(text[index] ?? '')) {
              index++;
              if (/[+-]/.test(text[index] ?? '') && text[index - 1] !== '.') index++;
              return error('Expected a digit');
            }
          }
        }
      }
    }
  } catch (cause) {
    if (cause instanceof JsonSyntaxError) return cause;
    throw cause;
  }
  return error('Invalid JSON');
}
