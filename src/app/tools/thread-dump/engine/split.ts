import { type ThreadDump } from './model';
import { parseJson } from './parse-json';
import { parseText } from './parse-text';

// Include jcmd's PID and the timestamp with the following VM banner. Anchor at
// line starts so log messages that merely mention a dump cannot split a stack.
const textHeader = /^(?:\d+:\r?\n)?(?:\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d+)?\r?\n)?Full thread dump /gm;

function splitJson(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '\\') i++;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) {
      parts.push(input.slice(start, i + 1));
      start = i + 1;
    }
  }
  const tail = input.slice(start);
  if (tail.trim()) parts.push(tail);
  return parts;
}

export function splitDumps(input: string): string[] {
  if (!input.trim()) return [];
  if (/^\s*\{\s*"threadDump"\s*:/.test(input)) return splitJson(input);
  const parts: string[] = [];
  let start = 0;
  let seenHeader = false;
  for (const header of input.matchAll(textHeader)) {
    if (seenHeader) {
      parts.push(input.slice(start, header.index));
      start = header.index;
    }
    seenHeader = true;
  }
  parts.push(input.slice(start));
  return parts;
}

export function parseThreadDumps(input: string): ThreadDump[] {
  return splitDumps(input).map(part => /^\s*\{\s*"threadDump"\s*:/.test(part) ? parseJson(part) : parseText(part));
}
