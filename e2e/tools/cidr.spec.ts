import { expect, test } from '../fixtures/privacy';

test.use({ locale: 'en-US' });

test('plan a VPC split and copy the table', async ({ page, privacy }) => {
  const clipboard: string[] = [];
  await page.exposeFunction('captureCidrCopy', (value: string) => clipboard.push(value));
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: (window as Window & { captureCidrCopy: (value: string) => Promise<void> })
        .captureCidrCopy,
    });
  });
  await page.goto('./#/tools/cidr');
  await page.getByLabel('Mode', { exact: true }).selectOption({ label: 'Subnet planner' });
  await page.getByLabel('Subnet', { exact: true }).fill('10.0.0.0/16');
  await page.getByRole('textbox', { name: 'Subnet count' }).fill('4');
  await page.getByRole('button', { name: 'Run', exact: true }).click();

  const table = page.getByRole('table', { name: 'Subnet planner' });
  const subnets = ['10.0.0.0/18', '10.0.64.0/18', '10.0.128.0/18', '10.0.192.0/18'];
  await expect(table.getByRole('rowheader')).toHaveText(subnets);
  const rows = [
    ['Subnet', 'First usable host', 'Last usable host', 'Usable addresses'],
    [subnets[0], '10.0.0.1', '10.0.63.254', '16382'],
    [subnets[1], '10.0.64.1', '10.0.127.254', '16382'],
    [subnets[2], '10.0.128.1', '10.0.191.254', '16382'],
    [subnets[3], '10.0.192.1', '10.0.255.254', '16382'],
  ];
  await page.getByRole('button', { name: 'Copy CSV' }).click();
  await expect.poll(() => clipboard[0]).toBe(rows.map((row) => row.join(',')).join('\r\n'));
  await page.getByRole('button', { name: 'Copy Markdown' }).click();
  await expect
    .poll(() => clipboard[1])
    .toBe(
      [rows[0], ['---', '---', '---', '---'], ...rows.slice(1)]
        .map((row) => `| ${row.join(' | ')} |`)
        .join('\n'),
    );
  expect(privacy.violations).toEqual([]);
  expect(privacy.crossOriginRequests).toEqual([]);
});

test('opens a detected CIDR list and shows overlaps and the minimal summary', async ({ page }) => {
  const input = '10.0.0.0/8\n10.1.0.0/16\n2001:db8::/32';
  await page.goto('./#/');
  await page.getByLabel('Paste text to find a tool').fill(input);
  await page.getByRole('button', { name: 'CIDR calculator', exact: true }).click();
  await expect(page.getByLabel('CIDR list', { exact: true })).toHaveValue(input);
  await expect(page.getByRole('heading', { name: 'Overlapping groups' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText([
    '10.0.0.0/8',
    '10.1.0.0/16',
    '10.0.0.0/8',
    '2001:db8::/32',
  ]);
});
