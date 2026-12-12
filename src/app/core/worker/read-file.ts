import { abortError } from './protocol';

function readChunk(blob: Blob, signal?: AbortSignal): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) throw abortError();
    const reader = new FileReader();
    const abort = () => reader.abort();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(abortError());
    reader.onloadend = () => signal?.removeEventListener('abort', abort);
    reader.readAsArrayBuffer(blob);
    signal?.addEventListener('abort', abort, { once: true });
  });
}

export async function* readFileChunks(
  file: Blob,
  chunkSize = 1024 * 1024,
  { signal }: { signal?: AbortSignal } = {},
): AsyncGenerator<Uint8Array<ArrayBuffer>> {
  if (!Number.isSafeInteger(chunkSize) || chunkSize <= 0)
    throw new RangeError('Invalid chunk size');
  if (signal?.aborted) throw abortError();
  for (let offset = 0; offset < file.size; offset += chunkSize) {
    const buffer = await readChunk(file.slice(offset, offset + chunkSize), signal);
    if (signal?.aborted) throw abortError();
    yield new Uint8Array(buffer);
  }
}

export async function readFileText(
  file: Blob,
  options: { signal?: AbortSignal } = {},
): Promise<string> {
  const decoder = new TextDecoder();
  const parts: string[] = [];
  for await (const chunk of readFileChunks(file, undefined, options)) {
    parts.push(decoder.decode(chunk, { stream: true }));
  }
  parts.push(decoder.decode());
  return parts.join('');
}
