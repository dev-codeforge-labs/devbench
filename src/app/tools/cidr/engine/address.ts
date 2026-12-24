export type Family = 4 | 6;
export const addressBits = { 4: 32, 6: 128 } as const;

export class CidrError extends Error {
  constructor(readonly code: 'invalid' | 'zone' | 'splitRange' | 'splitLimit') {
    super(code === 'zone' ? 'IPv6 zone IDs are not supported.' : code);
  }
}

function octets(text: string): number[] {
  return text.split('.').map(Number);
}

const ipv4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const group = /^[\da-f]{1,4}$/i;

function ipv6Parts(text: string, expand: boolean): string[] | undefined {
  const compressed = text.indexOf('::');
  const left = compressed < 0 ? text : text.slice(0, compressed);
  const right = compressed < 0 ? '' : text.slice(compressed + 2);
  const head = left ? left.split(':') : [];
  const tail = right ? right.split(':') : [];
  const last = compressed < 0 ? head : tail;
  const dotted = last.at(-1);
  if (dotted?.includes('.')) {
    if (!ipv4.test(dotted)) return undefined;
    const [a, b, c, d] = octets(dotted);
    last.splice(-1, 1, (a * 256 + b).toString(16), (c * 256 + d).toString(16));
  }
  const missing = 8 - head.length - tail.length;
  if (!head.every((part) => group.test(part)) || !tail.every((part) => group.test(part))) {
    return undefined;
  }
  if (compressed < 0) return missing === 0 ? head : undefined;
  if (missing <= 0) return undefined;
  if (!expand) return head;
  return [...head, ...Array<string>(missing).fill('0'), ...tail];
}

function readParts(text: string, expand = true) {
  const slash = text.indexOf('/');
  const address = slash < 0 ? text : text.slice(0, slash);
  const family: Family = address.includes(':') ? 6 : 4;
  const suffix = slash < 0 ? String(addressBits[family]) : text.slice(slash + 1);
  if (!/^\d{1,3}$/.test(suffix) || Number(suffix) > addressBits[family]) return undefined;
  const parts =
    family === 4
      ? ipv4.test(address)
        ? address.split('.')
        : undefined
      : ipv6Parts(address, expand);
  return parts && { parts, family, prefix: Number(suffix) };
}

export function parseAddress(text: string) {
  text = text.trim();
  if (text.includes('%') && text.includes(':')) throw new CidrError('zone');
  const parsed = readParts(text);
  if (!parsed) throw new CidrError('invalid');
  const { family, parts, prefix } = parsed;
  const value = parts.reduce(
    (address, part) =>
      (address << (family === 4 ? 8n : 16n)) + BigInt(parseInt(part, family === 4 ? 10 : 16)),
    0n,
  );
  return { family, value, prefix };
}

export function isCidr(text: string): boolean {
  return text.includes('/') && text.length <= 49 && readParts(text, false) !== undefined;
}

export function listTokens(input: string): string[] {
  return input.split(/[\s,]+/).filter(Boolean);
}

export function formatAddress(family: Family, value: bigint): string {
  if (family === 4) {
    return [24n, 16n, 8n, 0n].map((shift) => String((value >> shift) & 255n)).join('.');
  }
  if (value >> 32n === 0xffffn) return `::ffff:${formatAddress(4, value & 0xffffffffn)}`;
  const parts = [112n, 96n, 80n, 64n, 48n, 32n, 16n, 0n].map((shift) =>
    ((value >> shift) & 0xffffn).toString(16),
  );
  let bestStart = 0;
  let bestLength = 1;
  let runStart = 0;
  for (const [index, part] of parts.entries()) {
    if (part !== '0') {
      runStart = index + 1;
    } else if (index - runStart + 1 > bestLength) {
      bestStart = runStart;
      bestLength = index - runStart + 1;
    }
  }
  if (bestLength === 1) return parts.join(':');
  return `${parts.slice(0, bestStart).join(':')}::${parts.slice(bestStart + bestLength).join(':')}`;
}
