import { readdir } from 'node:fs/promises';
import { expect, test } from '../fixtures/privacy';

// This test covers the service worker, which the shared configuration blocks.
test.use({ serviceWorkers: 'allow' });

test('after first load, offline reload still runs a tool', async ({ context, page, privacy }) => {
  await page.goto('/devbench/');
  const decoder = page.getByRole('link', { name: 'Universal decoder', exact: true });
  await expect(decoder).toBeVisible();

  const cdp = await context.newCDPSession(page);
  const manifest = await cdp.send('Page.getAppManifest');
  expect(manifest.errors).toEqual([]);
  expect(manifest.url).toBe(new URL('manifest.webmanifest', page.url()).href);
  expect(JSON.parse(manifest.data!)).toMatchObject({
    name: 'DevBench',
    short_name: 'DevBench',
    start_url: './',
    scope: './',
    display: 'standalone',
    icons: expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192', purpose: 'any' }),
      expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
      expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
    ]),
  });
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  expect(installabilityErrors).toEqual([]);

  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
    .toBe(new URL('ngsw-worker.js', page.url()).href);

  const scripts = (await readdir('dist/devbench/browser')).filter(
    (file) => /^(main|chunk|worker)-.+\.js$/.test(file) && file !== 'worker-basic.min.js',
  );
  expect(scripts.some((file) => file.startsWith('chunk-'))).toBe(true);
  await expect
    .poll(
      () =>
        page.evaluate(async (files) => {
          const matches = await Promise.all(
            files.map((file) => caches.match(new URL(file, document.baseURI).href)),
          );
          return files.filter((_, index) => !matches[index]);
        }, scripts),
      { timeout: 15_000 },
    )
    .toEqual([]);

  await context.setOffline(true);
  const response = await page.reload();
  expect(response?.fromServiceWorker()).toBe(true);

  await decoder.click();
  const input = 'first opened offline';
  await page.getByLabel('Input').fill(btoa(input));
  await expect
    .poll(() => page.locator('.final-output .cm-line').allTextContents())
    .toEqual(input.split('\n'));
  await page.getByLabel('Language').selectOption('es');
  await expect(page.getByLabel('Entrada')).toBeVisible();
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
