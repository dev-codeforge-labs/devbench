import { deflateRawSync, deflateSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { gzip, zlib, deflateRaw } from './compression';
describe('compression', () => {
  it('inflates gzip, zlib and raw deflate', async () => {
    const message = 'Compressed UTF-8 · λ';
    for (const [codec, compress] of [
      [gzip, gzipSync],
      [zlib, deflateSync],
      [deflateRaw, deflateRawSync],
    ] as const) {
      const bytes = Uint8Array.from(compress(message));
      expect(codec.detect(bytes)).toBeGreaterThan(0.5);
      await expect(codec.decode(bytes)).resolves.toEqual(
        Uint8Array.from(new TextEncoder().encode(message)),
      );
      await expect(codec.decode(bytes.slice(0, -2))).rejects.toThrow();
    }
  });
});
