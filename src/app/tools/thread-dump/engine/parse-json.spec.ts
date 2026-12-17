import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import { parseJson } from './parse-json';

describe.each([21, 25])('JDK %i JSON dumps', version => {
  const dir = 'fixtures/threads/jdk' + version + '/';
  const files = readdirSync(dir).filter(name => name.endsWith('.json') && !name.endsWith('.meta.json'));
  it.each(files)('parses all containers in %s', file => {
    const input = loadFixture(dir + file);
    const source = JSON.parse(input).threadDump;
    const threads = source.threadContainers.flatMap((c: { threads: unknown[] }) => c.threads);
    const dump = parseJson(input);
    expect(dump).toMatchObject({ timestamp: source.time, jvmInfo: source.runtimeVersion, processId: source.processId, unparsed: [] });
    expect(dump.threads.map(t => [t.id, t.name, t.frames])).toEqual(
      threads.map((t: { tid: string; name: string; stack: string[] }) => [t.tid, t.name, t.stack]));
  });

  it('parses virtual threads including parked, pinned and running threads', () => {
    const dump = parseJson(loadFixture(dir + 'virtual-threads.json'));
    expect(dump.threads.filter(t => t.virtual).map(t => t.name).sort()).toEqual([
      'virtual-busy', 'virtual-parked-1', 'virtual-parked-2', 'virtual-parked-3', 'virtual-pinned-1', 'virtual-pinned-2',
    ]);
    const busy = dump.threads.find(t => t.name === 'virtual-busy')!;
    if (version === 21) {
      expect(busy.state).toBe('UNKNOWN');
      expect(busy.carrier).toBeUndefined();
    } else {
      expect(busy.state).toBe('RUNNABLE');
      expect(dump.threads.find(t => t.id === busy.carrier)?.name).toMatch(/^ForkJoinPool/);
    }
  });
});

it('retains monitor identities and park blocker ownership in JDK 25 JSON', () => {
  const dir = 'fixtures/threads/jdk25/';
  const sync = parseJson(loadFixture(dir + 'deadlock-sync.json'));
  const [a, b] = [1, 2].map(n => sync.threads.find(t => t.name === 'deadlock-worker-' + n)!);
  expect(a.locks.waitingOn?.className).toBe('java.lang.Object');
  expect(a.locks.held).toEqual([b.locks.waitingOn]);
  expect(b.locks.held).toEqual([a.locks.waitingOn]);
  const lock = parseJson(loadFixture(dir + 'deadlock-lock.json'));
  const [c, d] = [1, 2].map(n => lock.threads.find(t => t.name === 'lock-worker-' + n)!);
  expect(c.locks.parkingFor?.owner).toBe(d.id);
  expect(d.locks.parkingFor?.owner).toBe(c.id);
  expect(c.locks.parkingFor?.className).toContain('ReentrantLock');
});

it('rejects JSON without a JDK dump', () => {
  expect(() => parseJson('{}')).toThrow('Expected JDK thread dump containers');
});
