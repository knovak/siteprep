// The root Playwright configuration checks browser startup before loading this suite.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');

const base = '/demos/private-ai-cluster/';
test.use({ serviceWorkers: 'block' });

test('the demo index opens a self-contained guide with a five-step request and 14 chapters', async ({ page, baseURL }) => {
  await page.goto('/demos/index.html');
  const external = [];
  page.on('request', req => {
    if (!req.url().startsWith(baseURL)) external.push(req.url());
  });
  await page.getByRole('link', { name: 'Private AI compute cluster', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('compute cluster');
  await expect(page.locator('#stages button')).toHaveCount(5);
  await page.locator('#stages button').last().click();
  await expect(page.locator('#stepText')).toContainText('13 unused credits');
  await page.locator('#stepLink').click();
  await expect(page).toHaveURL(/guide\.html#operations$/);
  await expect(page.locator('.guide-nav a')).toHaveCount(14);
  await expect(page.locator('#operations')).toBeInViewport();
  await page.locator('.guide-nav a[href$="#home"]').click();
  await expect(page.locator('#home')).toBeInViewport();
  for (const [path, magic] of [['guide.pdf', '%PDF'], ['kit.zip', 'PK']]) {
    const file = await page.request.get(base + path);
    expect(file.ok()).toBeTruthy();
    expect((await file.body()).subarray(0, magic.length).toString()).toBe(magic);
  }
  expect(external).toEqual([]);
});

test('the same arrivals support a fair outage comparison and an inspectable download', async ({ page }) => {
  await page.goto(base + 'lab.html#outage');
  await expect(page.locator('#headline')).toContainText('90.5%');
  await page.getByRole('slider', { name: 'Dedicated review GPUs' }).fill('2');
  await expect(page.locator('#headline')).toContainText('98.4%');
  await page.getByLabel('Also lose its partner GPU').check();
  await expect(page.locator('#headline')).toContainText('94.1%');
  await expect(page.locator('.callout')).toContainText('205 met the target');
  await page.getByLabel('Triple arrivals for 10 min').check();
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: /Save this run/ }).click();
  const run = JSON.parse(await fs.readFile(await (await saved).path(), 'utf8'));
  expect(run.total).toMatchObject({ offered: 1241, expired: 202, done: 1039 });
  expect(run.jobs).toHaveLength(1241);
  expect(run.workers.filter(w => w.fail)).toHaveLength(2);
  await page.locator('#modules').fill('1');
  await expect(page.locator('#review')).toBeDisabled();
  await expect(page.locator('#pair')).not.toBeChecked();
  await page.locator('#rpm').fill('0');
  await expect(page.locator('#headline')).not.toContainText('NaN');
  await page.getByRole('button', { name: 'Reset inputs' }).click();
  await expect(page.locator('#headline')).toContainText('90.5%');
});

test('team rotation and smaller batches expose both wait time and extra work', async ({ page }) => {
  await page.goto(base + 'lab.html#sharing');
  await expect(page.locator('#headline strong')).toHaveText(['0 / 12', '0 / 12', '12 / 12']);
  await expect(page.locator('.slots')).toHaveCount(3);
  await expect(page.locator('#display')).toContainText('60 GPU-seconds');
  await page.locator('#preset').selectOption({ label: 'Expensive setup' });
  await expect(page.locator('#headline strong')).toHaveText(['6 / 12', '12 / 12', '12 / 12']);
  await expect(page.locator('#display')).toContainText('40 GPU-seconds');
  await page.locator('#chunk').fill('10');
  await expect(page.locator('#display')).toContainText('adds 0 GPU-seconds');
});

test('the mobile calculators explain a memory shortage, zero usage and personal cost', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(base + 'lab.html#memory');
  await expect(page.locator('#headline')).toContainText('9.0 GiB');
  await page.locator('#capacity').fill('8');
  await page.locator('#results').click();
  await expect(page.locator('#headline')).toBeFocused();
  await expect(page.locator('#display')).toContainText('Memory shortfall');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('button', { name: 'Cost recovery' }).click();
  await expect(page.locator('#headline')).toContainText('$4.70');
  await page.locator('#busy').fill('0');
  await expect(page.locator('#headline')).toContainText('unavailable');
  await page.locator('#preset').selectOption({ label: 'Home workstation' });
  await expect(page.locator('#headline')).toContainText('$87.10');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('approval needs the right project, reviewer and content and never sends data', async ({ page }) => {
  await page.goto(base + 'lab.html#policy');
  await page.locator('#preset').selectOption({ label: 'External review' });
  for (const status of [201, 200, 403, 409, 200, 409]) {
    await expect(page.locator('.receipt b').first()).toHaveText(String(status));
    await page.locator('#next').click();
  }
  await expect(page.locator('#headline')).toContainText('Private ticket');
  await page.locator('#next').click();
  await expect(page.locator('.receipt b').first()).toHaveText('404');
  await page.locator('#prev').click();
  await expect(page.locator('#prev')).toBeDisabled();
  await page.locator('#preset').selectOption({ label: 'Project skill grant' });
  for (const status of [403, 200, 403, 200]) {
    await expect(page.locator('.receipt b').first()).toHaveText(String(status));
    await page.locator('#next').click();
  }
  await expect(page.locator('#headline')).toContainText('Retry and isolation');
});

test('the benchmark explorer shows the conflicting instruction and the deterministic rule', async ({ page }) => {
  await page.goto(base + 'benchmarks.html');
  await expect(page.locator('#performance')).toContainText('23 / 24');
  await expect(page.locator('#times tr')).toHaveCount(4);
  await expect(page.locator('#performance')).toContainText('Mistral Small 3.1 24B');
  await expect(page.locator('#loadTimes tr')).toHaveCount(3);
  await expect(page.locator('#loadTimes th')).toHaveText(['1', '4', '8']);
  await expect(page.locator('#loadLesson')).toContainText('Correct answers per minute');
  await expect(page.locator('#matrix p')).toContainText('4 correct');
  await page.locator('#matrix .miss').first().click();
  await expect(page.locator('#case')).toContainText('Queue expected');
  await page.locator('#diagnostic').selectOption('qwen3');
  await expect(page.locator('#matrix p')).toContainText('12 correct');
  await page.getByRole('button', { name: 'Extract ID' }).click();
  await expect(page.locator('#performance')).toContainText('12 / 12');
  await page.locator('#ticket').selectOption('22');
  await expect(page.locator('.case-row').filter({ hasText: 'Qwen3-8B' })).toContainText('Incorrect');
  await expect(page.locator('.case-row').filter({ hasText: 'Local ID rule' })).toContainText('INC-3456');
  await page.getByRole('button', { name: 'Next ticket' }).click();
  await expect(page.locator('#case')).toContainText('INC-5621');
  await page.getByRole('button', { name: 'Triage', exact: true }).click();
  await expect(page.locator('#performance')).not.toContainText('Local ID rule');
  await page.locator('.lesson a').click();
  await expect(page.locator('#ticket')).toHaveValue('22');
});

test('all four briefings support deep links, presenter notes, keyboard navigation and printing', async ({ page }) => {
  for (const [key, count] of [['decision', 4], ['users', 6], ['operators', 10], ['household', 5]]) {
    await page.goto(base + 'talks.html#' + key + '/1');
    await expect(page.locator('#count')).toHaveText('1 / ' + count);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#count')).toHaveText('2 / ' + count);
    if (!(await page.locator('#notes').isVisible())) await page.locator('#notesButton').click();
    await expect(page.locator('#notes p')).not.toBeEmpty();
    await page.keyboard.press('End');
    await expect(page.locator('#count')).toHaveText(count + ' / ' + count);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.frame:visible')).toHaveCount(count);
    await expect(page.locator('#notes')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.getByRole('button', { name: 'Finish' }).click();
    await expect(page.locator('#choices a')).toHaveCount(4);
    await expect(page.locator('#choices')).toBeVisible();
  }
});

test('the review worksheet requires evidence and round-trips a private file', async ({ page }) => {
  await page.goto(base + 'readiness.html');
  const outcomes = page.locator('#checks select');
  const refs = page.locator('#checks input');
  await expect(outcomes).toHaveCount(12);
  await outcomes.first().selectOption('pass');
  await expect(page.locator('#progress')).toContainText('0 / 12');
  await expect(page.locator('#devices-state')).toHaveText('Evidence needed');
  await refs.first().fill('test-001');
  await expect(page.locator('#progress')).toContainText('1 / 12');
  await expect(page.locator('#resume')).toBeDisabled();
  await page.locator('[data-profile="home"]').click();
  await expect(outcomes).toHaveCount(6);
  for(let i=0;i<6;i++){
    await outcomes.nth(i).selectOption('pass');
    await refs.nth(i).fill('home-' + (i+1));
  }
  await expect(page.locator('#decision')).toContainText('Ready for human review');
  const saved = page.waitForEvent('download');
  await page.locator('#export').click();
  const bytes = await fs.readFile(await (await saved).path());
  await page.reload();
  const load = buffer => page.locator('#import').setInputFiles({
    name: 'review.json', mimeType: 'application/json', buffer
  });
  await load(bytes);
  await expect(page.locator('#progress')).toContainText('6 / 6');
  const invalid = JSON.parse(bytes);
  invalid.records.devices.ref = '<strong>changed</strong>';
  await load(Buffer.from(JSON.stringify(invalid)));
  await expect(page.locator('#sheetNotice')).toContainText('could not be opened');
  await page.locator('[data-profile="team"]').click();
  await expect(refs.first()).toHaveValue('test-001');
  await outcomes.nth(1).selectOption('fail');
  await expect(page.locator('#decision')).toContainText('1 failed');
});
