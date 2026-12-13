import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('ctrl+k opens, typing decoder and enter navigates', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Command palette' });
  const search = dialog.getByRole('combobox');
  await expect(search).toBeFocused();
  await search.fill('decoder');
  await expect(dialog.getByRole('option', { name: 'Universal decoder', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/tools\/decoder$/);
  await expect(dialog).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`palette is accessible and restores focus in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('./');
    const original = page.getByRole('searchbox', { name: 'Search tools' });
    await original.focus();
    await page.keyboard.press('Meta+k');

    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    const search = dialog.getByRole('combobox');
    await expect(search).toBeFocused();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.filter(({ impact }) => impact === 'serious' || impact === 'critical'),
    ).toEqual([]);

    await search.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(original).toBeFocused();
  });
}

test('searches translated keywords after changing language from the palette', async ({ page }) => {
  await page.goto('./');
  const trigger = page.getByRole('button', { name: 'Command palette' });
  await trigger.click();
  const search = page.getByRole('dialog').getByRole('combobox');
  await search.fill('espanol');
  await expect(page.getByRole('option')).toHaveText(/Espa.ol/);
  await search.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');

  await page.getByRole('button', { name: 'Paleta de comandos' }).click();
  await search.fill('archivo');
  await expect(page.getByRole('option')).toHaveAttribute('aria-selected', 'true');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/tools\/decoder$/);
});
