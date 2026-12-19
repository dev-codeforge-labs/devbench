import { isDiagnostic } from './diagnostics';
import {
  heap,
  kb,
  transition,
  type GcEvent,
  type GcHeader,
  type GcKind,
  type GcLog,
} from './model';

interface Prefix {
  message: string;
  tags: string;
  uptimeMs?: number;
  timestamp?: string;
}

function decorators(line: string): Prefix {
  // Fast path for the common gc* layout. Fall back to token inspection for
  // reordered, omitted or additional decorators.
  const standard = /^(?:\[(\d{4}-[^\]]+)\])?\[([\d.]+)s\]\[info\]\[(gc[\w,]*) *\] *(.*)$/.exec(
    line,
  );
  if (standard)
    return {
      timestamp: standard[1],
      uptimeMs: +standard[2] * 1000,
      tags: standard[3],
      message: standard[4],
    };
  let offset = 0;
  let tags = '';
  let uptimeMs: number | undefined;
  let timestamp: string | undefined;
  while (line[offset] === '[') {
    const end = line.indexOf(']', offset + 1);
    if (end < 0) break;
    const token = line.slice(offset + 1, end).trim();
    if (/^\d{4}-\d\d-\d\dT/.test(token)) timestamp = token;
    else if (/^\d+(?:\.\d+)?(?:ms|s|ns)$/.test(token)) {
      uptimeMs =
        parseFloat(token) * (token.endsWith('ms') ? 1 : token.endsWith('ns') ? 1e-6 : 1000);
    } else if (
      /^[a-z][a-z,\d]*$/.test(token) &&
      !/^(?:info|warning|error|debug|trace)$/.test(token)
    )
      tags = token;
    offset = end + 1;
  }
  return { tags, uptimeMs, timestamp, message: line.slice(offset).trim() };
}

function headerLine(message: string, header: GcHeader): boolean {
  const using = /^Using (G1|Parallel|Serial|Shenandoah|The Z Garbage Collector)$/.exec(message);
  if (using) {
    header.collector =
      using[1] === 'The Z Garbage Collector' ? 'ZGC' : (using[1] as GcHeader['collector']);
    return true;
  }
  const version = /^Version: (\S+)/.exec(message);
  if (version) {
    header.version = version[1];
    return true;
  }
  const cpus = /^CPUs: (\d+) total, (\d+) available/.exec(message);
  if (cpus) {
    header.cpus = +cpus[1];
    header.availableCpus = +cpus[2];
    return true;
  }
  const size =
    /^(?:Heap )?(Initial Capacity|Max Capacity|Min Capacity|Region Size): ([\d.]+[BKMGT])/i.exec(
      message,
    );
  if (size) {
    const keys = {
      'initial capacity': 'initialHeapKb',
      'min capacity': 'minHeapKb',
      'max capacity': 'maxHeapKb',
      'region size': 'regionSizeKb',
    } as const;
    header[keys[size[1].toLowerCase() as keyof typeof keys]] = kb(size[2]);
    return true;
  }
  const shen = /^Initialize Shenandoah heap: (\S+) initial, (\S+) min, (\S+) max/.exec(message);
  if (shen) {
    header.initialHeapKb = kb(shen[1]);
    header.minHeapKb = kb(shen[2]);
    header.maxHeapKb = kb(shen[3]);
    return true;
  }
  const address = /^Heap address: \S+, size: (\d+) ([KMGT])B/.exec(message);
  if (address) {
    header.maxHeapKb = kb(address[1] + address[2]);
    return true;
  }
  const regions = /^Regions: \d+ x (\d+[KMGT])/.exec(message);
  if (regions) {
    header.regionSizeKb = kb(regions[1]);
    return true;
  }
  return false;
}

function eventKind(message: string): GcKind | undefined {
  if (/^(Major|Minor|Garbage) Collection\b/.test(message)) return 'zgc-cycle';
  if (/^(Young|Old) Generation\b/.test(message)) return 'zgc-generation';
  if (/^Concurrent\b/.test(message)) return 'concurrent-phase';
  if (message.startsWith('Pause Young')) return message.includes('(Mixed)') ? 'mixed' : 'young';
  if (message.startsWith('Pause Full')) return 'full';
  if (message.startsWith('Pause Remark')) return 'remark';
  if (message.startsWith('Pause Cleanup')) return 'cleanup';
  if (/^Pause (?:Mark|Relocate|Final|Init|Degenerated)\b/.test(message)) return 'pause';
  return undefined;
}

export class UnifiedParser {
  private readonly details = new Map<number, Partial<GcEvent>>();
  private readonly cycleStarts = new Map<number, number>();
  private readonly awaitingCpu = new Map<number, GcEvent>();
  private last?: GcEvent;
  private firstTime?: number;

  private readonly log: GcLog;
  constructor(log: GcLog) {
    this.log = log;
  }

