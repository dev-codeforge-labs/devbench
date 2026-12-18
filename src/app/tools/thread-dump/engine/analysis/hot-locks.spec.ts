import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../../test-support/fixtures';
import { parseText } from '../parse-text';
import { buildLockGraph, hotLocks } from './locks';

it('ranks locks by waiter count', () => {
  const dump = parseText(loadFixture('fixtures/threads/jdk8/blocking-queue.jstack.txt'));
  const graph = buildLockGraph(dump.threads);
  const ranked = hotLocks(graph);
  expect(ranked[0].waiters.map(t => t.name).sort()).toEqual(['queue-consumer-1', 'queue-consumer-2', 'queue-consumer-3']);
  expect(ranked[0].lock.className).toContain('ConditionObject');
  expect(ranked[0].owner).toBeUndefined();
  expect(ranked.length).toBeGreaterThan(1);
  expect(ranked.slice(1).every(lock => lock.waiters.length === 1)).toBe(true);
});

it('excludes released monitors from owners and notification waits from the wait-for graph', () => {
  const dump = parseText(loadFixture('fixtures/threads/jdk21/stuck-loop.1.jstack.txt'));
  const waiter = dump.threads.find(t => t.name === 'Finalizer')!;
  const monitor = waiter.locks.waitingOn!;
  expect(waiter.locks.held).toContainEqual(monitor);
  const graph = buildLockGraph(dump.threads);
  expect(graph.locks.find(l => l.lock.id === monitor.id)).toMatchObject({ waiters: [waiter] });
  expect(graph.locks.find(l => l.lock.id === monitor.id)?.owner).toBeUndefined();
  expect(graph.waitsFor.has(waiter)).toBe(false);
});
