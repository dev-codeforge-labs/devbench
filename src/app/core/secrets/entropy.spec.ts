import { randomUUID, createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { scanSecrets } from './scan';
import { entropy } from './rules';

it('flags high-entropy value near api_key and ignores UUIDs and hashes in lockfiles', () => {
  const high = Buffer.from(Array.from({ length: 30 }, (_, i) => 7 * i)).toString('base64');
  const hash = createHash('sha512').update(high).digest('base64');
  expect(entropy('aabbccdd')).toBe(2);
  expect(scanSecrets('api_key=' + high).map((f) => f.ruleId)).toEqual(['entropy']);
  expect(
    scanSecrets(JSON.stringify({ version: randomUUID(), integrity: 'sha512-' + hash })),
  ).toEqual([]);
  expect(scanSecrets('signing_key=' + randomUUID())).toEqual([]);
  expect(scanSecrets('key=' + high.slice(0, 19))).toEqual([]);
  expect(scanSecrets(high)).toEqual([]);
});
