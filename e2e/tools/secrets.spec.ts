import { randomBytes } from 'node:crypto';
import { expect, test } from '../fixtures/privacy';

test('redacts a planted AWS key in a properties file', async ({ page, privacy }) => {
  const key = 'AKIA' + randomBytes(8).toString('hex').toUpperCase();
  const password = randomBytes(6).toString('hex');
  const source = 'port=5432\naws.accessKeyId=' + key + '\ndb.password=' + password;
  const expected = source.replace(key, '[REDACTED]').replace(password, '[REDACTED]');
  await page.goto('./#/tools/secrets');
  await page.getByLabel('Choose a file').setInputFiles({
    name: 'service.properties',
    mimeType: 'text/plain',
    buffer: Buffer.from(source),
  });
  const row = page.getByRole('row').filter({ hasText: 'AWS access key ID' });
  await expect(row.getByRole('cell')).toHaveText(['AWS access key ID', 'High', '2', '17']);
  await expect(page.locator('pre')).toHaveText(expected);
  await page.getByLabel('Severity', { exact: true }).selectOption('medium');
  await expect(row).toHaveCount(0);
  await expect(page.locator('pre')).toHaveText(expected);
  await expect(page.getByRole('button', { name: 'Copy', exact: true })).toBeEnabled();
  const nextDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const download = await nextDownload;
  const chunks = [];
  for await (const chunk of (await download.createReadStream())!) chunks.push(chunk);
  expect(Buffer.concat(chunks).toString()).toBe(expected);
  await page.getByLabel('Redaction method').selectOption('edges');
  await expect(page.locator('pre')).toContainText('AKIA****' + key.slice(-4));
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
