import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { parsePrefixes } from './engine/classify';
import { analyzeLog, type LogAnalysis } from './engine/log-mode';
import { analyzeTrace, type ExceptionView } from './engine/trace-view';

export interface StackTraceOptions {
  mode: 'trace' | 'log';
  user: string;
  framework: string;
  signatureFrames: number;
}

export interface StackTraceRequest {
  input: string | File;
  options: StackTraceOptions;
}

type StackTraceAnalysis =
  | { mode: 'trace'; exceptions: ExceptionView[]; inferredPackage?: string }
  | ({ mode: 'log' } & LogAnalysis);

export type StackTraceResult = StackTraceAnalysis & { processingMs: number };

export const maxSignatureFrames = 20;

export function isSignatureDepth(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= maxSignatureFrames
  );
}

export function readStackTraceState(value: unknown): StackTraceOptions & { text: string } {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('text' in value) ||
    typeof value.text !== 'string' ||
    !('mode' in value) ||
    (value.mode !== 'log' && value.mode !== 'trace') ||
    !('user' in value) ||
    typeof value.user !== 'string' ||
    !('framework' in value) ||
    typeof value.framework !== 'string' ||
    !('signatureFrames' in value) ||
    !isSignatureDepth(value.signatureFrames)
  ) {
    throw new Error('Invalid stack trace state');
  }
  return {
    text: value.text,
    mode: value.mode,
    user: value.user,
    framework: value.framework,
    signatureFrames: value.signatureFrames,
  };
}

export async function analyzeStackTraceInput(
  { input, options }: StackTraceRequest,
  { signal, onProgress }: EngineContext,
): Promise<StackTraceResult> {
  const started = performance.now();
  const readWeight = typeof input === 'string' ? 0 : 0.2;
  let text: string;
  if (typeof input === 'string') {
    text = input;
  } else {
    const parts: string[] = [];
    const decoder = new TextDecoder();
    let bytes = 0;
    for await (const chunk of readFileChunks(input, undefined, { signal })) {
      parts.push(decoder.decode(chunk, { stream: true }));
      bytes += chunk.length;
      onProgress((bytes / input.size) * readWeight);
    }
    parts.push(decoder.decode());
    text = parts.join('');
  }
  const progress = (fraction: number) => {
    signal.throwIfAborted();
    onProgress(readWeight + (1 - readWeight) * fraction);
  };
  const classification = {
    userPrefixes: parsePrefixes(options.user),
    frameworkPrefixes: parsePrefixes(options.framework),
  };
  const result: StackTraceAnalysis =
    options.mode === 'log'
      ? { mode: 'log', ...analyzeLog(text, classification, options.signatureFrames, progress) }
      : { mode: 'trace', ...analyzeTrace(text, classification, progress) };
  progress(1);
  return { ...result, processingMs: performance.now() - started };
}
