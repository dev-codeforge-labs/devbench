import { gzipHeader, zlibHeader, type Codec } from '../codec';

const maxInflatedBytes = 200_000_000;
function compression(
  id: 'gzip' | 'zlib' | 'deflate-raw',
  header: (bytes: Uint8Array) => boolean,
): Codec {
  return {
    id,
    detect: (value) =>
      typeof value !== 'string' && header(value) ? (id === 'deflate-raw' ? 0.55 : 1) : 0,
    async decode(value, signal) {
      if (typeof value === 'string') throw new TypeError('Expected compressed bytes');
      const source = new ReadableStream<Uint8Array<ArrayBuffer>>({
        start(controller) {
          controller.enqueue(value);
          controller.close();
        },
      });
      const reader = source
        .pipeThrough(new DecompressionStream(id === 'zlib' ? 'deflate' : id), { signal })
        .getReader();
      const parts: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.length;
          if (size > maxInflatedBytes) {
            await reader.cancel();
            throw new RangeError('Inflated file exceeds size limit');
          }
          parts.push(chunk.value);
        }
      } finally {
        reader.releaseLock();
      }
      const result = new Uint8Array(size);
      let offset = 0;
      for (const part of parts) {
        result.set(part, offset);
        offset += part.length;
      }
      return result;
    },
  };
}
export const gzip = compression('gzip', gzipHeader);
export const zlib = compression('zlib', zlibHeader);
// Raw deflate has no magic number. Reject reserved block types, then validate by inflating.
export const deflateRaw = compression('deflate-raw', (b) => b.length >= 2 && (b[0] & 6) !== 6);
