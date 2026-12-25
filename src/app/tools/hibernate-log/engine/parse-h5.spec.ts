import { expect, it } from 'vitest';
import { parseHibernateLog } from './parse';
import { fixture } from '../../../../../test-support/hibernate-log-fixture';

it('associates BasicBinder parameters with their statement', () => {
  const report = fixture('hibernate5');
  expect(report.unassociated).toBe(0);
  expect(report.executions.find(({ template }) => /join.+authors/i.test(template))?.sql).toContain(
    "'O''Brien'",
  );
  const inserts = report.executions.filter(({ template }) =>
    /^insert into authors/i.test(template),
  );
  expect(inserts).toHaveLength(13);
  expect(inserts[0].sql).toContain("'2024-01-02 03:04:05");
});

it('associates multiline SQL and interleaved binds by thread', () => {
  const report = parseHibernateLog(
    [
      '10:00:00.000 [a] DEBUG org.hibernate.SQL - ',
      '    select * from authors',
      '    where id = ?',
      '10:00:00.001 [b] DEBUG org.hibernate.SQL - select * from books where id = ?',
      '10:00:00.002 [b] TRACE o.h.t.descriptor.sql.BasicBinder - binding parameter [1] as [BIGINT] - [2]',
      '10:00:00.003 [a] TRACE o.h.t.descriptor.sql.BasicBinder - binding parameter [1] as [BIGINT] - [1]',
      '10:00:00.004 [c] TRACE o.h.t.descriptor.sql.BasicBinder - binding parameter [1] as [BIGINT] - [3]',
    ].join('\n'),
  );
  expect(report.executions.map(({ sql }) => sql.replace(/\s+/g, ' '))).toEqual([
    'select * from authors where id = 1',
    'select * from books where id = 2',
  ]);
  expect(report.unassociated).toBe(1);
});
