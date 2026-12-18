import type { LockInfo, ThreadInfo } from '../model';

export interface LockEntry {
  lock: LockInfo;
  owner?: ThreadInfo;
  waiters: ThreadInfo[];
}

export interface WaitEdge {
  waiter: ThreadInfo;
  owner: ThreadInfo;
  lock: LockInfo;
}

export interface LockGraph {
  locks: LockEntry[];
  /** A thread can be blocked acquiring at most one lock at a time. */
  waitsFor: Map<ThreadInfo, WaitEdge>;
}

export function buildLockGraph(threads: readonly ThreadInfo[]): LockGraph {
  const byLock = new Map<string, LockEntry>();
  const byId = new Map(threads.map(thread => [thread.id, thread]));
  const ambiguous = new Set<string>();

  function entry(lock: LockInfo): LockEntry {
    let found = byLock.get(lock.id);
    if (!found) {
      found = { lock, waiters: [] };
      byLock.set(lock.id, found);
    }
    return found;
  }

  function recordOwner(lock: LockInfo, thread: ThreadInfo) {
    const item = entry(lock);
    if (item.owner && item.owner !== thread) ambiguous.add(lock.id);
    item.owner = thread;
  }

  for (const thread of threads) {
    const { held, ownableSynchronizers, waitingOn, parkingFor } = thread.locks;
    for (const lock of held) {
      // Object.wait releases its monitor even when a lower frame still says "locked".
      if (lock.id !== waitingOn?.id) recordOwner(lock, thread);
    }
    for (const lock of ownableSynchronizers) recordOwner(lock, thread);
    if (parkingFor?.owner !== undefined) {
      const owner = byId.get(parkingFor.owner);
      if (owner) recordOwner(parkingFor, owner);
    }
  }
  for (const id of ambiguous) delete byLock.get(id)!.owner;

  const waitsFor = new Map<ThreadInfo, WaitEdge>();
  for (const waiter of threads) {
    const { waitingOn, parkingFor } = waiter.locks;
    const lock = waitingOn ?? parkingFor;
    if (!lock) continue;
    const item = entry(lock);
    item.waiters.push(waiter);
    // Waiting for notification is different from waiting to acquire a monitor.
    if (item.owner && (waitingOn ? waiter.state === 'BLOCKED' : waiter.state !== 'TIMED_WAITING')) {
      waitsFor.set(waiter, { waiter, owner: item.owner, lock });
    }
  }
  return { locks: [...byLock.values()], waitsFor };
}

export function hotLocks(graph: LockGraph): LockEntry[] {
  return graph.locks.filter(lock => lock.waiters.length > 0)
    .sort((a, b) => b.waiters.length - a.waiters.length);
}
