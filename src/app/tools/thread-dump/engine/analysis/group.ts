import type { ThreadInfo } from '../model';

export function summarizeThreads(threads: readonly ThreadInfo[]) {
  const states = new Map<string, number>();
  const daemon = { daemon: 0, nonDaemon: 0, unknown: 0 };
  for (const thread of threads) {
    states.set(thread.state, (states.get(thread.state) ?? 0) + 1);
    if (thread.daemon === undefined) daemon.unknown++;
    else if (thread.daemon) daemon.daemon++;
    else daemon.nonDaemon++;
  }
  return { total: threads.length, states, daemon };
}

function normalizeFrame(frame: string): string {
  return frame.replace(/:\d+\)$/, ')')
    .replace(/\$\$Lambda(?:\$\d+)?(?:\/(?:0x[\da-fA-F]+|\d+))?(?=\.)/g, () => '$$Lambda')
    .replace(/(lambda\$[^.(]+)\$\d+(?=\()/g, '$1')
    .replace(/\$Proxy\d+\b/g, '$Proxy');
}

export function groupStacks(threads: readonly ThreadInfo[], normalized = false) {
  const groups = new Map<string, { frames: string[]; threads: ThreadInfo[] }>();
  for (const thread of threads) {
    const frames = normalized ? thread.frames.map(normalizeFrame) : thread.frames;
    const key = JSON.stringify(frames);
    const group = groups.get(key);
    if (group) group.threads.push(thread);
    else groups.set(key, { frames, threads: [thread] });
  }
  return [...groups.values()].sort((a, b) => b.threads.length - a.threads.length);
}
