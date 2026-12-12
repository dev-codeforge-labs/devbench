import { abortError, type Engine, type WorkerRequest, type WorkerResponse } from './protocol';

interface HandlerPort<TReq, TRes> {
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<WorkerRequest<TReq>>) => void,
  ): void;
  postMessage(message: WorkerResponse<TRes>): void;
}

export function defineWorkerHandler<TReq, TRes>(
  handler: Engine<TReq, TRes>,
  port: HandlerPort<TReq, TRes> = self,
): void {
  const active = new Map<number, AbortController>();
  port.addEventListener('message', async ({ data }) => {
    const { id } = data;
    if (data.type === 'cancel') {
      active.get(id)?.abort();
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    active.set(id, controller);
    try {
      const payload = await handler(data.payload, {
        signal,
        onProgress: (progress) => {
          if (!signal.aborted) port.postMessage({ id, type: 'progress', progress });
        },
      });
      if (signal.aborted) throw abortError();
      port.postMessage({ id, type: 'result', payload });
    } catch (cause) {
      const error =
        cause instanceof Error || cause instanceof DOMException ? cause : new Error(String(cause));
      port.postMessage({
        id,
        type: 'error',
        error: { name: error.name, message: error.message, stack: error.stack },
      });
    } finally {
      active.delete(id);
    }
  });
}
