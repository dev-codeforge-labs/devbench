import { emptyDump, newThread, type LockInfo, type ThreadDump } from './model';

interface JsonThread {
  tid: string;
  name: string;
  stack: string[];
  virtual?: boolean;
  carrier?: string;
  state?: string;
  blockedOn?: string;
  waitingOn?: string;
  parkBlocker?: { object: string; owner?: string };
  monitorsOwned?: { locks: string[] }[];
}

interface JsonDump {
  processId: string;
  time: string;
  runtimeVersion: string;
  threadContainers: { threads: JsonThread[] }[];
}

function jsonLock(object: string): LockInfo {
  const at = object.lastIndexOf('@');
  return { id: object, className: at < 0 ? undefined : object.slice(0, at) };
}

export function parseJson(input: string): ThreadDump {
  const source: JsonDump | undefined = JSON.parse(input.trimStart())?.threadDump;
  if (!Array.isArray(source?.threadContainers)) throw new Error('Expected JDK thread dump containers');

  const dump = emptyDump();
  dump.timestamp = source.time;
  dump.jvmInfo = source.runtimeVersion;
  dump.processId = source.processId;
  for (const container of source.threadContainers) {
    if (!Array.isArray(container?.threads)) throw new Error('Expected a thread list');
    for (const entry of container.threads) {
      if (typeof entry?.name !== 'string' || typeof entry.tid !== 'string' ||
          !Array.isArray(entry.stack) || !entry.stack.every(frame => typeof frame === 'string')) {
        throw new Error('Invalid JDK thread record');
      }
      const thread = newThread(entry.name, entry.tid);
      thread.frames = entry.stack;
      thread.state = entry.state ?? 'UNKNOWN';
      // In JDK 21 the entry frame identifies virtual threads. Carrier stacks can
      // contain VirtualThread.runContinuation, and thread names are user-chosen.
      thread.virtual = entry.virtual ?? /^(?:java\.base\/)?java\.lang\.VirtualThread\.run\(/.test(entry.stack.at(-1) ?? '');
      thread.carrier = entry.carrier;
      const waiting = entry.blockedOn ?? entry.waitingOn;
      if (waiting) thread.locks.waitingOn = jsonLock(waiting);
      if (entry.parkBlocker) {
        thread.locks.parkingFor = { ...jsonLock(entry.parkBlocker.object), owner: entry.parkBlocker.owner };
      }
      for (const monitor of entry.monitorsOwned ?? []) {
        for (const object of monitor.locks) thread.locks.held.push(jsonLock(object));
      }
      dump.threads.push(thread);
    }
  }
  return dump;
}
