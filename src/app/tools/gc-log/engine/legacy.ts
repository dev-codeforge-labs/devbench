import { heap, kb, transition, type GcEvent, type GcLog } from './model';

const record =
  /^(?:(\d{4}-\S+?): )?(?:(\d+(?:\.\d+)?): )?\[((?:Full GC|GC pause|GC remark|GC cleanup|GC(?= \())\b)/;
const concurrent =
  /(?:(\d{4}-\S+?): )?(?:([\d.]+): )?\[((?:CMS-|GC )concurrent-[\w-]+)(?:: [\d.]+\/|, )?([\d.]+)?(?: secs)?\]/;
const detail =
  /^\[(?:Parallel Time|GC Worker|Ext Root Scanning|Update RS|Processed Buffers|Scan RS|Code Root|Object Copy|Termination|Clear CT|Other|Choose CSet|Ref Proc|Ref Enq|Redirty Cards|Humongous|Free CSet|Evacuation Failure)\b/;
const footer =
  /^(?:Heap$|Memory:|(?:PSYoungGen|ParOldGen|par new generation|concurrent mark-sweep generation|garbage-first heap)\s+total|(?:eden|from|to|object)\s+space|region size|(?:Metaspace|class space)\s+used)/;

function cpu(text: string, event: GcEvent): void {
  const match = /\[Times: user=([\d.]+) sys=([\d.]+), real=([\d.]+) secs\]/.exec(text);
  if (match) Object.assign(event, { userCpu: +match[1], sysCpu: +match[2], realSec: +match[3] });
}

export class LegacyParser {
  private current?: GcEvent;
  private readonly log: GcLog;
  constructor(log: GcLog) {
    this.log = log;
  }

  line(line: string): void {
    let text = line.trim();
    const header = this.log.header;
    if (text.startsWith('CommandLine flags:')) {
      if (text.includes('+UseG1GC')) header.collector = 'G1';
      if (text.includes('+UseParallelGC')) header.collector = 'Parallel';
      if (text.includes('+UseConcMarkSweepGC')) header.collector = 'CMS';
      const initial = /-XX:InitialHeapSize=(\d+)/.exec(text);
      const max = /-XX:MaxHeapSize=(\d+)/.exec(text);
      if (initial) header.initialHeapKb = +initial[1] / 1024;
      if (max) header.maxHeapKb = +max[1] / 1024;
      return;
    }
    const version = /Server VM .* JRE \(([^)]+)\)/.exec(text);
    if (version) {
      header.version = version[1];
      return;
    }

    // CMS background threads can print in the middle of a foreground GC record.
    const background = concurrent.exec(text);
    if (background) {
      if (background[4] || background[3].endsWith('-abort')) {
        const event: GcEvent = {
          kind: 'concurrent-phase',
          cause: background[3],
          phase: background[3],
          uptimeMs: background[2] ? +background[2] * 1000 : undefined,
          timestamp: background[1],
          durationMs: background[4] ? +background[4] * 1000 : undefined,
        };
        cpu(text.slice(background.index), event);
        this.log.events.push(event);
      }
      text = text.slice(0, background.index).trimEnd();
      if (!text) return;
    }

    const start = record.exec(text);
    if (start) {
      const cause = /^\s*\(((?:[^()]|\(\))*)\)/.exec(text.slice(start[0].length))?.[1] ?? start[3];
      let kind: GcEvent['kind'] = 'young';
      if (start[3] === 'Full GC') kind = 'full';
      else if (text.includes('(mixed)')) kind = 'mixed';
      else if (start[3] === 'GC remark' || cause === 'CMS Final Remark') kind = 'remark';
      else if (start[3] === 'GC cleanup') kind = 'cleanup';
      else if (cause === 'CMS Initial Mark') kind = 'pause';
      this.current = {
        kind,
        cause,
        phase: start[3],
        timestamp: start[1],
        uptimeMs: start[2] ? +start[2] * 1000 : undefined,
      };
      this.log.events.push(this.current);
    } else if (
      footer.test(text) ||
      detail.test(text) ||
      /^Desired survivor size \d+ bytes|- age\s+\d+:/.test(text)
    )
      return;
    else if (
      !/^(?:\[Times:|\[Eden:|\[PSYoungGen:|:|,|\((?:to-space exhausted|concurrent mode failure)\))/.test(
        text,
      )
    ) {
      this.log.unparsed.push(line);
      return;
    }

    const event = this.current;
    if (!event) {
      this.log.unparsed.push(line);
      return;
    }
    if (text.includes('to-space exhausted')) event.toSpaceExhausted = true;
    if (text.includes('concurrent mode failure') || text.includes('[CMS:')) event.kind = 'full';
    cpu(text, event);
    const duration = /, ([\d.]+) secs\](?:\s*\[Times:.*)?$/.exec(text);
    if (duration) event.durationMs = event.pauseMs = +duration[1] * 1000;
    const metaIndex = text.indexOf('[Metaspace:');
    if (metaIndex >= 0) {
      const meta = transition.exec(text.slice(metaIndex));
      if (meta)
        event.metaspace = { beforeKb: kb(meta[1]), afterKb: kb(meta[2]), capacityKb: kb(meta[3]) };
      text = text.slice(0, metaIndex);
    }
    const heapIndex = text.indexOf('Heap: ');
    if (heapIndex >= 0) text = text.slice(heapIndex + 6);
    const old = /\[(?:ParOldGen|CMS): ([^\]]+)/.exec(text);
    const sizes = old && transition.exec(old[1]);
    if (sizes)
      event.oldGeneration = {
        beforeKb: kb(sizes[1]),
        afterKb: kb(sizes[2]),
        capacityKb: kb(sizes[3]),
      };
    // Generation transitions precede the whole-heap transition in Parallel and CMS.
    const matches = text.matchAll(new RegExp(transition, 'gi'));
    const last = Array.from(matches).at(-1);
    if (last) heap(event, last);
  }
}
