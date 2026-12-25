import { tokenize, type Shell } from './tokenize';

export type Header = [name: string, value: string];
export type Part = { name: string; value: string; file?: string; type?: string };
export type Body = { kind: 'text'; text: string } | { kind: 'multipart'; parts: Part[] };

export interface RequestModel {
  url: string;
  method: string;
  headers: Header[];
  body?: Body;
  follow: boolean;
  compressed: boolean;
  insecure: boolean;
  timeoutMs?: number;
}

export type Notice = 'file' | 'password' | 'multipart' | 'insecure' | 'fetchHeaders' |
  'fetchBody' | 'fetchMethod' | 'javaHeaders' | 'compression' | 'fetchOptions';

export interface ConversionInput {
  request: RequestModel;
  unsupported: string[];
  notices: Notice[];
}

export const httpToken = /^[!#$%&'*+.^_`|~\w-]+$/;
const authHeaders = /^(?:authorization|proxy-authorization|cookie|cookie2|set-cookie)$/i;

export function maskRequest(request: RequestModel): RequestModel {
  return {
    ...request,
    headers: request.headers.map(([name, value]) => [name, authHeaders.test(name) ? 'REDACTED' : value]),
  };
}

export function headerIs(name: string, lowerName: string): boolean {
  return name.toLowerCase() === lowerName;
}

export function checkHeader(name: string, value: string): void {
  if (!httpToken.test(name) || value.includes('\0') || /[\r\n]/.test(value)) {
    throw new SyntaxError();
  }
}

export function requestUrl(value: string): { url: string; login?: string } {
  const clean = value.replace(/\\([[\]{}])/g, '$1');
  const parsed = new URL(clean);
  if (!/^https?:$/.test(parsed.protocol)) throw new SyntaxError();
  const login = parsed.username || parsed.password
    ? decodeURIComponent(parsed.username) + ':' + decodeURIComponent(parsed.password)
    : undefined;
  parsed.username = '';
  parsed.password = '';
  // Java URI requires these to be percent-escaped outside the IPv6 host.
  const path = (parsed.pathname + parsed.search + parsed.hash)
    .replace(/[[\]{}|\\^\x60]/g, (char) => encodeURIComponent(char));
  return { url: parsed.origin + path, login };
}

export function basic(value: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(value)) binary += String.fromCharCode(byte);
  return 'Basic ' + btoa(binary);
}

const aliases = new Map(Object.entries({
  X: 'request', H: 'header', d: 'data', F: 'form', u: 'user', b: 'cookie',
  A: 'user-agent', e: 'referer', k: 'insecure', L: 'location', G: 'get', I: 'head', m: 'max-time',
}));
const valued = new Set([
  'request', 'header', 'data', 'data-ascii', 'data-raw', 'data-binary', 'data-urlencode', 'json',
  'form', 'form-string', 'user', 'cookie', 'user-agent', 'referer', 'url', 'max-time',
]);
const flags = new Set(['insecure', 'location', 'compressed', 'get', 'head']);
const otherValued = new Set([
  'o', 'x', 'T', 'w', 'C', 'D', 'E', 'K', 'U', 'c', 'r', 't', 'Y', 'y',
  'output', 'proxy', 'upload-file', 'write-out', 'continue-at', 'dump-header', 'cert', 'key',
  'config', 'proxy-user', 'cookie-jar', 'range', 'connect-timeout', 'retry', 'retry-delay',
  'retry-max-time', 'cacert', 'capath', 'resolve', 'connect-to', 'interface', 'oauth2-bearer',
  'user-agent', 'limit-rate', 'max-redirs', 'url-query', 'request-target', 'proto', 'proto-redir',
]);

function* options(tokens: string[]): Generator<[name: string, value: string, spelling: string]> {
  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '--') {
      for (const value of tokens.slice(i + 1)) yield ['url', value, '--url'];
      return;
    }
    if (!token.startsWith('-')) {
      yield ['url', token, '--url'];
      continue;
    }
    const long = token.startsWith('--');
    const equals = long ? token.indexOf('=') : -1;
    const names = long ? [token.slice(2, equals < 0 ? undefined : equals)] : [...token.slice(1)];
    if (!names.length) throw new SyntaxError();
    for (let index = 0; index < names.length; index++) {
      const key = names[index];
      const name = long ? key : aliases.get(key) ?? key;
      const spelling = (long ? '--' : '-') + key;
      const attached = equals >= 0 ? token.slice(equals + 1) : undefined;
      if (valued.has(name) || otherValued.has(name)) {
        const inline = long ? attached : token.slice(index + 2) || undefined;
        const value = inline ?? tokens[++i];
        if (value === undefined) throw new SyntaxError();
        yield [name, value, spelling];
        break;
      }
      if (attached !== undefined && flags.has(name)) throw new SyntaxError();
      yield [name, '', spelling];
    }
  }
}

