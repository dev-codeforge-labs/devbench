import { test, expect } from '../fixtures/privacy';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'DevBench', level: 1 })).toBeVisible();
});

test('renders with styles applied', async ({ page }) => {
  const body = page.locator('body');
  await expect(body).toHaveCSS('font-family', 'system-ui, sans-serif');
  await expect(body).toHaveCSS('background-color', 'rgb(245, 247, 250)');
});

test('has zero CSP violations', async ({ privacy }) => {
  expect(privacy.violations).toEqual([]);
});

test('makes no cross-origin requests', async ({ page, privacy }) => {
  // Exercise the shipped icon font even before the shell starts using icons.
  const loaded = await page.evaluate(async () =>
    (await document.fonts.load('24px "Material Symbols Outlined"', 'search')).map(
      (font) => font.status,
    ),
  );
  expect(loaded).toEqual(['loaded']);
  expect(privacy.crossOriginRequests).toEqual([]);
});
