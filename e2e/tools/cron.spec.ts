import { expect, test } from '../fixtures/privacy';

test('shows next five runs for a Quartz expression', async ({ page, privacy }) => {
  await page.clock.setFixedTime(new Date('2024-03-28T00:00:00Z'));
  await page.goto('./#/tools/cron');
  await page.getByRole('combobox', { name: 'Dialect', exact: true }).selectOption('quartz');
  await page.getByRole('textbox', { name: 'Cron expression' }).fill('0 30 2 * * ?');
  await page.getByRole('combobox', { name: 'Time zone' }).fill('Europe/Madrid');
  const times = page.locator('ol time');
  await expect(times).toHaveCount(5);
  for (const [index, iso] of [
    '03-28T01:30',
    '03-29T01:30',
    '03-30T01:30',
    '04-01T00:30',
    '04-02T00:30',
  ].entries())
    await expect(times.nth(index)).toHaveAttribute('datetime', '2024-' + iso + ':00.000Z');
  await expect(times.first()).toContainText('2:30');
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
