import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../../../../../test-support/fixtures';
import { newThread, type ThreadDump } from '../model';
import { parseJson } from '../parse-json';
import { parseText } from '../parse-text';
import { detectDeadlocks } from './deadlock';
import { buildLockGraph } from './locks';

function checkReport(dump: ThreadDump, prefix: string) {
  const graph = buildLockGraph(dump.threads);
  const { cycles, reportedOnly } = detectDeadlocks(graph, dump.jvmDeadlocks);
  expect(dump.jvmDeadlocks).toHaveLength(1);
  expect(cycles).toHaveLength(1);
  expect(cycles[0].report).toBe(dump.jvmDeadlocks[0]);
  expect(reportedOnly).toEqual([]);
  const actual = cycles[0].edges.map(e => ({ waiter: e.waiter.name, owner: e.owner.name, lock: e.lock }));
  expect(actual.map(e => e.waiter).sort()).toEqual([prefix + '1', prefix + '2']);
  expect(actual).toHaveLength(dump.jvmDeadlocks[0].edges.length);
  expect(actual).toEqual(expect.arrayContaining(dump.jvmDeadlocks[0].edges));
  expect(detectDeadlocks(graph).cycles[0].edges).toEqual(cycles[0].edges);
}

describe.each([8, 11, 17, 21, 25])('JDK %i', version => {
  const dir = 'fixtures/threads/jdk' + version + '/';
  it.each(['jcmd', 'jstack'])('finds the synchronized deadlock cycle in every JDK fixture (%s)', tool => {
    checkReport(parseText(loadFixture(dir + 'deadlock-sync.' + tool + '.txt')), 'deadlock-worker-');
  });
  it.each(['jcmd', 'jstack'])('finds the ReentrantLock deadlock via ownable synchronizers (%s)', tool => {
    checkReport(parseText(loadFixture(dir + 'deadlock-lock.' + tool + '.txt')), 'lock-worker-');
  });
});

it.each(['deadlock-sync', 'deadlock-lock'])('detects %s from JSON monitor or park-blocker ownership', file => {
  const dump = parseJson(loadFixture('fixtures/threads/jdk25/' + file + '.json'));
  const { cycles } = detectDeadlocks(buildLockGraph(dump.threads));
  expect(cycles).toHaveLength(1);
  const names = cycles[0].edges.map(e => e.waiter.name).sort();
  const prefix = file === 'deadlock-sync' ? 'deadlock-worker-' : 'lock-worker-';
  expect(names).toEqual([prefix + '1', prefix + '2']);
});

it('retains a JVM-only report when ownership evidence is unavailable', () => {
  const dump = parseText(loadFixture('fixtures/threads/jdk8/deadlock-lock.jcmd.txt'));
  for (const thread of dump.threads) thread.locks.ownableSynchronizers = [];
  expect(detectDeadlocks(buildLockGraph(dump.threads), dump.jvmDeadlocks))
    .toEqual({ cycles: [], reportedOnly: dump.jvmDeadlocks });
});

it('finds separate cycles behind a chain, even with duplicate thread names', () => {
  const threads = [0, 1, 2, 3, 4, 5].map(i => newThread('worker', String(i)));
  const owners = [1, 2, 3, 1, 5, 4];
  for (const [i, thread] of threads.entries()) {
    thread.state = 'BLOCKED';
    thread.locks.held.push({ id: String(i) });
    thread.locks.waitingOn = { id: String(owners[i]) };
  }
  const { cycles } = detectDeadlocks(buildLockGraph(threads));
  expect(cycles.map(c => c.edges.map(e => [e.waiter.id, e.owner.id]))).toEqual([
    [['1', '2'], ['2', '3'], ['3', '1']], [['4', '5'], ['5', '4']],
  ]);
});
