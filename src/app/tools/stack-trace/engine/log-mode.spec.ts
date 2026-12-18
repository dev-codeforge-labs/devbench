import { loadFixture } from '../../../../../test-support/fixtures';
import { defaultFrameworkPrefixes } from './classify';
import { analyzeLog } from './log-mode';
import { extractTraces } from './parse';

const classification = { userPrefixes: [], frameworkPrefixes: defaultFrameworkPrefixes };

describe('exception grouping in logs', () => {
  it('groups the 200+ exceptions of the Spring log fixture into the expected signatures', () => {
    const source = loadFixture('fixtures/stacktraces/spring-boot.log');
    const analysis = analyzeLog(source, classification, 3);
    expect(analysis.total).toBe(243);
    expect(analysis.inferredPackage).toBe('demo');
    expect(analysis.groups.map(({ className, count }) => [className, count])).toEqual([
      ['demo.Application$OrderException', 240],
      ['java.lang.ClassCastException', 1],
      ['java.lang.UnsupportedOperationException', 1],
      ['java.io.IOException', 1],
    ]);
    expect(analysis.groups[0]).toMatchObject({
      frames: [
        'demo.Application.query(Application.java:26)',
        'demo.Application.lambda$runner$1(Application.java:35)',
        'demo.Application.main(Application.java:15)',
      ],
      firstTimestamp: '2026-12-17T18:57:58.839Z',
      lastTimestamp: '2026-12-17T18:57:59.263Z',
    });
    const traces = [...extractTraces(source)];
    expect(traces[0].exception.cause?.frames).toHaveLength(29);
    expect(traces.at(-1)?.exception.suppressed[0].frames).toHaveLength(29);
    expect(
      analyzeLog(source, { ...classification, userPrefixes: ['demo'] }, 1).groups[0].frames,
    ).toEqual(['demo.Application.query(Application.java:26)']);
  });

  it.each([
    ['jul', /^Dec 18, 2026 \d{1,2}:\d\d:\d\d AM$/],
    ['log4j2', /^\d\d:\d\d:\d\d\.\d{3}$/],
  ])('associates the %s exception with its default logger timestamp', (logger, expected) => {
    const source = loadFixture('fixtures/stacktraces/logging/' + logger + '.txt');
    const analysis = analyzeLog(source, classification, 2);
    expect(analysis.total).toBe(1);
    expect(analysis.groups[0].className).toBe('java.lang.IllegalStateException');
    expect(analysis.groups[0].firstTimestamp).toMatch(expected);
    expect(analysis.groups[0].lastTimestamp).toBe(analysis.groups[0].firstTimestamp);
    expect([...extractTraces(source)][0].exception.cause?.message).toBe('Inner failure');
  });
});
