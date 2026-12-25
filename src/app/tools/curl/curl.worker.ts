import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { readCommand, type CurlInput } from './engine/convert';

defineWorkerHandler(async ({ source, shell }: CurlInput, context) => {
  context.onProgress(0);
  const text = typeof source === 'string' ? source : await source.text();
  const result = readCommand(text, shell);
  context.onProgress(1);
  return result;
});
