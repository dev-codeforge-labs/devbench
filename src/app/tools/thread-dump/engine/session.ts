import { compareDumps } from './analysis/compare';
import { detectDeadlocks } from './analysis/deadlock';
import { groupStacks, summarizeThreads } from './analysis/group';
import { buildLockGraph, hotLocks } from './analysis/locks';
import { poolName } from './analysis/pools';
import type { LockInfo, ThreadDump, ThreadInfo } from './model';
import { parseThreadDumps } from './split';

export const PAGE_SIZE = 100;
export type View = 'summary' | 'groups' | 'threads' | 'locks' | 'compare';

export interface ThreadFilters {
  state: string;
  pool: string;
  daemon: string;
  text: string;
}

export const emptyFilters: ThreadFilters = { state: '', pool: '', daemon: '', text: '' };

export interface ThreadRow {
  index: number;
  name: string;
  state: string;
  pool?: string;
  daemon?: boolean;
  virtual: boolean;
}

export interface ThreadRef {
  name: string;
  index?: number;
}

export interface LockRow {
  lock: LockInfo;
  waiter?: ThreadRef;
  owner?: ThreadRef;
  deadlock: boolean;
}

export interface CaptureInput {
  text: string;
  file?: string;
}

export interface Capture {
  timestamp?: string;
  file?: string;
}

export type Query =
  | { kind: 'view'; view: View; capture: number; offset: number; filters: ThreadFilters }
  | { kind: 'detail'; capture: number; index: number };

export type ViewResult =
  | {
      kind: 'summary';
      states: { label: string; value: number }[];
      total: number;
      daemon: ReturnType<typeof summarizeThreads>['daemon'];
      deadlocks: number;
      hot: { lock: LockInfo; count: number }[];
      stuck: number;
    }
  | { kind: 'groups'; total: number; rows: { frames: string[]; count: number }[] }
  | { kind: 'threads'; total: number; rows: ThreadRow[]; states: string[]; pools: string[] }
  | { kind: 'locks'; total: number; rows: LockRow[] }
  | {
      kind: 'compare';
      total: number;
      unavailable: boolean;
      rows: { name: string; states: string[]; stuck: boolean; cpu?: number }[];
    };

export type Response =
  ViewResult | { kind: 'load'; captures: Capture[] } | { kind: 'detail'; thread: ThreadInfo };

function describe(thread: ThreadInfo, index: number): ThreadRow {
  return {
    index,
    name: thread.name,
    state: thread.state,
    pool: poolName(thread.name),
    daemon: thread.daemon,
    virtual: thread.virtual,
  };
}

function inspectLocks(dump: ThreadDump) {
  const graph = buildLockGraph(dump.threads);
  const { cycles, reportedOnly } = detectDeadlocks(graph, dump.jvmDeadlocks);
  return { graph, cycles, reportedOnly };
}

function lockRows(dump: ThreadDump, analysis: ReturnType<typeof inspectLocks>): LockRow[] {
  const indices = new Map(dump.threads.map((thread, index) => [thread, index]));
  const names = new Map<string, number | undefined>();
  for (const [thread, index] of indices) {
    names.set(thread.name, names.has(thread.name) ? undefined : index);
  }
  const ref = (thread: ThreadInfo): ThreadRef => ({
    name: thread.name,
    index: indices.get(thread),
  });
  const { graph, cycles, reportedOnly } = analysis;
  const cycleEdges = new Set(cycles.flatMap((cycle) => cycle.edges.map((edge) => edge.waiter)));
  const reported: LockRow[] = reportedOnly.flatMap((report) =>
    report.edges.map((edge) => ({
      lock: edge.lock,
      waiter: { name: edge.waiter, index: names.get(edge.waiter) },
      owner: { name: edge.owner, index: names.get(edge.owner) },
      deadlock: true,
    })),
  );
  const cyclic: LockRow[] = [];
  const other: LockRow[] = [];
  for (const { lock, owner, waiters } of graph.locks) {
    const holder = owner && ref(owner);
    if (!waiters.length) other.push({ lock, owner: holder, deadlock: false });
    for (const waiter of waiters) {
      const deadlock = cycleEdges.has(waiter);
      const row = { lock, owner: holder, waiter: ref(waiter), deadlock };
      (deadlock ? cyclic : other).push(row);
    }
  }
  return [...cyclic, ...reported, ...other];
}

