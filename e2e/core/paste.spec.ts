import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('pasting echo: text suggests and opens the echo tool with the input', async ({ page }) => {
  await page.goto('./#/');
  const box = page.getByLabel('Paste text to find a tool');
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  const suggestion = page.getByRole('button', { name: 'Echo', exact: true });
  const text = 'echo: text\n<b>paste input</b>';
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
  await expect(page.getByText('Starts with echo:', { exact: true })).toBeVisible();
  await suggestion.click();
  await expect(page).toHaveURL(/#\/tools\/echo$/);
  await expect(page.getByLabel('Input', { exact: true })).toHaveValue(text);
  await expect(page.locator('output')).toHaveJSProperty('textContent', text);

  await page.reload();
  await expect(page.getByLabel('Input', { exact: true })).toBeEmpty();
});
