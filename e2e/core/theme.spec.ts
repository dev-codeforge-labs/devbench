import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures/privacy';

test.use({ viewport: { width: 768, height: 900 }, colorScheme: 'light' });

test('axe passes in light and dark themes', async ({ page }) => {
  await page.goto('./');
  const toolbar = page.getByRole('banner');
  for (const route of ['Home', 'Settings']) {
    if (route === 'Settings') {
      await page.getByRole('link', { name: 'Settings' }).click();
      await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    } else {
      await expect(
        page.getByRole('link', { name: 'Universal decoder', exact: true }),
      ).toBeVisible();
    }
    for (const mode of ['light', 'dark']) {
      const selector =
        route === 'Settings'
          ? page.getByRole('main').getByRole('combobox', { name: 'Theme' })
          : toolbar.getByRole('combobox', { name: 'Theme' });
      await selector.selectOption(mode);
      await expect(toolbar.getByRole('combobox', { name: 'Theme' })).toHaveValue(mode);
      await expect(page.locator('html')).toHaveCSS('color-scheme', mode);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations, `${route} in ${mode} mode`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        768,
      );
    }
  }
});

test.describe('theme before bootstrap', () => {
  // Let Playwright intercept the entry script even when it would be served from the PWA cache.
  test.use({ serviceWorkers: 'block' });

  test('reload applies the stored theme before Angular starts', async ({ page, privacy }) => {
    await page.goto('./#/settings');
    await page.getByRole('main').getByRole('combobox', { name: 'Theme' }).selectOption('dark');
    // Block Angular's entry point for the reload so only the early startup script can set the theme.
    await page.route(/\/main-[\w-]+\.js$/, (route) => route.abort());
    await page.reload();
    await expect(page.locator('app-root')).toBeEmpty();
    await expect(page.locator('html')).toHaveClass('dark');
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    expect(privacy.violations).toEqual([]);
  });
});

test('keyboard users can skip navigation, collapse it and reach search at 768 px', async ({
  page,
}) => {
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page).toHaveURL(/#\/settings$/);

  const categories = page.getByRole('button', { name: 'Categories' });
  await categories.focus();
  await page.keyboard.press('Enter');
  await expect(categories).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('navigation')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation')).toBeVisible();

  await page.getByRole('button', { name: 'Search tools' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeFocused();
  await page.getByRole('link', { name: 'Java', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Java', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('link', { name: 'Universal decoder', exact: true })).toBeHidden();
});
