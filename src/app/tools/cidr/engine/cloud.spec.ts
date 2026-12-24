import { expect, it } from 'vitest';
import { formatAddress } from './address';
import { parseCidr } from './cidr';
import { cloudCapacity } from './cloud';

it('AWS /28 yields 11 usable addresses, Azure 11, GCP 12', () => {
  const block = parseCidr('10.0.0.0/28');
  const aws = cloudCapacity(block, 'aws');
  const azure = cloudCapacity(block, 'azure');
  const gcp = cloudCapacity(block, 'gcp');
  expect(azure).toEqual(aws);
  expect(aws.usable).toBe(11n);
  expect(gcp.usable).toBe(12n);
  expect(aws.reserved.map((value) => formatAddress(4, value))).toEqual([
    '10.0.0.0',
    '10.0.0.1',
    '10.0.0.2',
    '10.0.0.3',
    '10.0.0.15',
  ]);
  expect(gcp.reserved.map((value) => formatAddress(4, value))).toEqual([
    '10.0.0.0',
    '10.0.0.1',
    '10.0.0.14',
    '10.0.0.15',
  ]);
});

it('does not count the same address twice in tiny blocks', () => {
  expect(cloudCapacity(parseCidr('10.0.0.0/31'), 'aws').usable).toBe(0n);
  expect(cloudCapacity(parseCidr('10.0.0.0/32'), 'gcp').usable).toBe(0n);
});
