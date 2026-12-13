import { createHash, createHmac } from 'node:crypto';
import { expect, test } from '../fixtures/privacy';

test('hashes a dropped file and matches the expected value', async ({ page, privacy }) => {
  await page.goto('./#/tools/hash');
  const drop = page.locator('app-hash .drop-area');
  await expect(page.getByRole('heading', { name: 'Hashes and checksums' })).toBeVisible();

  const bytes = [0x00, 0x01, 0x0d, 0x0a, 0x80, 0xff];
  await drop.evaluate((target, bytes) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([Uint8Array.from(bytes)], 'bytes.bin'));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
  }, bytes);
  await expect(page.getByText('bytes.bin')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Algorithm', exact: true })).toHaveValue(
    'SHA-256',
  );
  const workerStarted = page.waitForEvent('worker');
  await page.getByRole('button', { name: 'Calculate' }).click();
  const worker = await workerStarted;
  expect(new URL(worker.url()).origin).toBe(new URL(page.url()).origin);

  const expected = createHash('sha256').update(Uint8Array.from(bytes)).digest('hex');
  const digest = page.getByTestId('digest');
  await expect(digest).toHaveText(expected);
  const comparison = page.getByLabel('Expected digest in the selected format');
  await comparison.fill(expected.toUpperCase());
  await expect(page.getByText('Match', { exact: true })).toBeVisible();
  await comparison.fill(expected.slice(1));
  await expect(page.getByText('No match', { exact: true })).toBeVisible();

  const format = page.getByRole('combobox', { name: 'Output format' });
  await format.selectOption('HEX');
  await expect(digest).toHaveText(expected.toUpperCase());
  await format.selectOption('base64');
  const base64 = Buffer.from(expected, 'hex').toString('base64');
  await expect(digest).toHaveText(base64);
  await comparison.fill(base64);
  await expect(page.getByText('Match', { exact: true })).toBeVisible();
  const key = String.fromCodePoint(0x1f511);
  await page.getByRole('combobox', { name: 'Algorithm', exact: true }).selectOption('HMAC-SHA-384');
  await page.getByLabel('HMAC key (UTF-8)').fill(key);
  await page.getByRole('button', { name: 'Calculate' }).click();
  await expect(digest).toHaveText(
    createHmac('sha384', key).update(Uint8Array.from(bytes)).digest('base64'),
  );
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('reports progress, cancels and can retry hashing a 100 MB file', async ({ page }) => {
  await page.goto('./#/tools/hash');
  const picker = page.getByLabel('Choose a file');
  await expect(picker).toBeVisible();
  await picker.evaluate((input: HTMLInputElement) => {
    const block = new Blob([new Uint8Array(1_000_000)]);
    const transfer = new DataTransfer();
    transfer.items.add(new File(Array<Blob>(100).fill(block), '100mb.bin'));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const calculate = page.getByRole('button', { name: 'Calculate' });
  await calculate.click();
  const progress = page.getByRole('progressbar', { name: 'Hashing progress' });
  await expect(progress).toBeVisible();
  await expect
    .poll(() => progress.evaluate((element: HTMLProgressElement) => element.value))
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByText('Hashing cancelled.')).toBeVisible();
  await expect(page.getByTestId('digest')).toHaveCount(0);

  const expected = createHash('sha256');
  const block = Buffer.alloc(1_000_000);
  for (let index = 0; index < 100; index++) expected.update(block);
  await calculate.click();
  await expect(page.getByTestId('digest')).toHaveText(expected.digest('hex'), { timeout: 15_000 });
  await expect(progress).toHaveCount(0);
});

test('warns for legacy hashes and calculates an HMAC over UTF-8 text', async ({ page }) => {
  await page.goto('./#/tools/hash');
  const algorithm = page.getByRole('combobox', { name: 'Algorithm', exact: true });
  const warning = page.getByText('Not for security', { exact: true });
  await algorithm.selectOption('MD5');
  await expect(warning).toBeVisible();
  await algorithm.selectOption('SHA-1');
  await expect(warning).toBeVisible();

  const text = 'DevBench ' + String.fromCodePoint(0x1f680);
  const key = String.fromCodePoint(0x1f511);
  await algorithm.selectOption('HMAC-SHA-384');
  await expect(warning).toHaveCount(0);
  await page.getByLabel('Text input (UTF-8)').fill(text);
  await page.getByLabel('HMAC key (UTF-8)').fill(key);
  await page.getByRole('button', { name: 'Calculate' }).click();
  await expect(page.getByTestId('digest')).toHaveText(
    createHmac('sha384', key).update(text).digest('hex'),
  );
});
