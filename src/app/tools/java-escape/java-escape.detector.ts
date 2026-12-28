import type { Detection } from '../../core/registry/tool-definition';

export function detectUnicodeEscapes(input: string): Detection | null {
  return /^(?:\\u[\da-fA-F]{4}){2,}$/.test(input.trim())
    ? { toolId: 'java-escape', confidence: 0.8, reasonKey: 'java-escape.match' }
    : null;
}
