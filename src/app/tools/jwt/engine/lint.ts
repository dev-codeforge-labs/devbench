import type { ParsedJwt } from './parse-jwt';

export type JwtWarning =
  | 'unsigned'
  | 'shortSecret'
  | 'missingExpiration'
  | 'longLifetime'
  | 'futureNotBefore'
  | 'traversalKid'
  | 'remoteJku'
  | 'remoteX5u';

export function isNumericDate(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= 8.64e12;
}

function hasTraversal(kid: string): boolean {
  const decoded = kid
    .replace(/%25/gi, '%')
    .replace(/%2e/gi, '.')
    .replace(/%2f/gi, '/')
    .replace(/%5c/gi, '\\');
  return /(?:^|[/\\])\.\.(?:$|[/\\])/.test(decoded);
}

export function lintJwt(
  jwt: ParsedJwt,
  now = Date.now() / 1000,
  secretBytes?: number,
): JwtWarning[] {
  const warnings: JwtWarning[] = [];
  const { alg, kid } = jwt.header;
  if (alg === 'none') warnings.push('unsigned');
  if (
    (alg === 'HS256' || alg === 'HS384' || alg === 'HS512') &&
    secretBytes !== undefined &&
    secretBytes < 32
  ) {
    warnings.push('shortSecret');
  }
  if (typeof kid === 'string' && hasTraversal(kid)) warnings.push('traversalKid');
  if (Object.hasOwn(jwt.header, 'jku')) warnings.push('remoteJku');
  if (Object.hasOwn(jwt.header, 'x5u')) warnings.push('remoteX5u');
  if (jwt.kind === 'jws') {
    const { exp, nbf, iat } = jwt.payload;
    const start = isNumericDate(iat) ? iat : nbf;
    if (!Object.hasOwn(jwt.payload, 'exp')) warnings.push('missingExpiration');
    if (isNumericDate(exp) && isNumericDate(start) && exp - start > 24 * 60 * 60) {
      warnings.push('longLifetime');
    }
    if (isNumericDate(nbf) && nbf > now) warnings.push('futureNotBefore');
  }
  return warnings;
}
