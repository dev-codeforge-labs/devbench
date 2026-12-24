import { type Block, lastAddress, size } from './cidr';

export const providers = ['aws', 'azure', 'gcp'] as const;

export function cloudCapacity(block: Block, provider: (typeof providers)[number]) {
  const { network } = block;
  const end = lastAddress(block);
  const reserved =
    provider === 'gcp'
      ? [network, network + 1n, end - 1n, end]
      : [network, network + 1n, network + 2n, network + 3n, end];
  const addresses = [...new Set(reserved.filter((value) => value >= network && value <= end))];
  return { reserved: addresses, usable: size(block) - BigInt(addresses.length) };
}
