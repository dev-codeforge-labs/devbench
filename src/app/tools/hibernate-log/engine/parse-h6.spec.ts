import { expect, it } from 'vitest';
import { fixture } from '../../../../../test-support/hibernate-log-fixture';

it('parses jdbc.bind lines including batch', () => {
  for (const name of ['hibernate6', 'hibernate7']) {
    const report = fixture(name);
    expect(report.unassociated, name).toBe(0);
    const updates = report.executions.filter(({ template }) => /^update authors/i.test(template));
    expect(updates, name).toHaveLength(13);
    expect(updates[0].sql).toContain("'O''Brien updated'");
    expect(updates.at(-1)?.sql).toContain("'Author 13 updated'");
    expect(updates.some(({ sql }) => sql.includes('?'))).toBe(false);
  }
});
