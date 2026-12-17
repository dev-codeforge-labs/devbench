import { createTwoFilesPatch, FILE_HEADERS_ONLY, formatPatch } from 'diff';
import { commonEdges, splitLines } from './text-diff';

export function unifiedDiff(
  before: string,
  after: string,
  context = 3,
  oldFileName = 'before.txt',
  newFileName = 'after.txt',
): string {
  if (!Number.isSafeInteger(context) || context < 0) throw new RangeError('Invalid patch context');

  const patch = createTwoFilesPatch(oldFileName, newFileName, before, after, undefined, undefined, {
    context,
    timeout: 1000,
    headerOptions: FILE_HEADERS_ONLY,
  });
  if (patch !== undefined) return patch;

  // Keep the patch applicable even when the edit search reaches its time limit.
  const oldLines = splitLines(before);
  const newLines = splitLines(after);
  const [prefix, suffix] = commonEdges(oldLines, newLines);
  const start = Math.max(0, prefix - context);
  const tail = Math.min(suffix, context);
  const lines: string[] = [];
  function append(source: string[], from: number, to: number, marker: string) {
    for (let index = from; index < to; index++) {
      const line = source[index];
      const terminated = line.endsWith('\n');
      lines.push(marker + (terminated ? line.slice(0, -1) : line));
      if (!terminated) lines.push('\\ No newline at end of file');
    }
  }

  append(oldLines, start, prefix, ' ');
  append(oldLines, prefix, oldLines.length - suffix, '-');
  append(newLines, prefix, newLines.length - suffix, '+');
  append(oldLines, oldLines.length - suffix, oldLines.length - suffix + tail, ' ');
  return formatPatch(
    {
      oldFileName,
      newFileName,
      oldHeader: undefined,
      newHeader: undefined,
      hunks: [
        {
          oldStart: start + 1,
          newStart: start + 1,
          oldLines: oldLines.length - suffix + tail - start,
          newLines: newLines.length - suffix + tail - start,
          lines,
        },
      ],
    },
    FILE_HEADERS_ONLY,
  );
}
