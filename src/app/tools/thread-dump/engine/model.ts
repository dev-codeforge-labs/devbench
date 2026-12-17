export interface LockInfo {
  /** Text dumps use an object address. JSON uses Class@identityHash. */
  id: string;
  className?: string;
  owner?: string;
}

export interface ThreadInfo {
  name: string;
  /** Java thread ID, distinct from the native thread ID and HotSpot thread pointer. */
  id?: string;
  nid?: string;
  tid?: string;
  daemon?: boolean;
  priority?: number;
  state: string;
  cpuMs?: number;
  elapsedS?: number;
  virtual: boolean;
  carrier?: string;
  frames: string[];
  locks: {
    held: LockInfo[];
    waitingOn?: LockInfo;
    parkingFor?: LockInfo;
    ownableSynchronizers: LockInfo[];
  };
}

export interface JvmDeadlock {
  edges: { waiter: string; owner: string; lock: LockInfo }[];
  lines: string[];
}

export interface ThreadDump {
  timestamp?: string;
  jvmInfo?: string;
  processId?: string;
  threads: ThreadInfo[];
  jvmDeadlocks: JvmDeadlock[];
  smr?: { address: string; length: number; elements: string[] };
  jniGlobalRefs?: { strong: number; weak?: number };
  unparsed: string[];
}

export function emptyDump(): ThreadDump {
  return { threads: [], jvmDeadlocks: [], unparsed: [] };
}

export function newThread(name: string, id?: string): ThreadInfo {
  return {
    name, id, state: 'UNKNOWN', virtual: false, frames: [],
    locks: { held: [], ownableSynchronizers: [] },
  };
}
