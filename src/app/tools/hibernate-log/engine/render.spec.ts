import { expect, it } from 'vitest';
import { parseHibernateLog } from './parse';
import { inlineParameters, renderValue } from './render';

it('quotes and escapes strings and timestamps per type', () => {
  expect(renderValue('VARCHAR', "O'Brien")).toBe("'O''Brien'");
  expect(renderValue('VARCHAR', '123')).toBe("'123'");
  expect(renderValue('TIMESTAMP', '2024-01-02 03:04:05')).toBe("'2024-01-02 03:04:05'");
  expect(renderValue('NUMERIC', '-1.25e+4')).toBe('-1.25e+4');
  expect(renderValue('BOOLEAN', 'false')).toBe('false');
  expect(renderValue('TIMESTAMP', 'null')).toBe('NULL');
  expect(renderValue('BINARY', '[127, -1, 0]')).toBe("X'7fff00'");
  expect(renderValue('VARBINARY', 'ff'.repeat(33))).toBe("X'" + 'ff'.repeat(32) + "' /* … */");
});

it('only replaces JDBC placeholders outside quoted text and comments', () => {
  expect(
    inlineParameters('select \'?\', "?", $$?$$, ? /* ? */ -- ?\n, ?', new Map([[1, '1']])),
  ).toBe('select \'?\', "?", $$?$$, 1 /* ? */ -- ?\n, ?');
});

it('preserves binary literals when formatting would split the prefix from the bytes', () => {
  const report = parseHibernateLog(
    "DEBUG org.hibernate.SQL - select ?\nTRACE org.hibernate.orm.jdbc.bind - binding parameter (1:BINARY) <- [00ff]",
  );
  expect(report.executions[0].sql).toContain("X'00ff'");
});
