import type { Detection } from '../../core/registry/tool-definition';
import { isCidr, listTokens } from './engine/address';

export function detectCidr(input: string): Detection | null {
  if (!input.includes('/')) return null;
  const tokens = [...new Set(listTokens(input))];
  return tokens.length && tokens.every(isCidr)
    ? { toolId: 'cidr', confidence: 1, reasonKey: 'cidr.match' }
    : null;
}
