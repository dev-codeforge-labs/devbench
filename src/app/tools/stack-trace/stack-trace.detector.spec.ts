import { loadFixture } from '../../../../test-support/fixtures';
import { detectStackTrace } from './stack-trace.detector';

describe('Java stack trace paste detection', () => {
  it('detects real traces and rejects plain logs and thread dumps', () => {
    expect(detectStackTrace(loadFixture('fixtures/stacktraces/jdk21/nested.txt'))?.toolId).toBe(
      'stack-trace',
    );
    expect(
      detectStackTrace(loadFixture('fixtures/stacktraces/spring-boot.log').slice(0, 64 * 1024))
        ?.toolId,
    ).toBe('stack-trace');
    expect(detectStackTrace(loadFixture('fixtures/threads/jdk21/busy-pool.jstack.txt'))).toBeNull();
    expect(detectStackTrace('2026-12-18T07:00:00Z INFO All tasks are complete')).toBeNull();
  });
});
