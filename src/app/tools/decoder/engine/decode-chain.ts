import { readableText, type Codec, type CodecId, type Value } from './codec';
import { base64 } from './codecs/base64';
import { deflateRaw, gzip, zlib } from './codecs/compression';
import { hex } from './codecs/hex';
import { htmlEntities } from './codecs/html-entities';
import { jwt, pem, timestamp, ulid, uuid } from './codecs/inspect';
import { json, jsonString, percent, unicode } from './codecs/text';

const codecs: readonly Codec[] = [
  pem,
  jwt,
  uuid,
  ulid,
  timestamp,
  jsonString,
  json,
  hex,
  base64,
  htmlEntities,
  unicode,
  percent,
  gzip,
  zlib,
  deflateRaw,
];

export interface ChainOptions {
  maxDepth?: number;
  forced?: Record<number, CodecId>;
  skipped?: Record<number, CodecId[]>;
}
export interface Step {
  codec: CodecId;
  preview: string;
  tool?: string;
  terminal?: boolean;
}
export interface Chain {
  steps: Step[];
  output: Value;
  failed?: CodecId;
}

export function hexDump(bytes: Uint8Array): string {
  const lines: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    lines.push(
      offset.toString(16).padStart(8, '0') +
        '  ' +
        Array.from(bytes.subarray(offset, offset + 16), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join(' '),
    );
  }
  return lines.join('\n');
}

function display(value: Value): Value {
  return typeof value === 'string' ? value : (readableText(value) ?? value);
}

export async function decodeChain(
  input: Value,
  options: ChainOptions = {},
  signal?: AbortSignal,
): Promise<Chain> {
  const steps: Step[] = [];
  let value = input;
  let confirmedInflation: Value | undefined;
  const limit = Math.min(8, options.maxDepth ?? 8);
  for (let depth = 0; depth < limit; depth++) {
    signal?.throwIfAborted();
    const current = display(value);
    const forced = options.forced?.[depth];
    const skipped = options.skipped?.[depth] ?? [];
    const candidates = codecs
      .filter((codec) => !skipped.includes(codec.id) && (!forced || forced === codec.id))
      .map((codec) => {
        const binaryCodec = codec === gzip || codec === zlib || codec === deflateRaw;
        const source = binaryCodec ? value : current;
        return { codec, source, score: forced ? 1 : codec.detect(source) };
      })
      .filter(({ score, codec }) => score >= 0.5 || (codec === base64 && score > 0))
      .sort((a, b) => b.score - a.score);
    let advanced = false;
    for (const { codec, source, score } of candidates) {
      let next: Value;
      try {
        next =
          codec === deflateRaw && confirmedInflation !== undefined
            ? confirmedInflation
            : await codec.decode(source, signal);
        confirmedInflation = undefined;
        // Ambiguous alphanumeric Base64 needs independent evidence. Raw deflate has
        // no signature, so validate the stream before recording either layer.
        if (score < 0.5) {
          if (!deflateRaw.detect(next)) continue;
          confirmedInflation = await deflateRaw.decode(next, signal);
        }
      } catch (error) {
        signal?.throwIfAborted();
        if (error instanceof RangeError || forced || codec === gzip || codec === zlib)
          return { steps, output: current, failed: codec.id };
        continue;
      }
      if (!codec.terminal && next === current) return { steps, output: current };
      value = next;
      const preview =
        typeof next === 'string'
          ? next.slice(0, 160)
          : (readableText(next.subarray(0, 160), next.length > 160) ??
            hexDump(next.subarray(0, 32)));
      steps.push({ codec: codec.id, preview, tool: codec.tool, terminal: codec.terminal });
      if (codec.terminal) return { steps, output: next };
      advanced = true;
      break;
    }
    if (!advanced) return { steps, output: current };
  }
  return { steps, output: display(value) };
}
