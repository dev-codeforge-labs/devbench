import { describe, expect, it } from 'vitest';
import { isAllowed } from './check-licenses.mjs';
describe('isAllowed', () => {
  it('accepts MIT Apache-2.0 BSD ISC 0BSD', () => { for (const license of ['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','0BSD']) expect(isAllowed(license)).toBe(true); });
  it('rejects GPL and unknown', () => { expect(isAllowed('GPL-3.0')).toBe(false); expect(isAllowed('UNKNOWN')).toBe(false); expect(isAllowed('(MIT OR GPL-3.0)')).toBe(true); });
});
