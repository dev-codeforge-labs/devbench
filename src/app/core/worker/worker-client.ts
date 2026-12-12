import { abortError, type WorkerRequest, type WorkerResponse } from './protocol';

export interface RunOptions {
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
  transfer?: Transferable[];
  timeoutMs?: number;
}

interface Pending<T> {
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
  onProgress?: (progress: number) => void;
  cleanup: () => void;
}

export class WorkerClient<TReq, TRes> {
  private worker?: Worker;
  private nextId = 0;
  private readonly pending = new Map<number, Pending<TRes>>();
  // A cancelled request stays here until its handler exits or the grace period expires.
  private readonly cancelling = new Map<number, ReturnType<typeof setTimeout>>();

  constructor(private readonly createWorker: () => Worker) {}

  async run(payload: TReq, options: RunOptions = {}): Promise<TRes> {
    const { signal, timeoutMs } = options;
    if (signal?.aborted) throw abortError();
    const worker = this.worker ?? this.openWorker();
    const id = this.nextId++;
    return new Promise<TRes>((resolve, reject) => {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const cancel = (reason: DOMException) => {
        if (!this.finish(id)) return;
        reject(reason);
        this.cancelling.set(
          id,
          setTimeout(() => this.terminate(), 500),
        );
        try {
          worker.postMessage({ id, type: 'cancel' } satisfies WorkerRequest<TReq>);
        } catch {
          this.terminate();
        }
      };
      const onAbort = () => cancel(abortError());
      this.pending.set(id, {
        resolve,
        reject,
        onProgress: options.onProgress,
        cleanup: () => {
          signal?.removeEventListener('abort', onAbort);
          clearTimeout(timeout);
        },
      });
      signal?.addEventListener('abort', onAbort, { once: true });
      if (timeoutMs !== undefined) {
        timeout = setTimeout(
          () => cancel(new DOMException('Worker timed out', 'TimeoutError')),
          timeoutMs,
        );
      }
      try {
        worker.postMessage(
          { id, type: 'run', payload } satisfies WorkerRequest<TReq>,
          options.transfer ?? [],
        );
      } catch (error) {
        this.finish(id);
        reject(error);
      }
    });
  }

  terminate(reason: Error = abortError()): void {
    this.worker?.terminate();
    this.worker = undefined;
    for (const [id, request] of this.pending) {
      this.finish(id);
      request.reject(reason);
    }
    for (const timer of this.cancelling.values()) clearTimeout(timer);
    this.cancelling.clear();
  }

  private openWorker(): Worker {
    const worker = this.createWorker();
    this.worker = worker;
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse<TRes>>) => {
      if (worker !== this.worker) return;
      const request = this.pending.get(data.id);
      if (data.type === 'progress') {
        request?.onProgress?.(data.progress);
        return;
      }
      clearTimeout(this.cancelling.get(data.id));
      this.cancelling.delete(data.id);
      if (!request) return;
      this.finish(data.id);
      if (data.type === 'result') {
        request.resolve(data.payload);
      } else {
        request.reject(Object.assign(new Error(data.error.message), data.error));
      }
    };
    worker.onerror = (event) => {
      if (worker === this.worker) this.terminate(event.error ?? new Error(event.message));
    };
    worker.onmessageerror = () => {
      if (worker === this.worker)
        this.terminate(new Error('Could not deserialize worker response'));
    };
    return worker;
  }

  private finish(id: number): boolean {
    this.pending.get(id)?.cleanup();
    return this.pending.delete(id);
  }
}
