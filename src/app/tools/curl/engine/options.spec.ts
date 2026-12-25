// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateFetch } from './generate-fetch';
import { generateJava } from './generate-java';
import { maskRequest, parseCurl } from './options';

describe('curl options', () => {
  it('data-urlencode, -G and --json semantics', () => {
    const query = parseCurl("curl -G --url='https://example.test/?k=1#x' --data-urlencode 'key=a &!+é' --data-urlencode '=v x'").request;
    expect(query).toMatchObject({ method: 'GET', url: 'https://example.test/?k=1&key=a%20%26%21%2B%C3%A9&v%20x#x' });
    expect(query.body).toBeUndefined();
    const json = parseCurl(`curl --json '{"n":' --json '1}' -H 'Accept: custom/type' https://example.test`).request;
    expect(json.method).toBe('POST');
    expect(json.body).toEqual({ kind: 'text', text: '{"n":1}' });
    expect(json.headers).toEqual([['Accept', 'custom/type'], ['Content-Type', 'application/json']]);
    expect(parseCurl("curl -IG -d 'a=b' https://example.test").request.method).toBe('HEAD');
  });

  it('keeps repeated headers, files and the supported transport flags distinct', () => {
    const result = parseCurl("curl -kL -m0.125 --compressed -sS -o tmp -F 'x=@path/file.txt;type=text/plain' -F 'x=hello' -H 'x-tag: one' -H 'x-tag: two' https://example.test");
    expect(result.request).toMatchObject({
      insecure: true, follow: true, compressed: true, timeoutMs: 125,
      headers: [['x-tag', 'one'], ['x-tag', 'two']],
      body: { kind: 'multipart', parts: [{ name: 'x', file: 'file.txt', type: 'text/plain' }, { name: 'x', value: 'hello' }] },
    });
    expect(result.unsupported).toEqual(['-s', '-S', '-o']);
    expect(result.notices).toEqual(['multipart', 'insecure']);
  });

  it('redacts authorization and cookies before generating preview or clipboard code', () => {
    const secret = randomUUID();
    const request = parseCurl(`curl -u 'user:${secret}' -b 'session=${secret}' https://example.test`).request;
    const masked = maskRequest(request);
    expect(masked.headers).toEqual([['Authorization', 'REDACTED'], ['Cookie', 'REDACTED']]);
    expect(generateFetch(masked).code).not.toContain(secret);
    const java = generateJava(masked, 'restClient').code;
    expect(java).not.toContain(secret);
    expect(java).not.toContain(request.headers[0][1]);
    expect(generateJava(request, 'restClient').code).toContain(secret);
  });

  it('differentiates literal @, a file reference and a suppressed header', () => {
    const literal = parseCurl("curl --data-raw '@input' -H 'Content-Type:' https://example.test");
    expect(literal.request.body).toEqual({ kind: 'text', text: '@input' });
    expect(literal.request.headers).toEqual([]);
    const file = parseCurl("curl --data-binary '@input' https://example.test");
    expect(file.notices).toEqual(['file']);
  });
});
