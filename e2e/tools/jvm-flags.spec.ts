import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('lint a legacy command line for Java 21', async ({ page, privacy }) => {
  await page.goto('./#/tools/jvm-flags');
  await page.getByRole('combobox', { name: 'Mode', exact: true }).selectOption({ label: 'Linter' });
  await page.getByLabel('Java version').selectOption({ label: '21' });
  await page
    .getByLabel('Java command line or JAVA_OPTS')
    .fill('java -Xmx2g -XX:MaxRAMPercentage=75 -XX:MaxPermSize=256m -XX:+UseConcMarkSweepGC -jar app.jar');
  await page.getByRole('button', { name: 'Check flags' }).click();

  const table = page.getByRole('table', { name: 'Flag analysis' });
  await expect(table.getByRole('rowheader')).toHaveCount(5);
  const row = (text: string) =>
    table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: text, exact: true }) });
  await expect(row('-XX:+UseConcMarkSweepGC')).toContainText(
    'Removed. Java 15 and later refuse to start with it.',
  );
  await expect(row('-XX:MaxPermSize=256m')).toContainText('Removed. Java 17 and later');
  await expect(row('-Xmx2g')).toContainText('Conflicts with -XX:MaxRAMPercentage=75.');
  await expect(row('-jar app.jar')).toContainText('No issues');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('sizes a container and updates the recommendation', async ({ page }) => {
  await page.goto('./#/tools/jvm-flags');
  const flags = page.getByTestId('jvm-flags-output');
  await expect(flags).toContainText('-XX:MaxRAMPercentage=');
  await page.getByLabel('Garbage collector').selectOption({ label: 'ZGC' });
  await expect(flags).toContainText('-XX:+UseZGC -XX:+ZGenerational');
  await page.getByLabel('Container memory (MiB)').fill('384');
  await page.getByLabel('Thread count').fill('20');
  await expect(page.getByRole('alert')).toContainText('less than 512 MiB');
  await expect(flags).toContainText('-Xmx');
  await expect(
    page.getByRole('table', { name: 'Memory budget' }).getByRole('rowheader'),
  ).toHaveCount(6);
});
