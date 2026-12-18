import type { ThreadDump, ThreadInfo } from '../model';

const parkFrame = /^(?:[^/]+\/)?(?:jdk\.internal\.misc|sun\.misc)\.Unsafe\.park\(/;
const poolIdleFrame = /^(?:[^/]+\/)?(?:java\.util\.concurrent\.(?:ThreadPoolExecutor\.getTask|ForkJoinPool\.(?:awaitWork|awaitPoolWork))|org\.apache\.tomcat\.util\.threads\.ThreadPoolExecutor\.getTask)\(/;

export function isIdle(thread: ThreadInfo): boolean {
  if (!['WAITING', 'TIMED_WAITING', 'UNKNOWN'].includes(thread.state)) return false;
  return (thread.locks.parkingFor !== undefined || parkFrame.test(thread.frames[0] ?? '')) &&
    thread.frames.some(frame => poolIdleFrame.test(frame));
}

// HotSpot text puts the module in the location; JSON prefixes the method with it.
function comparableFrame(frame: string): string {
  return frame.replace(/^([^()]+)\(([\w.]+)(?:@[^/()]+)?\/([^()]+)\)$/, '$2/$1($3)');
}

function identity(thread: ThreadInfo): string | undefined {
  if (thread.id !== undefined) return 'java:' + thread.id;
  if (thread.tid !== undefined) return 'vm:' + thread.tid;
  if (thread.nid !== undefined) return 'native:' + thread.nid;
  return undefined;
}

export interface ThreadComparison {
  samples: ThreadInfo[];
  possiblyStuck: boolean;
  cpuDeltaMs?: number;
}

/** Dumps are supplied in capture order. Compare only unambiguous identities shared by all captures. */
export function compareDumps(dumps: readonly ThreadDump[], depth = 1): ThreadComparison[] {
  if (dumps.length < 2 || dumps.length > 10) throw new RangeError('Expected 2 to 10 thread dumps');
  if (!Number.isSafeInteger(depth) || depth < 1) throw new RangeError('Expected a positive frame depth');
  const processes = new Set(dumps.map(d => d.processId).filter(id => id !== undefined));
  if (processes.size > 1) throw new RangeError('Expected dumps from the same process');

  const indexes = dumps.map(dump => {
    const byId = new Map<string, ThreadInfo | undefined>();
    for (const thread of dump.threads) {
      const key = identity(thread);
      if (key !== undefined) byId.set(key, byId.has(key) ? undefined : thread);
    }
    return byId;
  });
  const result: ThreadComparison[] = [];
  for (const [key, first] of indexes[0]) {
    if (!first) continue;
    const samples = indexes.map(index => index.get(key)).filter(t => t !== undefined);
    if (samples.length !== dumps.length) continue;
    const prefix = first.frames.slice(0, depth).map(comparableFrame);
    const possiblyStuck = prefix.length > 0 && samples.every(t =>
      !isIdle(t) && Math.min(t.frames.length, depth) === prefix.length &&
      prefix.every((frame, i) => frame === comparableFrame(t.frames[i])));
    const last = samples[samples.length - 1];
    const row: ThreadComparison = { samples, possiblyStuck };
    if (last.cpuMs !== undefined && first.cpuMs !== undefined && last.cpuMs >= first.cpuMs) {
      row.cpuDeltaMs = last.cpuMs - first.cpuMs;
    }
    result.push(row);
  }
  return result;
}
