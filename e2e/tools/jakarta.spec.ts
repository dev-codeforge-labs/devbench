import { expect, test } from '../fixtures/privacy';

test('rewrites a sample servlet and shows the report', async ({ page, privacy }) => {
  await page.goto('./#/tools/jakarta');
  await page
    .locator('app-code-editor .cm-content[aria-label="Java source or XML"]')
    .fill(
      'import javax.servlet.http.HttpServlet;\nimport javax.sql.DataSource;\n' +
        'public class SampleServlet extends HttpServlet {}',
    );
  await page.getByRole('button', { name: 'Migrate', exact: true }).click();
  const output = page.getByTestId('jakarta-output');
  await expect(output).toContainText('import jakarta.servlet.http.HttpServlet;');
  await expect(output).toContainText('import javax.sql.DataSource;');
  const report = page.getByTestId('jakarta-report');
  await expect(report).toContainText('javax.servlet → jakarta.servlet');
  await expect(report).toContainText('Kept JDK package javax.sql');
  await page.getByRole('checkbox', { name: 'Show diff' }).check();
  await expect(output).toContainText('-import javax.servlet.http.HttpServlet;');
  await expect(output).toContainText('+import jakarta.servlet.http.HttpServlet;');
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});
