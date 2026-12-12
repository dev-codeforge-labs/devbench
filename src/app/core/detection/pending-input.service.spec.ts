import { describe, expect, it } from 'vitest';
import { PendingInputService } from './pending-input.service';

describe('PendingInputService', () => {
  it('consumes input once', () => {
    const pending = new PendingInputService();
    pending.set('echo', 'echo: input\n');

    expect(pending.consume('another-tool')).toBeUndefined();
    expect(pending.consume('echo')).toBe('echo: input\n');
    expect(pending.consume('echo')).toBeUndefined();
  });

  it('clears only the handoff associated with a failed navigation', () => {
    const pending = new PendingInputService();
    const discardPrevious = pending.set('echo', 'previous');
    const discardCurrent = pending.set('echo', 'current');

    discardPrevious();
    expect(pending.consume('echo')).toBe('current');

    const discardFailed = pending.set('echo', 'failed');
    discardCurrent();
    discardFailed();
    expect(pending.consume('echo')).toBeUndefined();
  });
});
