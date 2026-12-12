import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';

export interface EchoResult {
  text: string;
  clipped: boolean;
}

// A file may be 200 MB. Keep only a short tail for the output pane.
const previewLength = 4096;

export async function echoInput(input: string | File, context: EngineContext): Promise<EchoResult> {
  if (typeof input === 'string') return { text: input, clipped: false };
  const decoder = new TextDecoder();
  let text = '';
  let characters = 0;
  let bytes = 0;
  function append(chunk: string): void {
    characters += chunk.length;
    text = (text + chunk).slice(-previewLength);
  }
  for await (const chunk of readFileChunks(input, undefined, context)) {
    append(decoder.decode(chunk, { stream: true }));
    bytes += chunk.byteLength;
    context.onProgress(bytes / input.size);
  }
  append(decoder.decode());
  return { text, clipped: characters > previewLength };
}
