import { basic, checkHeader, headerIs, httpToken, requestUrl, type ConversionInput, type Header, type RequestModel } from './options';

type Literal = string | boolean | number | null | Literal[] | { [key: string]: Literal };

class FetchReader {
  private cursor = 0;
  constructor(private readonly source: string) {}

  take(pattern: string): boolean {
    this.space();
    if (!this.source.startsWith(pattern, this.cursor)) return false;
    this.cursor += pattern.length;
    return true;
  }

  require(pattern: string): void {
    if (!this.take(pattern)) throw new SyntaxError();
  }

  done(): boolean {
    this.space();
    return this.cursor === this.source.length;
  }

  private space(): void {
    while (/\s/.test(this.source[this.cursor] ?? '')) this.cursor++;
  }

  private string(): string {
    const quote = this.source[this.cursor++];
    let value = '';
    while (this.cursor < this.source.length) {
      const char = this.source[this.cursor++];
      if (char === quote) return value;
      if (char === '\r' || char === '\n') throw new SyntaxError();
      if (char !== '\\') {
        value += char;
        continue;
      }
      const escape = this.source[this.cursor++];
      const escapes: Record<string, string> = {
        '"': '"', "'": "'", '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r',
        t: '\t', v: '\v', '0': '\0',
      };
      if (escape === 'u' || escape === 'x') {
        const length = escape === 'u' ? 4 : 2;
        const digits = this.source.slice(this.cursor, this.cursor + length);
        if (digits.length !== length || !/^[\da-f]+$/i.test(digits)) throw new SyntaxError();
        value += String.fromCharCode(parseInt(digits, 16));
        this.cursor += length;
      } else {
        if (!Object.hasOwn(escapes, escape)) throw new SyntaxError();
        value += escapes[escape];
      }
    }
    throw new SyntaxError();
  }

  private identifier(): string {
    const start = this.cursor;
    while (/[$\w]/.test(this.source[this.cursor] ?? '')) this.cursor++;
    if (start === this.cursor) throw new SyntaxError();
    return this.source.slice(start, this.cursor);
  }

  value(depth = 0): Literal {
    if (depth > 8) throw new SyntaxError();
    this.space();
    const char = this.source[this.cursor];
    if (char === '"' || char === "'") return this.string();
    if (this.take('{')) {
      const result = Object.create(null) as Record<string, Literal>;
      while (!this.take('}')) {
        const key = /["']/.test(this.source[this.cursor]) ? this.string() : this.identifier();
        this.require(':');
        result[key] = this.value(depth + 1);
        if (!this.take(',')) {
          this.require('}');
          break;
        }
      }
      return result;
    }
    if (this.take('[')) {
      const result: Literal[] = [];
      while (!this.take(']')) {
        result.push(this.value(depth + 1));
        if (!this.take(',')) {
          this.require(']');
          break;
        }
      }
      return result;
    }
    if (this.take('true')) return true;
    if (this.take('false')) return false;
    if (this.take('null')) return null;
    const start = this.cursor;
    while (/[\d.eE+-]/.test(this.source[this.cursor] ?? '')) this.cursor++;
    const number = this.source.slice(start, this.cursor);
    if (!number || !Number.isFinite(Number(number))) throw new SyntaxError();
    return Number(number);
  }
}

function asString(value: Literal | undefined): string {
  if (typeof value !== 'string') throw new SyntaxError();
  return value;
}

function asObject(value: Literal): Record<string, Literal> {
  if (!value || Array.isArray(value) || typeof value !== 'object') throw new SyntaxError();
  return value;
}

export function parseFetch(source: string): ConversionInput {
  const reader = new FetchReader(source);
  reader.take('await');
  reader.require('fetch');
  reader.require('(');
  const target = requestUrl(asString(reader.value()));
  const init = reader.take(',') ? asObject(reader.value()) : {};
  reader.take(',');
  reader.require(')');
  reader.take(';');
  if (!reader.done()) throw new SyntaxError();

  const method = asString(init['method'] ?? 'GET');
  if (!httpToken.test(method)) throw new SyntaxError();
  const raw = init['headers'];
  const headers: Header[] = raw === undefined ? [] : Array.isArray(raw)
    ? raw.map((entry) => {
        if (!Array.isArray(entry) || entry.length !== 2) throw new SyntaxError();
        return [asString(entry[0]), asString(entry[1])];
      })
    : Object.entries(asObject(raw)).map(([name, value]) => [name, asString(value)]);

  if (target.login && !headers.some(([name]) => headerIs(name, 'authorization'))) {
    headers.push(['Authorization', basic(target.login)]);
  }
  if (init['referrer'] && !headers.some(([name]) => headerIs(name, 'referer'))) {
    headers.push(['Referer', asString(init['referrer'])]);
  }
  for (const [name, value] of headers) checkHeader(name, value);
  const content = init['body'];
  const options = Object.keys(init).some((key) => !['method', 'headers', 'referrer', 'body', 'redirect'].includes(key));
  return {
    request: {
      url: target.url, method, headers,
      body: content == null ? undefined : { kind: 'text', text: asString(content) },
      follow: (init['redirect'] ?? 'follow') === 'follow', compressed: false, insecure: false,
    },
    unsupported: [],
    notices: options ? ['fetchOptions'] : [],
  };
}

function quote(value: string): string {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

export function generateCurl(request: RequestModel): string {
  const args = ['curl', quote(request.url), '-X ' + quote(request.method)];
  if (request.follow) args.push('-L');
  for (const [name, value] of request.headers) {
    args.push('-H ' + quote(value ? name + ': ' + value : name + ';'));
  }
  if (request.body?.kind === 'text') {
    if (!request.headers.some(([name]) => headerIs(name, 'content-type'))) {
      args.push("-H 'Content-Type:'");
    }
    args.push('--data-raw ' + quote(request.body.text));
  }
  return args.join(' \\\n  ');
}
