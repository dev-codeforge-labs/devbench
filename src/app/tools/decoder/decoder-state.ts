import { codecIds } from './engine/codec';
import type { ChainOptions } from './engine/decode-chain';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function knownCodec(value: unknown): boolean {
  return codecIds.some((id) => value === id);
}
function layerMap(value: unknown, valid: (entry: unknown) => boolean): boolean {
  return (
    record(value) &&
    Object.entries(value).every(([key, entry]) => /^[0-7]$/.test(key) && valid(entry))
  );
}
function validOptions(value: unknown): value is ChainOptions {
  if (!record(value)) return false;
  const { maxDepth, forced, skipped } = value;
  return (
    (maxDepth === undefined ||
      (typeof maxDepth === 'number' &&
        Number.isInteger(maxDepth) &&
        maxDepth >= 0 &&
        maxDepth <= 8)) &&
    (forced === undefined || layerMap(forced, knownCodec)) &&
    (skipped === undefined ||
      layerMap(skipped, (ids) => Array.isArray(ids) && ids.every(knownCodec)))
  );
}
export function decoderState(value: unknown) {
  if (!record(value)) throw new TypeError('Invalid decoder state');
  const { text, useEditor, options = {} } = value;
  if (typeof text !== 'string' || typeof useEditor !== 'boolean' || !validOptions(options))
    throw new TypeError('Invalid decoder state');
  return { text, useEditor, options };
}
