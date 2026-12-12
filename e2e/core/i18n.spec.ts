import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/privacy';

function recordFetches(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (['fetch', 'xhr'].includes(request.resourceType())) {
      requests.push(request.url());
    }
  });
  return requests;
}

test.describe('Spanish browser locale', () => {
  test.use({ locale: 'es-ES' });

  test('Spanish browser locale loads Spanish UI', async ({ page, privacy }) => {
    const requests = recordFetches(page);
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByRole('combobox', { name: 'Idioma' })).toHaveValue('es');
    await expect(page.getByRole('heading', { name: 'Herramientas de uso diario' })).toBeVisible();

    const search = page.getByRole('searchbox', { name: 'Buscar herramientas' });
    await search.fill('missing');
    await expect(page.getByRole('status')).toHaveText('Ninguna herramienta coincide');
    await search.fill('eco');
    await page.getByRole('link', { name: 'Eco', exact: true }).click();
    await expect(page.getByLabel('Entrada')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Salida' })).toBeVisible();
    expect(requests).toEqual([]);
    expect(privacy.violations).toEqual([]);
    expect(privacy.crossOriginRequests).toEqual([]);
  });
});

test('switching language keeps the tool input', async ({ page, privacy }) => {
  const requests = recordFetches(page);
  await page.goto('./#/tools/echo');
  const input = '<b>echo:</b>\nsecond line';
  await page.getByLabel('Input').fill(input);
  await page.getByRole('combobox', { name: 'Language' }).selectOption('fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('heading', { name: 'Écho' })).toBeVisible();
  await expect(page.getByLabel('Entrée')).toHaveValue(input);
  await expect(page.locator('output')).toHaveJSProperty('textContent', input);
  await expect(page).toHaveURL(/#\/tools\/echo$/);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('combobox', { name: 'Langue' })).toHaveValue('fr');
  await expect(page.getByLabel('Entrée')).toBeVisible();
  expect(requests).toEqual([]);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
