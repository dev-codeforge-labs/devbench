import { asText, type Codec, type CodecId } from '../codec';

function inspector(
  id: CodecId,
  tool: string,
  pattern: RegExp,
  summarize: (text: string) => string,
  detectPattern = pattern,
): Codec {
  return {
    id,
    tool,
    terminal: true,
    detect: (value) => (typeof value === 'string' && detectPattern.test(value.trim()) ? 1 : 0),
    decode(value) {
      const text = asText(value).trim();
      if (!pattern.test(text)) throw new TypeError('Unrecognized format');
      return summarize(text);
    },
  };
}

export const jwt = inspector('jwt', 'jwt', /^[\w-]+\.[\w-]+\.[\w-]*$/, (text) => {
  const [header, payload, signature] = text.split('.');
  // A dotted hostname also matches the compact serialization's alphabet.
  const metadata: unknown = JSON.parse(atob(header.replaceAll('-', '+').replaceAll('_', '/')));
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object')
    throw new TypeError('Invalid JWT header');
  return JSON.stringify({ header, payload, signature }, null, 2);
});

export const timestamp = inspector(
  'timestamp',
  'time',
  /^-?\d{1,19}$/,
  (text) => {
    const digits = text.replace('-', '').length;
    const epoch = BigInt(text);
    let milliseconds = epoch;
    if (digits <= 10) milliseconds = epoch * 1000n;
    else if (digits > 16) milliseconds = epoch / 1_000_000n;
    else if (digits > 13) milliseconds = epoch / 1000n;
    return new Date(Number(milliseconds)).toISOString();
  },
  // Short numbers can be hex or plain text. Let the user force an epoch interpretation.
  /^-?(?:0|\d{9,10}|\d{13}|\d{16}|\d{19})$/,
);

export const uuid = inspector(
  'uuid',
  'uuid',
  /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i,
  (text) => JSON.stringify({ uuid: text, version: parseInt(text[14], 16) }, null, 2),
);
export const ulid = inspector('ulid', 'uuid', /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i, (text) => {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let time = 0;
  for (const digit of text.slice(0, 10).toUpperCase()) time = time * 32 + alphabet.indexOf(digit);
  return JSON.stringify({ ulid: text, timestamp: new Date(time).toISOString() }, null, 2);
});

const block = /-----BEGIN ([A-Z0-9][A-Z0-9 -]*)-----([A-Za-z0-9+/=\s]+)-----END \1-----/g;
export const pem = inspector(
  'pem',
  'certificates',
  /^-----BEGIN [A-Z0-9][A-Z0-9 -]*-----/,
  (text) => {
    const blocks = Array.from(text.matchAll(block), ([, label, content]) => ({
      label,
      bytes: atob(content.replace(/\s/g, '')).length,
    }));
    if (!blocks.length) throw new TypeError('Incomplete PEM');
    return JSON.stringify(blocks, null, 2);
  },
);
