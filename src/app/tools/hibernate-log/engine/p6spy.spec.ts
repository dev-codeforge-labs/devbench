import { expect, it } from 'vitest';
import { fixture } from '../../../../../test-support/hibernate-log-fixture';

it('parses p6spy statement lines', () => {
  const report = fixture('p6spy');
  expect(report.unassociated).toBe(0);
  expect(report.executions.find(({ template }) => /join.+authors/i.test(template))?.sql).toContain(
    "'O''Brien'",
  );
  const updates = report.executions.filter(({ template }) => /^update authors/i.test(template));
  // SingleLineFormat emits both addBatch and executeBatch under the same category.
  expect(updates).toHaveLength(15);
  expect(new Set(updates.map(({ sql }) => sql)).size).toBe(13);
});
