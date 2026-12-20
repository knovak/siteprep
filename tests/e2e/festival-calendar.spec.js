const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');

const path = '/decks/festival-calendar/';
const rows = '#listing tbody tr[data-id]';
const pins = '#map .festival-marker';

async function openCalendar(page) {
  const data = await page.request.get(path + 'calendar.json');
  const { months, festivals } = await data.json();
  await page.goto(path + 'index.html');
  await expect(page.locator(rows)).toHaveCount(festivals.length);
  await expectMapped(page, festivals.length);
  return { months, festivals };
}

// A numbered pin can stand for many festivals, including several in one city.
async function expectMapped(page, count) {
  await expect.poll(() => page.locator(pins).evaluateAll(markers =>
    markers.reduce((sum, marker) => sum + Number(marker.dataset.count), 0)
  )).toBe(count);
}

test('month, region and country filter the same editions on the map and in the list', async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 1260 });
  const { months, festivals } = await openCalendar(page);
  if (process.env.CI) await page.screenshot({ path: 'playwright-report/screenshots/festival-calendar.png' });
  expect(months).toHaveLength(13);
  // Pick a festival still running the month after it starts, even across New Year.
  const event = festivals.find(f => f.end && f.start.slice(0, 7) !== f.end.slice(0, 7) &&
    months.includes(f.end.slice(0, 7)));
  expect(event, 'calendar has a festival spanning two months').toBeDefined();
  const month = event.end.slice(0, 7);
  await page.locator(`[data-month="${month}"]`).click();
  await page.locator('#region').selectOption({ label: event.region });
  await page.locator('#country').selectOption({ label: event.country });
  const expected = festivals.filter(f => f.months.includes(month) &&
    f.country === event.country && f.region === event.region);
  await expect(page.locator(rows)).toHaveCount(expected.length);
  await expect(page.locator(`${rows}[data-id="${event.id}"]`)).toContainText(event.name);
  await expectMapped(page, expected.length);

  await page.locator('#search').fill('nonexistent-festival-999999');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator(rows)).toHaveCount(0);
  await expect(page.locator(pins)).toHaveCount(0);
  await expect(page.locator('#download')).toBeDisabled();
  await page.locator('#reset').click();
  await expect(page.locator(rows)).toHaveCount(festivals.length);
  await expectMapped(page, festivals.length);
});

test('filtered CSV contains all matching festivals in the chosen numeric sort order', async ({ page }) => {
  const { festivals } = await openCalendar(page);
  const expected = festivals.filter(f => f.status === 'Published');
  await page.locator('#status').selectOption({ label: 'Published' });
  await expect(page.locator(rows)).toHaveCount(expected.length);
  const results = new Map(expected.map(f => [f.id, f]));
  const days = expected.map(f => f.days).sort((a, b) => a - b);
  const ordered = async () => {
    const ids = await page.locator(rows).evaluateAll(list => list.map(row => row.dataset.id));
    return ids.map(id => results.get(id));
  };
  const sort = page.locator('th [data-sort="days"]');
  await sort.click();
  expect((await ordered()).map(f => f.days)).toEqual(days);
  await sort.click();
  const descending = await ordered();
  expect(descending.map(f => f.days)).toEqual(days.reverse());

  const downloading = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await downloading;
  const csv = await fs.readFile(await download.path(), 'utf8');
  expect(csv.startsWith('\uFEFF')).toBe(true);
  const lines = csv.trimEnd().split(/\r?\n/).slice(1);
  const firstColumn = line => line.match(/^"((?:""|[^"])*)",/)[1].replaceAll('""', '"');
  expect(lines.map(firstColumn)).toEqual(descending.map(f => f.name));
});

test('a narrow screen can open a shared pin and inspect every festival there', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { festivals } = await openCalendar(page);
  const countries = new Map();
  for (const event of festivals) {
    if (!countries.has(event.country)) countries.set(event.country, []);
    countries.get(event.country).push(event);
  }
  // Use a city-state or a country with all its events at one map point.
  await page.getByRole("button", { name: "More filters" }).click();
  const group = [...countries.values()].find(list => list.length > 1 &&
    list.every(f => f.lat === list[0].lat && f.lon === list[0].lon));
  expect(group, 'calendar has a place with multiple festivals').toBeDefined();
  await page.locator('#country').selectOption({ label: group[0].country });
  const pin = page.locator(pins);
  await expect(pin).toHaveCount(1);
  await expect(pin).toHaveAttribute('data-count', String(group.length));
  await pin.click();
  const panel = page.locator('#details');
  await expect(panel.locator('.festival-detail')).toHaveCount(group.length);
  for (const event of group) await expect(panel).toContainText(event.name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.CI) {
    await panel.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'playwright-report/screenshots/festival-calendar-narrow.png' });
  }
});
