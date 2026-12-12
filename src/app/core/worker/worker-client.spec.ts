import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineWorkerHandler } from './define-worker-handler';
import type { WorkerRequest, WorkerResponse } from './protocol';
import { WorkerClient } from './worker-client';

class FakeWorker<Req = string, Res = string> extends EventTarget implements Worker {
  onmessage: Worker['onmessage'] = null;
  onmessageerror: Worker['onmessageerror'] = null;
  onerror: Worker['onerror'] = null;
  readonly terminate = vi.fn();
  readonly requests: WorkerRequest<Req>[] = [];
  readonly handler = new EventTarget();

  postMessage(
    message: WorkerRequest<Req>,
    options: Transferable[] | StructuredSerializeOptions = {},
  ): void {
    const data = structuredClone(message, Array.isArray(options) ? { transfer: options } : options);
    this.requests.push(data);
    this.handler.dispatchEvent(new MessageEvent('message', { data }));
  }

  respond(data: WorkerResponse<Res>): void {
    this.onmessage?.(new MessageEvent('message', { data: structuredClone(data) }));
  }

  get handlerPort() {
    return {
      addEventListener: (
        type: 'message',
        listener: (event: MessageEvent<WorkerRequest<Req>>) => void,
      ) => this.handler.addEventListener(type, listener as EventListener),
      postMessage: (data: WorkerResponse<Res>) => this.respond(data),
    };
  }
}

afterEach(() => vi.useRealTimers());

describe('WorkerClient', () => {
  it('resolves results by request id', async () => {
    const port = new FakeWorker();
    const client = new WorkerClient<string, string>(() => port);
    const first = client.run('first');
    const second = client.run('second');
    const [a, b] = port.requests;
    expect(a.id).not.toBe(b.id);
    port.respond({ id: b.id, type: 'result', payload: 'second result' });
    await expect(second).resolves.toBe('second result');
    port.respond({ id: a.id, type: 'result', payload: 'first result' });
    await expect(first).resolves.toBe('first result');
  });

  it('reports progress in order', async () => {
    const port = new FakeWorker();
    defineWorkerHandler<string, string>((text, { onProgress }) => {
      onProgress(0.25);
      onProgress(1);
      return text;
    }, port.handlerPort);
    const client = new WorkerClient<string, string>(() => port);
    const onProgress = vi.fn();
    await expect(client.run('done', { onProgress })).resolves.toBe('done');
    expect(onProgress.mock.calls).toEqual([[0.25], [1]]);
    port.respond({ id: port.requests[0].id, type: 'progress', progress: 0 });
    expect(onProgress).toHaveBeenCalledTimes(2);
  });

  it('abort rejects with AbortError and terminates an unresponsive worker', async () => {
    vi.useFakeTimers();
    const stuck = new FakeWorker();
    const fresh = new FakeWorker();
    const create = vi.fn().mockReturnValueOnce(stuck).mockReturnValueOnce(fresh);
    const client = new WorkerClient<string, string>(create);
    const controller = new AbortController();
    const onProgress = vi.fn();
    const aborted = client.run('stuck', { signal: controller.signal, onProgress });
    const interrupted = client.run('concurrent');
    controller.abort();
    await expect(aborted).rejects.toMatchObject({ name: 'AbortError' });
    const { id } = stuck.requests[0];
    expect(stuck.requests.at(-1)).toEqual({ id, type: 'cancel' });
    stuck.respond({ id, type: 'progress', progress: 1 });
    vi.advanceTimersByTime(499);
    expect(stuck.terminate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(stuck.terminate).toHaveBeenCalledOnce();
    await expect(interrupted).rejects.toMatchObject({ name: 'AbortError' });
    expect(onProgress).not.toHaveBeenCalled();
    const recovery = client.run('retry');
    fresh.respond({ id: fresh.requests[0].id, type: 'result', payload: 'ok' });
    await expect(recovery).resolves.toBe('ok');
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('serialises errors from the handler', async () => {
    const port = new FakeWorker();
    const failure = new RangeError('Outside the supported range');
    defineWorkerHandler<string, string>(() => {
      throw failure;
    }, port.handlerPort);
    const client = new WorkerClient<string, string>(() => port);
    await expect(client.run('bad input')).rejects.toMatchObject({
      name: 'RangeError',
      message: failure.message,
      stack: failure.stack,
    });
  });

  it('times out and reuses a worker that acknowledges cancellation', async () => {
    vi.useFakeTimers();
    const port = new FakeWorker();
    const create = vi.fn(() => port);
    const client = new WorkerClient<string, string>(create);
    const cancelled = vi.fn();
    defineWorkerHandler<string, string>((text, { signal }) => {
      if (text === 'next') return text;
      return new Promise((resolve) =>
        signal.addEventListener('abort', () => {
          cancelled();
          resolve('late');
        }),
      );
    }, port.handlerPort);
    const timedOut = client.run('slow', { timeoutMs: 20 });
    vi.advanceTimersByTime(20);
    await expect(timedOut).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(cancelled).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(500);
    expect(port.terminate).not.toHaveBeenCalled();
    await expect(client.run('next')).resolves.toBe('next');
    expect(create).toHaveBeenCalledOnce();
  });

  it('transfers buffer ownership and leaves pre-aborted input untouched', async () => {
    const port = new FakeWorker<ArrayBuffer, number>();
    defineWorkerHandler<ArrayBuffer, number>((data) => new Uint8Array(data)[0], port.handlerPort);
    const create = vi.fn(() => port);
    const client = new WorkerClient<ArrayBuffer, number>(create);
    const data = Uint8Array.of(42).buffer;
    await expect(
      client.run(data, { transfer: [data], signal: AbortSignal.abort() }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(create).not.toHaveBeenCalled();
    expect(data.byteLength).toBe(1);
    await expect(client.run(data, { transfer: [data] })).resolves.toBe(42);
    expect(data.byteLength).toBe(0);
  });
});
