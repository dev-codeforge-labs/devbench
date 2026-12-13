import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { decodeChain, hexDump, type ChainOptions, type Step } from './engine/decode-chain';
import type { CodecId, Value } from './engine/codec';

export interface DecoderRequest {
  input: string | File;
  options: ChainOptions;
}
export interface DecoderResult {
  steps: Step[];
  text: string;
  clipped: boolean;
  download?: Blob;
  binary?: boolean;
  failed?: CodecId;
}

export async function decodeInput(
  { input, options }: DecoderRequest,
  context: EngineContext,
): Promise<DecoderResult> {
  let value: Value;
  if (typeof input === 'string') {
    value = input;
  } else {
    const bytes = new Uint8Array(input.size);
    let offset = 0;
    for await (const chunk of readFileChunks(input, undefined, context)) {
      bytes.set(chunk, offset);
      offset += chunk.length;
      context.onProgress((offset / input.size) * 0.8);
    }
    value = bytes;
  }
  const { steps, output, failed } = await decodeChain(value, options, context.signal);
  context.onProgress(1);
  if (typeof output === 'string') {
    const clipped = output.length > 65536;
    return {
      steps,
      failed,
      text: clipped ? output.slice(-4096) : output,
      clipped,
      download: clipped ? new Blob([output], { type: 'text/plain;charset=utf-8' }) : undefined,
    };
  }
  return {
    steps,
    failed,
    binary: true,
    text: hexDump(output.subarray(0, 4096)),
    clipped: output.length > 4096,
    download: new Blob([output], { type: 'application/octet-stream' }),
  };
}
