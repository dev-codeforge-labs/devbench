import { describe, expect, it } from 'vitest';
import { lintJwt } from './lint';
import { parseJwt } from './parse-jwt';

function inspect(header: Record<string, unknown>, payload: Record<string, unknown>) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return parseJwt(`${part(header)}.${part(payload)}.`);
}

describe('lintJwt', () => {
  it('flags alg none, short HS secret, missing exp, long lifetime', () => {
    expect(lintJwt(inspect({ alg: 'none' }, {}), 100)).toEqual(['unsigned', 'missingExpiration']);
    const jwt = inspect({ alg: 'HS256' }, { exp: 86501, iat: 100 });
    expect(lintJwt(jwt, 100, 31)).toEqual(['shortSecret', 'longLifetime']);
    expect(lintJwt(jwt, 100, 32)).toEqual(['longLifetime']);
    expect(lintJwt(inspect({ alg: 'HS256' }, { exp: 86500, iat: 100 }), 100)).toEqual([]);
  });

  it('flags a future nbf, traversal-style kid and remote key headers', () => {
    const header = {
      alg: 'RS256',
      kid: 'keys%255c%252e%252e%2Fpublic',
      jku: 'https://example.test/keys',
      x5u: 'https://example.test/cert',
    };
    expect(lintJwt(inspect(header, { exp: 200, nbf: 101 }), 100)).toEqual([
      'traversalKid',
      'remoteJku',
      'remoteX5u',
      'futureNotBefore',
    ]);
    expect(
      lintJwt(inspect({ alg: 'RS256', kid: 'keys/a..b' }, { exp: 200, nbf: 100 }), 100),
    ).toEqual([]);
  });
});
