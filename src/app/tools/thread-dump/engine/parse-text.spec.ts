import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import { parseText } from './parse-text';

const versions = [8, 11, 17, 21, 25];

describe.each(versions)('HotSpot text dumps from JDK %i', version => {
  const dir = 'fixtures/threads/jdk' + version + '/';
  const files = readdirSync(dir).filter(name => name.endsWith('.txt'));
  it.each(files)('parses %s with zero unparsed lines', filename => {
    const input = loadFixture(dir + filename);
    const dump = parseText(input);
    expect(dump.unparsed).toEqual([]);
    const names = Array.from(input.matchAll(/^"(.*)" .*?\btid=0x/gm), m => m[1]);
    expect(dump.threads.filter(t => !t.virtual).map(t => t.name)).toEqual(names);
    const main = dump.threads.find(t => t.name === 'main')!;
    expect(main).toMatchObject({ daemon: false, priority: 5, state: 'TIMED_WAITING' });
    expect(main.id).toMatch(/^\d+$/);
    expect(main.tid).toMatch(/^0x/);
    expect(main.nid).toMatch(/^(0x[\da-f]+|\d+)$/);
    expect(main.frames.at(-1)).toMatch(/(?:Scenarios|VirtualThreads)\.main\(/);
    expect(dump.timestamp).toMatch(/^\d{4}-\d\d-\d\d /);
    expect(dump.jvmInfo).toContain('Server VM');
    expect(dump.jniGlobalRefs!.strong).toBeGreaterThan(0);
    if (version !== 8) {
      expect(dump.smr!.elements).toHaveLength(dump.smr!.length);
      expect(dump.smr!.elements).toContain(main.tid);
    }
    if (input.includes('cpu=')) {
      expect(main.cpuMs).toBeGreaterThanOrEqual(0);
      expect(main.elapsedS).toBeGreaterThan(0);
    }
  });

  it.each(['deadlock-sync', 'deadlock-lock'])('captures the JVM-reported deadlock section in %s', file => {
    const dump = parseText(loadFixture(dir + file + '.jstack.txt'));
    expect(dump.jvmDeadlocks).toHaveLength(1);
    const [report] = dump.jvmDeadlocks;
    expect(report.lines.at(-1)).toBe('Found 1 deadlock.');
    expect(report.edges).toHaveLength(2);
    const prefix = file === 'deadlock-sync' ? 'deadlock-worker-' : 'lock-worker-';
    for (const n of [1, 2]) {
      const thread = dump.threads.find(t => t.name === prefix + n)!;
      const lock = file === 'deadlock-sync' ? thread.locks.waitingOn : thread.locks.parkingFor;
      expect(report.edges).toContainEqual({ waiter: thread.name, owner: prefix + (3 - n), lock });
    }
  });

  it('extracts held and awaited monitors of the deadlock fixture', () => {
    const dump = parseText(loadFixture(dir + 'deadlock-sync.jcmd.txt'));
    const [a, b] = [1, 2].map(n => dump.threads.find(t => t.name === 'deadlock-worker-' + n)!);
    expect(a).toMatchObject({ daemon: true, state: 'BLOCKED' });
    expect(a.locks.waitingOn?.className).toBe('java.lang.Object');
    expect(a.locks.held).toEqual([b.locks.waitingOn]);
    expect(b.locks.held).toEqual([a.locks.waitingOn]);
    expect(a.locks.waitingOn!.id).not.toBe(b.locks.waitingOn!.id);
    expect(dump.threads.find(t => t.name === 'Finalizer')!.locks.waitingOn?.className).toContain('ReferenceQueue');
  });

  it('parses ownable synchronizers for ReentrantLock', () => {
    const dump = parseText(loadFixture(dir + 'deadlock-lock.jstack.txt'));
    const [a, b] = [1, 2].map(n => dump.threads.find(t => t.name === 'lock-worker-' + n)!);
    expect(a.locks.parkingFor?.className).toContain('ReentrantLock');
    expect(a.locks.ownableSynchronizers).toEqual([b.locks.parkingFor]);
    expect(b.locks.ownableSynchronizers).toEqual([a.locks.parkingFor]);
    expect(a.locks.held).toEqual([]);
  });
});

it('preserves unclassified lines inside thread and deadlock sections', () => {
  const input = loadFixture('fixtures/threads/jdk8/deadlock-sync.jcmd.txt')
    .replace('   Locked ownable synchronizers:', '  unknown annotation\n   Locked ownable synchronizers:')
    .replace('Java stack information', 'unknown report line\nJava stack information');
  expect(parseText(input).unparsed).toEqual(['  unknown annotation', 'unknown report line']);
});

it('keeps the mounted virtual stack separate from its carrier stack', () => {
  const dump = parseText(loadFixture('fixtures/threads/jdk25/virtual-threads.jstack.txt'));
  const virtual = dump.threads.find(t => t.virtual)!;
  const carrier = dump.threads.find(t => t.id === virtual.carrier)!;
  expect(virtual.frames[0]).toContain('VirtualThreads.lambda');
  expect(carrier.frames[0]).toContain('Continuation.run');
  expect(carrier.frames).not.toContain(virtual.frames[0]);
});

it('parses a 30 MB text dump in under three seconds', () => {
  const fixture = loadFixture('fixtures/threads/jdk17/busy-pool.jstack.txt');
  const start = fixture.indexOf('"main"');
  const end = fixture.indexOf('JNI global');
  const body = fixture.slice(start, end);
  const copies = Math.ceil(30_000_000 / Buffer.byteLength(body));
  const input = fixture.slice(0, start) + body.repeat(copies) + fixture.slice(end);
  const expected = parseText(fixture).threads.length * copies;
  const before = performance.now();
  const result = parseText(input);
  const elapsed = performance.now() - before;
  expect(result.threads).toHaveLength(expected);
  expect(result.unparsed).toEqual([]);
  expect(elapsed).toBeLessThan(3000);
});