function encodeData(value: string): string {
  const equals = value.indexOf('=');
  const name = equals > 0 ? value.slice(0, equals + 1) : '';
  return name + encodeURIComponent(equals < 0 ? value : value.slice(equals + 1))
    .replace(/[!'()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase());
}

function parsePart(value: string, literal: boolean): Part {
  const equals = value.indexOf('=');
  if (equals < 1) throw new SyntaxError();
  const name = value.slice(0, equals);
  const content = value.slice(equals + 1);
  if (literal) return { name, value: content };
  const upload = content.startsWith('@');
  const read = content.startsWith('<');
  const pieces = content.slice(upload || read ? 1 : 0)
    .match(/(?:[^;"]|"[^"]*")+/g) ?? [''];
  const bare = (text: string) => text.replace(/^"(.*)"$/s, '$1');
  const text = bare(pieces[0]);
  const type = pieces.find((piece) => piece.startsWith('type='))?.slice(5);
  if (upload || read) {
    const filename = pieces.find((piece) => piece.startsWith('filename='))?.slice(9);
    return { name, value: '', file: upload ? bare(filename ?? text.split(/[\\/]/).at(-1)!) : '', type };
  }
  return { name, value: text, type };
}

export function parseCurl(source: string, shell?: Shell): ConversionInput {
  const tokens = tokenize(source, shell);
  if (!/^curl(?:\.exe)?$/i.test(tokens[0])) throw new SyntaxError();

  let url: string | undefined;
  let method: string | undefined;
  let login: string | undefined;
  let userAgent: string | undefined;
  let referer: string | undefined;
  let timeoutMs: number | undefined;
  const headers: Header[] = [];
  const cookies: string[] = [];
  const removed = new Set<string>();
  const notices = new Set<Notice>();
  const unsupported = new Set<string>();
  let data: string | undefined;
  let json = false;
  const parts: Part[] = [];
  const enabled = new Set<string>();

  for (const [option, value, spelling] of options(tokens)) {
    switch (option) {
      case 'url':
        // An unknown option can have a separate argument. Its value has no URL scheme.
        if (!/^https?:\/\//i.test(value) && unsupported.size && spelling === '--url') break;
        if (url !== undefined) throw new SyntaxError();
        url = value;
        break;
      case 'request':
        if (!httpToken.test(value)) throw new SyntaxError();
        method = value;
        break;
      case 'header': {
        if (value.startsWith('@')) {
          notices.add('file');
          break;
        }
        const colon = value.indexOf(':');
        const empty = colon < 0 && value.endsWith(';');
        if (colon < 1 && !empty) throw new SyntaxError();
        const name = value.slice(0, empty ? -1 : colon).trim();
        const field = empty ? '' : value.slice(colon + 1).trim();
        checkHeader(name, field);
        if (!empty && !field) removed.add(name.toLowerCase());
        else headers.push([name, field]);
        break;
      }
      case 'data':
      case 'data-ascii':
      case 'data-raw':
      case 'data-binary':
      case 'data-urlencode':
      case 'json': {
        const fromFile = option === 'data-urlencode'
          ? !value.includes('=') && value.includes('@')
          : option !== 'data-raw' && value.startsWith('@');
        if (fromFile) notices.add('file');
        const text = fromFile ? 'REPLACE_WITH_FILE_CONTENTS'
          : option === 'data-urlencode' ? encodeData(value) : value;
        data = (data ? data + (option === 'json' ? '' : '&') : '') + text;
        json ||= option === 'json';
        break;
      }
      case 'form':
      case 'form-string': {
        const part = parsePart(value, option === 'form-string');
        parts.push(part);
        if (part.file !== undefined) notices.add('multipart');
        break;
      }
      case 'user': login = value; break;
      case 'cookie':
        if (value.includes('=')) cookies.push(value);
        else if (value) notices.add('file');
        break;
      case 'user-agent': userAgent = value; break;
      case 'referer':
        referer = value.replace(/;auto$/, '');
        if (referer !== value) unsupported.add('-e ;auto');
        break;
      case 'max-time': {
        const seconds = Number(value);
        if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || seconds * 1000 > Number.MAX_SAFE_INTEGER) {
          throw new SyntaxError();
        }
        timeoutMs = seconds === 0 ? undefined : Math.ceil(seconds * 1000);
        break;
      }
      default:
        if (flags.has(option)) enabled.add(option);
        else unsupported.add(spelling.split(/[^-\w]/, 1)[0]);
    }
  }
  if (!url || (parts.length && (enabled.has('get') || data !== undefined))) throw new SyntaxError();
  const destination = requestUrl(url);
  const add = (name: string, value: string | undefined) => {
    const key = name.toLowerCase();
    if (value !== undefined && !removed.has(key) && !headers.some(([name]) => headerIs(name, key))) {
      checkHeader(name, value);
      headers.push([name, value]);
    }
  };
  login ??= destination.login;
  if (login !== undefined) {
    if (!login.includes(':')) {
      notices.add('password');
      login += ':REPLACE_WITH_PASSWORD';
    }
    add('Authorization', basic(login));
  }
  if (cookies.length) add('Cookie', cookies.join('; '));
  add('User-Agent', userAgent);
  add('Referer', referer || undefined);
  const get = enabled.has('get');
  const head = enabled.has('head');
  if (json) {
    add('Content-Type', 'application/json');
    add('Accept', 'application/json');
  } else if (data !== undefined && !get && !head) {
    add('Content-Type', 'application/x-www-form-urlencoded');
  }
  let target = destination.url;
  if (get && data) {
    const hash = target.indexOf('#');
    const before = hash < 0 ? target : target.slice(0, hash);
    target = requestUrl(before + (before.includes('?') ? '&' : '?') + data +
      (hash < 0 ? '' : target.slice(hash))).url;
  }
  const body: Body | undefined = parts.length ? { kind: 'multipart', parts }
    : data !== undefined && !get && !head ? { kind: 'text', text: data } : undefined;
  if (enabled.has('insecure')) notices.add('insecure');
  return {
    request: {
      url: target, method: method ?? (head ? 'HEAD' : get || !body ? 'GET' : 'POST'),
      headers, body, timeoutMs, follow: enabled.has('location'), compressed: enabled.has('compressed'),
      insecure: enabled.has('insecure'),
    },
    unsupported: [...unsupported],
    notices: [...notices],
  };
}
