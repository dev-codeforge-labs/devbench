import { readFile, writeFile } from 'node:fs/promises';
import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('drop three dumps, compare tab lists the stuck thread', async ({ page, privacy }) => {
  const files = await Promise.all(
    [1, 2, 3].map(async (capture) => {
      const name = `stuck-loop.${capture}.jcmd.txt`;
      return { name, text: await readFile(`fixtures/threads/jdk21/${name}`, 'utf8') };
    }),
  );
  await page.goto('./#/tools/thread-dump');
  await page.locator('app-thread-dump .drop-area').evaluate((target, files) => {
    const transfer = new DataTransfer();
    for (const { name, text } of files) transfer.items.add(new File([text], name));
    target.dispatchEvent(
      new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }),
    );
  }, files);
  await page.getByRole('tab', { name: 'Compare' }).click();
  const row = page.getByRole('row').filter({ hasText: 'stuck-loop' });
  await expect(row.getByRole('rowheader')).toHaveText(/stuck-loop.*Possibly stuck/s);
  await expect(row.getByRole('cell').filter({ hasText: 'RUNNABLE' })).toHaveCount(3);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('analyzes a 30 MB dump without main-thread tasks over 200 ms', async ({
  page,
  browserName,
  privacy,
}, info) => {
  const sample = await readFile('fixtures/threads/jdk17/busy-pool.jstack.txt', 'utf8');
  const start = sample.indexOf('"main"');
  const end = sample.indexOf('JNI global');
  const body = sample.slice(start, end);
  const copies = Math.ceil(30_000_000 / Buffer.byteLength(body));
  const large = sample.slice(0, start) + body.repeat(copies) + sample.slice(end);
  expect(Buffer.byteLength(large)).toBeGreaterThanOrEqual(30_000_000);
  const path = info.outputPath('large.txt');
  await writeFile(path, large);

  await page.goto('./#/tools/thread-dump');
  const picker = page.getByLabel('Choose a file');
  const measurement = await picker.evaluateHandle((_picker, chromium) => {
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
    return () => {
      for (const entry of observer?.takeRecords() ?? []) durations.push(entry.duration);
      observer?.disconnect();
      return durations;
    };
  }, browserName === 'chromium');

  const started = page.waitForEvent('worker');
  await picker.setInputFiles(path);
  expect(new URL((await started).url()).origin).toBe(new URL(page.url()).origin);
  const threadsPerCopy = [...body.matchAll(/^".*".*\btid=0x/gm)].length;
  const expected = new Intl.NumberFormat('en').format(threadsPerCopy * copies);
  await expect(page.getByText(`Threads (${expected})`, { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole('tab', { name: 'Threads' }).click();
  await expect(page.getByRole('table', { name: 'Threads' })).toBeVisible();
  for (const duration of await measurement.evaluate((finish) => finish()))
    expect(duration).toBeLessThan(200);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('detects a pasted dump and opens its deadlocked thread from the lock graph', async ({
  page,
}) => {
  const dump = await readFile('fixtures/threads/jdk21/deadlock-sync.jcmd.txt', 'utf8');
  await page.goto('./#/');
  await page.getByLabel('Paste text to find a tool').fill(dump);
  await expect(page.getByText('HotSpot thread dump header', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Thread dump analyzer', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Deadlocks found (1)');
  await page.getByRole('tab', { name: 'Locks', exact: true }).click();
  const graph = page.getByRole('list', { name: 'Locks', exact: true });
  await graph.getByRole('button', { name: 'deadlock-worker-1', exact: true }).first().click();
  const thread = page.getByRole('region', { name: 'deadlock-worker-1', exact: true });
  await expect(thread.getByRole('heading', { name: 'deadlock-worker-1' })).toBeFocused();
  await expect(thread.getByText('BLOCKED', { exact: true })).toBeVisible();
  await expect(thread.getByText(/Waiting on 0x/)).toBeVisible();
});
