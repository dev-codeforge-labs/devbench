import type { Detection } from '../../core/registry/tool-definition';
import { detectUuidOrUlid } from './engine/patterns';
export function detectUuid(input: string): Detection | null {
  const value = input.trim();
  if (value.length > 36 || !detectUuidOrUlid(value)) return null;
  return { toolId: 'uuid', confidence: 0.99, reasonKey: 'uuid.match' };
}
