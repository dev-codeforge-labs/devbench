import type { JvmDeadlock, ThreadInfo } from '../model';
import type { LockGraph, WaitEdge } from './locks';

export interface DeadlockCycle {
  edges: WaitEdge[];
  report?: JvmDeadlock;
}

// Compare directed edges including lock IDs. Report order and cycle starting point can differ.
function signature(edges: JvmDeadlock['edges']): string {
  return JSON.stringify(edges.map(e => JSON.stringify([e.waiter, e.owner, e.lock.id])).sort());
}

export function detectDeadlocks(graph: LockGraph, reports: readonly JvmDeadlock[] = []) {
  const bySignature = new Map<string, JvmDeadlock[]>();
  for (const report of reports) {
    const key = signature(report.edges);
    const list = bySignature.get(key);
    if (list) list.push(report);
    else bySignature.set(key, [report]);
  }

  const cycles: DeadlockCycle[] = [];
  const visited = new Set<ThreadInfo>();
  for (const start of graph.waitsFor.keys()) {
    if (visited.has(start)) continue;
    const path: WaitEdge[] = [];
    const positions = new Map<ThreadInfo, number>();
    let thread = start;
    let edge = graph.waitsFor.get(thread);
    while (edge && !visited.has(thread)) {
      visited.add(thread);
      positions.set(thread, path.length);
      path.push(edge);
      thread = edge.owner;
      edge = graph.waitsFor.get(thread);
    }
    const position = positions.get(thread);
    if (position === undefined) continue;
    const edges = path.slice(position);
    const key = signature(edges.map(e => ({ waiter: e.waiter.name, owner: e.owner.name, lock: e.lock })));
    cycles.push({ edges, report: bySignature.get(key)?.pop() });
  }
  return { cycles, reportedOnly: [...bySignature.values()].flat() };
}
