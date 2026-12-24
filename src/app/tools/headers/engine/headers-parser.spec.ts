import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseHeaders } from './headers-parser';

describe('response headers', () => {
  it('parses multiple Set-Cookie and folded lines', () => {
    const raw = readFileSync('fixtures/headers/response.headers', 'utf8');
    expect(raw).toMatch(/\r?\n\tscript-src/);
    const parsed = parseHeaders(raw);
    expect(parsed.status).toBe(200);
    expect(parsed.invalidLines).toEqual([]);
    expect(parsed.fields.get('set-cookie')).toEqual([
      'theme=dark; Path=/; SameSite=Lax',
      'layout=wide; Expires=Wed, 01 Jan 2031 00:00:00 GMT; Path=/',
    ]);
    expect(parsed.fields.get('content-security-policy')).toEqual([
      "default-src 'self'; script-src 'self' 'unsafe-eval'",
    ]);
  });

  it('accepts a DevTools header listing and an HTTP/2 status line', () => {
    const listing = 'content-type: text/plain\nserver: example\nVary: Origin';
    const expected = new Map([
      ['content-type', ['text/plain']],
      ['server', ['example']],
      ['vary', ['Origin']],
    ]);
    expect(parseHeaders(listing).fields).toEqual(expected);
    expect(parseHeaders('HTTP/2 304\r\n' + listing)).toMatchObject({
      fields: expected,
      invalidLines: [],
      status: 304,
    });
    expect(parseHeaders('Response headers:\n:status: 200\n' + listing)).toMatchObject({
      fields: expected,
      invalidLines: [],
      status: 200,
    });
  });

  it('tracks malformed lines and stops before the message body', () => {
    const result = parseHeaders(
      'invalid\nDate: x\ninvalid\n\tinvalid\nVary: Origin\n\nX-Test: body',
    );
    expect(result.invalidLines).toEqual([1, 3, 4]);
    expect([...result.fields.keys()]).toEqual(['date', 'vary']);
  });
});
