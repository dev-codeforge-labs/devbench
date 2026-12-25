import { readFileSync } from 'node:fs';
import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('paste Chrome cmd curl and copy the RestClient code', async ({ page, privacy }) => {
  const clipboard: string[] = [];
  await page.exposeFunction('recordCurlCopy', (value: string) => clipboard.push(value));
  await page.addInitScript(() => {
    const original = document.execCommand.bind(document);
    document.execCommand = (command, ...args) => {
      const field = document.querySelector<HTMLTextAreaElement>('textarea[aria-hidden="true"][readonly]');
      if (command === 'copy' && field?.selectionStart === 0 && field.selectionEnd === field.value.length) {
        void Reflect.get(window, 'recordCurlCopy')(field.value);
        return true;
      }
      return original(command, ...args);
    };
  });

  await page.goto('./#/');
  await page.getByLabel('Paste text to find a tool').fill(readFileSync('fixtures/curl/chrome-cmd.txt', 'utf8'));
  await page.getByRole('button', { name: 'curl converter', exact: true }).click();
  await page.getByLabel('Output format').selectOption('restClient');
  const preview = page.locator('pre code');
  await expect(preview).toContainText('RestClient.builder()');
  await expect(preview).toContainText('HttpMethod.valueOf("PATCH")');
  await expect(preview).toContainText('q=one%20two&tag=red');
  await page.getByRole('button', { name: 'Copy code' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Code copied.' })).toBeVisible();
  await expect.poll(() => clipboard[0]).toBe(await preview.textContent());
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
