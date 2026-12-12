import { describe, expect, it, vi } from 'vitest';
import { runEngine } from './run-engine';

describe('runEngine', () => {
  it('runs inline below the threshold and in the worker above it', async () => {
    const inline = vi.fn(() => 'inline');
    const worker = { run: vi.fn(async () => 'worker') };
    const options = { inline, worker };
    const limit = 256 * 1024;
    await expect(runEngine('small', options)).resolves.toBe('inline');
    await expect(runEngine(new Uint8Array(limit), options)).resolves.toBe('inline');
    await expect(runEngine(new ArrayBuffer(limit + 1), options)).resolves.toBe('worker');
    const input = new File([new Uint8Array(limit + 1)], 'input');
    const signal = new AbortController().signal;
    const onProgress = vi.fn();
    await expect(runEngine(input, { ...options, signal, onProgress })).resolves.toBe('worker');
    expect(worker.run).toHaveBeenLastCalledWith(input, { signal, onProgress });
    expect(inline).toHaveBeenCalledTimes(2);
  });

  it('uses UTF-8 bytes and respects a custom threshold', async () => {
    const options = {
      inlineThreshold: 4,
      inline: () => 'inline',
      worker: { run: async () => 'worker' },
    };
    await expect(runEngine('😀', options)).resolves.toBe('inline');
    await expect(runEngine('😀a', options)).resolves.toBe('worker');
  });
});
