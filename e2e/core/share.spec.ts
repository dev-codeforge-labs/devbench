import { expect, test } from '../fixtures/privacy';

test('opening a shared link restores the decoder tool input', async ({ page, privacy }) => {
  await page.goto('./#/tools/decoder');
  const text = 'Café 🔧\n<b>shared input</b>';
  await page.getByLabel('Input').fill(text);
  await page.getByRole('button', { name: 'Share link' }).click();
  const dialog = page.getByRole('dialog', { name: 'Share link' });
  const linkField = dialog.getByLabel('Link to this state');
  await expect(linkField).toHaveValue(/^https?:\/\/[^#?]+#\/tools\/decoder\?s=1\.[A-Za-z0-9_-]+$/);
  const link = new URL(await linkField.inputValue());
  expect(link.pathname).toBe(new URL(page.url()).pathname);
  expect(link.search).toBe('');

  await page.goto(link.href);
  await page.reload();
  await expect(page.getByLabel('Input')).toHaveValue(text);
  await expect
    .poll(() => page.locator('.final-output .cm-line').allTextContents())
    .toEqual(text.split('\n'));
  await expect(page.locator('.final-output b')).toHaveCount(0);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
