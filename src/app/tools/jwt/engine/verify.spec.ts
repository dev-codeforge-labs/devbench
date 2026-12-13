import { webcrypto, X509Certificate } from 'node:crypto';
import { getCACertificates } from 'node:tls';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readPublicKeyPem } from './pem';
import { verifyJwt, type JwtKey } from './verify';

const { subtle } = webcrypto;
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const jsonKey = (value: object): JwtKey => ({ format: 'jwk', value: JSON.stringify(value) });

function pem(label: string, value: Uint8Array) {
  return `-----BEGIN ${label}-----\n${Buffer.from(value).toString('base64')}\n-----END ${label}-----`;
}

async function signJwt(
  header: object,
  key: webcrypto.CryptoKey,
  algorithm: AlgorithmIdentifier | EcdsaParams | RsaPssParams,
) {
  const input = `${encode(header)}.${encode({ sub: 'café', exp: 200 })}`;
  const signed = await subtle.sign(algorithm, key, Buffer.from(input));
  return `${input}.${Buffer.from(signed).toString('base64url')}`;
}

async function rsa(name: string, hash = 'SHA-256') {
  return subtle.generateKey(
    { name, hash, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ['sign', 'verify'],
  );
}

describe('verifyJwt', () => {
  beforeEach(() => vi.stubGlobal('crypto', webcrypto));
  afterEach(() => vi.unstubAllGlobals());

  it('verifies RFC 7515 A.1 HS256 example', async () => {
    const value = [
      'eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9',
      'eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ',
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
    ].join('.');
    // Public, illustrative symmetric test vector from the same appendix.
    const k =
      'AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow';
    expect(await verifyJwt(value, jsonKey({ kty: 'oct', k }))).toMatchObject({ status: 'valid' });
    const base64 = Buffer.from(k, 'base64url').toString('base64');
    expect(await verifyJwt(value, { format: 'base64', value: base64 })).toMatchObject({
      status: 'valid',
    });
  });

  it('verifies RS256 and ES256 tokens generated in-test with WebCrypto', async () => {
    const name = 'RSASSA-PKCS1-v1_5';
    const rs = await rsa(name);
    const token = await signJwt({ alg: 'RS256' }, rs.privateKey, name);
    const spki = new Uint8Array(await subtle.exportKey('spki', rs.publicKey));
    expect(await verifyJwt(token, { format: 'pem', value: pem('PUBLIC KEY', spki) })).toMatchObject(
      { status: 'valid' },
    );

    const es = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
      'sign',
      'verify',
    ]);
    const jws = await signJwt({ alg: 'ES256' }, es.privateKey, { name: 'ECDSA', hash: 'SHA-256' });
    const jwk = await subtle.exportKey('jwk', es.publicKey);
    expect(await verifyJwt(jws, jsonKey(jwk))).toMatchObject({ status: 'valid' });
    expect(await verifyJwt(token, jsonKey(jwk))).toEqual({ status: 'invalidKey' });
  });

  it('picks key by kid from a JWKS', async () => {
    const name = 'RSASSA-PKCS1-v1_5';
    const [wanted, other] = await Promise.all([rsa(name), rsa(name)]);
    const jwk = { ...(await subtle.exportKey('jwk', wanted.publicKey)), kid: 'chosen' };
    const second = { ...(await subtle.exportKey('jwk', other.publicKey)), kid: 'other' };
    const token = await signJwt({ alg: 'RS256', kid: 'chosen' }, wanted.privateKey, name);
    expect(await verifyJwt(token, jsonKey({ keys: [second, jwk] }))).toMatchObject({
      status: 'valid',
    });
    expect(await verifyJwt(token, jsonKey({ keys: [second] }))).toEqual({ status: 'invalidKey' });
    expect(await verifyJwt(token, jsonKey({ keys: [jwk, jwk] }))).toEqual({ status: 'invalidKey' });
  });

  it('rejects a tampered payload', async () => {
    const raw = webcrypto.getRandomValues(new Uint8Array(32));
    const key = await subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, [
      'sign',
    ]);
    const [header, , signature] = (await signJwt({ alg: 'HS256' }, key, 'HMAC')).split('.');
    const token = `${header}.${encode({ sub: 'changed', exp: 200 })}.${signature}`;
    expect(
      await verifyJwt(token, { format: 'base64', value: Buffer.from(raw).toString('base64url') }),
    ).toMatchObject({ status: 'invalidSignature' });
  });

  it.each([384, 512])('verifies HS%s with a short UTF-8 text secret', async (bits) => {
    const value =
      Buffer.from(webcrypto.getRandomValues(new Uint8Array(12))).toString('base64') + 'é';
    const key = await subtle.importKey(
      'raw',
      Buffer.from(value),
      { name: 'HMAC', hash: 'SHA-' + bits },
      false,
      ['sign'],
    );
    const token = await signJwt({ alg: 'HS' + bits }, key, 'HMAC');
    expect(await verifyJwt(token, { format: 'text', value })).toEqual({
      status: 'valid',
      shortSecret: true,
    });
    expect(await verifyJwt(token, { format: 'base64', value: '***' })).toEqual({
      status: 'invalidKey',
    });
  });

  it.each([256, 384, 512])('verifies PS%s with the JOSE salt length', async (bits) => {
    const keys = await rsa('RSA-PSS', 'SHA-' + bits);
    const verifyKey = jsonKey(await subtle.exportKey('jwk', keys.publicKey));
    const header = { alg: 'PS' + bits };
    const params = { name: 'RSA-PSS', saltLength: bits / 8 };
    expect(
      await verifyJwt(await signJwt(header, keys.privateKey, params), verifyKey),
    ).toMatchObject({ status: 'valid' });
    const differentSalt = { ...params, saltLength: params.saltLength - 1 };
    expect(
      await verifyJwt(await signJwt(header, keys.privateKey, differentSalt), verifyKey),
    ).toMatchObject({ status: 'invalidSignature' });
  });

  it.each([
    ['384', 'P-384'],
    ['512', 'P-521'],
  ])('verifies ES%s with %s', async (bits, namedCurve) => {
    const keys = await subtle.generateKey({ name: 'ECDSA', namedCurve }, true, ['sign', 'verify']);
    const params = { name: 'ECDSA', hash: 'SHA-' + bits };
    const token = await signJwt({ alg: 'ES' + bits }, keys.privateKey, params);
    expect(
      await verifyJwt(token, jsonKey(await subtle.exportKey('jwk', keys.publicKey))),
    ).toMatchObject({ status: 'valid' });
  });

  it.each(['Ed25519', 'Ed448'])('verifies EdDSA with a %s key', async (name) => {
    const keys = (await subtle.generateKey({ name }, true, ['sign', 'verify'])) as
      webcrypto.CryptoKey | webcrypto.CryptoKeyPair;
    if (!('privateKey' in keys)) throw new TypeError('Expected an Edwards key pair');
    const token = await signJwt({ alg: 'EdDSA' }, keys.privateKey, name);
    const jwk = await subtle.exportKey('jwk', keys.publicKey);
    expect(await verifyJwt(token, jsonKey({ ...jwk, alg: 'EdDSA' }))).toMatchObject({
      status: 'valid',
    });
    const spki = new Uint8Array(await subtle.exportKey('spki', keys.publicKey));
    expect(await verifyJwt(token, { format: 'pem', value: pem('PUBLIC KEY', spki) })).toMatchObject(
      { status: 'valid' },
    );
  });

  it('extracts certificate SPKI bytes matching Node’s X.509 parser', () => {
    const certificate = new X509Certificate(getCACertificates('bundled')[0]);
    const expected = certificate.publicKey.export({ type: 'spki', format: 'der' });
    expect(Buffer.from(readPublicKeyPem(certificate.toString()))).toEqual(expected);
    expect(() => readPublicKeyPem(pem('CERTIFICATE', certificate.raw.subarray(0, 50)))).toThrow();
    expect(() => readPublicKeyPem(pem('CERTIFICATE', new Uint8Array([0x30, 0x80])))).toThrow();
    expect(() => readPublicKeyPem(pem('CERTIFICATE', new Uint8Array([0x31, 0x00])))).toThrow();
  });

  it('rejects a public-key PEM block with no encoded key', () => {
    expect(() =>
      readPublicKeyPem('-----BEGIN PUBLIC KEY-----\n \n-----END PUBLIC KEY-----'),
    ).toThrow();
  });

  it('rejects unsupported headers and unsigned tokens and reports unavailable WebCrypto', async () => {
    const key: JwtKey = { format: 'text', value: 'example' };
    expect(await verifyJwt(`${encode({ alg: 'none' })}.e30.`, key)).toEqual({
      status: 'unsupportedAlgorithm',
    });
    expect(
      await verifyJwt(
        `${encode({ alg: 'HS256', crit: ['extension'], extension: true })}.e30.`,
        key,
      ),
    ).toEqual({ status: 'unsupportedHeader' });
    expect(await verifyJwt('not-jwt', key)).toEqual({ status: 'invalidToken' });
    vi.stubGlobal('crypto', {});
    expect(await verifyJwt(`${encode({ alg: 'HS256' })}.e30.`, key)).toEqual({
      status: 'unavailable',
    });
  });
});
