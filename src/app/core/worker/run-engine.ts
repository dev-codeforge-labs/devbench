import { abortError, type Engine } from './protocol';
import type { RunOptions, WorkerClient } from './worker-client';

type EngineInput = string | Blob | ArrayBuffer | ArrayBufferView;

interface EngineOptions<TReq, TRes> extends RunOptions {
  inline: Engine<TReq, TRes>;
  worker: Pick<WorkerClient<TReq, TRes>, 'run'>;
  inlineThreshold?: number;
}

function fitsInline(input: EngineInput, limit: number): boolean {
  if (typeof input === 'string') {
    // UTF-8 needs one to three bytes per UTF-16 code unit. Only encode borderline inputs.
    if (input.length > limit) return false;
    return input.length * 3 <= limit || new TextEncoder().encode(input).byteLength <= limit;
  }
  return ('size' in input ? input.size : input.byteLength) <= limit;
}

export async function runEngine<TReq extends EngineInput, TRes>(
  input: TReq,
  { inline, worker, inlineThreshold = 256 * 1024, ...options }: EngineOptions<TReq, TRes>,
): Promise<TRes> {
  if (options.signal?.aborted) throw abortError();
  if (!fitsInline(input, inlineThreshold)) return worker.run(input, options);
  return inline(input, {
    signal: options.signal ?? new AbortController().signal,
    onProgress: options.onProgress ?? (() => {}),
  });
}
