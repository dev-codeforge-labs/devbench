import {
  addressBits,
  CidrError,
  formatAddress,
  listTokens,
  parseAddress,
  type Family,
} from './address';

export interface Block {
  family: Family;
  network: bigint;
  prefix: number;
}

export function size({ family, prefix }: Block): bigint {
  return 1n << BigInt(addressBits[family] - prefix);
}

export function lastAddress(block: Block): bigint {
  return block.network + size(block) - 1n;
}

export function parseCidr(text: string): Block {
  const { family, value, prefix } = parseAddress(text);
  const block = { family, prefix, network: value };
  block.network &= -size(block);
  return block;
}

export function parseList(text: string): Block[] {
  return listTokens(text).map(parseCidr);
}

export function formatCidr(block: Block): string {
  return `${formatAddress(block.family, block.network)}/${block.prefix}`;
}

export function details(block: Block) {
  const { family, network, prefix } = block;
  const wildcard = size(block) - 1n;
  const mask = ((1n << BigInt(addressBits[family])) - 1n) ^ wildcard;
  const last = lastAddress(block);
  const excludeEndpoints = family === 4 && prefix < 31;
  const firstHost = network + (excludeEndpoints || (family === 6 && prefix < 127) ? 1n : 0n);
  const lastHost = last - (excludeEndpoints ? 1n : 0n);
  return {
    network,
    broadcast: family === 4 ? last : undefined,
    mask,
    wildcard,
    firstHost,
    lastHost,
    hostCount: lastHost - firstHost + 1n,
  };
}

export function contains(outer: Block, inner: Block): boolean {
  return (
    outer.family === inner.family &&
    outer.prefix <= inner.prefix &&
    outer.network <= inner.network &&
    lastAddress(outer) >= lastAddress(inner)
  );
}

export function overlaps(a: Block, b: Block): boolean {
  return contains(a, b) || contains(b, a);
}

export const splitLimit = 4096;

export function splitByPrefix(block: Block, prefix: number): Block[] {
  if (!Number.isInteger(prefix) || prefix < block.prefix || prefix > addressBits[block.family]) {
    throw new CidrError('splitRange');
  }
  const count = 2 ** (prefix - block.prefix);
  if (count > splitLimit) throw new CidrError('splitLimit');
  const step = size({ ...block, prefix });
  return Array.from({ length: count }, (_, index) => ({
    ...block,
    prefix,
    network: block.network + BigInt(index) * step,
  }));
}

export function splitByCount(block: Block, count: number): Block[] {
  if (!Number.isSafeInteger(count) || count < 1 || BigInt(count) > size(block)) {
    throw new CidrError('splitRange');
  }
  if (count > splitLimit) throw new CidrError('splitLimit');
  const base = splitByPrefix(block, block.prefix + Math.floor(Math.log2(count)));
  const extra = count - base.length;
  return base.flatMap((child, index) =>
    index < extra ? splitByPrefix(child, child.prefix + 1) : [child],
  );
}

function sortedBlocks(blocks: readonly Block[]): Block[] {
  return [...blocks].sort(
    (a, b) =>
      a.family - b.family ||
      (a.network < b.network ? -1 : a.network > b.network ? 1 : a.prefix - b.prefix),
  );
}

export function overlapGroups(blocks: readonly Block[]): Block[][] {
  const groups: Block[][] = [];
  for (const block of sortedBlocks(blocks)) {
    const group = groups.at(-1);
    if (group && contains(group[0], block)) group.push(block);
    else groups.push([block]);
  }
  return groups.filter((group) => group.length > 1);
}

// Greedily emit the largest aligned block at the start of the remaining interval.
function cover(family: Family, start: bigint, end: bigint): Block[] {
  const blocks: Block[] = [];
  while (start <= end) {
    let step = start === 0n ? 1n << BigInt(addressBits[family]) : start & -start;
    while (step > end - start + 1n) step >>= 1n;
    blocks.push({
      family,
      network: start,
      prefix: addressBits[family] - (step.toString(2).length - 1),
    });
    start += step;
  }
  return blocks;
}

export function summarise(blocks: readonly Block[]): Block[] {
  const result: Block[] = [];
  let interval: { family: Family; start: bigint; end: bigint } | undefined;
  for (const block of sortedBlocks(blocks)) {
    const end = lastAddress(block);
    if (interval?.family === block.family && block.network <= interval.end + 1n) {
      if (end > interval.end) interval.end = end;
    } else {
      if (interval) result.push(...cover(interval.family, interval.start, interval.end));
      interval = { family: block.family, start: block.network, end };
    }
  }
  if (interval) result.push(...cover(interval.family, interval.start, interval.end));
  return result;
}

export function subtract(block: Block, exclusions: readonly Block[]): Block[] {
  const result: Block[] = [];
  let start = block.network;
  const end = lastAddress(block);
  for (const exclusion of summarise(exclusions)) {
    if (!overlaps(block, exclusion)) continue;
    result.push(...cover(block.family, start, exclusion.network - 1n));
    start = lastAddress(exclusion) + 1n;
  }
  return [...result, ...cover(block.family, start, end)];
}

const ranges = [
  ['private', '10.0.0.0/8 172.16.0.0/12 192.168.0.0/16'],
  ['cgnat', '100.64.0.0/10'],
  ['loopback', '127.0.0.0/8 ::1/128'],
  ['linkLocal', '169.254.0.0/16 fe80::/10'],
  ['ula', 'fc00::/7'],
  ['documentation', '192.0.2.0/24 198.51.100.0/24 203.0.113.0/24 2001:db8::/32 3fff::/20'],
  ['multicast', '224.0.0.0/4 ff00::/8'],
].map(([label, cidrs]) => ({ label, blocks: parseList(cidrs) }));

export function classify(block: Block): string[] {
  return ranges
    .filter(({ blocks }) => blocks.some((range) => overlaps(range, block)))
    .map(({ label }) => label);
}
