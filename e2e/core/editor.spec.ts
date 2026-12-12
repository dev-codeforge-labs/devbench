import { expect, test } from '../fixtures/privacy';

test('editor works under CSP with zero violations', async ({ page, privacy }) => {
  await page.goto('./#/tools/echo');
  await page.getByLabel('Input').fill('echo:');
  await page.getByRole('checkbox', { name: 'Use code editor' }).check();

  const editor = page.locator('.cm-content');
  await expect(editor).toHaveAccessibleName('Input');
  await expect(editor).toHaveText('echo:');
  await editor.press('End');
  await page.keyboard.insertText(' <b>safe text</b>');
  await editor.press('Enter');
  await page.keyboard.insertText('second line');
  const value = 'echo: <b>safe text</b>\nsecond line';
  await expect(page.locator('output')).toHaveJSProperty('textContent', value);
  await expect(page.locator('output b')).toHaveCount(0);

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
