import { randomBytes } from 'node:crypto';
import { expect, test } from '../fixtures/privacy';

test('sharing a state that contains a token shows the warning', async ({ page, privacy }) => {
  const key = 'glpat-' + randomBytes(10).toString('hex');
  await page.goto('./#/tools/decoder');
  await page.getByLabel('Input').fill('Authorization: Bearer ' + key);
  await page.getByRole('button', { name: 'Share link' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByRole('listitem')).toHaveText('GitLab token');
  await expect(dialog).not.toContainText(key);
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
