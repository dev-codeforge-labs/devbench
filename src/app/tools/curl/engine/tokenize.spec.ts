// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCurl } from './options';
import { tokenize } from './tokenize';

describe('curl tokenization', () => {
  it('posix, cmd and powershell copies of the same Chrome request yield identical models', () => {
    const posix = readFileSync('fixtures/curl/chrome-posix.txt', 'utf8');
    const cmd = readFileSync('fixtures/curl/chrome-cmd.txt', 'utf8');
    const powershell = [
      `curl.exe 'https://example.test/search?q=one%20two&tag=red' -X PATCH ${'\x60'}`,
      `  -H 'Content-Type: application/json' -H 'X-Example: hello world' ${'\x60'}`,
      String.raw`  --data-raw '{"label":"one two","path":"C:\\work"}'`,
    ].join('\r\n');
    const model = parseCurl(posix);
    expect(model.request.url).toBe('https://example.test/search?q=one%20two&tag=red');
    expect(model.request.method).toBe('PATCH');
    expect(model.request.body).toEqual({ kind: 'text', text: '{"label":"one two","path":"C:\\\\work"}' });
    expect(parseCurl(cmd)).toEqual(model);
    expect(parseCurl(powershell)).toEqual(model);
  });

  it('keeps shell-specific escaping and empty arguments', () => {
    expect(tokenize(String.raw`curl 'one'\''two' "$" $'a\t\u263a' ''`)).toEqual(['curl', "one'two", '$', 'a\t☺', '']);
    expect(tokenize("curl.exe \"a\x60\"b\" 'c''d'", 'powershell')).toEqual(['curl.exe', 'a"b', "c'd"]);
    expect(tokenize('curl "a^b" ^& "x""y"', 'cmd')).toEqual(['curl', 'a^b', '&', 'x"y']);
    expect(tokenize('curl ^"first^\r\n\r\nsecond^"', 'cmd')).toEqual(['curl', 'first\nsecond']);
  });

  it('rejects executable shell constructs and unfinished quotes', () => {
    for (const command of ['curl "$HOME"', 'curl $(echo a)', "curl 'broken", 'curl https://example.test | more']) {
      expect(() => tokenize(command)).toThrow(SyntaxError);
    }
  });
});
