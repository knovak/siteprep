const { test, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs/promises');

const demo = '/demos/RMD%20calculator/';
const chartFile = path.resolve(__dirname, '../../demos/RMD calculator/vendor/chart.umd.js');

test('both entry points open the extended calculator and its gross projection matches basic', async ({ page }) => {
  await page.goto('/demos/index.html');
  await page.getByRole('link', { name: 'Extended version', exact: true }).click();
  await expect(page).toHaveURL(/RMD%20calculator\/extended\.html$/);
  // Supply the basic page's existing CDN dependency offline for this comparison.
  await page.route('https://cdnjs.cloudflare.com/ajax/libs/Chart.js/**', route => route.fulfill({
    path: chartFile, contentType: 'application/javascript'
  }));
  await page.getByRole('link', { name: 'Basic version' }).click();
  const basic = await page.locator('#tsv').inputValue();
  await page.getByRole('link', { name: 'Extended version' }).click();
  await expect(page.getByLabel('Tax rate on withdrawals', { exact: true })).toHaveValue('25');

  const projected = await page.locator('#rows tr').evaluateAll(rows =>
    rows.map(row => [...row.cells].map(cell => Number(cell.textContent.replace(/[$,]/g, ''))))
  );
  const basicRows = basic.split('\n').slice(1).map(line => line.split('\t').map(Number));
  expect(projected.map(row => [...row.slice(0, 6), row[8], row[11]])).toEqual(basicRows);
  expect(projected[0][12]).toBe(0);
  expect(projected[1].slice(6)).toEqual([20000, 0, 60000, 15000, 30000, 1000000, 15000]);
  expect(projected[2][12]).toBe(30900);

  const chartRoth = await page.evaluate(() => Chart.getChart('chart').data.datasets
    .find(dataset => dataset.label === 'Roth Total').data.map(Math.round));
  expect(chartRoth).toEqual(projected.map(row => row[12]));
  await expect(page.locator('#finalRothStat')).toHaveText('$' + chartRoth.at(-1).toLocaleString('en-US'));

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download .tsv' }).click();
  const download = await downloading;
  const lines = (await fs.readFile(await download.path(), 'utf8')).split('\n');
  expect(lines[0].split('\t').at(-1)).toBe('Roth Total');
  expect(lines.slice(1).map(line => line.split('\t').map(Number))).toEqual(projected);
});

test('Roth growth is available for expenses, and tax and RMD limits still apply', async ({ page }) => {
  await page.goto(demo + 'extended.html');
  const slider = id => page.locator('#' + id);
  await slider('years').fill('2');
  await slider('start').fill('100000');
  await slider('growth').fill('10');
  await slider('expense').fill('80000');
  await slider('roth').fill('50000');
  await slider('tax').fill('0');
  await expect(page.locator('#finalBalStat')).toHaveText('$0');
  await expect(page.locator('#rows tr').nth(2).locator('td').nth(7)).toHaveText('$33,000');
  await expect(page.locator('#finalRothStat')).toHaveText('$0');
  await slider('tax').fill('100');
  await expect(page.locator('#finalRothStat')).toHaveText('$0');
  await expect(page.locator('#rows tr').nth(1).locator('td').nth(9)).toHaveText('$110,000');

  await slider('years').fill('1');
  await slider('start').fill('1000000');
  await slider('age').fill('75');
  await slider('growth').fill('0');
  await slider('expense').fill('0');
  await slider('roth').fill('20000');
  await slider('tax').fill('25');
  await expect(page.locator('#totalWithdrawStat')).toHaveText('$42,194');
  await expect(page.locator('#finalRothStat')).toHaveText('$0');
  await slider('roth').fill('60000');
  await expect(page.locator('#totalWithdrawStat')).toHaveText('$60,000');
  await expect(page.locator('#finalRothStat')).toHaveText('$13,354');
});

test('expenses use remaining non-Roth funds first, then draw down the Roth without converting', async ({ page }) => {
  await page.goto(demo + 'extended.html');
  await page.locator('#years').fill('4');
  await page.locator('#start').fill('130000');
  await page.locator('#growth').fill('0');
  await page.locator('#expense').fill('40000');
  await page.locator('#roth').fill('60000');
  await page.locator('#tax').fill('25');

  await expect(page.locator('#spendingTarget')).toHaveText('$30,000');
  // A $10k gross shortfall needs only $7.5k of tax-free cash. The next year
  // the Roth covers the full $30k budget, then only $7.5k remains.
  const rows = await page.locator('#rows tr').evaluateAll(rows =>
    rows.slice(1).map(row => [...row.cells].slice(5).map(cell => Number(cell.textContent.replace(/[$,]/g, ''))))
  );
  // Additional non-Roth, conversion, Roth expenses, total, tax, cash, non-Roth end, Roth end.
  expect(rows).toEqual([
    [100000, 60000,     0, 100000, 25000, 30000, 30000, 45000],
    [ 30000,     0,  7500,  37500,  7500, 30000,     0, 37500],
    [     0,     0, 30000,  30000,     0, 30000,     0,  7500],
    [     0,     0,  7500,   7500,     0,  7500,     0,     0]
  ]);
  await expect(page.locator('#totalWithdrawStat')).toHaveText('$175,000');
  const totals = await page.evaluate(() => Chart.getChart('chart').data.datasets
    .find(dataset => dataset.label === 'Total withdrawal').data);
  expect(totals).toEqual([0, 100000, 37500, 30000, 7500]);
  await expect(page.locator('#roth')).toHaveValue('60000');
});
