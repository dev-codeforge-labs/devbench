import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import { parseGcLog } from './parse';

it.each([
  { file: 'jdk21/parallel-full.log', young: [15360, 5120, 62464], full: [201728, 78848, 171008] },
  { file: 'jdk8/parallel-full.log', young: [16384, 6579, 62976], full: [50987, 38377, 145920] },
])(
  'heap before/after/total extracted for young and full pauses in $file',
  ({ file, young, full }) => {
    const { events } = parseGcLog(loadFixture('fixtures/gc-log/' + file));
    for (const [kind, sizes] of [
      ['young', young],
      ['full', full],
    ] as const) {
      const event = events.find((e) => e.kind === kind)!;
      expect([event.heapBeforeKb, event.heapAfterKb, event.heapTotalKb]).toEqual(sizes);
      expect(event.pauseMs).toBeGreaterThan(0);
    }
  },
);
