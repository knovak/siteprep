import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';

const pagePath = '/initiatives/tide-here/work/phase-6/index.html?fixture=1';

test('a forecast keeps tides visible and folds coast and astronomy details', async ({ page }, testInfo) => {
  await page.goto(pagePath);
  await expect(page.locator('#result')).toBeVisible();
  const coastDetails = page.locator('.identity-card');
  await expect(coastDetails).not.toHaveAttribute('open', '');
  await expect(coastDetails.locator('summary')).toContainText('SEATTLE');
  await expect(page.getByText('You entered', { exact: true })).toBeHidden();
  await coastDetails.locator('summary').click();
  await expect(page.getByText('You entered', { exact: true })).toBeVisible();
  await expect(page.locator('#entered-name')).toHaveText('Seattle');
  await expect(page.locator('#resolved-name')).toContainText('Seattle, Washington');
  await expect(page.locator('#coast-name')).toContainText('SEATTLE');
  await expect(page.locator('#station-name')).toContainText('SEATTLE');
  await expect(page.locator('#zone-name')).toHaveText('America/Los_Angeles');
  await expect(page.locator('.day-card')).toHaveCount(5);
  await expect(page.locator('.day-card').first().getByText('Tides', { exact: true })).toHaveCount(0);
  await expect(page.locator('.day-card').first().locator('.event-group li')).toHaveCount(4);
  await expect(page.locator('.day-card').first().locator('.event-group li.past')).toHaveCount(1);
  await expect(page.locator('.day-card').first().locator('.event-group li.future')).toHaveCount(3);
  await expect(page.locator('.day-card').first().locator('.event-group li.past .tide-label')).toHaveCSS('font-weight', '400');
  await expect(page.locator('.day-card').first().locator('.event-group li.future .tide-label').first()).toHaveCSS('font-weight', '800');
  const astronomyDetails = page.locator('.astronomy-details');
  await expect(astronomyDetails).toHaveCount(5);
  await expect(astronomyDetails.locator('[open]')).toHaveCount(0);
  await expect(astronomyDetails.first().locator('summary')).toContainText(/Sun and moon · Moonrise \d{1,2}:\d{2} [AP]M/);
  await expect(astronomyDetails.first().getByText('Sunrise', { exact: true })).toBeHidden();
  await astronomyDetails.first().locator('summary').click();
  await expect(astronomyDetails.first().getByText('Sunrise', { exact: true })).toBeVisible();
  await expect(page.getByText(/informational and are not for navigation or safety decisions/i)).toBeVisible();
  await expect(page.locator('#source-copy')).toContainText(/heights in metres and feet relative to MLLW/i);
  await expect(page.getByText('No location permission needed', { exact: true })).toHaveCount(0);
  await expect(page.getByText('What is the coast doing here?', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Tide Here checks the coast before it shows a prediction station/i)).toHaveCount(0);
  const outputOrder = await page.evaluate(() => {
    const safety = document.querySelector('.safety-line');
    const source = document.querySelector('.source-details');
    const alternatives = document.querySelector('#chooser');
    const debug = document.querySelector('.debug-record');
    return {
      safetyBeforeSource: Boolean(safety.compareDocumentPosition(source) & Node.DOCUMENT_POSITION_FOLLOWING),
      sourceBeforeAlternatives: Boolean(source.compareDocumentPosition(alternatives) & Node.DOCUMENT_POSITION_FOLLOWING),
      alternativesBeforeDebug: Boolean(alternatives.compareDocumentPosition(debug) & Node.DOCUMENT_POSITION_FOLLOWING)
    };
  });
  expect(outputOrder).toEqual({ safetyBeforeSource: true, sourceBeforeAlternatives: true, alternativesBeforeDebug: true });
  const sourceDetails = page.locator('.source-details');
  const alternativeCoasts = page.locator('#chooser');
  const debugRecord = page.locator('.debug-record');
  await expect(sourceDetails).not.toHaveAttribute('open', '');
  await expect(alternativeCoasts).toBeHidden();
  await expect(debugRecord).not.toHaveAttribute('open', '');
  await expect(page.getByRole('button', { name: /Show local history/ })).toBeHidden();
  await expect(page.getByText(/What leaves this device:/i)).toBeHidden();
  await debugRecord.locator('summary').click();
  await expect(page.getByRole('button', { name: /Show local history/ })).toBeVisible();
  await expect(page.getByText(/What leaves this device:/i)).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    const heights = await page.locator('.day-card').evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
  }
});

