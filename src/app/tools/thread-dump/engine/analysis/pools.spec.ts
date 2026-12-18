import { expect, it } from 'vitest';
import { newThread } from '../model';
import { groupPools, poolName } from './pools';

it('recognises tomcat, forkjoin, hikari and generic pools', () => {
  const pairs = [
    ['http-nio-8080-exec-17', 'http-nio-8080'],
    ['https-jsse-nio-8443-exec-8', 'https-jsse-nio-8443'],
    ['tomcat-handler-12', 'tomcat-handler'],
    ['ForkJoinPool-11-worker-5', 'ForkJoinPool-11'],
    ['ForkJoinPool.commonPool-worker-13', 'ForkJoinPool.commonPool'],
    ['HikariPool-2 housekeeper', 'HikariPool-2'],
    ['HikariPool-2:connection-adder', 'HikariPool-2'],
    ['pool-3-thread-11', 'pool-3'],
    ['kafka-producer-network-thread | producer-1', 'kafka-producer-network-thread'],
    ['kafka-request-handler-0', 'kafka-request-handler'],
    ['nioEventLoopGroup-3-5', 'nioEventLoopGroup-3'],
    ['reactor-http-epoll-9', 'reactor-http-epoll'],
  ];
  for (const [name, expected] of pairs) expect(poolName(name)).toBe(expected);
  expect(poolName('my-pool-2-thread-3')).toBeUndefined();
});

it('groups members by pool instance, prioritizes custom patterns and retains ungrouped threads', () => {
  const threads = ['pool-1-thread-0', 'pool-2-thread-0', 'pool-1-thread-1', 'main'].map(n => newThread(n));
  const groups = groupPools(threads, [{ pattern: /^pool-1-thread-\d+$/, group: 'scheduler' }]);
  expect(groups.get('scheduler')).toEqual([threads[0], threads[2]]);
  expect(groups.get('pool-2')).toEqual([threads[1]]);
  expect(groups.get(undefined)).toEqual([threads[3]]);
  const custom = { pattern: /pool-(\d+)/g, group: 'custom-$1' };
  custom.pattern.lastIndex = 5;
  expect(poolName(threads[0].name, [custom])).toBe('custom-1');
  expect(custom.pattern.lastIndex).toBe(5);
});
