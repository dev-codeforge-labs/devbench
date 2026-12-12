import { trustedWorkerURL } from './trusted-worker-url';

// Keep the literal new Worker(new URL(..., import.meta.url)) at the call site for Angular's
// bundle transform. Apply the URL policy to the emitted bundle path at the native constructor.
export function createBundledWorker(
  build: (Worker: new (url: URL, options: WorkerOptions) => Worker) => Worker,
): Worker {
  return build(
    class extends globalThis.Worker {
      constructor(url: URL, options: WorkerOptions) {
        // lib.dom's overload omits TrustedScriptURL. Keep the trusted object intact at runtime.
        super(trustedWorkerURL(url) as string, options);
      }
    },
  );
}
