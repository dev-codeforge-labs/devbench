import type { Detection } from '../../core/registry/tool-definition';
import { decodeObject, isBase64Url } from './engine/compact';

export function detectJwt(input: string): Detection | null {
  const parts = input.trim().split('.', 4);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts.every(isBase64Url)) return null;
  try {
    decodeObject(parts[0]);
    return { toolId: 'jwt', confidence: 1, reasonKey: 'jwt.matchCompact' };
  } catch {
    return null;
  }
}
