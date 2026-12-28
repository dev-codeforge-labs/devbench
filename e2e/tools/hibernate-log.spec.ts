import { readFileSync } from 'node:fs';
import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('shows inlined SQL for the Hibernate 6 fixture', async ({ page, privacy }) => {
  const log = readFileSync('fixtures/hibernate-log/hibernate6.log', 'utf8');
  await page.goto('./#/');
  await page.getByLabel('Paste text to find a tool').fill(log);
  await page.getByRole('button', { name: 'Hibernate SQL log formatter', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Executed statements' })).toBeVisible();
  await expect(page.locator('pre').filter({ hasText: /\bjoin\b[\s\S]*'O''Brien'/i })).toBeVisible();
  await expect(page.getByText('Possible N+1 query pattern')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy SQL' }).first()).toBeVisible();
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
