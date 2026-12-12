import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

test('home has no serious axe violations', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'DevBench', level: 1 })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter(({ impact }) => impact === 'serious' || impact === 'critical')).toEqual(
    [],
  );
});
