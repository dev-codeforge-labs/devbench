import { describe, expect, it } from 'vitest';
import { PendingInputService } from './pending-input.service';

describe('PendingInputService', () => {
  it('consumes input once', () => {
    const pending = new PendingInputService();
    pending.set('decoder', 'decoder: input\n');

    expect(pending.consume('another-tool')).toBeUndefined();
    expect(pending.consume('decoder')).toBe('decoder: input\n');
    expect(pending.consume('decoder')).toBeUndefined();
  });

  it('clears only the handoff associated with a failed navigation', () => {
    const pending = new PendingInputService();
    const discardPrevious = pending.set('decoder', 'previous');
    const discardCurrent = pending.set('decoder', 'current');

    discardPrevious();
    expect(pending.consume('decoder')).toBe('current');

    const discardFailed = pending.set('decoder', 'failed');
    discardCurrent();
    discardFailed();
    expect(pending.consume('decoder')).toBeUndefined();
  });
});
