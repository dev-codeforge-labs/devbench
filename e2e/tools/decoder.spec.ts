import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures/privacy';

test('decodes the layered sample and passes axe', async ({ page, privacy }) => {
  await page.goto('./#/tools/decoder');
  const json = JSON.stringify({ message: '<b>local</b>', count: 3 }, null, 2);
  const bytes = gzipSync(json);
  await page.getByLabel('Input', { exact: true }).fill(bytes.toString('base64'));
  const layers = page.locator('app-decoder li');
  await expect(layers.locator('strong')).toHaveText(['Base64', 'gzip', 'JSON']);
  await expect(page.locator('.final-output .cm-line')).toHaveText(json.split('\n'));
  await expect(page.locator('app-decoder b')).toHaveCount(0);
  await expect(page.locator('.final-output .cm-content')).toHaveAttribute(
    'contenteditable',
    'false',
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations).toEqual([]);

  await layers.first().getByRole('button', { name: 'Stop here' }).click();
  await expect(layers.locator('strong')).toHaveText(['Base64']);
  await expect(page.locator('.final-output .cm-content')).toContainText('1f 8b');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const file = await downloaded;
  expect(await readFile((await file.path())!)).toEqual(bytes);
  await page.getByRole('button', { name: 'Reset layers' }).click();
  await layers.nth(1).getByRole('button', { name: 'Skip layer' }).click();
  await expect(layers.locator('strong')).toHaveText(['Base64']);
  await page.getByLabel('Decode as').last().selectOption('gzip');
  await expect(layers.locator('strong')).toHaveText(['Base64', 'gzip', 'JSON']);
  await page.getByLabel('Input', { exact: true }).fill('-1');
  await page.getByLabel('Decode as').first().selectOption('timestamp');
  await expect(page.locator('.final-output .cm-line')).toHaveText('1969-12-31T23:59:59.000Z');
  await expect(page.getByRole('link', { name: 'Open time converter' })).toHaveAttribute(
    'href',
    /#\/tools\/time$/,
  );
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
