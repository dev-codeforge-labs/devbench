export type UuidFormat = 'canonical' | 'upper' | 'compact' | 'braces' | 'urn';
export type DecodedId =
  | {
      kind: 'uuid';
      version: number;
      variant: string;
      timestamp?: number;
      node?: string;
      clockSequence?: number;
      canonical: string;
    }
  | { kind: 'ulid'; timestamp: number; randomness: string; canonical: string };
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
let last7 = -1,
  lastU = -1,
  r7 = 0n,
  rU = 0n;
function bytes(n: number) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}
function valid(t: number) {
  if (!Number.isSafeInteger(t) || t < 0 || t > 0xffffffffffff)
    throw new RangeError('Timestamp must fit in 48 bits');
}
function format(h: string, f: UuidFormat = 'canonical') {
  const s = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  return f === 'upper'
    ? s.toUpperCase()
    : f === 'compact'
      ? h
      : f === 'braces'
        ? `{${s}}`
        : f === 'urn'
          ? `urn:uuid:${s}`
          : s;
}
export function generateUuidV4(f: UuidFormat = 'canonical') {
  const b = bytes(16);
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  return format([...b].map((x) => x.toString(16).padStart(2, '0')).join(''), f);
}
function random74() {
  const b = bytes(10);
  return (
    (BigInt(b[0] & 63) << 68n) |
    (BigInt(b[1]) << 60n) |
    (BigInt(b[2]) << 52n) |
    (BigInt(b[3]) << 44n) |
    (BigInt(b[4]) << 36n) |
    (BigInt(b[5]) << 28n) |
    (BigInt(b[6]) << 20n) |
    (BigInt(b[7]) << 12n) |
    (BigInt(b[8]) << 4n) |
    BigInt(b[9] & 15)
  );
}
export function generateUuidV7(t = Date.now(), f: UuidFormat = 'canonical') {
  valid(t);
  if (t < last7) t = last7;
  if (t === last7) {
    if (++r7 >= 1n << 74n) throw Error('UUID v7 monotonic space exhausted');
  } else {
    last7 = t;
    r7 = random74();
  }
  const a = Number((r7 >> 62n) & 0xfffn),
    b = r7 & ((1n << 62n) - 1n);
  const h =
    t.toString(16).padStart(12, '0') +
    '7' +
    a.toString(16).padStart(3, '0') +
    (8n | ((b >> 60n) & 3n)).toString(16) +
    (b & ((1n << 60n) - 1n)).toString(16).padStart(15, '0');
  return format(h, f);
}
function enc(n: bigint, len: number) {
  let s = '';
  for (let i = 0; i < len; i++) {
    s = ALPHABET[Number(n & 31n)] + s;
    n >>= 5n;
  }
  return s;
}
export function generateUlid(t = Date.now()) {
  valid(t);
  if (t < lastU) t = lastU;
  if (t === lastU) {
    if (++rU >= 1n << 80n) throw Error('ULID monotonic space exhausted');
  } else {
    lastU = t;
    rU = bytes(10).reduce((n, b) => (n << 8n) | BigInt(b), 0n);
  }
  return enc(BigInt(t), 10) + enc(rU, 16);
}
function norm(x: string) {
  x = x
    .trim()
    .replace(/^urn:uuid:/i, '')
    .replace(/[{}]/g, '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x))
    throw Error('Invalid UUID');
  return x.replace(/-/g, '').toLowerCase();
}
export function decodeId(input: string): DecodedId {
  const s = input.trim(),
    u = s.replace(/^urn:uuid:/i, '').replace(/[{}]/g, '');
  if (UUID_RE.test(u)) {
    const h = norm(s),
      b = h.match(/../g)!.map((x) => parseInt(x, 16)),
      version = b[6] >> 4,
      v = b[8] >> 6;
    let timestamp: number | undefined, node: string | undefined, clockSequence: number | undefined;
    if (version === 1 || version === 6) {
      const timeHigh = BigInt(parseInt(h.slice(0, 8), 16)),
        timeMid = BigInt(parseInt(h.slice(8, 12), 16)),
        timeLow = BigInt(parseInt(h.slice(12, 16), 16) & 0x0fff),
        ticks =
          version === 1
            ? (timeLow << 48n) | (timeMid << 32n) | timeHigh
            : (timeHigh << 28n) | (timeMid << 12n) | timeLow;
      timestamp = Number(ticks / 10000n - 12219292800000n);
      clockSequence = ((b[8] & 63) << 8) | b[9];
      node = h.slice(20);
    } else if (version === 7) timestamp = Number(BigInt('0x' + h.slice(0, 12)));
    return {
      kind: 'uuid',
      version,
      variant: v === 2 ? 'RFC 4122' : v === 0 ? 'NCS' : v === 1 ? 'Microsoft' : 'Future',
      timestamp,
      node,
      clockSequence,
      canonical: format(h),
    };
  }
  const x = s.toUpperCase();
  if (!ULID_RE.test(x)) throw Error('Invalid UUID or ULID');
  let n = 0n;
  for (const c of x) {
    const d = ALPHABET.indexOf(c);
    if (d < 0) throw Error('Invalid ULID');
    n = (n << 5n) | BigInt(d);
  }
  if (n >> 128n) throw Error('ULID timestamp exceeds 48 bits');
  return {
    kind: 'ulid',
    timestamp: Number(n >> 80n),
    randomness: enc(n & ((1n << 80n) - 1n), 16),
    canonical: x,
  };
}
export function detectUuidOrUlid(s: string) {
  s = s.trim();
  return UUID_RE.test(s) || ULID_RE.test(s);
}
