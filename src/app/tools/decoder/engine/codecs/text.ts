import { asText, type Codec, type CodecId, type Value } from '../codec';

function textCodec(
  id: CodecId,
  pattern: RegExp,
  decode: (s: string) => Value,
  confidence: number,
  terminal = false,
): Codec {
  return {
    id,
    terminal,
    detect: (value) => (typeof value === 'string' && pattern.test(value) ? confidence : 0),
    decode: (value) => decode(asText(value)),
  };
}

export const percent = textCodec(
  'percent',
  /%[\da-f]{2}/i,
  (text) => {
    if (!/%[\da-f]{2}/i.test(text)) return text;
    // Percent escapes represent octets, including values that are invalid UTF-8.
    const bytes = new TextEncoder().encode(text);
    let written = 0;
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] === 37 && i + 2 < bytes.length) {
        const pair = String.fromCharCode(bytes[i + 1], bytes[i + 2]);
        if (/^[\da-f]{2}$/i.test(pair)) {
          bytes[written++] = parseInt(pair, 16);
          i += 2;
          continue;
        }
      }
      bytes[written++] = bytes[i];
    }
    return bytes.subarray(0, written);
  },
  0.87,
);
export const unicode = textCodec(
  'unicode',
  /\\(?:u[\da-fA-F]{4}|x[\da-fA-F]{2})/,
  (text) =>
    text.replace(/\\(?:u([\da-fA-F]{4})|x([\da-fA-F]{2}))/g, (_, wide: string, narrow: string) =>
      String.fromCharCode(parseInt(wide ?? narrow, 16)),
    ),
  0.88,
);

export const jsonString = textCodec(
  'json-string',
  /^\s*"/,
  (text) => {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'string') throw new TypeError('Expected JSON string');
    return value;
  },
  1,
);

export const json = textCodec(
  'json',
  /^\s*[[{]/,
  (text) => {
    JSON.parse(text);
    // Preserve the original number literals, duplicate keys and whitespace in the JSON viewer.
    return text;
  },
  1,
  true,
);
