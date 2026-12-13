import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures/privacy';

test('formats, converts and shows an error position', async ({ page }) => {
  await page.goto('./#/tools/json-yaml');
  const input = page.getByLabel('Input', { exact: true });
  const format = page.getByRole('combobox', { name: 'Input format', exact: true });
  const operation = page.getByRole('combobox', { name: 'Operation', exact: true });
  const run = page.getByRole('button', { name: 'Run', exact: true });
  const output = page.locator('app-json-yaml .cm-line');
  await input.fill('{"b":2,"a":1}');
  await run.click();
  await expect(output).toHaveText(['{', '  "b": 2,', '  "a": 1', '}']);

  await operation.selectOption('toYaml');
  await run.click();
  await expect(output).toHaveText(['b: 2', 'a: 1', '']);
  await input.fill('b: 2\na: 1');
  await operation.selectOption('toJson');
  await run.click();
  await expect(output).toHaveText(['{', '  "b": 2,', '  "a": 1', '}']);

  await format.selectOption('json');
  await input.fill('{\n  "a": 1,\n}');
  await operation.selectOption('validate');
  await run.click();
  await expect(page.getByRole('alert')).toHaveText(
    'Invalid JSON at line 2, column 9. Remove the trailing comma.',
  );
});

test('formats a 20 MB file in a worker without long tasks over 200 ms', async ({
  page,
  browserName,
  privacy,
}) => {
  await page.goto('./#/tools/json-yaml');
  const picker = page.getByLabel('Choose a file');
  await expect(picker).toBeVisible();

  const file = await page.evaluateHandle(() => {
    const start = '{"rows":[';
    const end = ']}';
    const row = new Blob(['"', 'a'.repeat(997), '",']);
    const rows = 19_999;
    const tailLength = 20_000_000 - (start.length + end.length + rows * row.size + 2);
    return new File(
      [start, ...Array(rows).fill(row), '"', 'b'.repeat(tailLength), '"', end],
      '20mb.json',
    );
  });
  const workerStarted = page.waitForEvent('worker');
  const measurement = await picker.evaluateHandle(
    (input: HTMLInputElement, { file, chromium }) => {
      const durations: number[] = [];
      let observer: PerformanceObserver | undefined;
      if (chromium) {
        if (!PerformanceObserver.supportedEntryTypes.includes('longtask')) {
          throw new Error('Chromium long-task observations are required');
        }
        observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) durations.push(entry.duration);
        });
        observer.observe({ type: 'longtask' });
      }
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return () => {
        for (const entry of observer?.takeRecords() ?? []) durations.push(entry.duration);
        observer?.disconnect();
        return durations;
      };
    },
    { file, chromium: browserName === 'chromium' },
  );

  const worker = await workerStarted;
  expect(new URL(worker.url()).origin).toBe(new URL(page.url()).origin);
  await expect(page.getByText('Showing a preview. Download the full output.')).toBeVisible();
  await expect(page.locator('app-json-yaml .cm-line').first()).toHaveText('{');
  const durations = await measurement.evaluate((finish) => finish());
  for (const duration of durations) expect(duration).toBeLessThan(200);

  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const output = await readFile((await (await downloaded).path())!, 'utf8');
  expect(output.startsWith('{\n  "rows": [\n    "aaa')).toBe(true);
  const rows = JSON.parse(output).rows as string[];
  expect(rows).toHaveLength(20_000);
  expect(rows[0]).toBe('a'.repeat(997));
  expect(rows.at(-1)).toMatch(/^b+$/);
  expect(JSON.stringify({ rows })).toHaveLength(20_000_000);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
