import { diffArrays, diffChars } from 'diff';

export interface TextOptions {
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
  ignoreBlankLines?: boolean;
}

interface Line {
  number: number;
  raw: string;
  key: string;
}

interface Run {
  start: number;
  left: number;
  right: number;
  leftCount: number;
  rightCount: number;
  change: number | null;
}

export interface Part {
  text: string;
  changed: boolean;
}

export interface DisplayLine {
  number: number;
  parts: Part[];
}

export interface TextRow {
  index: number;
  change: number | null;
  left?: DisplayLine;
  right?: DisplayLine;
}

const previewLimit = 1024;
const fragment = (text: string, changed = false): Part => ({ text, changed });

export function splitLines(text: string): string[] {
  return text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}

function lines(text: string, options: TextOptions): Line[] {
  const result: Line[] = [];
  for (const [index, raw] of splitLines(text).entries()) {
    if (options.ignoreBlankLines && !raw.trim()) continue;
    let key = raw;
    if (options.ignoreWhitespace) key = raw.replace(/[^\S\n]+/g, '');
    if (options.ignoreCase) key = key.toLowerCase();
    result.push({ number: index + 1, raw, key });
  }
  return result;
}

export function commonEdges(
  left: readonly string[] | string,
  right: readonly string[] | string,
): [number, number] {
  const limit = Math.min(left.length, right.length);
  let prefix = 0;
  let suffix = 0;
  while (prefix < limit && left[prefix] === right[prefix]) prefix++;
  while (
    prefix + suffix < limit &&
    left[left.length - suffix - 1] === right[right.length - suffix - 1]
  )
    suffix++;
  return [prefix, suffix];
}

export function preview(text: string): string {
  return text.length <= previewLimit
    ? text
    : text.slice(0, previewLimit / 2) + '…' + text.slice(-previewLimit / 2);
}

function refine(before: string, after: string, ignoreCase: boolean): [Part[], Part[]] {
  const long = Math.max(before.length, after.length) > previewLimit;
  const [prefix, suffix] = long ? commonEdges(before, after) : [0, 0];
  const oldMiddle = before.slice(prefix, before.length - suffix);
  const newMiddle = after.slice(prefix, after.length - suffix);
  const leading = before.slice(Math.max(0, prefix - 80), prefix);
  const trailing = before.slice(before.length - suffix, before.length - Math.max(0, suffix - 80));
  const start = leading ? [fragment((prefix > 80 ? '…' : '') + leading)] : [];
  const end = trailing ? [fragment(trailing + (suffix > 80 ? '…' : ''))] : [];
  const oldParts = [...start];
  const newParts = [...start];
  const changes =
    Math.max(oldMiddle.length, newMiddle.length) <= previewLimit
      ? diffChars(oldMiddle, newMiddle, { ignoreCase, maxEditLength: 128 })
      : undefined;
  if (!changes) {
    oldParts.push(fragment(preview(oldMiddle), true));
    newParts.push(fragment(preview(newMiddle), true));
  } else {
    let offset = 0;
    const original = Array.from(oldMiddle);
    for (const change of changes) {
      if (!change.added) {
        oldParts.push(
          fragment(original.slice(offset, offset + change.count).join(''), change.removed),
        );
        offset += change.count;
      }
      if (!change.removed) newParts.push(fragment(change.value, change.added));
    }
  }
  return [oldParts.concat(end), newParts.concat(end)];
}

function ending(raw: string): string {
  if (raw.endsWith('\r\n')) return 'CRLF';
  return raw.endsWith('\n') ? 'LF' : 'EOF';
}

export function textDiff(before: string, after: string, options: TextOptions = {}) {
  const leftLines = lines(before, options);
  const rightLines = lines(after, options);
  const leftKeys = leftLines.map((line) => line.key);
  const rightKeys = rightLines.map((line) => line.key);
  const parts = diffArrays(leftKeys, rightKeys, { timeout: 1000 });
  const runs: Run[] = [];
  const changes: number[] = [];
  let total = 0;
  let left = 0;
  let right = 0;

  function addRun(leftCount: number, rightCount: number, changed: boolean) {
    if (!leftCount && !rightCount) return;
    const change = changed ? changes.push(total) - 1 : null;
    runs.push({ start: total, left, right, leftCount, rightCount, change });
    total += Math.max(leftCount, rightCount);
    left += leftCount;
    right += rightCount;
  }

  if (parts) {
    let removed = 0;
    let added = 0;
    for (const part of parts) {
      if (part.removed) removed += part.count;
      else if (part.added) added += part.count;
      else {
        addRun(removed, added, true);
        addRun(part.count, part.count, false);
        removed = added = 0;
      }
    }
    addRun(removed, added, true);
  } else {
    const [prefix, suffix] = commonEdges(leftKeys, rightKeys);
    addRun(prefix, prefix, false);
    addRun(leftKeys.length - prefix - suffix, rightKeys.length - prefix - suffix, true);
    addRun(suffix, suffix, false);
  }

  function row(run: Run, index: number): TextRow {
    const offset = index - run.start;
    const oldLine = offset < run.leftCount ? leftLines[run.left + offset] : undefined;
    const newLine = offset < run.rightCount ? rightLines[run.right + offset] : undefined;
    const before = (oldLine?.raw ?? '').replace(/\r?\n$/, '');
    const after = (newLine?.raw ?? '').replace(/\r?\n$/, '');
    const changed = run.change !== null;
    const [oldParts, newParts] =
      changed && oldLine && newLine
        ? refine(before, after, options.ignoreCase ?? false)
        : [[fragment(preview(before))], [fragment(preview(after))]];
    if (changed && oldLine && newLine && ending(oldLine.raw) !== ending(newLine.raw)) {
      oldParts.push(fragment(' [' + ending(oldLine.raw) + ']', true));
      newParts.push(fragment(' [' + ending(newLine.raw) + ']', true));
    }
    return {
      index,
      change: run.change,
      left: oldLine && { number: oldLine.number, parts: oldParts },
      right: newLine && { number: newLine.number, parts: newParts },
    };
  }

  return {
    total,
    changes,
    coarse: parts === undefined,
    rows(start: number, count: number): TextRow[] {
      let low = 0;
      let high = runs.length;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (runs[mid].start <= start) low = mid + 1;
        else high = mid;
      }
      const rows: TextRow[] = [];
      let runIndex = Math.max(0, low - 1);
      for (let index = start; index < Math.min(total, start + count); index++) {
        if (runs[runIndex + 1]?.start === index) runIndex++;
        rows.push(row(runs[runIndex], index));
      }
      return rows;
    },
  };
}
