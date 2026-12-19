import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import { parseGcLog } from './parse';

const dir = 'fixtures/gc-log/jdk8/';
it.each(readdirSync(dir).filter((name) => name.endsWith('.log')))(
  'parses JDK 8 G1, Parallel and CMS fixtures with zero unparsed lines: %s',
  (file) => {
    const input = loadFixture(dir + file);
    const log = parseGcLog(input);
    expect(log.unparsed).toEqual([]);
    expect(log.header).toMatchObject({
      version: '1.8.0_514-b01',
      initialHeapKb: 65536,
      maxHeapKb: 262144,
    });
    expect(log.header.collector?.toLowerCase()).toBe(file.split(/[.-]/)[0]);
    const pauses = log.events.filter((e) => e.pauseMs !== undefined);
    expect(pauses.length).toBe(
      input.match(/^\S+: [\d.]+: \[(?:Full GC |GC (?:pause|remark|cleanup|\())/gm)?.length,
    );
    expect(pauses[0].realSec).toBeDefined();
    if (file.startsWith('cms')) {
      expect(log.events.some((e) => e.kind === 'remark')).toBe(true);
      expect(
        log.events.some(
          (e) => e.kind === 'concurrent-phase' && e.durationMs && e.pauseMs === undefined,
        ),
      ).toBe(true);
    }
  },
);

it('joins G1 heap details, elapsed time and CPU across the tenuring block', () => {
  const log = parseGcLog(loadFixture(dir + 'g1.log'));
  expect(log.events[0]).toMatchObject({
    kind: 'young',
    uptimeMs: 138,
    pauseMs: 3.9558,
    userCpu: 0.01,
    heapBeforeKb: 18432,
    heapAfterKb: 6871,
    heapTotalKb: 65536,
    timestamp: '2026-12-19T13:59:38.901+0000',
  });
  expect(log.events.some((e) => e.toSpaceExhausted)).toBe(true);
});