test('an ambiguous coast shows the closest forecast first and keeps alternatives collapsed below it', async ({ page }) => {
  await page.goto(`${pagePath}&state=coast-choice-required`);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#chooser')).toBeVisible();
  await expect(page.locator('#chooser')).not.toHaveAttribute('open', '');
  await expect(page.locator('#choice-map')).toBeHidden();
  await expect(page.locator('.day-card')).toHaveCount(5);
  await expect(page.locator('#coast-name')).toHaveText('Eagle Harbor, Bainbridge Island');
  await expect(page.locator('#state-panel')).toBeHidden();
  await page.locator('#chooser summary').click();
  await expect(page.locator('#choice-map')).toBeVisible();
  const candidates = page.locator('.candidate');
  expect(await candidates.count()).toBeGreaterThan(0);
  expect(await candidates.count()).toBeLessThanOrEqual(2);
  await expect(page.getByRole('button', { name: /Eagle Harbor/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Port Blakely/ }).click();
  await expect(page.locator('#coast-name')).toHaveText('Port Blakely');
  await expect(page.locator('.day-card')).toHaveCount(5);
  await expect(page.locator('#chooser')).not.toHaveAttribute('open', '');
  await expect(page.locator('.candidate').first()).toBeHidden();
  await page.locator('#chooser summary').click();
  await expect(page.getByRole('button', { name: /Eagle Harbor/ })).toBeVisible();
});

test('the seven blocking or partial states have their own readable page treatment', async ({ page }) => {
  const expected = new Map([
    ['invalid-input', /place name or decimal coordinates/i],
    ['place-not-found', /was not found/i],
    ['geocoder-unavailable', /place lookup is unavailable/i],
    ['coverage-unavailable', /configured official ports and validated FES2022 model points/i],
    ['tides-unavailable', /tide predictions are unavailable/i],
    ['astronomy-unavailable', /sun and moon calculations are unavailable/i],
    ['no-event', /does not rise or set/i]
  ]);
  const messages = [];
  for (const [code, message] of expected) {
    await page.goto(`${pagePath}&state=${code}`);
    const panel = page.locator('#state-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('data-code', code);
    await expect(panel).toContainText(message);
    messages.push(await panel.locator('#state-message').textContent());
  }
  expect(new Set(messages).size).toBe(7);
});

test('errors and choices receive keyboard focus and narrow pages do not clip', async ({ page }) => {
  await page.goto(`${pagePath}&state=invalid-input`);
  await expect(page.locator('#state-panel')).toBeFocused();
  await page.getByRole('button', { name: 'Edit the entry' }).click();
  await expect(page.locator('#place')).toBeFocused();
  await page.goto(`${pagePath}&state=coast-choice-required`);
  await page.locator('#chooser summary').focus();
  await expect(page.locator('#chooser summary')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('.candidate').first()).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('the page reflows without clipping from a small phone through a wide desktop', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One browser project covers the viewport matrix.');
  const windows = [
    { width: 320, height: 568, columns: 1 },
    { width: 430, height: 932, columns: 1 },
    { width: 768, height: 1024, columns: 2 },
    { width: 1024, height: 768, columns: 5 },
    { width: 1600, height: 900, columns: 5 }
  ];
  for (const window of windows) {
    await page.setViewportSize({ width: window.width, height: window.height });
    await page.goto(pagePath);
    await expect(page.locator('#result')).toBeVisible();
    const layout = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.day-card')];
      return {
        clipped: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        columns: getComputedStyle(document.querySelector('#day-cards')).gridTemplateColumns.split(' ').length,
        cardWidths: cards.map(card => card.getBoundingClientRect().width),
        cardHeights: cards.map(card => card.getBoundingClientRect().height),
        secondDayBottom: cards[1].getBoundingClientRect().bottom
      };
    });
    expect(layout.clipped, `${window.width}px viewport clips horizontally`).toBe(false);
    expect(layout.columns).toBe(window.columns);
    expect(layout.cardWidths.every(width => width > 0 && width <= window.width)).toBe(true);
    if (window.width === 430) expect(layout.secondDayBottom, 'the first two days fit in the phone viewport').toBeLessThanOrEqual(window.height);
  }
});

test('the validation page has no serious accessibility findings', async ({ page }) => {
  await page.goto(pagePath);
  await expect(page.locator('#result')).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact))).toEqual([]);
});

test('local history is visible, downloadable, clearable, and never transmitted', async ({ page }) => {
  const requests = [];
  page.on('request', (request) => requests.push(`${request.url()} ${request.postData() || ''}`));
  await page.goto(pagePath);
  await expect(page.locator('#entered-name')).toHaveText('Seattle');
  await page.locator('.debug-record summary').click();
  await expect(page.getByText(/go directly to the configured Nominatim geocoder/i)).toBeVisible();
  await expect(page.getByText(/history stays in this browser until you clear it/i)).toBeVisible();

  const marker = 'Halifax';
  await page.locator('#place').fill(marker);
  await page.getByRole('button', { name: 'Show selection' }).click();
  await expect(page.locator('#entered-name')).toHaveText(marker);
  await page.getByRole('button', { name: /Show local history \(2\)/ }).click();
  await expect(page.locator('#history-panel')).toBeFocused();
  await expect(page.locator('.history-entry')).toHaveCount(2);
  await expect(page.locator('.history-entry').first()).toContainText(marker);
  await expect(page.locator('.history-entry').first().getByText('Complete response')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download JSON' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('tide-here-history.json');
  const stream = await download.createReadStream();
  let downloaded = '';
  for await (const chunk of stream) downloaded += chunk;
  expect(JSON.parse(downloaded).at(-1).response.input.display).toBe(marker);

  const keysBeforeClear = await page.evaluate(() => Object.keys(sessionStorage));
  expect(keysBeforeClear).toContain('tide-here.history.v1');
  expect(keysBeforeClear).toContain('tide-here.station-catalogue.v2');
  expect(keysBeforeClear.some((key) => key.startsWith('tide-here.forecast.v1.'))).toBe(true);
  await page.getByRole('button', { name: 'Clear local history' }).click();
  await expect(page.getByText(/history cleared.*caches were left alone/i)).toBeVisible();
  await expect(page.getByText('No local forecast history yet.')).toBeVisible();
  const keysAfterClear = await page.evaluate(() => Object.keys(sessionStorage));
  expect(keysAfterClear).not.toContain('tide-here.history.v1');
  expect(keysAfterClear).toContain('tide-here.station-catalogue.v2');
  expect(keysAfterClear.some((key) => key.startsWith('tide-here.forecast.v1.'))).toBe(true);

  const requestCount = requests.length;
  await page.waitForTimeout(300);
  expect(requests).toHaveLength(requestCount);
  expect(requests.some((request) => request.includes(marker))).toBe(false);
});

test('a shared recorded-place URL cannot trap later manual searches in fixture data', async ({ page }) => {
  await page.route('https://nominatim.openstreetmap.org/search**', async route => {
    expect(new URL(route.request().url()).searchParams.get('q')).toBe('nice,france');
    await route.fulfill({status: 200, contentType: 'application/json', body: '[]'});
  });
  await page.goto(`${pagePath}&place=Seattle`);
  await expect(page.locator('#coast-name')).toContainText('SEATTLE');
  await page.locator('#place').fill('nice,france');
  await page.getByRole('button', {name: 'Show selection'}).click();
  await expect(page).toHaveURL(/phase-6\/index[.]html$/);
  await expect(page.locator('#place')).toHaveValue('nice,france');
  await expect(page.locator('#fixture-note')).toBeHidden();
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#state-panel')).toHaveAttribute('data-code', 'place-not-found');
});

test('recorded validation caches stay out of normal local storage', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('tide-here.station-catalogue.v2', 'legacy fixture catalogue');
    localStorage.setItem('tide-here.forecast-index.v1', '["tide-here.forecast.v1.legacy"]');
    localStorage.setItem('tide-here.forecast.v1.legacy', 'legacy fixture forecast');
    localStorage.setItem('tide-here.history.v1', '[]');
  });
  await page.goto(pagePath);
  await expect(page.locator('#fixture-note')).toBeVisible();
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));
  expect(storage.local).toEqual(['tide-here.history.v1']);
  expect(storage.session).toContain('tide-here.station-catalogue.v2');
  expect(storage.session).toContain('tide-here.forecast-index.v1');
});

