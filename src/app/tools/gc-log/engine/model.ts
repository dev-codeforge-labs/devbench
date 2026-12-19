export type GcKind =
  | 'young'
  | 'mixed'
  | 'full'
  | 'remark'
  | 'cleanup'
  | 'pause'
  | 'concurrent-phase'
  | 'zgc-cycle'
  | 'zgc-generation';

export interface GcEvent {
  /** Recorded uptime, or elapsed time from the first wall-clock decorator. */
  uptimeMs?: number;
  timestamp?: string;
  gcId?: number;
  kind: GcKind;
  cause: string;
  phase: string;
  generation?: 'young' | 'old';
  cycle?: 'minor' | 'major';
  pauseMs?: number;
  durationMs?: number;
  heapBeforeKb?: number;
  heapAfterKb?: number;
  heapTotalKb?: number;
  oldGeneration?: { beforeKb: number; afterKb: number; capacityKb: number };
  regions?: Record<string, { before: number; after: number; target?: number }>;
  metaspace?: { beforeKb?: number; afterKb: number; capacityKb: number };
  toSpaceExhausted?: boolean;
  aborted?: boolean;
  userCpu?: number;
  sysCpu?: number;
  realSec?: number;
}

export interface GcHeader {
  collector?: 'G1' | 'Parallel' | 'Serial' | 'ZGC' | 'Shenandoah' | 'CMS';
  version?: string;
  cpus?: number;
  availableCpus?: number;
  initialHeapKb?: number;
  maxHeapKb?: number;
  minHeapKb?: number;
  regionSizeKb?: number;
}

export interface GcLog {
  header: GcHeader;
  events: GcEvent[];
  unparsed: string[];
}

export function kb(value: string): number {
  const scale: Record<string, number> = { B: 1 / 1024, K: 1, M: 1024, G: 1024 ** 2, T: 1024 ** 3 };
  return parseFloat(value) * scale[value.slice(-1).toUpperCase()];
}

// JDK 8 G1 and unified metaspace print capacities on both sides of the arrow.
export const transition =
  /([\d.]+[BKMGT])(?:\([\d.]+[BKMGT]\))?->([\d.]+[BKMGT])\(([\d.]+[BKMGT])\)/i;
export function heap(event: GcEvent, match: RegExpMatchArray): void {
  event.heapBeforeKb = kb(match[1]);
  event.heapAfterKb = kb(match[2]);
  event.heapTotalKb = kb(match[3]);
}
