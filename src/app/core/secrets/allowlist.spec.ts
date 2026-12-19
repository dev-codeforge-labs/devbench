import { expect, it } from 'vitest';
import { scanSecrets } from './scan';

it('ignores placeholders and Spring placeholders', () => {
  for (const placeholder of [
    'changeme',
    'CHANGEme',
    '<redacted>',
    'xxx',
    'XXXXXX',
    '$' + '{DB_PASSWORD}',
    '$' + '{db.pass:default}',
    '$' + '{a:' + '$' + '{b}}',
  ]) {
    expect(
      scanSecrets('db.password=' + placeholder + '\n' + JSON.stringify({ token: placeholder })),
    ).toEqual([]);
  }
  expect(scanSecrets('password=' + 'changeme' + 'today')).toHaveLength(1);
});