test('recorded validation stays deterministic and Show here still uses the coordinate path', async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(success) {
          calls += 1;
          success({ coords: { latitude: 47.6062, longitude: -122.3321 } });
        }
      }
    });
    Object.defineProperty(window, 'locationRequestCount', { get: () => calls });
  });
  await page.goto(pagePath);
  await expect(page.locator('#fixture-note')).toBeVisible();
  await expect(page.getByText(/asks for your location on load/i)).toBeVisible();
  expect(await page.evaluate(() => window.locationRequestCount)).toBe(0);
  await page.getByRole('button', { name: 'Show here' }).click();
  await expect(page.locator('#place')).toHaveValue('47.60620, -122.33210');
  await expect(page.locator('#entered-name')).toHaveText('47.60620, -122.33210');
  expect(await page.evaluate(() => window.locationRequestCount)).toBe(1);
});

test('location denial leaves the manual selection untouched', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition(_success, error) { error({ code: 1 }); } }
    });
  });
  await page.goto(pagePath);
  await expect(page.locator('#result')).toBeVisible();
  await page.locator('#place').fill('Halifax');
  await page.getByRole('button', { name: 'Show here' }).click();
  await expect(page.locator('#place')).toHaveValue('Halifax');
  await expect(page.locator('#state-panel')).toHaveAttribute('data-code', 'location-permission-denied');
  await expect(page.locator('#state-panel')).toContainText(/allow location for this Site/i);
});

test('Brisbane uses a stored Australian test port and keeps its fixture notice inside the location dropdown', async ({ page }) => {
  await page.route('**/forecast', async (route) => {
    const request = route.request().postDataJSON();
    expect(request.provider).toBe('australia-standard-ports');
    const station = {
      provider: request.provider,
      country: 'AU',
      id: request.station.id,
      name: 'Brisbane sample',
      kind: 'reference',
      datum: 'Chart datum (fixture label)',
      referenceStationId: null,
    };
    const days = request.rows.map((row) => ({
      date: row.date,
      tides: [2, 8, 14, 20].map((hour, index) => ({
        type: index % 2 === 0 ? 'low' : 'high',
        at: new Date(Date.parse(row.startUtc) + hour * 60 * 60 * 1000).toISOString(),
        height: index % 2 === 0 ? 0.45 : 1.62,
        unit: 'm',
      })),
      sunrise: [], sunset: [], moonrise: [], moonset: [], moonPhase: null,
    }));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        input: request.context.input,
        place: request.context.place,
        coast: request.context.coast,
        station,
        timeZone: request.timeZone,
        days,
        sources: [{provider: request.provider, dataClass: 'test-fixture', official: false}],
        warnings: [{
          code: 'fixture-data',
          message: 'Synthetic Stage 3 fixture only; no Bureau or Australian Hydrographic Office predictions are included.',
        }],
      }),
    });
  });
  await page.goto(`${pagePath}&place=Brisbane`);
  await expect(page.locator('#fixture-note')).toContainText(/Australian fixture predictions still come from this Tide Here test service/i);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#coast-name')).toContainText('Brisbane');
  await expect(page.locator('#station-kind')).toContainText('Australian test port');
  await expect(page.locator('#zone-name')).toHaveText('Australia/Brisbane');
  await expect(page.locator('.day-card')).toHaveCount(5);
  await expect(page.locator('.event-group li')).toHaveCount(20);
  await expect(page.locator('#state-panel')).toBeHidden();
  await expect(page.locator('#warnings [data-code="fixture-data"]')).toHaveCount(0);
  const identity = page.locator('.identity-card');
  const fixtureNotice = page.locator('#fixture-location-notice');
  await expect(identity).not.toHaveAttribute('open', '');
  await expect(fixtureNotice).toBeHidden();
  await identity.locator('summary').click();
  await expect(fixtureNotice).toBeVisible();
  await expect(fixtureNotice).toHaveText('Australian test-port results use synthetic fixture data, not official tide predictions.');
  await expect(identity.locator('.identity-details #fixture-location-notice')).toHaveCount(1);
  await page.locator('.source-details summary').click();
  await expect(page.locator('#source-copy')).toContainText(/Australian test port synthetic fixture/i);
  await page.locator('.debug-record summary').click();
  await expect(page.getByText(/Australian tide-port requests and available FES2022 model lookups go to this Tide Here service/i)).toBeVisible();
});

