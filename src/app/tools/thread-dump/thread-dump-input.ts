import type { Engine } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { type CaptureInput, type Query, type Response, ThreadDumpSession } from './engine/session';

export type Request = Query | { kind: 'load'; input: string | File[] };

async function* readCaptures(
  files: File[],
  signal: AbortSignal,
  onProgress: (progress: number) => void,
): AsyncGenerator<CaptureInput> {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  let read = 0;
  for (const file of files) {
    const decoder = new TextDecoder();
    const parts: string[] = [];
    for await (const chunk of readFileChunks(file, undefined, { signal })) {
      parts.push(decoder.decode(chunk, { stream: true }));
      read += chunk.length;
      onProgress((0.9 * read) / total);
    }
    parts.push(decoder.decode());
    yield { text: parts.join(''), file: file.name };
  }
}

export function createThreadDumpPipeline(): Engine<Request, Response> {
  const session = new ThreadDumpSession();
  return async (request, { signal, onProgress }) => {
    if (request.kind !== 'load') return session.query(request);
    const input =
      typeof request.input === 'string'
        ? [{ text: request.input }]
        : readCaptures(request.input, signal, onProgress);
    const result = await session.load(input);
    onProgress(1);
    return result;
  };
}
