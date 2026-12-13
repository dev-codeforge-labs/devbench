import { webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { detectJwt } from '../jwt.detector';
import { parseJwt } from './parse-jwt';

// RFC 7519 §3.1, also the complete RFC 7515 Appendix A.1 example.
const example = [
  'eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9',
  'eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ',
  'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
].join('.');

describe('parseJwt', () => {
  it('parses RFC 7519 example token', () => {
    expect(parseJwt(example)).toMatchObject({
      kind: 'jws',
      header: { typ: 'JWT', alg: 'HS256' },
      payload: { iss: 'joe', exp: 1300819380, 'http://example.com/is_root': true },
      signingInput: example.slice(0, example.lastIndexOf('.')),
    });
  });

  it('returns only the protected header for an AES-GCM compact JWE', async () => {
    const header = { alg: 'dir', enc: 'A128GCM' };
    const encoded = Buffer.from(JSON.stringify(header)).toString('base64url');
    const key = await webcrypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, false, [
      'encrypt',
    ]);
    const iv = webcrypto.getRandomValues(new Uint8Array(12));
    const encrypted = Buffer.from(
      await webcrypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: Buffer.from(encoded) },
        key,
        Buffer.from(JSON.stringify({ sub: 'café' })),
      ),
    );
    const token = [
      encoded,
      '',
      Buffer.from(iv).toString('base64url'),
      encrypted.subarray(0, -16).toString('base64url'),
      encrypted.subarray(-16).toString('base64url'),
    ].join('.');
    expect(parseJwt(token)).toEqual({ kind: 'jwe', header, headerText: JSON.stringify(header) });
    expect(detectJwt(token)).toBeNull();
  });

  it('validates compact segments and JSON object encoding', () => {
    const [header, payload] = example.split('.');
    for (const token of [
      'example.com.invalid',
      'e30.e30',
      'e30.e30..',
      'e30.e30.....',
      `${header}.${payload}=.`,
      `${header}.${payload}.A`,
      `${header}.${payload}.AB`,
      `${header}\n.${payload}.`,
      `${header}.W10.`,
      `${header}._w.`,
      `${Buffer.from('{"alg":"none","b64":false}').toString('base64url')}.${payload}.`,
    ]) {
      expect(() => parseJwt(token), token).toThrow();
    }
  });

  it('detects a compact JWS with a UTF-8 JSON header and ignores other dotted text', () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', kid: 'clé' })).toString('base64url');
    expect(detectJwt(`  ${header}.e30.  `)).toEqual({
      toolId: 'jwt',
      confidence: 1,
      reasonKey: 'jwt.matchCompact',
    });
    expect(detectJwt('example.org.invalid')).toBeNull();
    expect(detectJwt('W10.e30.')).toBeNull();
  });
});
