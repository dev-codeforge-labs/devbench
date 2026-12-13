import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '../fixtures/privacy';

test('deep link #/tools/decoder loads the tool after a full reload', async ({ page, privacy }) => {
  await page.goto('./#/tools/decoder');
  await expect(page.getByRole('heading', { name: 'Universal decoder' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Universal decoder' })).toBeVisible();
  const input = '<b>decoder:</b>\nsecond line';
  await page.getByLabel('Input').fill(input);
  await expect
    .poll(() => page.locator('.final-output .cm-line').allTextContents())
    .toEqual(input.split('\n'));
  await expect(page.locator('.final-output b')).toHaveCount(0);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('each tool is a separate lazy chunk', async ({ page }) => {
  // Identify the emitted component by its selector, independent of production chunk hashes.
  const build = 'dist/devbench/browser';
  const scripts = (await readdir(build)).filter((name) => name.endsWith('.js'));
  const decoderChunks = [];
  for (const script of scripts) {
    if ((await readFile(join(build, script), 'utf8')).includes('app-decoder')) {
      decoderChunks.push(script);
    }
  }
  expect(decoderChunks).toHaveLength(1);
  const requested = new Set<string>();
  page.on('request', (request) => requested.add(new URL(request.url()).pathname));
  await page.goto('./');
  const card = page.getByRole('link', { name: 'Universal decoder', exact: true });
  await expect(card).toHaveText('Universal decoder');
  const chunkPath = '/' + decoderChunks[0];
  expect(requested.has(chunkPath)).toBe(false);
  await card.click();
  await expect(page.getByRole('heading', { name: 'Universal decoder' })).toBeVisible();
  expect(requested.has(chunkPath)).toBe(true);
});

test('search finds a tool and browser back and forward restore its route', async ({ page }) => {
  await page.goto('./');
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  await search.fill('missing');
  await expect(page.getByText('No matching tools')).toBeVisible();
  await search.fill('BAsE64');
  await page.getByRole('link', { name: 'Universal decoder', exact: true }).click();
  await expect(page).toHaveURL(/#\/tools\/decoder$/);
  await expect(page.getByLabel('Input')).toBeVisible();
  await page.goBack();
  await expect(search).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/#\/tools\/decoder$/);
  await expect(page.getByLabel('Input')).toBeVisible();
});
