const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');

const demo = '/demos/RMD%20calculator/';

test('both entry points open the extended calculator and its gross projection matches basic', async ({ page }) => {
  await page.goto('/demos/index.html');
  await page.getByRole('link', { name: 'Extended version', exact: true }).click();
  await expect(page).toHaveURL(/RMD%20calculator\/extended\.html$/);
  await page.getByRole('link', { name: 'Basic version' }).click();
  const basic = await page.locator('#tsv').inputValue();
  await page.getByRole('link', { name: 'Extended version' }).click();
  await expect(page.getByLabel('Tax rate on non-Roth withdrawals', { exact: true })).toHaveValue('25');

  // $30k of spending at 25% tax plus a $20k conversion matches Basic's $60k target.
  await page.locator('#expense').fill('30000');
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
  await page.locator('#years').fill('6');
  await page.locator('#start').fill('250000');
  await page.locator('#growth').fill('0');
  await page.locator('#expense').fill('40000');
  await page.locator('#roth').fill('20000');
  await page.locator('#tax').fill('25');

  await expect(page.locator('#expenseNote')).toContainText('$53,333');
  // Three conversions leave $30k in non-Roth funds and $45k in the Roth.
  const rows = await page.locator('#rows tr').evaluateAll(rows =>
    rows.slice(3).map(row => [...row.cells].slice(5).map(cell => Number(cell.textContent.replace(/[$,]/g, ''))))
  );
  // Additional non-Roth, conversion, Roth expenses, total, tax, cash, non-Roth end, Roth end.
  expect(rows).toEqual([
    [73333, 20000,     0, 73333, 18333, 40000, 30000, 45000],
    [30000,     0, 17500, 47500,  7500, 40000,     0, 27500],
    [    0,     0, 27500, 27500,     0, 27500,     0,     0],
    [    0,     0,     0,     0,     0,     0,     0,     0]
  ]);
  await expect(page.locator('#totalWithdrawStat')).toHaveText('$295,000');
  const totals = await page.evaluate(() => Chart.getChart('chart').data.datasets
    .find(dataset => dataset.label === 'Total withdrawal').data.map(Math.round));
  expect(totals).toEqual([0, 73333, 73333, 73333, 47500, 27500, 0]);
  await expect(page.locator('#roth')).toHaveValue('20000');
});

test.describe('RMD parameter files', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });

  async function importYaml(page, yaml) {
    const choosing = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import parameters' }).click();
    await (await choosing).setFiles({
      name: 'settings.yaml', mimeType: 'application/yaml', buffer: Buffer.from(yaml)
    });
  }

  for (const version of ['basic', 'extended']) {
    test(`${version} exports the local date and restores every slider and the projection`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2027-01-01T03:00:00Z'));
      await page.goto(demo + (version === 'basic' ? 'index.html' : 'extended.html'));
      const settings = {
        years: 5, start: 250000, age: 71, growth: -1.2,
        ...(version === 'basic' ? { target: 31000 } : { expense: 28000, roth: 9000, tax: 0 })
      };
      for (const [id, value] of Object.entries(settings)) {
        await page.locator('#' + id).fill(String(value));
      }
      const projection = () => page.evaluate(() => ({
        balance: document.querySelector('#finalBalStat').textContent,
        chart: Chart.getChart('chart').data.datasets.map(series => series.data),
        table: document.querySelector('#tsv')?.value ?? document.querySelector('#rows').innerText
      }));
      const expected = await projection();
      const downloading = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export parameters' }).click();
      const download = await downloading;
      expect(download.suggestedFilename()).toBe('RMD_parameters_20261231.yaml');
      const yaml = await fs.readFile(await download.path(), 'utf8');
      expect(yaml).toContain('calculator: ' + version);
      expect(yaml).toContain('growth: -1.2');

      await page.reload();
      expect(await projection()).not.toEqual(expected);
      await importYaml(page, yaml);
      for (const [id, value] of Object.entries(settings)) {
        await expect(page.locator('#' + id)).toHaveValue(String(value));
      }
      expect(await projection()).toEqual(expected);
    });
  }

  const extended = 'calculator: extended\nyears: 8\nstart: 500000\nage: 72\ngrowth: 4.2\nexpense: 50000\nroth: 10000\ntax: 20\n';
  for (const [reason, yaml] of Object.entries({
    'missing slider': extended.replace('tax: 20', ''),
    'out-of-range value': extended.replace('age: 72', 'age: 99'),
    'duplicate key': extended + 'age: 71\n',
    'off-step value': extended.replace('roth: 10000', 'roth: 10001'),
    'malformed YAML': extended.replace('tax: 20', 'tax: [20'),
    'basic file': 'calculator: basic\nyears: 8\nstart: 500000\nage: 72\ngrowth: 4.2\ntarget: 70000\n'
  })) {
    test(`extended rejects ${reason} without changing any sliders`, async ({ page }) => {
      await page.goto(demo + 'extended.html');
      const values = () => page.getByRole('slider').evaluateAll(inputs => inputs.map(input => input.value));
      const original = await values();
      await importYaml(page, yaml);
      await expect(page.locator('#parameter-status')).toHaveText(/^Could not import/);
      expect(await values()).toEqual(original);
    });
  }
});
