import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import { parseGcLog } from './parse';

describe.each([11, 17, 21, 25])('JDK %i unified logging', (version) => {
  const dir = 'fixtures/gc-log/jdk' + version + '/';
  it.each(readdirSync(dir).filter((name) => name.endsWith('.log')))(
    'parses every unified fixture with zero unparsed gc lines: %s',
    (file) => {
      const input = loadFixture(dir + file);
      const log = parseGcLog(input);
      expect(log.unparsed).toEqual([]);
      expect(log.header.collector?.toLowerCase()).toBe(file.split(/[.-]/)[0]);
      const summaries = log.events.filter(
        (e) => e.gcId !== undefined && (e.pauseMs !== undefined || e.kind === 'zgc-cycle'),
      );
      expect(summaries.length).toBeGreaterThan(0);
      expect(summaries.every((e) => Number.isFinite(e.uptimeMs))).toBe(true);
    },
  );
});

it('detects decorators in any order', () => {
  const input = loadFixture('fixtures/gc-log/jdk21/serial.log');
  const line = input.split(/\r?\n/).find((s) => s.includes('Pause Young') && s.endsWith('ms'))!;
  const decorators = line.match(/^\[([^\]]+)\]\[([^\]]+)\]\[([^\]]+)\]\[([^\]]+)\] (.*)$/)!;
  const [, time, uptime, level, tags, message] = decorators;
  const expected = parseGcLog(line).events;
  for (const prefix of [
    [tags, level, uptime, time],
    [uptime, tags, time, level],
  ]) {
    expect(parseGcLog(prefix.map((s) => '[' + s + ']').join('') + ' ' + message).events).toEqual(
      expected,
    );
  }
  expect(parseGcLog('[' + uptime + '] ' + message).events[0]).toMatchObject({
    uptimeMs: 105,
    kind: 'young',
  });
  expect(parseGcLog('[' + time + '] ' + message).events[0]).toMatchObject({
    timestamp: time,
    uptimeMs: 0,
  });
  expect(parseGcLog(message).events[0].uptimeMs).toBeUndefined();
});

it('retains unknown GC records and ignores unrelated JVM tags', () => {
  const lines = ['[gc] GC(7) unknown event', '[gc,heap] unknown detail', '[gc,newtag] unknown'];
  expect(parseGcLog([...lines, '[os] unrelated'].join('\n')).unparsed).toEqual(lines);
});

it('associates region and CPU records with the completed pause', () => {
  const log = parseGcLog(loadFixture('fixtures/gc-log/jdk11/g1.log'));
  expect(log.events[0]).toMatchObject({
    kind: 'young',
    gcId: 0,
    pauseMs: 5.812,
    cause: 'G1 Evacuation Pause',
    regions: { eden: { before: 14, after: 0, target: 36 }, humongous: { before: 6, after: 6 } },
    metaspace: { beforeKb: 157, afterKb: 157, capacityKb: 4864 },
    userCpu: 0.01,
    sysCpu: 0.01,
    realSec: 0,
  });
  const header = parseGcLog(loadFixture('fixtures/gc-log/jdk21/g1.log')).header;
  expect(header).toMatchObject({
    cpus: 16,
    availableCpus: 4,
    minHeapKb: 65536,
    maxHeapKb: 262144,
    version: '21.0.13.1+2-LTS',
  });
});
