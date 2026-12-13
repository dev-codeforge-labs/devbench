import { rootCertificates } from 'node:tls';
import { X509Certificate } from 'node:crypto';
import { deflateRawSync, deflateSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodeChain } from './decode-chain';
describe('decodeChain', () => {
  it('base64(gzip(json)) yields three steps ending in json', async () => {
    const json = '{"value":9007199254740993,"label":"café"}';
    for (const [compress, format] of [
      [gzipSync, 'gzip'],
      [deflateSync, 'zlib'],
      [deflateRawSync, 'deflate-raw'],
    ] as const) {
      const result = await decodeChain(compress(json).toString('base64'));
      expect(result.steps.map((step) => step.codec)).toEqual(['base64', format, 'json']);
      expect(result.output).toBe(json);
    }
  });
  it('stops at maxDepth and on non-progress', async () => {
    let source = 'nested layers';
    for (let i = 0; i < 10; i++) source = btoa(source);
    expect((await decodeChain(source)).steps).toHaveLength(8);
    expect((await decodeChain(source, { maxDepth: 2 })).steps).toHaveLength(2);
    expect(await decodeChain('plain words', { forced: { 0: 'html' } })).toEqual({
      steps: [],
      output: 'plain words',
    });
    expect((await decodeChain('{"x":1}')).steps).toHaveLength(1);
  });
  it('honours forced and skipped layers', async () => {
    const raw = Uint8Array.of(255, 254, 253);
    const forced = await decodeChain(btoa(String.fromCharCode(...raw)), {
      forced: { 0: 'base64' },
    });
    expect(forced.output).toEqual(raw);
    const inner = 'text%20value';
    const result = await decodeChain(btoa(inner), { skipped: { 1: ['percent'] } });
    expect(result.steps.map((x) => x.codec)).toEqual(['base64']);
    expect(result.output).toBe(inner);
    expect((await decodeChain('-1', { forced: { 0: 'timestamp' } })).output).toBe(
      '1969-12-31T23:59:59.000Z',
    );
    expect((await decodeChain('!', { forced: { 0: 'hex' } })).failed).toBe('hex');
  });
  it('unwraps quoted JSON, percent encoding, Unicode escapes and HTML in order', async () => {
    const input = JSON.stringify(encodeURIComponent('\\u0026lt;\\x41'));
    const result = await decodeChain(input);
    expect(result.steps.map((s) => s.codec)).toEqual(['json-string', 'percent', 'unicode', 'html']);
    expect(result.output).toBe('<A');
  });
  it('recognizes raw deflate inside unpadded alphanumeric Base64', async () => {
    const source = deflateRawSync('test').toString('base64url');
    expect(source).toMatch(/^[a-z0-9]+$/i);
    const result = await decodeChain(source);
    expect(result.steps.map((step) => step.codec)).toEqual(['base64', 'deflate-raw']);
    expect(result.output).toBe('test');
    expect((await decodeChain('test')).steps).toEqual([]);
  });
  it('preserves percent-encoded binary and literal plus signs', async () => {
    const result = await decodeChain('%FF%00%2B+');
    expect(Array.from(result.output as Uint8Array)).toEqual([255, 0, 43, 43]);
    expect((await decodeChain('www.example.com')).steps).toEqual([]);
    expect((await decodeChain('0')).output).toBe('1970-01-01T00:00:00.000Z');
  });
  it('keeps arbitrary binary lossless and reports corrupt gzip', async () => {
    const result = await decodeChain('ff00fe');
    expect(result.output).toEqual(Uint8Array.of(255, 0, 254));
    const invalid = Uint8Array.of(31, 139, 8);
    expect(await decodeChain(invalid)).toMatchObject({ output: invalid, failed: 'gzip' });
  });
  it('summarizes structured identifiers and links each to its specialist tool', async () => {
    const token = [btoa('{}'), btoa('{"a":1}'), '']
      .map((part) => part.replace(/=+$/g, ''))
      .join('.');
    const pem = rootCertificates[0];
    const certificateSize = new X509Certificate(pem).raw.length;
    for (const [input, codec, tool, contains] of [
      [token, 'jwt', 'jwt', token.split('.')[1]],
      ['1700000000', 'timestamp', 'time', '2023-11-14T22:13:20.000Z'],
      [crypto.randomUUID(), 'uuid', 'uuid', '"version": 4'],
      ['00000000000000000000000000', 'ulid', 'uuid', '1970-01-01'],
      [pem, 'pem', 'certificates', '"bytes": ' + certificateSize],
    ]) {
      const result = await decodeChain(input);
      expect(result.steps).toHaveLength(1);
      expect(result.steps[0]).toMatchObject({ codec, tool });
      expect(result.output).toContain(contains);
    }
  });
});
