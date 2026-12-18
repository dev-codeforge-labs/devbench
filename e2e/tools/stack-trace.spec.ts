import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

declare global {
  interface Window {
    stackTraceWorkerTimes: number[];
  }
}

test('root cause shown first with user frames highlighted', async ({ page }) => {
  const input = (await readFile('fixtures/stacktraces/jdk21/nested.txt', 'utf8')).replace(
    /\r\n/g,
    '\n',
  );
  await page.goto('./#/');
  await page.getByLabel('Paste text to find a tool').fill(input);
  const suggestions = page.getByRole('button', { name: 'Stack trace analyzer', exact: true });
  await expect(suggestions).toBeVisible();
  await suggestions.click();

  await expect(page.getByLabel('Java stack trace or log')).toHaveValue(input);
  const chain = page.locator('.exceptions');
  await expect(chain.getByRole('heading', { level: 4 })).toHaveText(
    [
      'Root cause java.io.IOException',
      'Wrapper exception java.io.UncheckedIOException',
      'Wrapper exception StackTraces$AppException',
      'Wrapper exception StackTraces$AppException',
    ],
    { useInnerText: true },
  );
  const root = chain.locator(':scope > li').first();
  await expect(root.getByText('Connection reset by peer', { exact: true })).toBeVisible();
  await expect(root.locator('.user-frame').first()).toHaveText(
    'at StackTraces.level3(StackTraces.java:13)',
  );
  await expect(root.locator('.user-frame')).toHaveCount(4);
});

test('groups a log over 1 MB in the worker in under one second', async ({
  page,
  privacy,
}, info) => {
  const log = await readFile('fixtures/stacktraces/spring-boot.log');
  const buffer = Buffer.concat([log, log]);
  expect(buffer.byteLength).toBeGreaterThanOrEqual(1_000_000);
  await page.addInitScript(() => {
    window.stackTraceWorkerTimes = [];
    window.Worker = class extends window.Worker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          if (data.type === 'result') {
            window.stackTraceWorkerTimes.push(data.payload.processingMs);
          }
        });
      }
    };
  });

  await page.goto('./#/tools/stack-trace');
  await page.getByRole('combobox', { name: 'Mode', exact: true }).selectOption('log');
  const started = page.waitForEvent('worker');
  await page
    .getByLabel('Choose a file')
    .setInputFiles({ name: 'spring-boot.log', mimeType: 'text/plain', buffer });
  const worker = await started;
  expect(new URL(worker.url()).origin).toBe(new URL(page.url()).origin);
  await expect(
    page.getByRole('heading', { name: 'Exceptions: 486 across 4 signatures' }),
  ).toBeVisible();
  const group = page.getByRole('row').filter({ hasText: 'demo.Application$OrderException' });
  await expect(group.getByRole('cell', { name: '480', exact: true })).toBeVisible();
  await expect(group.getByRole('cell').nth(1)).toHaveAttribute('title', '2026-12-17T18:57:58.839Z');
  await expect(group.getByRole('cell').nth(2)).toHaveAttribute('title', '2026-12-17T18:57:59.263Z');
  const measurements = await page.evaluate(() => window.stackTraceWorkerTimes);
  info.annotations.push({ type: 'worker processing ms', description: measurements.join(', ') });
  expect(measurements).toHaveLength(1);
  expect(measurements[0]).toBeLessThan(1_000);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
