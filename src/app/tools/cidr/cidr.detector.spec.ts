import { expect, it } from 'vitest';
import { detectCidr } from './cidr.detector';

it.each(['10.0.0.0/8', '2001:db8::/32', ' 10.0.0.0/8, 2001:db8::/32\n::ffff:192.0.2.1/128 '])(
  'detects CIDR input %s',
  (input) => expect(detectCidr(input)).toMatchObject({ toolId: 'cidr', confidence: 1 }),
);

it.each(['10.0.0.0', '10.0.0.0/33', '2001:db8::/129', 'note 10.0.0.0/8', 'fe80::1%eth0/64'])(
  'does not detect %s as a CIDR list',
  (input) => expect(detectCidr(input)).toBeNull(),
);
