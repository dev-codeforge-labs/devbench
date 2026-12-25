import { expect, test } from '../fixtures/privacy';

test('decoder → json-yaml → diff chain works', async ({ page, privacy }) => {
  const input = '{"message":"local handoff","count":3}';
  const formatted = JSON.stringify(JSON.parse(input), null, 2);
  await page.goto('./#/tools/decoder');
  await page.getByLabel('Input', { exact: true }).fill(Buffer.from(input).toString('base64'));

  await page.getByRole('button', { name: 'Send to…' }).click();
  await page.getByRole('menuitem', { name: 'Compare in diff', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('First diff input saved');

  await page.getByRole('button', { name: 'Send to…' }).click();
  await page.getByRole('menuitem', { name: 'JSON and YAML workbench' }).click();
  await expect(page).toHaveURL(/#\/tools\/json-yaml$/);
  await expect(page.getByLabel('Input', { exact: true })).toHaveValue(input);

  await page.getByRole('button', { name: 'Send to…' }).click();
  await page.getByRole('menuitem', { name: 'Send as second diff input' }).click();
  await expect(page).toHaveURL(/#\/tools\/diff$/);
  await expect(page.locator('#diff-left')).toHaveValue(input);
  await expect(page.locator('#diff-right')).toHaveValue(formatted);

  const breadcrumb = page.getByRole('navigation', { name: 'Tool chain' });
  await expect(breadcrumb.getByRole('listitem')).toHaveText([
    /Universal decoder/,
    /JSON and YAML workbench/,
    'Text, JSON and YAML diff',
  ]);
  await breadcrumb.getByRole('link', { name: 'JSON and YAML workbench' }).click();
  await expect(page).toHaveURL(/#\/tools\/json-yaml$/);
  await expect(breadcrumb.getByRole('listitem')).toHaveCount(2);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
