export type WorkerRequest<T> =
  { id: number; type: 'run'; payload: T } | { id: number; type: 'cancel' };

export type WorkerResponse<T> =
  | { id: number; type: 'progress'; progress: number }
  | { id: number; type: 'result'; payload: T }
  | { id: number; type: 'error'; error: { name: string; message: string; stack?: string } };

export interface EngineContext {
  signal: AbortSignal;
  /** Fraction completed, from zero to one. */
  onProgress: (progress: number) => void;
}

export type Engine<TReq, TRes> = (input: TReq, context: EngineContext) => TRes | Promise<TRes>;

export function abortError(): DOMException {
  return new DOMException('The operation was aborted', 'AbortError');
}
