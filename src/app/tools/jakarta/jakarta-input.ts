import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { unifiedDiff } from '../diff/engine/unified';
import type { Edition } from './engine/mappings';
import { rewriteJakarta, type RewriteResult } from './engine/rewrite';

export interface JakartaRequest {
  source: string | File;
  edition: Edition;
  includeProse: boolean;
}

export interface JakartaOutput extends RewriteResult {
  diff: string;
}

export async function processJakarta(
  request: JakartaRequest,
  context: EngineContext,
): Promise<JakartaOutput> {
  const { source, edition, includeProse } = request;
  let text: string;
  if (typeof source === 'string') {
    text = source;
  } else {
    const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
    const parts: string[] = [];
    let bytes = 0;
    for await (const chunk of readFileChunks(source, undefined, context)) {
      parts.push(decoder.decode(chunk, { stream: true }));
      bytes += chunk.byteLength;
      context.onProgress((0.7 * bytes) / source.size);
    }
    parts.push(decoder.decode());
    text = parts.join('');
  }
  context.onProgress(0.7);
  const result = rewriteJakarta(text, edition, includeProse);
  context.onProgress(0.9);
  return { ...result, diff: result.text === text ? '' : unifiedDiff(text, result.text) };
}