test('licensed Brisbane results identify the Bureau source and need no fixture notice', async ({ page }) => {
  await page.route('**/forecast', async (route) => {
    const request = route.request().postDataJSON();
    const station = {
      provider: request.provider,
      country: 'AU',
      id: request.station.id,
      name: 'Brisbane Bar',
      kind: 'reference',
      datum: 'Lowest Astronomical Tide (LAT)',
      referenceStationId: null,
    };
    const days = request.rows.map((row) => ({
      date: row.date,
      tides: [2, 8, 14, 20].map((hour, index) => ({
        type: index % 2 === 0 ? 'low' : 'high',
        at: new Date(Date.parse(row.startUtc) + hour * 60 * 60 * 1000).toISOString(),
        height: index % 2 === 0 ? 0.45 : 1.62,
        unit: 'm',
      })),
      sunrise: [], sunset: [], moonrise: [], moonset: [], moonPhase: null,
    }));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        input: request.context.input,
        place: request.context.place,
        coast: request.context.coast,
        station,
        timeZone: request.timeZone,
        days,
        sources: [{
          provider: request.provider,
          dataClass: 'licensed-source',
          official: true,
          attribution: '© Commonwealth of Australia 2025, Bureau of Meteorology.',
          disclaimer: 'The Bureau makes no representation and gives no warranty for this modified product.',
          sourceUrl: 'https://www.bom.gov.au/ntc/IDO59001/IDO59001_2026_QLD_TP003.pdf',
        }],
        warnings: [],
      }),
    });
  });
  await page.goto(`${pagePath}&place=Brisbane`);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#coast-name')).toContainText('Brisbane Bar');
  await expect(page.locator('#station-kind')).toContainText('Bureau of Meteorology');
  await expect(page.locator('#fixture-location-notice')).toBeHidden();
  await expect(page.locator('#state-panel')).toBeHidden();
  await page.locator('.source-details summary').click();
  await expect(page.locator('#source-attribution')).toContainText(/Commonwealth of Australia.*Bureau of Meteorology/);
  await expect(page.locator('#source-disclaimer')).toContainText(/no representation and gives no warranty/i);
  await expect(page.locator('#source-link')).toHaveAttribute('href', /IDO59001_2026_QLD_TP003[.]pdf/);
});

test('a declined official coast can render an attributed approximate FES2022 result', async ({page}) => {
  const station = {
    provider: 'fes2022', country: 'IE', id: 'fes2022-galway', name: 'FES2022 near Galway',
    kind: 'model-point', latitude: 53.27, longitude: -9.05, timeZone: 'Europe/Dublin',
    datum: 'FES2022 mean sea level harmonic datum', referenceStationId: null,
  };
  await page.route('**/resolve', async route => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({
      provider: 'fes2022',
      latitude: 53.27,
      longitude: -9.05,
      displayName: '53.27000, -9.05000',
    });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({provider: 'fes2022', station, coast: {name: station.name, distanceKm: 0}}),
    });
  });
  await page.route('**/forecast', async route => {
    const request = route.request().postDataJSON();
    expect(request.provider).toBe('fes2022');
    expect(request.station).toMatchObject({latitude: 53.27, longitude: -9.05});
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        input: request.context.input,
        place: request.context.place,
        coast: request.context.coast,
        station,
        timeZone: station.timeZone,
        days: request.rows.map(row => ({
          date: row.date,
          tides: [{type: 'high', at: new Date(Date.parse(row.startUtc) + 6 * 60 * 60 * 1000).toISOString(), height: 1.2, unit: 'm'}],
          sunrise: [], sunset: [], moonrise: [], moonset: [], moonPhase: null,
        })),
        sources: [{
          provider: 'fes2022', dataClass: 'licensed-source', official: false, approximate: true,
          attribution: 'FES2022 funded by CNES and produced by LEGOS, NOVELTIS and CLS; transformed by Tide Here.',
          disclaimer: 'Interpolated and transformed model output; not for navigation.',
          sourceUrl: 'https://doi.org/10.24400/527896/A01-2024.004',
          licenceUrl: 'https://www.aviso.altimetry.fr/fileadmin/documents/data/License_Aviso.pdf',
        }],
        warnings: [{code: 'approximate-fallback', message: 'Approximate model; weather and storm surge are not included.'}],
      }),
    });
  });
  await page.goto(`${pagePath}&place=53.27,-9.05`);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#station-kind')).toContainText('FES2022 approximate model');
  await expect(page.locator('#state-panel')).toBeHidden();
  await expect(page.locator('#warnings [data-code="approximate-fallback"]')).toHaveCount(0);
  await expect(page.locator('.safety-line')).toContainText(/not for navigation or safety decisions/i);
  await page.locator('.source-details summary').click();
  await expect(page.locator('#source-attribution')).toContainText(/CNES.*LEGOS.*NOVELTIS.*CLS/);
  await expect(page.locator('#source-link')).toHaveAttribute('href', /doi[.]org\/10[.]24400/);
  await expect(page.locator('#licence-link')).toHaveAttribute('href', /License_Aviso[.]pdf/);
});

