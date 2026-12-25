// @vitest-environment node
import { expect, it } from 'vitest';
import { generateFetch } from './generate-fetch';
import { parseCurl } from './options';
import { generateCurl, parseFetch } from './reverse';

it('fetch to curl round trip keeps method, headers and body', () => {
  const source = String.raw`fetch("https://example.test/api", {
    "headers": { "x-test": "it's a test", "content-type": "application/json" },
    "referrer": "https://example.test/",
    "body": "{\"name\":\"O'Brien\",\"line\":\"a\\nb\"}",
    "method": "PATCH",
    "mode": "cors",
    "credentials": "include"
  });`;
  const parsed = parseFetch(source);
  const next = parseCurl(generateCurl(parsed.request));
  expect(next.request).toEqual(parsed.request);
  expect(parseFetch(generateFetch(next.request).code).request).toEqual(parsed.request);
  expect(parsed.notices).toEqual(['fetchOptions']);
});

it('supports JS literal keys and tuple headers, rejects expressions and extra commands', () => {
  const result = parseFetch("await fetch('https://example.test', {method: 'PUT', headers: [['X-Tag', 'one'], ['X-Tag', 'two']], body: '', redirect: 'manual',});");
  expect(result.request).toMatchObject({
    method: 'PUT', headers: [['X-Tag', 'one'], ['X-Tag', 'two']],
    body: { kind: 'text', text: '' }, follow: false,
  });
  expect(() => parseFetch('fetch(getUrl(), {method: "GET"})')).toThrow();
  expect(() => parseFetch('fetch("https://example.test", {body: JSON.stringify({a: 1})})')).toThrow();
  expect(() => parseFetch('fetch("https://example.test"); other();')).toThrow();
});