// Each session owns the parsed data. Only a bounded page or one selected thread is sent to the UI.
export class ThreadDumpSession {
  private dumps: ThreadDump[] = [];
  private capture = -1;
  private threads?: ThreadRow[];
  private groups?: ReturnType<typeof groupStacks>;
  private locks?: ReturnType<typeof inspectLocks>;
  private edges?: LockRow[];
  private comparison?: ReturnType<typeof compareDumps> | null;

  query(request: Query): Response {
    const dump = this.dumps[request.capture];
    if (!dump) throw new RangeError('Unknown capture');
    if (request.kind === 'detail') return { kind: 'detail', thread: dump.threads[request.index] };
    if (request.capture !== this.capture) {
      this.capture = request.capture;
      this.threads = this.groups = this.locks = this.edges = undefined;
    }
    const { view, offset, filters } = request;
    const end = offset + PAGE_SIZE;
    switch (view) {
      case 'summary': {
        const { states, total, daemon } = summarizeThreads(dump.threads);
        const { graph, cycles, reportedOnly } = (this.locks ??= inspectLocks(dump));
        return {
          kind: view,
          states: Array.from(states, ([label, value]) => ({ label, value })),
          total,
          daemon,
          deadlocks: cycles.length + reportedOnly.length,
          hot: hotLocks(graph)
            .slice(0, 5)
            .map(({ lock, waiters }) => ({ lock, count: waiters.length })),
          stuck: this.compare()?.reduce((count, row) => count + Number(row.possiblyStuck), 0) ?? 0,
        };
      }
      case 'groups': {
        const groups = (this.groups ??= groupStacks(dump.threads));
        return {
          kind: view,
          total: groups.length,
          rows: groups
            .slice(offset, end)
            .map(({ frames, threads }) => ({ frames, count: threads.length })),
        };
      }
      case 'threads': {
        const threads = (this.threads ??= dump.threads.map(describe));
        const query = filters.text.trim().toLowerCase();
        const matches = threads.filter(
          (thread) =>
            (!filters.state || thread.state === filters.state) &&
            (!filters.pool ||
              (filters.pool === 'none' ? !thread.pool : thread.pool === filters.pool)) &&
            (!filters.daemon || String(thread.daemon) === filters.daemon) &&
            (!query ||
              thread.name.toLowerCase().includes(query) ||
              dump.threads[thread.index].frames.some((frame) =>
                frame.toLowerCase().includes(query),
              )),
        );
        return {
          kind: view,
          total: matches.length,
          rows: matches.slice(offset, end),
          states: [...new Set(threads.map((thread) => thread.state))].sort(),
          pools: [
            ...new Set(threads.flatMap((thread) => (thread.pool ? [thread.pool] : []))),
          ].sort(),
        };
      }
      case 'locks': {
        const edges = (this.edges ??= lockRows(dump, (this.locks ??= inspectLocks(dump))));
        return { kind: view, total: edges.length, rows: edges.slice(offset, end) };
      }
      case 'compare': {
        const rows = this.compare();
        return {
          kind: view,
          total: rows?.length ?? 0,
          unavailable: !rows,
          rows:
            rows?.slice(offset, end).map(({ samples, possiblyStuck, cpuDeltaMs }) => ({
              name: samples[0].name,
              states: samples.map((thread) => thread.state),
              stuck: possiblyStuck,
              cpu: cpuDeltaMs,
            })) ?? [],
        };
      }
    }
  }

  private compare() {
    if (this.comparison === undefined) {
      try {
        this.comparison =
          this.dumps.length < 2 || this.dumps.length > 10
            ? null
            : compareDumps(this.dumps).sort(
                (a, b) => Number(b.possiblyStuck) - Number(a.possiblyStuck),
              );
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        this.comparison = null;
      }
    }
    return this.comparison;
  }

  async load(input: Iterable<CaptureInput> | AsyncIterable<CaptureInput>): Promise<Response> {
    const dumps: ThreadDump[] = [];
    const captures: Capture[] = [];
    for await (const { text, file } of input) {
      for (const dump of parseThreadDumps(text)) {
        if (!dump.threads.length && !dump.jvmInfo && !dump.timestamp && !dump.jvmDeadlocks.length)
          continue;
        dumps.push(dump);
        captures.push({ file, timestamp: dump.timestamp });
      }
    }
    this.dumps = dumps;
    this.capture = -1;
    this.comparison = undefined;
    return { kind: 'load', captures };
  }
}