test('Cooktown text uses FES2022 before distant official alternatives without a duplicate banner', async ({page}) => {
  const station = {
    provider: 'fes2022', country: 'AU', id: 'fes2022-cooktown', name: 'FES2022 near Cooktown',
    kind: 'model-point', latitude: -15.4667, longitude: 145.2833, timeZone: 'Australia/Brisbane',
    datum: 'FES2022 mean sea level harmonic datum', referenceStationId: null,
  };
  await page.route('**/resolve', async route => {
    expect(route.request().postDataJSON()).toEqual({
      provider: 'fes2022',
      latitude: -15.4726622,
      longitude: 145.2534218,
      displayName: 'Cooktown, Queensland, Australia',
    });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({provider: 'fes2022', station, coast: {name: station.name, distanceKm: 0}}),
    });
  });
  await page.route('**/forecast', async route => {
    const request = route.request().postDataJSON();
    expect(request.provider).toBe('fes2022');
    expect(request.station).toMatchObject({id: 'fes2022-cooktown', latitude: -15.4667, longitude: 145.2833});
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        input: request.context.input,
        place: request.context.place,
        coast: request.context.coast,
        station,
        timeZone: station.timeZone,
        days: request.rows.map(row => ({
          date: row.date,
          tides: [
            {type: 'low', at: new Date(Date.parse(row.startUtc) + 2 * 60 * 60 * 1000).toISOString(), height: 0.42, unit: 'm'},
            {type: 'high', at: new Date(Date.parse(row.startUtc) + 8 * 60 * 60 * 1000).toISOString(), height: 2.26, unit: 'm'},
          ],
          sunrise: [], sunset: [], moonrise: [], moonset: [], moonPhase: null,
        })),
        sources: [{
          provider: 'fes2022', dataClass: 'licensed-source', official: false, approximate: true,
          attribution: 'FES2022 funded by CNES and produced by LEGOS, NOVELTIS and CLS; transformed by Tide Here.',
          disclaimer: 'Interpolated and transformed model output; not for navigation.',
          sourceUrl: 'https://doi.org/10.24400/527896/A01-2024.004',
          licenceUrl: 'https://www.aviso.altimetry.fr/fileadmin/documents/data/License_Aviso.pdf',
        }],
        warnings: [{code: 'approximate-fallback', message: 'Approximate model; weather and storm surge are not included.'}],
      }),
    });
  });
  await page.goto(`${pagePath}&place=cooktown,qld`);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#coast-name')).toContainText('FES2022 near Cooktown');
  await expect(page.locator('#station-kind')).toContainText('FES2022 approximate model');
  await expect(page.locator('#chooser')).toBeVisible();
  await expect(page.locator('#chooser')).not.toHaveAttribute('open', '');
  await expect(page.locator('#state-panel')).toBeHidden();
  await expect(page.locator('#warnings [data-code="approximate-fallback"]')).toHaveCount(0);
  await expect(page.locator('.safety-line')).toContainText(/not for navigation or safety decisions/i);
});

test('retrying a transient Cooktown failure makes a fresh FES2022 request', async ({page}) => {
  const station = {
    provider: 'fes2022', country: 'AU', id: 'fes2022-cooktown', name: 'FES2022 near Cooktown',
    kind: 'model-point', latitude: -15.4667, longitude: 145.2833, timeZone: 'Australia/Brisbane',
    datum: 'FES2022 mean sea level harmonic datum', referenceStationId: null,
  };
  await page.route('**/resolve', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({provider: 'fes2022', station, coast: {name: station.name, distanceKm: 0}}),
  }));
  let forecastRequests = 0;
  await page.route('**/forecast', async route => {
    forecastRequests += 1;
    if (forecastRequests === 1) return route.fulfill({status: 503, body: 'temporarily unavailable'});
    const request = route.request().postDataJSON();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        input: request.context.input,
        place: request.context.place,
        coast: request.context.coast,
        station,
        timeZone: station.timeZone,
        days: request.rows.map(row => ({
          date: row.date,
          tides: [{
            type: 'high',
            at: new Date(Date.parse(row.startUtc) + 8 * 60 * 60 * 1000).toISOString(),
            height: 2.26,
            unit: 'm',
          }],
          sunrise: [], sunset: [], moonrise: [], moonset: [], moonPhase: null,
        })),
        sources: [{
          provider: 'fes2022', dataClass: 'licensed-source', official: false, approximate: true,
          attribution: 'FES2022 funded by CNES and produced by LEGOS, NOVELTIS and CLS; transformed by Tide Here.',
          disclaimer: 'Interpolated and transformed model output; not for navigation.',
          sourceUrl: 'https://doi.org/10.24400/527896/A01-2024.004',
          licenceUrl: 'https://www.aviso.altimetry.fr/fileadmin/documents/data/License_Aviso.pdf',
        }],
        warnings: [{code: 'approximate-fallback', message: 'Approximate model; weather and storm surge are not included.'}],
      }),
    });
  });

  await page.goto(`${pagePath}&place=cooktown,qld`);
  await expect(page.locator('#state-panel')).toHaveAttribute('data-code', 'tides-unavailable');
  await page.getByRole('button', {name: 'Retry tide predictions'}).click();
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#state-panel')).toBeHidden();
  await expect(page.locator('#coast-name')).toContainText('FES2022 near Cooktown');
  expect(forecastRequests).toBe(2);
});


