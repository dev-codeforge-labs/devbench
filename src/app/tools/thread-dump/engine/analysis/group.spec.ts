import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../../test-support/fixtures';
import { newThread } from '../model';
import { parseText } from '../parse-text';
import { groupStacks, summarizeThreads } from './group';

it('groups identical stacks and normalises line numbers optionally', () => {
  const { threads } = parseText(loadFixture('fixtures/threads/jdk8/blocking-queue.jstack.txt'));
  const consumers = threads.filter(t => t.name.startsWith('queue-consumer-'));
  expect(consumers).toHaveLength(3);
  const original = consumers[0].frames;
  const variant = { ...consumers[0], frames: original.map(frame =>
    frame.replace(/:\d+\)$/, ':999)').replace(/\$\$Lambda\$\d+\/\d+/, () => '$$Lambda/0xabc')) };
  expect(groupStacks([...consumers, variant]).map(g => g.threads.length)).toEqual([3, 1]);
  expect(groupStacks([...consumers, variant], true).map(g => g.threads.length)).toEqual([4]);
  expect(original.some(frame => frame.includes('Scenarios.java:65'))).toBe(true);
});

it('ignores generated proxy and lambda suffixes but preserves different callers and frame order', () => {
  const a = { ...newThread('a'), frames: ['jdk.proxy1.$Proxy12.send(Unknown Source)', 'App.lambda$send$2(App.java:4)'] };
  const b = { ...newThread('b'), frames: ['jdk.proxy1.$Proxy31.send(Unknown Source)', 'App.lambda$send$3(App.java:5)'] };
  const c = { ...b, frames: [b.frames[0], 'App.receive(App.java:5)'] };
  const d = { ...b, frames: [...b.frames].reverse() };
  expect(groupStacks([a, b, c, d], true).map(g => g.threads)).toEqual([[a, b], [c], [d]]);
});

it('summarizes state and daemon counts while preserving missing metadata', () => {
  const threads = [newThread('a'), newThread('b'), newThread('c')];
  Object.assign(threads[0], { state: 'RUNNABLE', daemon: true });
  Object.assign(threads[1], { state: 'RUNNABLE', daemon: false });
  expect(summarizeThreads(threads)).toEqual({
    total: 3, states: new Map([['RUNNABLE', 2], ['UNKNOWN', 1]]),
    daemon: { daemon: 1, nonDaemon: 1, unknown: 1 },
  });
});
