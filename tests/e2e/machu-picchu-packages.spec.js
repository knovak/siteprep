const { test, expect } = require('@playwright/test');
const inventory = require('../../decks/peru/sections/machu-picchu-packages/packages.json');

const section = '/decks/peru/sections/machu-picchu-packages';
const inWindow = departure => departure.start >= inventory.startWindow.first && departure.start <= inventory.startWindow.last;
const current = inventory.packages.map(item => ({ ...item, departures: item.departures.filter(inWindow) }))
  .filter(item => item.departures.length);
const active = current.map(item => ({
  ...item, departures: item.departures.filter(departure => !departure.holdingReason),
})).filter(item => item.departures.length);
const dates = active.flatMap((item) => item.departures.map((departure) => departure.start));

test('the comparison exposes each dated departure and its source itinerary', async ({ page }) => {
  await page.goto(section + '/overview.html');
  const rows = page.locator('#package-comparison tbody tr[data-start]');
  await expect(rows).toHaveCount(dates.length);
  const rendered = await rows.evaluateAll((items) => items.map((row) => ({
    style: row.dataset.style, start: row.dataset.start,
    target: row.querySelector('a[href^="#"]')?.hash,
  })));
  expect(rendered.map((row) => row.start).sort()).toEqual([...dates].sort());
  const unresolved = await page.evaluate((targets) => targets.filter((target) =>
    !target || !document.getElementById(target.slice(1))), rendered.map((row) => row.target));
  expect(unresolved).toEqual([]);
  expect(rendered.every(row => row.start >= '2027-06-01' && row.start <= '2027-06-08')).toBe(true);
  expect(rendered.some(row => row.start === '2027-06-08')).toBe(true);
  await expect(page.locator('#departure-364-2027-06-08')).toContainText('Jun 9, 2027');
  await expect(page.locator('#departure-364-2027-06-12')).toHaveCount(0);
  for (const style of new Set(rendered.map((row) => row.style))) {
    const starts = rendered.filter((row) => row.style === style).map((row) => row.start);
    expect(starts).toEqual([...starts].sort());
  }
  await expect(page.locator('footer.site-footer')).toHaveCount(1);
});

test('date sorting covers every style and dropdowns work on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(section + '/overview.html');
  const datesButton = page.locator('#package-comparison button[data-sort="start"]');
  await datesButton.click();
  const visibleDates = () => page.locator('#package-comparison tbody tr[data-start]:visible')
    .evaluateAll((rows) => rows.map((row) => row.dataset.start));
  expect(await visibleDates()).toEqual([...dates].sort());
  await datesButton.click();
  expect(await visibleDates()).toEqual([...dates].sort().reverse());
  const style = active[0].style;
  const otherStyle = active.find((item) => item.style !== style).style;
  await page.locator('[data-filter="style"]').click();
  await page.getByRole('checkbox', { name: style, exact: true }).check();
  await page.getByRole('checkbox', { name: otherStyle, exact: true }).check();
  const expected = active.filter((item) => item.style === style || item.style === otherStyle)
    .reduce((count, item) => count + item.departures.length, 0);
  expect(await visibleDates()).toHaveLength(expected);
  await page.getByRole('button', { name: 'Clear all column filters' }).click();
  expect(await visibleDates()).toHaveLength(dates.length);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});

test('the research and holding pages link back and keep rejected IDs separate', async ({ page }) => {
  const activeIds = new Set(active.map((item) => item.id));
  const holdingIds = inventory.holding.map((item) => item.id);
  expect(new Set(holdingIds).size).toBe(holdingIds.length);
  expect(holdingIds.filter((id) => activeIds.has(id))).toEqual([]);
  await page.goto(section + '/overview-reject.html');
  for (const item of current) {
    for (const departure of item.departures.filter(d => d.holdingReason)) {
      const target = '#departure-' + item.id + '-' + departure.start;
      if (activeIds.has(item.id)) {
        await expect(page.locator('a[href="overview.html' + target + '"]')).toBeVisible();
      } else {
        await expect(page.locator(target)).toHaveCount(1);
      }
    }
  }
  for (const item of inventory.holding) await expect(page.locator('main')).toContainText(item.name);
  await expect(page.locator('.map-container')).toHaveCount(0);
  await page.getByRole('link', { name: 'Research notes', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Machu Picchu');
  await expect(page.locator('a[href*="machu-picchu-packages/overview.html"]').first()).toBeVisible();
  await expect(page.locator('footer.site-footer')).toHaveCount(1);
});

test('room quotes link to a dated party allocation and excluded itineraries keep their evidence', async ({ page }) => {
  await page.goto(section + '/overview.html');
  const quotes = active.flatMap(item => item.departures.filter(departure => departure.roomQuote)
    .map(departure => ({ id: item.id, departure })));
  await expect(page.locator('.room-quotes li')).toHaveCount(quotes.length);
  for (const { id, departure } of quotes) {
    const link = page.locator(`.room-quotes a[href="#departure-${id}-${departure.start}"]`);
    await expect(link.locator('..')).toContainText(departure.roomQuote.seller);
    await expect(link.locator('..').locator('time')).toHaveAttribute('datetime', departure.checked);
    await link.click();
    await expect(page.locator(`#departure-${id}-${departure.start}`)).toBeVisible();
  }
  await page.goto(section + '/overview-reject.html');
  for (const item of inventory.holding.filter(item => item.departures)) {
    await expect(page.locator(`#package-${item.id}`)).toContainText(item.reason);
    await expect(page.locator(`#package-${item.id} .departure-evidence > li`)).toHaveCount(item.departures.length);
  }
});