async function normalSeattle(page) {
  await page.clock.install({ time: new Date('2026-08-20T13:00:00Z') });
  await page.addInitScript(() => {
    localStorage.setItem('tide-here.station-catalogue.v2', JSON.stringify({ savedAt: Date.now(), stations: [{
      provider: 'noaa', country: 'US', id: '9447130', name: 'Seattle', latitude: 47.6062, longitude: -122.3321,
      timeZone: 'America/Los_Angeles', datum: 'MLLW', kind: 'reference', active: true
    }] }));
    window.locationRequests = [];
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
      getCurrentPosition(success, error) { window.locationRequests.push({ success, error }); }
    } });
  });
  await page.route('**/stations?provider=*', route => route.fulfill({ json: { stations: [] } }));
  await page.route('https://nominatim.openstreetmap.org/**', route => {
    const place = { display_name: 'Seattle, Washington', lat: '47.6062', lon: '-122.3321' };
    return route.fulfill({ json: route.request().url().includes('/search') ? [place] : place });
  });
  const predictions = JSON.parse(await readFile(new URL('../../phase-0/fixtures/noaa-seattle-hilo.json', import.meta.url), 'utf8'));
  await page.route('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter**', route => route.fulfill({ json: predictions }));
}

test('normal startup skips fixture downloads and overlaps station loading with location permission', async ({ page }) => {
  await normalSeattle(page);
  const fixtureRequests = [];
  let stationRequests = 0;
  page.on('request', request => {
    if (/\.fixture\.(?:json|geojson)|phase-0\/fixtures\/|phase-6\/data\/australia-stations\.json/.test(request.url())) {
      fixtureRequests.push(request.url());
    }
    if (request.url().includes('/stations?provider=')) stationRequests += 1;
  });
  await page.goto(pagePath.split('?')[0]);
  await expect.poll(() => page.evaluate(() => window.locationRequests.length)).toBe(1);
  await expect.poll(() => stationRequests).toBe(1);
  expect(fixtureRequests).toEqual([]);
  await expect(page.locator('#loading-text')).toHaveText('Finding your location…');
  await expect(page.locator('#result')).toBeHidden();
});

test('normal page asks for location on load and shows animated progress through forecast loading', async ({ page }) => {
  await normalSeattle(page);
  let releaseForecast;
  const waitingForecast = new Promise(resolve => { releaseForecast = resolve; });
  await page.route('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter**', async route => {
    await waitingForecast;
    await route.fallback();
  });
  await page.goto(pagePath.split('?')[0]);
  await expect.poll(() => page.evaluate(() => window.locationRequests.length)).toBe(1);
  await expect(page.locator('#loading-status')).toBeVisible();
  await expect(page.locator('#loading-text')).toHaveText('Finding your location…');
  await expect(page.locator('.loading-spinner')).toHaveCSS('animation-name', 'loading-spin');
  await page.evaluate(() => window.locationRequests[0].success({ coords: { latitude: 47.6062, longitude: -122.3321 } }));
  await expect(page.locator('#loading-text')).toHaveText('Loading tide predictions…');
  await expect(page.locator('#loading-status')).toBeVisible();
  releaseForecast();
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#loading-status')).toBeHidden();
  await expect(page.locator('#entered-name')).toHaveText('47.60620, -122.33210');
  await expect(page.locator('.tide-indicator')).toHaveAttribute('data-direction', 'up');
  await expect(page.locator('.moon-phase-icon')).toHaveCount(5);
});

test('a late automatic location cannot overwrite a manual search', async ({ page }) => {
  await normalSeattle(page);
  await page.goto(pagePath.split('?')[0]);
  await expect(page.locator('#loading-text')).toHaveText('Finding your location…');
  await page.locator('#place').fill('Seattle');
  await page.getByRole('button', { name: 'Show selection' }).click();
  await expect(page.locator('#entered-name')).toHaveText('Seattle');
  await page.evaluate(() => window.locationRequests[0].success({ coords: { latitude: -27.4698, longitude: 153.0251 } }));
  await expect(page.locator('#place')).toHaveValue('Seattle');
  await expect(page.locator('#entered-name')).toHaveText('Seattle');
  await expect(page.locator('#loading-status')).toBeHidden();
});

test('automatic location denial stops progress and leaves manual search usable', async ({ page }) => {
  await normalSeattle(page);
  await page.goto(pagePath.split('?')[0]);
  await expect.poll(() => page.evaluate(() => window.locationRequests.length)).toBe(1);
  await page.evaluate(() => window.locationRequests[0].error({ code: 1 }));
  await expect(page.locator('#state-panel')).toHaveAttribute('data-code', 'location-permission-denied');
  await expect(page.locator('#loading-status')).toBeHidden();
  await page.locator('#place').fill('Seattle');
  await page.getByRole('button', { name: 'Show selection' }).click();
  await expect(page.locator('#result')).toBeVisible();
});

