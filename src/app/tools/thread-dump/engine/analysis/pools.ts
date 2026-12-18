import type { ThreadInfo } from '../model';

export interface PoolPattern {
  pattern: RegExp;
  /** A pool name, optionally containing capture references such as $1. */
  group: string;
}

const defaults: readonly PoolPattern[] = [
  { pattern: /^(pool-\d+)-thread-\d+$/, group: '$1' },
  { pattern: /^((?:https?|ajp)-.+)-(?:exec|Acceptor|Poller)-?\d*$/i, group: '$1' },
  { pattern: /^(tomcat(?:-handler)?)(?:-exec|-thread)?-\d+$/i, group: '$1' },
  { pattern: /^(ForkJoinPool(?:\.commonPool|-\d+))-worker-\d+$/, group: '$1' },
  { pattern: /^(HikariPool-\d+)(?:\s+|:).+$/, group: '$1' },
  { pattern: /^(kafka-(?:producer-network-thread|admin-client-thread|coordinator-heartbeat-thread|consumer-heartbeat-thread))(?:\s*\|.*)?$/i, group: '$1' },
  { pattern: /^((?:kafka-)?(?:network-thread|request-handler))(?:[-\s].*)$/i, group: '$1' },
  { pattern: /^(.*(?:EventLoopGroup|EventExecutorGroup)-\d+)-\d+$/i, group: '$1' },
  { pattern: /^(reactor-(?:http|tcp)-(?:nio|epoll|kqueue))-\d+$/, group: '$1' },
];

export function poolName(name: string, custom: readonly PoolPattern[] = []): string | undefined {
  for (const rules of [custom, defaults]) {
    for (const { pattern, group } of rules) {
      const matcher = pattern.global || pattern.sticky ? new RegExp(pattern) : pattern;
      const match = matcher.exec(name);
      if (match) return group.replace(/\$(\d+)/g, (_, n: string) => match[Number(n)] ?? '');
    }
  }
  return undefined;
}

export function groupPools(threads: readonly ThreadInfo[], custom: readonly PoolPattern[] = []) {
  const groups = new Map<string | undefined, ThreadInfo[]>();
  for (const thread of threads) {
    const name = poolName(thread.name, custom);
    const group = groups.get(name);
    if (group) group.push(thread);
    else groups.set(name, [thread]);
  }
  return groups;
}
