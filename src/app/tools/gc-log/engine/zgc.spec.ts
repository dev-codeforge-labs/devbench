import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import { parseGcLog } from './parse';

it('extracts pause markers and cycle durations for generational ZGC', () => {
  const log = parseGcLog(loadFixture('fixtures/gc-log/jdk21/zgc-generational.log'));
  const first = log.events.filter((e) => e.gcId === 0);
  expect(first.filter((e) => e.kind === 'zgc-cycle')).toMatchObject([
    { cycle: 'major', cause: 'Warmup', durationMs: 64, heapBeforeKb: 26624, heapAfterKb: 149504 },
  ]);
  expect(first.filter((e) => e.kind === 'zgc-cycle')[0].pauseMs).toBeUndefined();
  expect(first.filter((e) => e.kind === 'zgc-generation').map((e) => e.generation)).toEqual([
    'young',
    'old',
  ]);
  expect(
    first.find((e) => e.generation === 'young' && e.phase === 'Pause Mark Start')?.pauseMs,
  ).toBe(0.034);
  expect(first.find((e) => e.generation === 'old' && e.phase === 'Pause Mark End')?.pauseMs).toBe(
    0.02,
  );
  expect(log.events.some((e) => e.cycle === 'minor')).toBe(true);
});

it('uses matching start and completion times for non-generational ZGC', () => {
  const log = parseGcLog(loadFixture('fixtures/gc-log/jdk17/zgc.log'));
  expect(log.events.find((e) => e.kind === 'zgc-cycle')).toMatchObject({
    gcId: 0,
    durationMs: 44,
    cause: 'Warmup',
  });
});