test('the tide indicator and past times refresh while open without collapsing astronomy', async ({ page }) => {
  await normalSeattle(page);
  await page.goto(pagePath.split('?')[0]);
  await expect.poll(() => page.evaluate(() => window.locationRequests.length)).toBe(1);
  await page.evaluate(() => window.locationRequests[0].success({ coords: { latitude: 47.6062, longitude: -122.3321 } }));
  await expect(page.locator('#result')).toBeVisible();
  const initialFill = Number(await page.locator('.tide-indicator').getAttribute('data-fill'));
  const details = page.locator('.astronomy-details').first();
  await details.locator('summary').click();
  await page.clock.fastForward(60_000);
  await expect.poll(async () => Number(await page.locator('.tide-indicator').getAttribute('data-fill'))).toBeGreaterThan(initialFill);
  await expect(details).toHaveAttribute('open', '');
  await expect(details.locator('summary')).toBeFocused();
  const pastCount = await page.locator('.day-card').first().locator('.past').count();
  await page.clock.fastForward(8 * 60 * 60 * 1000);
  await expect.poll(() => page.locator('.day-card').first().locator('.past').count()).toBeGreaterThan(pastCount);
});


test('a pending normal search runs without an automatic location request', async ({ page }) => {
  await normalSeattle(page);
  await page.addInitScript(() => sessionStorage.setItem('tide-here.pending-normal-place.v1', 'Seattle'));
  await page.goto(pagePath.split('?')[0]);
  await expect(page.locator('#entered-name')).toHaveText('Seattle');
  expect(await page.evaluate(() => window.locationRequests.length)).toBe(0);
  await expect(page.locator('#loading-status')).toBeHidden();
});

test('coast midnight refreshes all five dates without moving the selected coast', async ({ page }) => {
  await normalSeattle(page);
  await page.goto(pagePath.split('?')[0]);
  await expect.poll(() => page.evaluate(() => window.locationRequests.length)).toBe(1);
  await page.evaluate(() => window.locationRequests[0].success({ coords: { latitude: 47.6062, longitude: -122.3321 } }));
  await expect(page.locator('.day-card').first()).toHaveAttribute('data-date', '2026-08-20');
  await page.clock.fastForward(19 * 60 * 60 * 1000);
  await expect(page.locator('.day-card').first()).toHaveAttribute('data-date', '2026-08-21');
  await expect(page.locator('.day-card').last()).toHaveAttribute('data-date', '2026-08-25');
  await expect(page.locator('#coast-name')).toHaveText('Seattle');
  expect(await page.evaluate(() => window.locationRequests.length)).toBe(1);
});


test('manual selection during startup is queued and never submits a native navigation', async ({ page }) => {
  let releaseConfiguration;
  const waiting = new Promise(resolve => { releaseConfiguration = resolve; });
  await page.route('**/phase-2/data/provider-config.json', async route => {
    await waiting;
    await route.continue();
  });
  await page.goto(pagePath);
  await expect(page.locator('#loading-status')).toBeVisible();
  await page.locator('#place').fill('Halifax');
  await page.getByRole('button', { name: 'Show selection' }).click();
  await expect(page.locator('#loading-text')).toHaveText('Starting your search…');
  await expect(page).toHaveURL(/fixture=1$/);
  releaseConfiguration();
  await expect(page.locator('#entered-name')).toHaveText('Halifax');
  await expect(page.locator('#fixture-note')).toBeVisible();
  await expect(page.locator('#loading-status')).toBeHidden();
});


test('typing a manual place cancels pending location before submission', async ({ page }) => {
  await normalSeattle(page);
  await page.goto(pagePath.split('?')[0]);
  await expect.poll(() => page.evaluate(() => window.locationRequests.length)).toBe(1);
  await page.locator('#place').fill('Halifax');
  await expect(page.locator('#loading-status')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Show here' })).toBeEnabled();
  await page.evaluate(() => window.locationRequests[0].success({ coords: { latitude: 47.6062, longitude: -122.3321 } }));
  await expect(page.locator('#place')).toHaveValue('Halifax');
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#state-panel')).toBeHidden();
});

// Phase 15: particularly high and low tides.
const YEAR_FIXTURE = /phase-15\/fixtures\/noaa-9447130-2026-hilo\.fixture\.json/;

async function springTideWeek(page, heights = ['3.800', '-0.900', '3.600', '2.300', '3.400', '-0.300', '3.050']) {
  await page.route('**/phase-0/fixtures/noaa-seattle-hilo.json', async (route) => {
    const original = await (await route.fetch()).json();
    await route.fulfill({json: {...original, predictions: original.predictions.map((row, index) => ({...row, v: heights[index] ?? row.v}))}});
  });
}

async function expectMatchingArrowBar(frame, markedHeight, edge) {
  const { color, width } = await markedHeight.evaluate(button => {
    const style = getComputedStyle(button);
    return { color: style.textDecorationColor, width: style.textDecorationThickness };
  });
  const offset = edge === 'top' ? `-${width}` : width;
  expect(await frame.evaluate(svg => getComputedStyle(svg).boxShadow)).toContain(`${color} 0px ${offset} 0px 0px`);
}

function heightPositions(page) {
  return page.locator('.height').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [Math.round(box.top + scrollY), Math.round(box.height)];
  }));
}

