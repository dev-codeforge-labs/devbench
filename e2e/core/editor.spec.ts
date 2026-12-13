import { expect, test } from '../fixtures/privacy';

test('editor works under CSP with zero violations', async ({ page, privacy }) => {
  await page.goto('./#/tools/decoder');
  await page.getByLabel('Input').fill('decoder:');
  await page.getByRole('checkbox', { name: 'Use code editor' }).check();

  const editor = page.locator('.cm-content[contenteditable=true]');
  await expect(editor).toHaveAccessibleName('Input');
  await expect(editor).toHaveText('decoder:');
  await editor.press('End');
  await page.keyboard.insertText(' <b>safe text</b>');
  await editor.press('Enter');
  await page.keyboard.insertText('second line');
  const value = 'decoder: <b>safe text</b>\nsecond line';
  await expect
    .poll(() => page.locator('.final-output .cm-line').allTextContents())
    .toEqual(value.split('\n'));
  await expect(page.locator('.final-output b')).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Theme' }).selectOption('dark');
  await expect(editor).toHaveCSS(
    'caret-color',
    await editor.evaluate((element) => getComputedStyle(element).color),
  );
  await editor.press('Tab');
  await expect(editor).not.toBeFocused();

  await page.getByRole('checkbox', { name: 'Use code editor' }).uncheck();
  await expect(editor).toHaveCount(0);
  await expect(page.getByLabel('Input')).toHaveValue(value);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
