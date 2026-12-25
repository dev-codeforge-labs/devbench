import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { PendingInputService } from '../detection/pending-input.service';
import { ChainService } from './chain.service';

function setup() {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  return {
    chain: TestBed.inject(ChainService),
    router: TestBed.inject(Router),
    pending: TestBed.inject(PendingInputService),
  };
}

describe('ChainService', () => {
  it('specific kinds rank above text targets', () => {
    const { chain } = setup();
    const targets = chain.targets('decoder', 'json').map(({ id }) => id);
    expect(targets.slice(0, 4).sort()).toEqual(['diff', 'json-yaml', 'secrets', 'thread-dump']);
    expect(targets).toContain('hash');
    expect(targets).not.toContain('decoder');
    expect(chain.targets('decoder', 'binary')).toEqual([]);
    expect(chain.targets('decoder', 'sql')).toEqual([]);
  });

  it('sensitive outputs are handed over in memory and never touch the URL', async () => {
    const { chain, router, pending } = setup();
    const value = JSON.stringify({ privateValue: globalThis.crypto.randomUUID() });
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(await chain.send('jwt', 'json', 'json-yaml', value)).toBe(true);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/tools', 'json-yaml'], {
      state: { devbenchChain: ['jwt', 'json-yaml'] },
    });
    expect(pending.consume('diff')).toBeUndefined();
    expect(pending.consume('json-yaml')).toBe(value);
    expect(pending.consume('json-yaml')).toBeUndefined();
  });

  it('discards the pending text if navigation fails', async () => {
    const { chain, router, pending } = setup();
    vi.spyOn(router, 'navigate').mockRejectedValue(new Error('Navigation failed'));
    expect(await chain.send('decoder', 'text', 'diff', 'local text')).toBe(false);
    expect(pending.consume('diff')).toBeUndefined();
  });

  it('hands the first and second comparison outputs to diff together', async () => {
    const { chain, router, pending } = setup();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    expect(await chain.compare('decoder', 'text', 'before')).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(pending.consumePair('diff')).toBeUndefined();
    expect(await chain.compare('json-yaml', 'yaml', 'after')).toBe(true);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/tools', 'diff'], {
      state: { devbenchChain: ['json-yaml', 'diff'] },
    });
    expect(pending.consumePair('diff')).toEqual({ input: 'before', comparison: 'after' });
    expect(pending.consumePair('diff')).toBeUndefined();
    expect(chain.comparisonReady()).toBe(false);
  });
});
