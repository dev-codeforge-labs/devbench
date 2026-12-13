import { YAMLException } from 'js-yaml';
import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { JsonPathError } from './engine/jsonpath';
import { NonFiniteNumberError, workbench, type WorkbenchOptions } from './engine/operations';
import type { Format, Warning } from './engine/parse-any';
import { JsonSyntaxError, type JsonHint } from './engine/parse-json-strict';

export interface WorkbenchRequest {
  input: string | File;
  options: WorkbenchOptions;
}

export type WorkbenchResult =
  | { kind: 'valid'; warnings: Warning[] }
  | { kind: 'output'; format: Format; warnings: Warning[]; text: string; download?: Blob }
  | { kind: 'syntax'; format: Format; line: number; column: number; hint?: JsonHint }
  | { kind: 'path'; column: number }
  | { kind: 'failed' | 'nonFinite' };

async function readInput(file: File, context: EngineContext): Promise<string> {
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  const parts: string[] = [];
  let bytes = 0;
  for await (const chunk of readFileChunks(file, undefined, context)) {
    parts.push(decoder.decode(chunk, { stream: true }));
    bytes += chunk.byteLength;
    context.onProgress((bytes / file.size) * 0.8);
  }
  parts.push(decoder.decode());
  return parts.join('');
}

export async function processInput(
  { input, options }: WorkbenchRequest,
  context: EngineContext,
): Promise<WorkbenchResult> {
  const text = typeof input === 'string' ? input : await readInput(input, context);
  try {
    const { output, format, warnings } = workbench(text, options);
    if (output === undefined) return { kind: 'valid', warnings };
    const download =
      output.length > 65536
        ? new Blob([output], { type: format === 'json' ? 'application/json' : 'application/yaml' })
        : undefined;
    return {
      kind: 'output',
      format,
      warnings,
      text: download ? output.slice(0, 4096) : output,
      download,
    };
  } catch (error) {
    if (error instanceof JsonSyntaxError) {
      return {
        kind: 'syntax',
        format: 'json',
        line: error.line,
        column: error.column,
        hint: error.hint,
      };
    }
    if (error instanceof YAMLException && error.mark) {
      return {
        kind: 'syntax',
        format: 'yaml',
        line: error.mark.line + 1,
        column: error.mark.column + 1,
      };
    }
    if (error instanceof JsonPathError) return { kind: 'path', column: error.column };
    if (error instanceof NonFiniteNumberError) return { kind: 'nonFinite' };
    return { kind: 'failed' };
  } finally {
    context.onProgress(1);
  }
}