test('a neap week shows no marks and the source details say how heights are ranked', async ({ page }) => {
  await page.goto(pagePath);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#extremity-source')).toContainText(/ranked against the 705 high and 705 low tides predicted by the same source for 2026/);
  await expect(page.locator('.height.extreme')).toHaveCount(0);
  await expect(page.locator('#extremity-legend')).toBeHidden();
});

test('particularly high and low tides are underlined after the forecast without moving it', async ({ page }) => {
  await springTideWeek(page);
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const yearRequests = [];
  await page.route(YEAR_FIXTURE, async (route) => {
    yearRequests.push(route.request().url());
    await held;
    await route.continue();
  });
  await page.goto(pagePath);
  await expect(page.locator('.day-card')).toHaveCount(5);
  await expect.poll(() => yearRequests.length).toBe(1);
  await expect(page.locator('.height.extreme')).toHaveCount(0);
  const before = await heightPositions(page);
  const indicator = page.locator('.tide-indicator');
  const frame = indicator.locator('svg');
  const arrow = indicator.locator('.tide-arrow-outline');
  await expect(arrow).toBeVisible();
  await expect(indicator).toHaveAttribute('aria-label', /Arrow centered/);
  await expect(frame).toHaveCSS('--high-bar-width', '');
  await expect(frame).toHaveCSS('--low-bar-width', '');
  const frameBefore = await frame.boundingBox();
  const arrowBefore = await arrow.boundingBox();
  expect(arrowBefore.y + arrowBefore.height / 2).toBeCloseTo(frameBefore.y + frameBefore.height / 2, 1);
  release();
  await expect(page.locator('.height.extreme')).toHaveCount(3);
  await expect(indicator).toHaveAttribute('aria-label', /top edge marks the highest 10% of high tides.*bottom edge marks the lowest 10% of low tides/);
  expect(await frame.boundingBox()).toEqual(frameBefore);
  const arrowAfter = await arrow.boundingBox();
  expect(arrowAfter.width).toBe(arrowBefore.width);
  expect(arrowAfter.height).not.toBe(arrowBefore.height);
  expect(arrowAfter.y).not.toBe(arrowBefore.y);
  // Today's high of 3.60 m falls just below Seattle's upper cutoff (3.649 m).
  // The low of -0.90 m passes the lower cutoff (-0.493 m) and meets the frame.
  const endpoints = await arrow.evaluate(path => {
    const {y, height} = path.getBBox();
    return {top: y, bottom: y + height};
  });
  expect(endpoints.top).toBeCloseTo(1 + 78 * (3.649 - 3.60) / (3.649 + 0.493), 4);
  expect(endpoints.bottom).toBeCloseTo(79, 4);
  expect(await heightPositions(page)).toEqual(before);
  const exceptional = page.locator('.height.extreme[data-level="exceptional"]');
  await expect(exceptional).toHaveCount(1);
  await expect(exceptional).toHaveText('-0.90 m, -3.0ft');
  await expectMatchingArrowBar(frame, page.locator('.day-card.current .height.extreme[data-kind="high"]'), 'top');
  await expectMatchingArrowBar(frame, exceptional, 'bottom');
  await expect(exceptional).toHaveCSS('font-weight', '800');
  await expect(page.locator('.height.extreme[data-level="notable"]').first()).toHaveCSS('font-weight', '400');
  await expect(page.locator('#extremity-legend')).toBeVisible();
  await expect(page.locator('#extremity-legend')).toContainText('Highest 5% of high tides');

  await exceptional.click();
  const box = page.locator('.extreme-explain:not([hidden])');
  await expect(box).toHaveCount(1);
  await expect(box).toContainText("Among the lowest 4% of 2026's low tides here");
  await expect(exceptional).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await expect(exceptional).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.extreme-explain:not([hidden])')).toHaveCount(1);
  await page.locator('.safety-line').click();
  await expect(page.locator('.extreme-explain:not([hidden])')).toHaveCount(0);

  // A cached record marks the first render and needs no second year request.
  await page.reload();
  await expect(page.locator('.height.extreme')).toHaveCount(3);
  await expect(indicator).toHaveAttribute('aria-label', /top edge marks the highest 10% of high tides.*bottom edge marks the lowest 10% of low tides/);
  expect(yearRequests).toHaveLength(1);
});

test("the arrow uses today's strongest high and ignores a low on a later day", async ({ page }) => {
  await springTideWeek(page, ['3.000', '0.291', '4.100', '2.300', '3.600', '-0.900', '3.050']);
  await page.goto(pagePath);
  const today = page.locator('.day-card.current');
  const frame = today.locator('.tide-indicator svg');
  await expect(today.locator('.height.extreme[data-kind="high"]')).toHaveCount(2);
  await expect(page.locator('.height.extreme[data-kind="low"]')).toHaveCount(1);
  await expectMatchingArrowBar(frame, today.locator('.height.extreme[data-level="exceptional"]'), 'top');
  await expect(frame).toHaveCSS('--low-bar-width', '');
});

test('a failed year request leaves the forecast unmarked and says so', async ({ page }) => {
  await springTideWeek(page);
  await page.route(YEAR_FIXTURE, (route) => route.fulfill({status: 503, body: 'unavailable'}));
  await page.goto(pagePath);
  await expect(page.locator('#extremity-source')).toContainText(/marks are unavailable for this station/);
  await expect(page.locator('.height.extreme')).toHaveCount(0);
  await expect(page.locator('.day-card').first().locator('.event-group li')).toHaveCount(4);
  await expect(page.locator('.tide-indicator')).toHaveAttribute('aria-label', /Arrow centered/);
});
