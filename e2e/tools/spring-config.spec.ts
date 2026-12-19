import { randomBytes } from 'node:crypto';
import { expect, test } from '../fixtures/privacy';

test('compares dev and prod and masks the password', async ({ page, privacy }) => {
  const passwords = [randomBytes(8).toString('hex'), randomBytes(8).toString('hex')];
  await page.goto('./#/tools/spring-config');
  await page.getByLabel('Open configuration files').setInputFiles(
    ['dev', 'prod'].map((profile, i) => ({
      name: 'application-' + profile + '.properties',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'server.port=' +
          (8080 + i) +
          '\ndb.password=' +
          passwords[i] +
          '\nsame=yes\nendpoint=${db.password}',
      ),
    })),
  );
  const row = (key: string) =>
    page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: key, exact: true }) });
  await expect(row('server.port').getByRole('cell')).toHaveText(['8080', '8081', 'Different']);
  await expect(row('db.password').getByRole('cell')).toHaveText([
    '[REDACTED]',
    '[REDACTED]',
    'Different',
  ]);
  await expect(row('same').getByRole('cell')).toHaveText(['yes', 'yes', 'Same']);
  await page.getByLabel('Active profiles in order').fill('prod');
  await expect(page.locator('dd')).toContainText(['8081', '[REDACTED]', 'yes', '[REDACTED]']);
  await page.locator('summary').first().click();
  await expect(page.locator('pre').first()).toContainText('[REDACTED]');
  for (const password of passwords)
    await expect(page.locator('[tool-output]')).not.toContainText(password);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
