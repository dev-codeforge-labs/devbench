import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { isNumericDate, lintJwt, type JwtWarning } from './engine/lint';
import { parseJwt } from './engine/parse-jwt';
import { verifyJwt, type JwtKey, type VerificationResult } from './engine/verify';

export const claimNames = [
  'iss',
  'sub',
  'aud',
  'exp',
  'nbf',
  'iat',
  'jti',
  'azp',
  'scope',
  'roles',
  'groups',
  'tid',
] as const;
export type TimeClaim = 'exp' | 'nbf' | 'iat';

export interface Preview {
  text: string;
  download?: Blob;
}

export type JwtInspection =
  | { kind: 'empty' | 'invalid' }
  | {
      kind: 'jws' | 'jwe';
      header: Preview;
      payload?: Preview;
      claims: (typeof claimNames)[number][];
      times: Partial<Record<TimeClaim, number | null>>;
      warnings: JwtWarning[];
      fileToken?: string;
    };

export interface JwtRequest {
  input: string | File;
  key?: JwtKey;
}

export type JwtResult = { inspection: JwtInspection } | { verification: VerificationResult };

function preview(text: string): Preview {
  return text.length <= 65_536
    ? { text }
    : { text: text.slice(0, 65_536), download: new Blob([text], { type: 'application/json' }) };
}

async function tokenText(input: string | File, context: EngineContext): Promise<string> {
  if (typeof input === 'string') return input;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const chunks: string[] = [];
  let read = 0;
  for await (const chunk of readFileChunks(input, undefined, context)) {
    chunks.push(decoder.decode(chunk, { stream: true }));
    read += chunk.length;
    context.onProgress((read / input.size) * 0.8);
  }
  chunks.push(decoder.decode());
  return chunks.join('');
}

export async function inspectInput(
  { input, key }: JwtRequest,
  context: EngineContext,
): Promise<JwtResult> {
  try {
    const token = await tokenText(input, context);
    if (key) return { verification: await verifyJwt(token, key) };
    if (!token.trim()) return { inspection: { kind: 'empty' } };

    const jwt = parseJwt(token);
    const payload = jwt.kind === 'jws' ? jwt.payload : {};
    const times: Partial<Record<TimeClaim, number | null>> = {};
    for (const name of ['exp', 'nbf', 'iat'] as const) {
      if (Object.hasOwn(payload, name)) {
        const value = payload[name];
        times[name] = isNumericDate(value) ? value : null;
      }
    }
    return {
      inspection: {
        kind: jwt.kind,
        header: preview(jwt.headerText),
        payload: jwt.kind === 'jws' ? preview(jwt.payloadText) : undefined,
        claims: claimNames.filter((name) => Object.hasOwn(payload, name)),
        times,
        warnings: lintJwt(jwt, Infinity),
        fileToken: typeof input !== 'string' && input.size <= 256 * 1024 ? token : undefined,
      },
    };
  } catch {
    return key ? { verification: { status: 'invalidToken' } } : { inspection: { kind: 'invalid' } };
  } finally {
    context.onProgress(1);
  }
}
