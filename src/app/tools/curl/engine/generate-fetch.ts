import { headerIs, type Notice, type RequestModel } from './options';

const browserManaged = /^(?:accept-charset|accept-encoding|access-control-request-(?:headers|method)|connection|content-length|cookie2?|date|dnt|expect|host|keep-alive|origin|proxy-.*|sec-.*|te|trailer|transfer-encoding|upgrade|user-agent|via)$/i;

export function generateFetch(request: RequestModel): { code: string; notices: Notice[] } {
  const notices: Notice[] = [];
  if (request.headers.some(([name]) => browserManaged.test(name))) notices.push('fetchHeaders');
  if (/^(CONNECT|TRACE|TRACK)$/i.test(request.method)) notices.push('fetchMethod');
  const multipart = request.body?.kind === 'multipart';
  const referrer = request.headers.find(([name]) => headerIs(name, 'referer'))?.[1];
  const headers = request.headers.filter(([name]) => !headerIs(name, 'referer') &&
    !(multipart && headerIs(name, 'content-type')));
  const settings = [`method: ${JSON.stringify(request.method)}`];
  if (headers.length) {
    settings.push('headers: [\n' + headers.map((header) => '    ' + JSON.stringify(header)).join(',\n') + '\n  ]');
  }
  if (referrer !== undefined) settings.push(`referrer: ${JSON.stringify(referrer)}`);
  if (!request.follow) settings.push('redirect: "manual"');
  if (request.timeoutMs !== undefined) settings.push(`signal: AbortSignal.timeout(${request.timeoutMs})`);
  if (headers.some(([name]) => headerIs(name, 'cookie'))) settings.push('credentials: "include"');
  const prelude: string[] = [];
  if (request.body && /^(GET|HEAD)$/i.test(request.method)) {
    notices.push('fetchBody');
  } else if (request.body?.kind === 'text') {
    settings.push(`body: ${JSON.stringify(request.body.text)}`);
  } else if (request.body?.kind === 'multipart') {
    prelude.push('const body = new FormData();');
    for (const part of request.body.parts) {
      const name = JSON.stringify(part.name);
      if (part.file !== undefined) {
        const type = JSON.stringify(part.type ?? 'application/octet-stream');
        const file = JSON.stringify(part.file);
        prelude.push(`body.append(${name}, new Blob([/* Add file bytes here */], { type: ${type} }), ${file});`);
      } else if (part.type) {
        prelude.push(`body.append(${name}, new Blob([${JSON.stringify(part.value)}], { type: ${JSON.stringify(part.type)} }));`);
      } else {
        prelude.push(`body.append(${name}, ${JSON.stringify(part.value)});`);
      }
    }
    settings.push('body');
  }
  const code = [
    ...prelude,
    `fetch(${JSON.stringify(request.url)}, {\n  ${settings.join(',\n  ')},\n});`,
  ].join('\n');

  return { code, notices };
}
