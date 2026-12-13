import { createHmac, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

function signedJwt(payload: object, secret: string, header: object = {}) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = `${part({ typ: 'JWT', alg: 'HS256', ...header })}.${part(payload)}`;
  return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`;
}

test('shows expired badge for an expired token', async ({ page }) => {
  await page.goto('./#/tools/jwt');
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: '<b>local</b>', exp: now - 120, iat: now - 3600, roles: ['reader'] };
  const secret = randomBytes(32).toString('hex');
  await page.getByLabel('JWT token').fill(signedJwt(claims, secret));
  await expect(page.getByRole('status').filter({ hasText: /^Expired$/ })).toBeVisible();
  await expect(page.getByText('2 minutes ago', { exact: false })).toBeVisible();
  await expect(page.getByText('Roles assigned to the subject.')).toBeVisible();
  await expect(page.locator('app-jwt-inspector pre').last()).toContainText('<b>local</b>');
  await expect(page.locator('app-jwt-inspector b')).toHaveCount(0);

  const theme = page.getByRole('banner').getByRole('combobox', { name: 'Theme' });
  for (const mode of ['light', 'dark']) {
    await theme.selectOption(mode);
    await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations).toEqual([]);
  }

  await page.getByRole('combobox', { name: 'Language' }).selectOption('es');
  await expect(page.getByText('Caducado', { exact: true })).toBeVisible();
  await expect(page.getByText(/hace 2 minutos/)).toBeVisible();
});

test('requires sensitive confirmation before sharing a token and excludes the verification key', async ({
  page,
}) => {
  await page.goto('./#/tools/jwt');
  const key = randomBytes(32).toString('hex');
  const token = signedJwt({ exp: 200 }, key);
  await page.getByLabel('JWT token').fill(token);
  await page.getByLabel('Verification key', { exact: true }).fill(key);
  await page.getByRole('button', { name: 'Verify signature' }).click();
  await expect(page.getByText('Valid signature for the supplied key.')).toBeVisible();

  const share = page.getByRole('button', { name: 'Share link' });
  await share.click();
  const dialog = page.getByRole('dialog', { name: 'Share link' });
  await expect(dialog.getByRole('alert')).toContainText('sensitive information');
  await expect(dialog.getByLabel('Link to this state')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#\/tools\/jwt$/);

  await share.click();
  await dialog.getByRole('button', { name: 'Create link anyway' }).click();
  const linkField = dialog.getByLabel('Link to this state');
  await expect(linkField).toHaveValue(/#\/tools\/jwt\?s=1\./);
  await page.goto(await linkField.inputValue());
  await page.reload();
  await expect(page.getByLabel('JWT token')).toHaveValue(token);
  await expect(page.getByLabel('Verification key', { exact: true })).toHaveValue('');
});

test('opens a pasted JWT and processes its signature without following key URLs', async ({
  page,
  privacy,
}) => {
  await page.goto('./#/');
  const key = randomBytes(12).toString('base64');
  const token = signedJwt({ nbf: Math.floor(Date.now() / 1000) + 3600 }, key, {
    kid: '../keys/current',
    jku: 'https://example.test/keys',
    x5u: 'https://example.test/cert',
  });
  await page.getByLabel('Paste text to find a tool').fill(token);
  await page.getByRole('button', { name: 'JWT inspector', exact: true }).click();
  await expect(page.getByLabel('JWT token')).toHaveValue(token);
  await expect(page.getByText('The kid contains a path traversal pattern.')).toBeVisible();
  await expect(page.getByText(/The token cannot be used before/)).toBeVisible();
  await page.getByLabel('Verification key', { exact: true }).fill(key);
  await page.getByRole('button', { name: 'Verify signature' }).click();
  await expect(page.getByText('Valid signature for the supplied key.')).toBeVisible();
  await expect(page.getByText('The HMAC secret is shorter than 32 bytes.')).toBeVisible();
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('inspects and verifies a large JWT file through the worker', async ({ page, privacy }) => {
  await page.goto('./#/tools/jwt');
  const key = randomBytes(32).toString('hex');
  const payload = { data: 'local '.repeat(48_000), exp: 200 };
  const token = signedJwt(payload, key);
  const worker = page.waitForEvent('worker', {
    predicate: (active) => /worker-/.test(active.url()),
  });
  await page.getByLabel('Choose a file').setInputFiles({
    name: 'large.jwt',
    mimeType: 'text/plain',
    buffer: Buffer.from(token),
  });
  await worker;
  await expect(page.getByText('Showing a preview.', { exact: false })).toBeVisible();
  await page.getByLabel('Verification key', { exact: true }).fill(key);
  await page.getByRole('button', { name: 'Verify signature' }).click();
  await expect(page.getByText('Valid signature for the supplied key.')).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const file = await download;
  expect(JSON.parse(await readFile((await file.path())!, 'utf8'))).toEqual(payload);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
