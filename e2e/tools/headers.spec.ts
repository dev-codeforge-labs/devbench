import { readFileSync } from 'node:fs';
import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('paste headers, see grade and fixes', async ({ page, privacy }) => {
  const raw = readFileSync('fixtures/headers/response.headers', 'utf8').replaceAll('\r\n', '\n');
  await page.goto('./#/');
  await page.getByLabel('Paste text to find a tool').fill(raw);
  await page.getByRole('button', { name: 'HTTP header and CSP analyzer', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Response headers' })).toHaveValue(raw);
  await expect(page.getByRole('heading', { name: /^Grade F \(\d+\/100\)$/ })).toBeVisible();
  await expect(page.getByText('HSTS expires in less than one year.')).toBeVisible();
  await expect(
    page.getByText('After verifying HTTPS, raise max-age to at least 31536000.'),
  ).toBeVisible();
  await expect(
    page.getByText('Remove it and replace code that relies on eval() or the Function constructor.'),
  ).toBeVisible();
  await page.getByText('How the grade is calculated').click();
  await expect(page.getByText('A 90–100 · B 80–89', { exact: false })).toBeVisible();
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
