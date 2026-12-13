import * as tools from '../../src/app/core/registry/tools';
import { expect, test } from '../fixtures/privacy';

test('badge is green on every registered tool route', async ({ page, privacy }) => {
  const definitions = Object.values(tools);
  expect(definitions.length).toBeGreaterThan(0);

  const badge = page.locator('app-privacy-badge a');
  for (const { id } of definitions) {
    await test.step(id, async () => {
      await page.goto(`./#/tools/${id}`);
      await expect(page.locator('app-tool-route > :first-child')).toBeVisible();
      await expect(badge).toHaveText('Offline · 0 requests');
      await expect(badge).not.toHaveClass(/\balert\b/);
      expect(privacy.violations).toEqual([]);
      expect(privacy.crossOriginRequests).toEqual([]);
    });
  }

  await badge.click();
  await expect(page).toHaveURL(/#\/privacy$/);
  const csp = page.locator('meta[http-equiv="Content-Security-Policy" i]');
  const policy = await csp.getAttribute('content');
  expect(policy).toContain("connect-src 'none'");
  await expect(page.locator('app-privacy code')).toHaveText(policy!);
});
