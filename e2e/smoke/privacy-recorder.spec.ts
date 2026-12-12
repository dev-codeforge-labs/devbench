import { expect, test } from '../fixtures/privacy';

test('records an inline script blocked before Angular boots', async ({ page, privacy }) => {
  await page.route('./', async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({
      response,
      body: html.replace('<title>', '<script>void 0</script><title>'),
    });
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'DevBench', level: 1 })).toBeVisible();
  await expect
    .poll(() => privacy.violations)
    .toContainEqual(
      expect.objectContaining({ directive: 'script-src-elem', blockedURI: 'inline' }),
    );
});
