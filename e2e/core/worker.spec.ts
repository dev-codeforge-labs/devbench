import { expect, test } from '../fixtures/privacy';

test('50 MB input does not block the main thread', async ({ page, browserName, privacy }) => {
  await page.goto('./#/tools/decoder');
  const picker = page.getByLabel('Choose a file');
  await expect(picker).toBeVisible();

  // Prepare the File outside the measurement. Reusing an immutable block keeps generation cheap.
  const file = await page.evaluateHandle(() => {
    const block = new Blob(['a'.repeat(1_000_000)]);
    const end = ' worker decoder complete';
    return new File([...Array(49).fill(block), block.slice(end.length), end], '50mb.txt');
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
      const files = new DataTransfer();
      files.items.add(file);
      input.files = files.files;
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
  await expect(page.locator('.final-output .cm-line')).toHaveText(
    'a'.repeat(4096 - ' worker decoder complete'.length) + ' worker decoder complete',
  );
  await expect(page.getByText('Showing the end of the file.')).toBeVisible();
  const durations = await measurement.evaluate((finish) => finish());
  for (const duration of durations) expect(duration).toBeLessThan(200);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
