import { expect, it } from 'vitest';
import { parseHibernateLog } from './parse';
import { fixture } from '../../../../../test-support/hibernate-log-fixture';

it('flags the lazy-loading loop in the fixture', () => {
  const report = fixture('hibernate6');
  expect(report.groups.filter(({ nPlusOne }) => nPlusOne)).toEqual([
    expect.objectContaining({
      template: expect.stringMatching(/select.*from books.*author_id\s*=\s*\?/i),
      count: 13,
    }),
  ]);
});

it('requires more than ten reads with changing values in the time window', () => {
  const run = (count: number, changing: boolean, spaced: boolean) =>
    parseHibernateLog(
      Array.from({ length: count }, (_, index) => {
        const time = new Date(
          Date.UTC(2024, 0, 1, 0, 0, 0, index * (spaced ? 1000 : 1)),
        ).toISOString();
        return (
          time +
          ' DEBUG org.hibernate.SQL - select id from books where id = ?\n' +
          time +
          ' TRACE org.hibernate.orm.jdbc.bind - binding parameter (1:BIGINT) <- [' +
          (changing ? index : 0) +
          ']'
        );
      }).join('\n'),
    ).groups[0].nPlusOne;
  expect(run(11, true, false)).toBe(true);
  expect(run(10, true, false)).toBe(false);
  expect(run(11, false, false)).toBe(false);
  expect(run(11, true, true)).toBe(false);
});
