import { LegacyParser } from './legacy';
import { UnifiedParser } from './unified';
import type { GcLog } from './model';

interface ProgressContext {
  signal: { throwIfAborted(): void };
  onProgress(fraction: number): void;
}

// Scan by newline offset. Splitting a large file up front would allocate an
// array and millions of temporary strings before the first progress update.
function* scan(input: string): Generator<number, GcLog> {
  const log: GcLog = { header: {}, events: [], unparsed: [] };
  const legacy = new LegacyParser(log);
  const unified = new UnifiedParser(log);
  let legacyFormat = false;
  let nextReport = 1 << 20;
  for (let offset = 0; offset < input.length;) {
    const newline = input.indexOf('\n', offset);
    const end = newline < 0 ? input.length : newline;
    const line = input.slice(offset, end).trimEnd();
    offset = end + 1;
    if (line) {
      if (
        /^(?:OpenJDK|Java HotSpot|CommandLine flags:|(?:\d{4}-\S+?: )?(?:[\d.]+: )?\[(?:GC |Full GC |CMS-))/.test(
          line,
        )
      )
        legacyFormat = true;
      if (legacyFormat) legacy.line(line);
      else unified.line(line);
    }
    if (offset >= nextReport && offset < input.length) {
      yield offset / input.length;
      nextReport = offset + (1 << 20);
    }
  }
  return log;
}

export function parseGcLog(input: string): GcLog {
  const scanner = scan(input);
  let step = scanner.next();
  while (!step.done) step = scanner.next();
  return step.value;
}

export async function parseGcLogWithProgress(
  input: string,
  context: ProgressContext,
): Promise<GcLog> {
  const scanner = scan(input);
  while (true) {
    context.signal.throwIfAborted();
    const step = scanner.next();
    if (step.done) {
      context.onProgress(1);
      return step.value;
    }
    context.onProgress(step.value);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}
