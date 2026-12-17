import { readFile } from 'node:fs/promises';
import { applyPatch } from 'diff';
import { expect, test } from '../fixtures/privacy';

test('navigates between changes', async ({ page }) => {
  await page.goto('./#/tools/diff');
  const before = 'old\nsame\nbefore\n';
  const after = 'new\nsame\nafter\n';
  await page.getByRole('textbox', { name: 'Original' }).fill(before);
  await page.getByRole('textbox', { name: 'Revised' }).fill(after);
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  const next = page.getByRole('button', { name: 'Next change' });
  const previous = page.getByRole('button', { name: 'Previous change' });
  const rows = page.getByRole('region', { name: 'Comparison rows' });
  await expect(page.getByRole('status')).toHaveText('Changes: 2');
  await next.click();
  await expect(page.getByRole('status')).toHaveText('Change 1 of 2');
  await expect(rows.locator('.active')).toContainText('old');
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(page.getByRole('status')).toHaveText('Change 2 of 2');
  await expect(rows.locator('.active')).toContainText('before');
  await expect(next).toBeDisabled();
  await page.getByRole('combobox', { name: 'View', exact: true }).selectOption('unified');
  await expect(rows.locator('.active .removed')).toContainText('before');
  await expect(rows.locator('.active .added')).toContainText('after');
  await previous.click();
  await expect(page.getByRole('status')).toHaveText('Change 1 of 2');

  await page.getByRole('button', { name: 'Swap sides' }).click();
  await expect(page.getByRole('textbox', { name: 'Original' })).toHaveValue(after);
  await expect(page.getByRole('textbox', { name: 'Revised' })).toHaveValue(before);
  await page.getByLabel('Patch context lines').fill('0');
  await page.getByRole('button', { name: 'Prepare unified patch' }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const patch = await readFile((await (await downloaded).path())!, 'utf8');
  expect(applyPatch(after, patch)).toBe(before);
});

test('reports semantic paths across JSON and YAML', async ({ page }) => {
  await page.goto('./#/tools/diff');
  await page.getByLabel('Comparison mode').selectOption('semantic');
  await page.getByRole('textbox', { name: 'Original' }).fill('[{"id":1,"name":"old"},{"id":2}]');
  await page.getByRole('textbox', { name: 'Revised' }).fill('- id: 2\n- id: 1\n  name: new');
  await page.getByRole('textbox', { name: 'Array item key' }).fill('id');
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  const change = page.getByRole('row').filter({ hasText: '$["id"=1]["name"]' });
  await expect(change.getByRole('cell')).toHaveText([
    'Changed',
    '$["id"=1]["name"]',
    '"old"',
    '"new"',
  ]);
  await expect(page.getByRole('status')).toHaveText('Changes: 1');
});

test('compares two 5 MB files in a worker without long tasks over 200 ms', async ({
  page,
  browserName,
  privacy,
}) => {
  await page.goto('./#/tools/diff');
  const picker = page.getByRole('region', { name: 'Original' }).getByLabel('Choose a file');
  const measurement = await picker.evaluateHandle((input: HTMLInputElement, chromium) => {
    const durations: number[] = [];
    let observer: PerformanceObserver | undefined;
    if (chromium) {
      if (!PerformanceObserver.supportedEntryTypes.includes('longtask'))
        throw new Error('Chromium long-task observations are required');
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) durations.push(entry.duration);
      });
      observer.observe({ type: 'longtask' });
    }
    const pickers = [...document.querySelectorAll<HTMLInputElement>('app-diff input[type=file]')];
    const padding = 'a'.repeat(995);
    const original = Array.from(
      { length: 5000 },
      (_, i) => padding + String(i).padStart(4, '0') + '\n',
    );
    for (const [index, target] of pickers.entries()) {
      const blocks = original.slice();
      if (index === 1) {
        blocks[1] = 'B' + blocks[1].slice(1);
        blocks[4998] = 'C' + blocks[4998].slice(1);
      }
      const file = new File(blocks, index === 0 ? 'before.txt' : 'after.txt');
      if (file.size !== 5_000_000) throw new Error('Expected a 5 MB file');
      const transfer = new DataTransfer();
      transfer.items.add(file);
      (index === 0 ? input : target).files = transfer.files;
      target.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return () => {
      for (const entry of observer?.takeRecords() ?? []) durations.push(entry.duration);
      observer?.disconnect();
      return durations;
    };
  }, browserName === 'chromium');

  const workerStarted = page.waitForEvent('worker');
  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  expect(new URL((await workerStarted).url()).origin).toBe(new URL(page.url()).origin);
  await expect(page.getByRole('status')).toHaveText('Changes: 2');
  const next = page.getByRole('button', { name: 'Next change' });
  await next.click();
  await next.click();
  await expect(page.getByRole('status')).toHaveText('Change 2 of 2');
  const selected = page.getByRole('region', { name: 'Comparison rows' }).locator('.active .added');
  await expect(selected.getByText('4999', { exact: true })).toBeVisible();
  await expect(selected.locator('mark')).toHaveText('C');
  for (const duration of await measurement.evaluate((finish) => finish()))
    expect(duration).toBeLessThan(200);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
