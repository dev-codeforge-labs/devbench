import { expect, test } from '../fixtures/privacy';
import AxeBuilder from '@axe-core/playwright';
test('generates 1000 unique v7 ids', async ({ page, privacy }) => {
  await page.goto('./#/tools/uuid');
  await expect(page.getByRole('heading', { name: 'UUID and ULID', level: 2 })).toBeVisible();
  await page.getByRole('combobox', { name: 'Type' }).selectOption('v7');
  await page.getByRole('spinbutton', { name: 'Count' }).fill('1000');
  await page.getByRole('button', { name: 'Generate' }).click();
  const output = (await page.getByTestId('generated').textContent())!.trim().split(/\s+/);
  expect(output).toHaveLength(1000);
  expect(new Set(output).size).toBe(1000);
  expect(
    output.every((value) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value),
    ),
  ).toBe(true);
  await page.getByRole('textbox', { name: 'UUID or ULID' }).fill(output[0]);
  await expect(page.getByText('No timestamp', { exact: true })).toHaveCount(0);
  const timestamp = (await page.locator('dd').last().textContent())?.trim() ?? '';
  expect(timestamp).toMatch(/^\d{13}$/);
  expect(Number(timestamp)).toBeLessThan(Date.now() + 1000);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  await expect(page.locator('app-privacy-badge')).toContainText('0 requests');
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
