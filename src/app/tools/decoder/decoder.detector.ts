import type { Detection } from '../../core/registry/tool-definition';
import { base64 } from './engine/codecs/base64';
import { hex } from './engine/codecs/hex';

export function detectDecoder(input: string): Detection | null {
  for (const codec of [hex, base64]) {
    const confidence = codec.detect(input);
    if (confidence >= 0.9)
      return {
        toolId: 'decoder',
        confidence,
        reasonKey: 'decoder.match' + (codec === hex ? 'Hex' : 'Base64'),
      };
  }
  return null;
}
