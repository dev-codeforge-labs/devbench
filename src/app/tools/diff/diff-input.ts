import type { EngineContext } from '../../core/worker/protocol';
import { readFileChunks } from '../../core/worker/read-file';
import { semanticDiff, type SemanticChange, type SemanticResult } from './engine/semantic-diff';
import { preview, textDiff, type TextOptions, type TextRow } from './engine/text-diff';
import { unifiedDiff } from './engine/unified';

export type DiffSource = string | File;

export interface DiffOptions extends TextOptions {
  mode: 'text' | 'semantic';
  key: string;
}

export type DiffRequest =
  | { kind: 'compare'; left: DiffSource; right: DiffSource; options: DiffOptions }
  | { kind: 'page'; start?: number; change?: number }
  | { kind: 'patch'; context: number };

export interface SemanticRow {
  kind: SemanticChange['kind'];
  path: string;
  before?: string;
  after?: string;
}

export interface DiffPage {
  kind: 'page';
  mode: DiffOptions['mode'];
  start: number;
  size: number;
  total: number;
  changes: number;
  target?: number;
  coarse?: boolean;
  textRows: TextRow[];
  semanticRows: SemanticRow[];
}

export type DiffResponse =
  DiffPage | Extract<SemanticResult, { kind: 'invalid' }> | { kind: 'patch'; blob: Blob };

const pageSize = 60;
type Comparison =
  | { mode: 'text'; result: ReturnType<typeof textDiff> }
  | { mode: 'semantic'; result: SemanticChange[] };

interface DocumentPair {
  left: string;
  right: string;
  leftName: string;
  rightName: string;
}

let comparison: Comparison | undefined;
let documents: DocumentPair | undefined;

async function read(
  source: DiffSource,
  context: EngineContext,
  progressStart: number,
): Promise<string> {
  const progressSize = 0.35;
  if (typeof source === 'string') {
    context.onProgress(progressStart + progressSize);
    return source;
  }
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  const parts: string[] = [];
  let bytes = 0;
  for await (const chunk of readFileChunks(source, undefined, context)) {
    parts.push(decoder.decode(chunk, { stream: true }));
    bytes += chunk.byteLength;
    context.onProgress(progressStart + (progressSize * bytes) / source.size);
  }
  parts.push(decoder.decode());
  return parts.join('');
}

function display(value: unknown): string {
  return preview(JSON.stringify(value) ?? String(value));
}

function semanticRow(change: SemanticChange): SemanticRow {
  return {
    kind: change.kind,
    path: preview(change.path),
    before: 'before' in change ? display(change.before) : undefined,
    after: 'after' in change ? display(change.after) : undefined,
  };
}

function getPage(model: Comparison, start = 0, change?: number): DiffPage {
  const total = model.mode === 'text' ? model.result.total : model.result.length;
  const target =
    change === undefined
      ? undefined
      : model.mode === 'text'
        ? model.result.changes[change]
        : change;
  // Include a few lines above the selected change when it falls near a page boundary.
  if (target !== undefined) start = Math.max(0, target - 3);
  const end = start + pageSize;
  return {
    kind: 'page',
    mode: model.mode,
    start,
    size: pageSize,
    total,
    changes: model.mode === 'text' ? model.result.changes.length : total,
    target,
    coarse: model.mode === 'text' && model.result.coarse,
    textRows: model.mode === 'text' ? model.result.rows(start, pageSize) : [],
    semanticRows: model.mode === 'semantic' ? model.result.slice(start, end).map(semanticRow) : [],
  };
}

export async function processDiff(
  request: DiffRequest,
  context: EngineContext,
): Promise<DiffResponse> {
  switch (request.kind) {
    case 'page':
      if (!comparison) throw new Error('Compare inputs before requesting a page');
      return getPage(comparison, request.start, request.change);
    case 'patch': {
      if (!documents) throw new Error('Compare inputs before requesting a patch');
      const { left, right, leftName, rightName } = documents;
      const patch = unifiedDiff(left, right, request.context, leftName, rightName);
      context.onProgress(1);
      return { kind: 'patch', blob: new Blob([patch], { type: 'text/plain;charset=utf-8' }) };
    }
    case 'compare': {
      comparison = documents = undefined;
      const left = await read(request.left, context, 0);
      const right = await read(request.right, context, 0.35);
      const { options } = request;
      if (options.mode === 'semantic') {
        const result = semanticDiff(left, right, options.key);
        if (result.kind === 'invalid') return result;
        comparison = { mode: 'semantic', result: result.changes };
      } else {
        comparison = { mode: 'text', result: textDiff(left, right, options) };
      }
      documents = {
        left,
        right,
        leftName: typeof request.left === 'string' ? 'before.txt' : request.left.name,
        rightName: typeof request.right === 'string' ? 'after.txt' : request.right.name,
      };
      context.onProgress(1);
      return getPage(comparison);
    }
  }
}
