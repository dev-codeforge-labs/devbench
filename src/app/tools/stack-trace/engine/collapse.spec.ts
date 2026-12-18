import { loadFixture } from '../../../../../test-support/fixtures';
import { defaultFrameworkPrefixes, frameClassifier } from './classify';
import { collapseFrames } from './collapse';
import { extractTraces } from './parse';

describe('framework frame folding', () => {
  it('collapses consecutive framework frames only', () => {
    const [trace] = extractTraces(loadFixture('fixtures/stacktraces/spring-boot.log'));
    const classify = frameClassifier(['demo'], defaultFrameworkPrefixes);
    const { frames } = trace.exception;
    const rows = collapseFrames(frames, classify);
    expect(
      rows.map((row) => (row.kind === 'framework' ? row.frames.length : row.frame.methodName)),
    ).toEqual(['query', 'lambda$runner$1', 19, 'main', 7]);
    expect(rows.flatMap((row) => (row.kind === 'framework' ? row.frames : [row.frame]))).toEqual(
      frames,
    );
    expect(collapseFrames(frames, frameClassifier([], []))).toHaveLength(frames.length);
  });
});
