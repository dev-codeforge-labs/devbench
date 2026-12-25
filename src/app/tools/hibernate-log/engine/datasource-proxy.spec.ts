import { expect, it } from 'vitest';
import { fixture } from '../../../../../test-support/hibernate-log-fixture';

it('parses Query and Params arrays', () => {
  const report = fixture('datasource-proxy');
  expect(report.unassociated).toBe(0);
  expect(report.executions.find(({ template }) => /join.+authors/i.test(template))?.sql).toContain(
    "'O''Brien'",
  );
  const updates = report.executions.filter(({ template }) => /^update authors/i.test(template));
  expect(updates).toHaveLength(13);
  expect(updates.at(-1)?.sql).toContain("'Author 13 updated'");
});
