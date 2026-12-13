import { describe, expect, it } from 'vitest';
import { decoder } from './tool';
describe('decoder detector', () => {
  it('detects base64 json with high confidence', () => {
    const encoded = btoa(JSON.stringify({ value: 'sample' }));
    expect(decoder.detect?.(encoded)).toEqual({
      toolId: 'decoder',
      confidence: 0.94,
      reasonKey: 'decoder.matchBase64',
    });
    expect(decoder.detect?.('before ' + encoded)).toBeNull();
    expect(decoder.detect?.('Hello')).toBeNull();
  });
  it('recognizes hex text and gzip magic in either encoding', () => {
    for (const input of ['48656c6c6f', '1f8b0800', btoa(String.fromCharCode(31, 139, 8, 0))]) {
      expect(decoder.detect?.(input)?.confidence).toBeGreaterThan(0.9);
    }
    expect(decoder.detect?.('ff00fe')).toBeNull();
  });
});
