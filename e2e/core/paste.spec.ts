import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('pasting Base64 text suggests and opens the decoder tool with the input', async ({ page }) => {
  await page.goto('./#/');
  const box = page.getByLabel('Paste text to find a tool');
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  const suggestion = page.getByRole('button', { name: 'Universal decoder', exact: true });
  const decoded = 'text\n<b>paste input</b>';
  const text = btoa(decoded);
  const paste = () =>
    page.evaluate((value) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', value);
      const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData });
      // Firefox drops the supplied data when constructing a synthetic ClipboardEvent.
      if (event.clipboardData?.getData('text/plain') !== value) {
        Object.defineProperty(event, 'clipboardData', { value: clipboardData });
      }
      return (document.activeElement ?? document.body).dispatchEvent(event);
    }, text);

  await search.focus();
  expect(await paste()).toBe(true);
  await expect(box).toBeEmpty();
  await expect(suggestion).toHaveCount(0);

  await box.fill(text);
  await expect(suggestion).toBeVisible();
  await box.clear();
  await expect(suggestion).toHaveCount(0);
  await box.blur();
  expect(await paste()).toBe(false);

  await expect(box).toHaveValue(text);
  await expect(
    page.getByText('Base64 containing text or compressed data', { exact: true }),
  ).toBeVisible();
  await suggestion.click();
  await expect(page).toHaveURL(/#\/tools\/decoder$/);
  await expect(page.getByLabel('Input', { exact: true })).toHaveValue(text);
  await expect
    .poll(() => page.locator('.final-output .cm-line').allTextContents())
    .toEqual(decoded.split('\n'));

  await page.reload();
  await expect(page.getByLabel('Input', { exact: true })).toBeEmpty();
});
