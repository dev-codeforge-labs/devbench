import { emptyDump, newThread, type JvmDeadlock, type LockInfo, type ThreadDump, type ThreadInfo } from './model';

const timestamp = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d+)?$/;
const smrHeader = /^_java_thread_list=(0x[\da-f]+), length=(\d+), elements=\{$/i;
const lockAnnotation = /^- (locked|waiting on|waiting to lock|waiting to re-lock in wait\(\)|parking to wait for)\s+<(0x[\da-f]+)>(?: \((?:an? )?(.+)\))?$/i;
const ownable = /^- <(0x[\da-f]+)> \((?:an? )?(.+)\)$/i;

function threadHeader(line: string): ThreadInfo | undefined {
  const end = line.lastIndexOf('"');
  const fields = line.slice(end + 1);
  const tid = /\btid=(0x[\da-f]+)\b/i.exec(fields)?.[1];
  if (!tid || end === 0) return;
  const thread = newThread(line.slice(1, end), /^ #(\d+)/.exec(fields)?.[1]);
  thread.tid = tid;
  thread.nid = /\bnid=(0x[\da-f]+|\d+)\b/i.exec(fields)?.[1] ?? /\[(\d+)\]/.exec(fields)?.[1];
  thread.daemon = /\bdaemon\b/.test(fields);
  const priority = /\bprio=(\d+)/.exec(fields);
  const cpu = /\bcpu=([\d.]+)ms/.exec(fields);
  const elapsed = /\belapsed=([\d.]+)s/.exec(fields);
  if (priority) thread.priority = Number(priority[1]);
  if (cpu) thread.cpuMs = Number(cpu[1]);
  if (elapsed) thread.elapsedS = Number(elapsed[1]);
  return thread;
}

function readLock(thread: ThreadInfo, line: string, inOwnables: boolean): boolean {
  if (inOwnables) {
    if (line === '- None') return true;
    const match = ownable.exec(line);
    if (!match) return false;
    thread.locks.ownableSynchronizers.push({ id: match[1], className: match[2] });
  } else {
    const match = lockAnnotation.exec(line);
    if (!match) return false;
    const lock = { id: match[2], className: match[3] };
    if (match[1] === 'locked') thread.locks.held.push(lock);
    else if (match[1] === 'parking to wait for') thread.locks.parkingFor = lock;
    else thread.locks.waitingOn = lock;
  }
  return true;
}

// HotSpot repeats the stacks after reporting the wait-for edges. Keep that evidence
// in the report without counting the threads, frames or locks a second time.
class DeadlockReport {
  readonly result: JvmDeadlock = { edges: [], lines: [] };
  private stacks = false;
  private waiter?: string;
  private lock?: LockInfo;

  read(line: string): boolean {
    if (line === 'Java stack information for the threads listed above:') {
      this.stacks = true;
      return true;
    }
    if (/^=+$/.test(line)) return true;
    const name = /^"(.*)":$/.exec(line);
    if (name) {
      this.waiter = name[1];
      this.lock = undefined;
      return true;
    }
    if (this.stacks) return line.startsWith('at ') || lockAnnotation.test(line);
    const monitor = /^waiting to lock monitor 0x[\da-f]+ \(object (0x[\da-f]+), (?:an? )?(.+)\),$/i.exec(line);
    const sync = /^waiting for ownable synchronizer (0x[\da-f]+), \((?:an? )?(.+)\),$/i.exec(line);
    const match = monitor ?? sync;
    if (match && this.waiter !== undefined) {
      this.lock = { id: match[1], className: match[2] };
      return true;
    }
    const owner = /^which is held by "(.*)"$/.exec(line);
    if (owner && this.waiter !== undefined && this.lock) {
      this.result.edges.push({ waiter: this.waiter, owner: owner[1], lock: this.lock });
      this.lock = undefined;
      return true;
    }
    return false;
  }
}

export function parseText(input: string): ThreadDump {
  const dump = emptyDump();
  let thread: ThreadInfo | undefined;
  let carried: ThreadInfo | undefined;
  let report: DeadlockReport | undefined;
  let inOwnables = false;
  let inSmr = false;

  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line === 'Found one Java-level deadlock:') {
      report = new DeadlockReport();
      dump.jvmDeadlocks.push(report.result);
      report.result.lines.push(raw);
      continue;
    }
    if (report) {
      report.result.lines.push(raw);
      if (/^Found \d+ deadlocks?\.$/.test(line)) report = undefined;
      else if (!report.read(line)) dump.unparsed.push(raw);
      continue;
    }
    if (line.startsWith('"')) {
      thread = threadHeader(line);
      inOwnables = false;
      carried = undefined;
      if (thread) dump.threads.push(thread);
      else dump.unparsed.push(raw);
      continue;
    }
    if (thread) {
      if (line.startsWith('at ')) {
        thread.frames.push(line.slice(3));
        continue;
      }
      if (line.startsWith('- ') && readLock(thread, line, inOwnables)) continue;
      if (line === 'Locked ownable synchronizers:') {
        inOwnables = true;
        continue;
      }
      const state = /^java\.lang\.Thread\.State: ([A-Z_]+)(?: \(.+\))?$/.exec(line);
      if (state) {
        thread.state = state[1];
        continue;
      }
      const carrying = /^Carrying virtual thread #(\d+)$/.exec(line);
      if (carrying) {
        carried = newThread('', carrying[1]);
        carried.virtual = true;
        carried.carrier = thread.id;
        dump.threads.push(carried);
        continue;
      }
      if (carried && line === 'Mounted virtual thread #' + carried.id) {
        thread = carried;
        continue;
      }
      if (line === 'No compile task') continue;
    }
    const jni = /^JNI global (?:references|refs): (\d+)(?:, weak refs: (\d+))?$/.exec(line);
    if (jni) {
      dump.jniGlobalRefs = { strong: Number(jni[1]), weak: jni[2] ? Number(jni[2]) : undefined };
      thread = undefined;
    } else if (line.startsWith('Full thread dump ')) {
      dump.jvmInfo = line.slice('Full thread dump '.length).replace(/:$/, '');
    } else if (line.startsWith('JDK version: ') && dump.jvmInfo) {
      dump.jvmInfo += '\n' + line;
    } else if (!dump.jvmInfo && timestamp.test(line)) {
      dump.timestamp = line;
    } else if (/^\d+:$/.test(line) && !dump.jvmInfo) {
      dump.processId = line.slice(0, -1);
    } else if (line === 'Threads class SMR info:') {
      inSmr = true;
    } else if (inSmr) {
      const header = smrHeader.exec(line);
      if (header) {
        dump.smr = { address: header[1], length: Number(header[2]), elements: [] };
      } else if (line === '}') {
        inSmr = false;
      } else if (dump.smr && /^(?:0x[\da-f]+,\s*)*0x[\da-f]+,?$/i.test(line)) {
        dump.smr.elements.push(...line.match(/0x[\da-f]+/gi)!);
      } else {
        dump.unparsed.push(raw);
      }
    } else {
      dump.unparsed.push(raw);
    }
  }
  return dump;
}
