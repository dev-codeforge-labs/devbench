import { expect,test } from '../fixtures/privacy';
import AxeBuilder from '@axe-core/playwright';
test('converts to a text block',async({page,privacy})=>{await page.goto('./#/tools/java-escape');await expect(page.getByRole('heading',{name:'Java string escaping',level:2})).toBeVisible();await page.getByLabel('Java escaping input').fill('hello\nworld  ');await page.getByLabel('Mode').selectOption('textBlock');await expect(page.getByTestId('java-escape-output')).toContainText('"""');await expect(page.getByTestId('java-escape-output')).toContainText('\\s');expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);await expect(page.locator('app-privacy-badge')).toContainText('0 requests');expect(privacy.violations).toEqual([]);expect(privacy.crossOriginRequests).toEqual([]);});

test('explains and decodes pasted Unicode escapes', async ({ page }) => {
  await page.goto('./#/');
  await page.getByLabel('Paste text to find a tool').fill('\\u0048\\u0069');
  const suggestion = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Java string escaping', exact: true }),
  });
  await expect(suggestion).toContainText('Looks like Java Unicode escapes');

  await suggestion.getByRole('button').click();
  await expect(page.getByLabel('Java escaping input')).toHaveValue('\\u0048\\u0069');
  await expect(page.getByLabel('Mode')).toHaveValue('unicode');
  await expect(page.getByLabel('Direction')).toHaveValue('decode');
  await expect(page.getByTestId('java-escape-output')).toHaveText('Hi');
});
