import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../../test-support/fixtures';
import { emptyDump, newThread } from '../model';
import { parseJson } from '../parse-json';
import { parseText } from '../parse-text';
import { compareDumps, isIdle } from './compare';

it('flags the looping thread as stuck across three dumps and not the idle pool', () => {
  const dir = 'fixtures/threads/jdk25/';
  const dumps = [1, 2, 3].map(i => parseText(loadFixture(dir + 'stuck-loop.' + i + '.jstack.txt')));
  const row = compareDumps(dumps, 2).find(r => r.samples[0].name === 'stuck-loop')!;
  expect(row.possiblyStuck).toBe(true);
  expect(row.samples.map(t => t.state)).toEqual(['RUNNABLE', 'RUNNABLE', 'RUNNABLE']);
  expect(row.cpuDeltaMs).toBeGreaterThan(0);
  expect(row.cpuDeltaMs).toBe(row.samples[2].cpuMs! - row.samples[0].cpuMs!);

  // The pool is captured in the separate virtual-threads scenario.
  const poolDumps = ['jstack', 'jcmd'].map(tool => parseText(loadFixture(dir + 'virtual-threads.' + tool + '.txt')));
  poolDumps.push(parseJson(loadFixture(dir + 'virtual-threads.json')));
  const idle = compareDumps(poolDumps).find(r => r.samples.every(t =>
    t.name.startsWith('ForkJoinPool') && t.frames.some(f => f.includes('ForkJoinPool.awaitWork('))))!;
  expect(idle.samples[0].frames[0]).toBe(idle.samples[1].frames[0]);
  expect(idle.samples).toHaveLength(3);
  expect(idle.samples.every(isIdle)).toBe(true);
  expect(idle.possiblyStuck).toBe(false);
});

it.each([8, 11, 17, 21, 25])('recognises the loop in JDK %i with optional CPU timing', version => {
  const dumps = [1, 2, 3].map(i =>
    parseText(loadFixture('fixtures/threads/jdk' + version + '/stuck-loop.' + i + '.jcmd.txt')));
  const row = compareDumps(dumps).find(r => r.samples[0].name === 'stuck-loop')!;
  expect(row.possiblyStuck).toBe(true);
  if (row.samples[0].cpuMs === undefined) expect(row.cpuDeltaMs).toBeUndefined();
  else expect(row.cpuDeltaMs).toBeGreaterThanOrEqual(0);
});

it('also compares JDK 21 JSON without state or CPU metadata', () => {
  const dumps = [1, 2, 3].map(i => parseJson(loadFixture('fixtures/threads/jdk21/stuck-loop.' + i + '.json')));
  const row = compareDumps(dumps, 2).find(r => r.samples[0].name === 'stuck-loop')!;
  expect(row.possiblyStuck).toBe(true);
  expect(row.cpuDeltaMs).toBeUndefined();
});

it('compares the selected frame depth in every capture and requires a shared identity', () => {
  const dumps = [1, 2, 3].map(() => {
    const thread = { ...newThread('worker', '1'), frames: ['A.run(A.java:1)', 'B.read(B.java:2)'] };
    const peer = { ...newThread('worker', '2'), frames: ['Other.run(Other.java:1)'] };
    return { ...emptyDump(), threads: [thread, peer, newThread('no stack', '3')], processId: '100' };
  });
  dumps[1].threads[0].frames[1] = 'B.write(B.java:8)';
  dumps[1].threads[1].id = '4';
  dumps[2].threads.reverse();
  const result = compareDumps(dumps, 1);
  expect(result.map(r => [r.samples[0].id, r.possiblyStuck])).toEqual([['1', true], ['3', false]]);
  expect(compareDumps(dumps, 2).every(r => !r.possiblyStuck)).toBe(true);
});

it('matches a parked thread at the same source locations across text and JSON dumps', () => {
  const dir = 'fixtures/threads/jdk25/deadlock-lock.';
  const dumps = [parseText(loadFixture(dir + 'jcmd.txt')), parseJson(loadFixture(dir + 'json'))];
  const row = compareDumps(dumps, 4).find(r => r.samples[0].name === 'lock-worker-1')!;
  expect(row.samples[0].frames[0]).not.toBe(row.samples[1].frames[0]);
  expect(row.possiblyStuck).toBe(true);
});

it('distinguishes a parked task awaiting a lock from a worker waiting for work', () => {
  const dump = parseText(loadFixture('fixtures/threads/jdk8/deadlock-lock.jstack.txt'));
  expect(isIdle(dump.threads.find(t => t.name === 'lock-worker-1')!)).toBe(false);
});

it('accepts two through ten dumps and rejects invalid frame depth and different processes', () => {
  for (const n of [2, 10]) expect(compareDumps(Array.from({ length: n }, emptyDump))).toEqual([]);
  for (const n of [0, 1, 11]) expect(() => compareDumps(Array.from({ length: n }, emptyDump))).toThrow(RangeError);
  const two = [emptyDump(), emptyDump()];
  for (const depth of [0, 1.5]) expect(() => compareDumps(two, depth)).toThrow(RangeError);
  expect(() => compareDumps(two.map((d, i) => ({ ...d, processId: String(i) })))).toThrow(RangeError);
});