  line(line: string): void {
    const prefix = decorators(line);
    if (prefix.tags && !/(?:^|,)gc(?:,|$)/.test(prefix.tags)) return;
    if (prefix.timestamp && prefix.uptimeMs === undefined) {
      const wall = Date.parse(prefix.timestamp);
      if (Number.isFinite(wall)) {
        this.firstTime ??= wall;
        prefix.uptimeMs = wall - this.firstTime;
      }
    }
    const match = /^GC\((\d+)\)\s+(?:([YO]):\s*)?/i.exec(prefix.message);
    const id = match ? +match[1] : undefined;
    const message = prefix.message.slice(match?.[0].length ?? 0).trimStart();
    if (id === undefined && headerLine(message, this.log.header)) return;
    if (id === undefined && prefix.tags === 'gc,metaspace' && message.startsWith('Metaspace:')) {
      const sizes = transition.exec(message);
      if (sizes) {
        if (this.last)
          this.last.metaspace = {
            beforeKb: kb(sizes[1]),
            afterKb: kb(sizes[2]),
            capacityKb: kb(sizes[3]),
          };
        return;
      }
    }

    if (id !== undefined && this.readDetail(id, message)) return;
    const tags = prefix.tags;
    if (!tags || ['gc', 'gc,start', 'gc,phases', 'gc,marking'].includes(tags)) {
      const kind = eventKind(message);
      if (kind && this.event(kind, message, prefix, id, match?.[2])) return;
    }
    if ((tags || match) && !isDiagnostic(tags, message)) this.log.unparsed.push(line);
  }

  private pending(id: number): Partial<GcEvent> {
    let details = this.details.get(id);
    if (!details) {
      details = {};
      this.details.set(id, details);
    }
    return details;
  }

  private readDetail(id: number, message: string): boolean {
    const cpu = /^User=([\d.]+)s Sys=([\d.]+)s Real=([\d.]+)s/.exec(message);
    if (cpu) {
      // Another GC can log its summary between the pause and CPU record.
      const event = this.awaitingCpu.get(id);
      if (event) Object.assign(event, { userCpu: +cpu[1], sysCpu: +cpu[2], realSec: +cpu[3] });
      this.awaitingCpu.delete(id);
      return true;
    }
    if (message === 'To-space exhausted') {
      this.pending(id).toSpaceExhausted = true;
      return true;
    }
    if (/^(ParOldGen|Tenured):/.test(message)) {
      const sizes = transition.exec(message);
      if (!sizes) return false;
      this.pending(id).oldGeneration = {
        beforeKb: kb(sizes[1]),
        afterKb: kb(sizes[2]),
        capacityKb: kb(sizes[3]),
      };
      return true;
    }
    const region =
      /^(Eden|Survivor|Old|Archive|Humongous) regions: (\d+)->(\d+)(?:\((\d+)\))?/.exec(message);
    if (region) {
      const regions = (this.pending(id).regions ??= {});
      regions[region[1].toLowerCase()] = {
        before: +region[2],
        after: +region[3],
        target: region[4] ? +region[4] : undefined,
      };
      return true;
    }
    if (message.startsWith('Metaspace:')) {
      const sizes = transition.exec(message);
      const used = /^Metaspace: (\S+) used, (?:\S+ capacity, )?(\S+) committed/.exec(message);
      if (sizes)
        this.pending(id).metaspace = {
          beforeKb: kb(sizes[1]),
          afterKb: kb(sizes[2]),
          capacityKb: kb(sizes[3]),
        };
      else if (used) this.pending(id).metaspace = { afterKb: kb(used[1]), capacityKb: kb(used[2]) };
      else return false;
      return true;
    }
    return false;
  }

  private event(kind: GcKind, message: string, prefix: Prefix, id?: number, gen?: string): boolean {
    const timing = / ([\d.]+)(ms|s)$/.exec(message);
    const duration = timing ? +timing[1] * (timing[2] === 'ms' ? 1 : 1000) : undefined;
    const zHeap = /([\d.]+[KMGT])\(\d+%\)->([\d.]+[KMGT])\(\d+%\)/.exec(message);
    const aborted = / Abort(?:ed)?$/.test(message);
    if (duration === undefined && !zHeap && !aborted) {
      if (kind === 'zgc-cycle' && id !== undefined && prefix.uptimeMs !== undefined)
        this.cycleStarts.set(id, prefix.uptimeMs);
      // Start markers have no measured time. The matching end record emits the event.
      return !message.startsWith('Pause ') || prefix.tags === 'gc,start' || !prefix.tags;
    }
    const phase = message.split(/ \(| [\d.]+(?:[BKMGT]|ms|s\b)/, 1)[0];
    const causes = message.matchAll(/ \(((?:[^()]|\(\))*)\)/g);
    const event: GcEvent = {
      kind,
      phase,
      cause: Array.from(causes).at(-1)?.[1] ?? phase,
      gcId: id,
      uptimeMs: prefix.uptimeMs,
      timestamp: prefix.timestamp,
      durationMs: duration,
    };
    if (message.startsWith('Pause ')) event.pauseMs = duration;
    if (event.pauseMs !== undefined && id !== undefined) this.awaitingCpu.set(id, event);
    if (aborted) event.aborted = true;
    if (gen) event.generation = gen.toUpperCase() === 'Y' ? 'young' : 'old';
    if (kind === 'zgc-cycle') {
      if (message.startsWith('Major')) event.cycle = 'major';
      if (message.startsWith('Minor')) event.cycle = 'minor';
      if (id !== undefined) {
        const start = this.cycleStarts.get(id);
        if (start !== undefined && prefix.uptimeMs !== undefined)
          event.durationMs ??= prefix.uptimeMs - start;
        this.cycleStarts.delete(id);
      }
    }
    const sizes = transition.exec(message);
    if (sizes) heap(event, sizes);
    else if (zHeap) {
      event.heapBeforeKb = kb(zHeap[1]);
      event.heapAfterKb = kb(zHeap[2]);
    }
    if (id !== undefined && this.details.has(id)) {
      Object.assign(event, this.details.get(id));
      this.details.delete(id);
    }
    this.last = event;
    this.log.events.push(event);
    return true;
  }
}
