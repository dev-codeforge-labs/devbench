export const MAX_SHARE_LENGTH = 32 * 1024;
const VERSION = '1';

type StateErrorCode = 'unsupported-version' | 'invalid-state' | 'too-large';

export class StateCodecError extends Error {
  constructor(
    readonly code: StateErrorCode,
    options?: ErrorOptions,
  ) {
    super(code, options);
    this.name = 'StateCodecError';
  }
}

function byteStream(bytes: Uint8Array<ArrayBuffer>): ReadableStream<Uint8Array<ArrayBuffer>> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

/** Encodes a serialized JSON snapshot. */
export async function encodeState(json: string): Promise<string> {
  const compressed = byteStream(new TextEncoder().encode(json)).pipeThrough(
    new CompressionStream('deflate-raw'),
  );
  const bytes = new Uint8Array(await new Response(compressed).arrayBuffer());
  if (VERSION.length + 1 + Math.ceil((bytes.length * 4) / 3) > MAX_SHARE_LENGTH) {
    throw new StateCodecError('too-large');
  }
  const base64url = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return `${VERSION}.${base64url}`;
}

export async function decodeState(payload: string): Promise<unknown> {
  if (payload.length > MAX_SHARE_LENGTH) throw new StateCodecError('too-large');
  const separator = payload.indexOf('.');
  if (separator <= 0) throw new StateCodecError('invalid-state');
  if (payload.slice(0, separator) !== VERSION) throw new StateCodecError('unsupported-version');

  const base64url = payload.slice(separator + 1);
  if (!/^[\w-]+$/.test(base64url)) throw new StateCodecError('invalid-state');
  try {
    const bytes = Uint8Array.from(
      atob(base64url.replaceAll('-', '+').replaceAll('_', '/')),
      (char) => char.charCodeAt(0),
    );
    const decompressed = byteStream(bytes).pipeThrough(new DecompressionStream('deflate-raw'));
    const json = new TextDecoder('utf-8', { fatal: true }).decode(
      await new Response(decompressed).arrayBuffer(),
    );
    return JSON.parse(json) as unknown;
  } catch (cause) {
    throw new StateCodecError('invalid-state', { cause });
  }
}
