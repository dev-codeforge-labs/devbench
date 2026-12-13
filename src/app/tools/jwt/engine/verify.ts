import { decodeBase64, isBase64Url, isObject } from './compact';
import { lintJwt } from './lint';
import { parseJwt } from './parse-jwt';
import { readPublicKeyPem } from './pem';

export const keyFormats = ['text', 'base64', 'pem', 'jwk'] as const;

export interface JwtKey {
  format: (typeof keyFormats)[number];
  value: string;
}

export type VerificationStatus =
  | 'valid'
  | 'invalidSignature'
  | 'invalidToken'
  | 'invalidKey'
  | 'unsupportedAlgorithm'
  | 'unsupportedHeader'
  | 'unavailable';

export interface VerificationResult {
  status: VerificationStatus;
  shortSecret?: boolean;
}

interface SignatureAlgorithm {
  importParams: AlgorithmIdentifier | HmacImportParams | RsaHashedImportParams | EcKeyImportParams;
  verifyParams: AlgorithmIdentifier | RsaPssParams | EcdsaParams;
  keyType: string;
}

function signatureAlgorithm(alg: unknown, signatureBytes: number): SignatureAlgorithm | undefined {
  if (alg === 'EdDSA') {
    const name = signatureBytes === 114 ? 'Ed448' : 'Ed25519';
    return { importParams: name, verifyParams: name, keyType: 'OKP' };
  }

  const match = typeof alg === 'string' && /^(HS|RS|PS|ES)(256|384|512)$/.exec(alg);
  if (!match) return undefined;
  const [, family, bits] = match;
  const hash = 'SHA-' + bits;
  switch (family) {
    case 'HS':
      return {
        importParams: { name: 'HMAC', hash },
        verifyParams: 'HMAC',
        keyType: 'oct',
      };
    case 'RS':
      return {
        importParams: { name: 'RSASSA-PKCS1-v1_5', hash },
        verifyParams: 'RSASSA-PKCS1-v1_5',
        keyType: 'RSA',
      };
    case 'PS':
      return {
        importParams: { name: 'RSA-PSS', hash },
        verifyParams: { name: 'RSA-PSS', saltLength: Number(bits) / 8 },
        keyType: 'RSA',
      };
    default:
      return {
        importParams: { name: 'ECDSA', namedCurve: bits === '512' ? 'P-521' : 'P-' + bits },
        verifyParams: { name: 'ECDSA', hash },
        keyType: 'EC',
      };
  }
}

function readJwk(
  input: string,
  kid: unknown,
  alg: unknown,
  algorithm: SignatureAlgorithm,
): JsonWebKey {
  let jwk: unknown = JSON.parse(input);
  if (isObject(jwk) && Object.hasOwn(jwk, 'keys')) {
    if (!Array.isArray(jwk['keys']) || typeof kid !== 'string' || !kid.length) {
      throw new TypeError('A JWKS requires a token key ID');
    }
    const matches = jwk['keys'].filter((key) => isObject(key) && key['kid'] === kid);
    if (matches.length !== 1) throw new TypeError('The token key ID must match exactly one key');
    jwk = matches[0];
  }
  if (
    !isObject(jwk) ||
    jwk['kty'] !== algorithm.keyType ||
    ('alg' in jwk &&
      jwk['alg'] !== alg &&
      !(alg === 'EdDSA' && jwk['alg'] === algorithm.importParams)) ||
    ('use' in jwk && jwk['use'] !== 'sig') ||
    (typeof kid === 'string' && 'kid' in jwk && jwk['kid'] !== kid)
  ) {
    throw new TypeError('JWK is incompatible with the token');
  }

  // The JOSE algorithm was checked above. Some WebCrypto implementations use a curve-specific name.
  const key = { ...jwk };
  delete key['alg'];
  return key;
}

function readSecret({ value, format }: JwtKey): Uint8Array<ArrayBuffer> {
  if (format === 'text') return new TextEncoder().encode(value);
  const encoded = value.replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(encoded) || (/[+/]/.test(encoded) && /[-_]/.test(encoded))) {
    throw new TypeError('Invalid Base64 secret');
  }
  return decodeBase64(encoded);
}

export async function verifyJwt(token: string, key: JwtKey): Promise<VerificationResult> {
  let jwt;
  try {
    jwt = parseJwt(token);
  } catch {
    return { status: 'invalidToken' };
  }
  if (jwt.kind === 'jwe') return { status: 'invalidToken' };
  if (Object.hasOwn(jwt.header, 'crit')) return { status: 'unsupportedHeader' };

  const { alg, kid } = jwt.header;
  const bytes = decodeBase64(jwt.signature);
  const algorithm = signatureAlgorithm(alg, bytes.length);
  if (!algorithm) return { status: 'unsupportedAlgorithm' };
  if (!globalThis.crypto?.subtle) return { status: 'unavailable' };

  const subtle = globalThis.crypto.subtle;
  let imported: CryptoKey;
  let secretBytes: number | undefined;
  try {
    if (key.format === 'jwk') {
      const jwk = readJwk(key.value, kid, alg, algorithm);
      if (jwk.kty === 'oct') {
        if (typeof jwk.k !== 'string' || !jwk.k || !isBase64Url(jwk.k)) {
          throw new TypeError('Invalid JWK secret');
        }
        secretBytes = Math.floor((jwk.k.length * 3) / 4);
      }
      imported = await subtle.importKey('jwk', jwk, algorithm.importParams, false, ['verify']);
    } else if (key.format === 'pem' && algorithm.keyType !== 'oct') {
      const spki = readPublicKeyPem(key.value);
      imported = await subtle.importKey('spki', spki, algorithm.importParams, false, ['verify']);
    } else if ((key.format === 'text' || key.format === 'base64') && algorithm.keyType === 'oct') {
      const secret = readSecret(key);
      secretBytes = secret.length;
      imported = await subtle.importKey('raw', secret, algorithm.importParams, false, ['verify']);
    } else {
      return { status: 'invalidKey' };
    }
  } catch (error) {
    return {
      status:
        error instanceof Error && error.name === 'NotSupportedError' ? 'unavailable' : 'invalidKey',
    };
  }

  const shortSecret = lintJwt(jwt, 0, secretBytes).includes('shortSecret');
  try {
    // JOSE and WebCrypto both encode ECDSA as fixed-width R || S, including leading zeroes.
    const valid = await subtle.verify(
      algorithm.verifyParams,
      imported,
      bytes,
      new TextEncoder().encode(jwt.signingInput),
    );
    return { status: valid ? 'valid' : 'invalidSignature', shortSecret };
  } catch (error) {
    return {
      status:
        error instanceof Error && error.name === 'NotSupportedError'
          ? 'unavailable'
          : 'invalidSignature',
      shortSecret,
    };
  }
}
