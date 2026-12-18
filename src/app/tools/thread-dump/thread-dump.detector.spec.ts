import { expect, it } from 'vitest';
import { loadFixture } from '../../../../test-support/fixtures';
import { detectThreadDump } from './thread-dump.detector';

it('detects text and json dumps, not stack traces', () => {
  expect(detectThreadDump(loadFixture('fixtures/threads/jdk8/deadlock-sync.jstack.txt'))).toEqual({
    toolId: 'thread-dump',
    confidence: 1,
    reasonKey: 'thread-dump.matchText',
  });
  expect(detectThreadDump(loadFixture('fixtures/threads/jdk21/virtual-threads.json'))).toEqual({
    toolId: 'thread-dump',
    confidence: 1,
    reasonKey: 'thread-dump.matchJson',
  });
  expect(detectThreadDump(loadFixture('fixtures/stacktraces/jdk21/nested.txt'))).toBeNull();
});
