import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures/privacy';

test('converts an epoch to three zones', async ({ page, privacy }) => {
  await page.goto('./#/tools/time');
  await page.getByRole('textbox', { name: 'Timestamp', exact: true }).fill('1704067200');
  const pin = page.getByRole('combobox', { name: 'IANA zone to pin' });
  for (const zone of ['Europe/Madrid', 'America/New_York']) {
    await pin.fill(zone);
    await page.getByRole('button', { name: 'Pin zone', exact: true }).click();
  }
  const rows = page.getByTestId('zone-row');
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: 'UTC' })).toContainText('12:00:00 AM GMT');
  await expect(rows.filter({ hasText: 'Europe/Madrid' })).toContainText('1:00:00 AM GMT+01:00');
  await expect(rows.filter({ hasText: 'America/New_York' })).toContainText('7:00:00 PM GMT-05:00');
  await expect(page.getByTestId('iso-instant')).toHaveText('2024-01-01T00:00:00.000Z');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  await page.reload();
  await expect(rows).toHaveCount(3);
  await page.getByRole('button', { name: 'Unpin America/New_York' }).click();
  await page.reload();
  await expect(rows).toHaveCount(2);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('formats output using the active UI locale and computes an exact difference', async ({
  page,
}) => {
  await page.goto('./#/tools/time');
  await page.getByRole('textbox', { name: 'Timestamp', exact: true }).fill('2026-03-29 02:30');
  await page
    .getByRole('combobox', { name: 'Zone for timestamps without an offset' })
    .fill('Europe/Madrid');
  await expect(page.getByRole('status').filter({ hasText: 'clock change gap' })).toBeVisible();
  await page.getByRole('textbox', { name: 'End timestamp' }).fill('2026-03-29T01:30:00.5Z');
  await expect(page.getByTestId('difference')).toContainText('0.5 seconds');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('es');
  await expect(page.getByRole('heading', { name: 'Tiempo y duraciones' })).toBeVisible();
  await expect(page.getByTestId('difference')).toContainText('0,5 segundos');
  await expect(page.getByTestId('zone-row')).toContainText('1:30:00');
});
