import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { createFileHasher, hashBytes, type HashAlgorithm } from './engine/hash';

export interface HashRequest {
  input: string | File;
  algorithm: HashAlgorithm;
  key: string;
}

export async function processInput(
  { input, algorithm, key }: HashRequest,
  { signal, onProgress }: EngineContext,
): Promise<Uint8Array<ArrayBuffer>> {
  signal.throwIfAborted();
  if (typeof input === 'string') {
    const digest = await hashBytes(algorithm, new TextEncoder().encode(input), key);
    signal.throwIfAborted();
    onProgress(1);
    return digest;
  }

  const hasher = createFileHasher(algorithm);
  // WebCrypto needs a contiguous buffer for the algorithms without an incremental implementation.
  const buffer = hasher ? undefined : new Uint8Array(input.size);
  let offset = 0;
  for await (const chunk of readFileChunks(input, undefined, { signal })) {
    hasher?.update(chunk);
    buffer?.set(chunk, offset);
    offset += chunk.length;
    onProgress(offset / input.size);
  }
  const digest = buffer ? await hashBytes(algorithm, buffer, key) : hasher!.digest();
  signal.throwIfAborted();
  onProgress(1);
  return digest;
}
