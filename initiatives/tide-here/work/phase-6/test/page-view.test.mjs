import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

import {loadAustraliaPreparedOfficial} from '../../phase-11/fixtures/australia-prepared-official.mjs';
import { dayViewModel, forecastViewModel, formatCoastTime, formatHeight, providerLabel, statePresentation, tideProgress, moonPhaseIcon } from '../src/page-view.mjs';

const australiaPreparedOfficial = await loadAustraliaPreparedOfficial();

const day = {
  date: '2026-08-20',
  tides: [{ type: 'high', at: '2026-08-20T15:30:00.000Z', height: 2.34, unit: 'm' }],
  sunrise: ['2026-08-20T13:05:00.000Z'],
  sunset: ['2026-08-21T03:14:00.000Z'],
  moonrise: [],
  moonset: ['2026-08-20T22:02:00.000Z'],
  moonPhase: { name: 'First Quarter' },
  astronomyState: 'available'
};

test('event times always use the named coast zone', () => {
  assert.equal(formatCoastTime('2026-08-20T15:30:00.000Z', 'America/Los_Angeles'), '8:30 AM');
  assert.equal(formatCoastTime('2026-08-20T15:30:00.000Z', 'America/Halifax'), '12:30 PM');
  const model = dayViewModel(day, 'America/Los_Angeles');
  assert.equal(model.tides[0].time, '8:30 AM');
  assert.deepEqual(model.moonrise, { label: 'does not rise', code: 'no-event' });
});

test('past tide styling compares absolute instants while labels stay in the coast zone', () => {
  const model = dayViewModel({
    ...day,
    tides: [
      { type: 'low', at: '2026-08-20T14:30:00.000Z', height: 0.5, unit: 'm' },
      { type: 'high', at: '2026-08-20T15:30:00.000Z', height: 2.34, unit: 'm' }
    ]
  }, 'America/Halifax', '2026-08-20T15:00:00.000Z');
  assert.deepEqual(model.tides.map(({ time, isPast }) => ({ time, isPast })), [
    { time: '11:30 AM', isPast: true },
    { time: '12:30 PM', isPast: false }
  ]);
});

test('the page vocabulary gives every state a distinct message', () => {
  const codes = [
    'invalid-input', 'place-not-found', 'geocoder-unavailable', 'coverage-unavailable',
    'coast-choice-required', 'tides-unavailable', 'astronomy-unavailable', 'no-event',
    'fixture-data', 'approximate-fallback', 'location-permission-denied', 'location-unavailable'
  ];
  const states = codes.map(statePresentation);
  assert.equal(new Set(states.map((state) => state.message)).size, 12);
});

test('provider labels distinguish the Australian test path from official sources', () => {
  assert.equal(providerLabel('noaa'), 'NOAA');
  assert.equal(providerLabel('chs'), 'CHS');
  assert.equal(providerLabel('australia-standard-ports'), 'Australian test port');
  assert.equal(providerLabel('australia-standard-ports', {official: true}), 'Bureau of Meteorology');
  assert.equal(providerLabel('fes2022'), 'FES2022 approximate model');
});

test('the browser catalogue exactly matches the initialized Australian station artifact', async () => {
  const catalogue = JSON.parse(await readFile(new URL('../data/australia-stations.json', import.meta.url), 'utf8'));
  assert.equal(catalogue.provider, 'australia-standard-ports');
  assert.deepEqual(catalogue.stations, australiaPreparedOfficial.stations);
});

test('the forecast view keeps all three names, station, zone, and five equal-shape days', () => {
  const forecast = {
    input: { display: 'Seattle' },
    place: { name: 'Seattle, Washington, United States' },
    coast: { name: 'SEATTLE (Madison St.), Elliott Bay' },
    station: { provider: 'noaa', name: 'SEATTLE (Madison St.), Elliott Bay', kind: 'reference', datum: 'MLLW' },
    timeZone: 'America/Los_Angeles',
    days: Array.from({ length: 5 }, (_, index) => ({ ...day, date: `2026-08-${20 + index}` })),
    warnings: []
  };
  const model = forecastViewModel(forecast);
  assert.deepEqual([model.entered, model.resolved, model.coast], [
    'Seattle', 'Seattle, Washington, United States', 'SEATTLE (Madison St.), Elliott Bay'
  ]);
  assert.equal(model.days.length, 5);
  assert.equal(model.timeZone, 'America/Los_Angeles');
});

const turningTides = [
  { type: 'low', at: '2026-08-20T21:00:00Z' },
  { type: 'high', at: '2026-08-21T03:00:00Z' },
  { type: 'low', at: '2026-08-21T09:00:00Z' }
];

test('tide direction and fill follow the surrounding extrema across midnight', () => {
  const rising = tideProgress(turningTides, '2026-08-21T00:00:00Z');
  assert.equal(rising.direction, 'up');
  assert.equal(rising.fill, .5);
  const nearHigh = tideProgress(turningTides, '2026-08-21T02:00:00Z');
  assert.equal(nearHigh.fill, 5 / 6);
  const falling = tideProgress(turningTides, '2026-08-21T06:00:00Z');
  assert.equal(falling.direction, 'down');
  assert.equal(falling.fill, .5);
});

test('the arrow changes direction at an extremum and is full at high or empty at low', () => {
  assert.deepEqual([tideProgress(turningTides, turningTides[0].at).direction, tideProgress(turningTides, turningTides[0].at).fill], ['up', 0]);
  assert.deepEqual([tideProgress(turningTides, turningTides[1].at).direction, tideProgress(turningTides, turningTides[1].at).fill], ['down', 1]);
});

test('tide fill stays unknown without a preceding opposite extremum and no arrow is invented past the window', () => {
  const unknown = tideProgress(turningTides.slice(1), '2026-08-21T00:00:00Z');
  assert.equal(unknown.direction, 'up');
  assert.equal(unknown.fill, null);
  assert.match(unknown.description, /cannot be estimated/);
  assert.equal(tideProgress([{ type: 'high', at: '2026-08-20T21:00:00Z' }, turningTides[1]], '2026-08-21T00:00:00Z').fill, null);
  assert.equal(tideProgress(turningTides, '2026-08-22T00:00:00Z'), null);
});

test('the current day moon is computed at the current instant and future days keep their daily phase', () => {
  const stalePhase = { phase: .01, fraction: .001, name: 'New Moon' };
  const today = dayViewModel({ ...day, moonPhase: stalePhase }, 'America/Los_Angeles', '2026-08-20T13:00:00Z', { latitude: -27 });
  assert.equal(today.isToday, true);
  assert.notEqual(today.moonIcon.phase, stalePhase.phase);
  assert.equal(today.moonIcon.southernHemisphere, true);
  const tomorrow = dayViewModel({ ...day, date: '2026-08-21', moonPhase: stalePhase }, 'America/Los_Angeles', '2026-08-20T13:00:00Z');
  assert.equal(tomorrow.isToday, false);
  assert.equal(tomorrow.moonPhase, 'New Moon');
  assert.ok(Math.abs(tomorrow.moonIcon.phase - .01) < 1e-12);
  assert.equal(moonPhaseIcon(null), null);
  assert.equal(dayViewModel({ ...day, moonPhase: null, astronomyState: 'unavailable' }, 'UTC', '2026-08-20T13:00:00Z').moonIcon, null);
});

test('forecast progress includes the previous-day context and only attaches to the coast current day', () => {
  const forecast = {
    input: { display: 'Seattle' }, place: { name: 'Seattle', lat: 47 }, coast: { name: 'Seattle' },
    station: { provider: 'noaa', name: 'Seattle', kind: 'reference', datum: 'MLLW' },
    timeZone: 'UTC', warnings: [], previousTide: turningTides[0],
    days: [{ ...day, date: '2026-08-21', tides: turningTides.slice(1).map((event) => ({ ...event, height: 1, unit: 'm' })) }]
  };
  const current = forecastViewModel(forecast, '2026-08-21T00:00:00Z');
  assert.equal(current.days[0].tideProgress.fill, .5);
  assert.equal(forecastViewModel(forecast, '2026-08-22T00:00:00Z').days[0].tideProgress, null);
});

test('a matching extremity record marks only particularly high highs and low lows', async () => {
  const {buildExtremityRecord} = await import('../../phase-15/src/extremity.mjs');
  const {noaaYearEvents} = await import('../../phase-15/src/extremity-sources.mjs');
  const year = JSON.parse(await readFile(new URL('../../phase-15/fixtures/noaa-9447130-2026-hilo.fixture.json', import.meta.url), 'utf8'));
  const record = buildExtremityRecord({provider: 'noaa', stationId: '9447130', datum: 'MLLW', year: 2026, events: noaaYearEvents(year, 2026)});
  const marked = dayViewModel({
    ...day,
    tides: [
      { type: 'high', at: '2026-08-20T15:30:00.000Z', height: 3.86, unit: 'm' },
      { type: 'low', at: '2026-08-20T21:30:00.000Z', height: 2.6, unit: 'm' },
      { type: 'high', at: '2026-08-21T02:30:00.000Z', height: 3.6, unit: 'm' }
    ]
  }, 'America/Los_Angeles', '2026-08-20T13:00:00Z', { extremity: record });
  assert.deepEqual(marked.tides.map((tide) => tide.extremity?.level ?? null), ['exceptional', null, 'notable']);
  assert.equal(marked.tides[0].extremity.headline, 'Particularly high · 3.86 m, 12.7ft');
  assert.match(marked.tides[0].extremity.sentence, /^Among the highest 2% of 2026's high tides here/);
  assert.match(marked.tides[0].extremity.caveat, /storm surge/);
  assert.equal(dayViewModel(day, 'America/Los_Angeles', '2026-08-20T13:00:00Z').tides[0].extremity, null);
});

test('heights retain metric precision and convert the unrounded prediction to feet', () => {
  assert.equal(formatHeight(2.1, 'm'), '2.10 m, 6.9ft');
  assert.equal(formatHeight(-0.14, 'm'), '-0.14 m, -0.5ft');
  assert.equal(formatHeight(-0.001, 'm'), '-0.00 m, 0.0ft');
  assert.equal(formatHeight(0.504, 'm'), '0.50 m, 1.7ft');
  assert.equal(formatHeight(2, 'ft'), '2.00 ft');
});

test("the arrow clamps the day's outer turns to the high and low decile cutoffs in either direction", async () => {
  const {buildExtremityRecord} = await import('../../phase-15/src/extremity.mjs');
  const {noaaYearEvents} = await import('../../phase-15/src/extremity-sources.mjs');
  const year = JSON.parse(await readFile(new URL('../../phase-15/fixtures/noaa-9447130-2026-hilo.fixture.json', import.meta.url), 'utf8'));
  const record = buildExtremityRecord({provider: 'noaa', stationId: '9447130', datum: 'MLLW', year: 2026, events: noaaYearEvents(year, 2026)});
  const high = (height) => ({...day.tides[0], height});
  const low = (height) => ({...high(height), type: 'low'});
  const upper = record.high[record.probabilities.indexOf(0.9)];
  const lower = record.low[record.probabilities.indexOf(0.1)];
  const tides = [high(2), low(1), high(upper), low(0)];
  const range = (events, annual, direction = 'up') => dayViewModel({...day, tides: events}, 'UTC', '2026-08-20T13:00:00Z', {
    progress: {direction}, extremity: annual
  }).tideProgress.range;
  const rising = range(tides, record);
  assert.equal(rising.top, 0);
  assert.equal(rising.bottom, upper / (upper - lower));
  assert.deepEqual(range(tides, record, 'down'), rising);
  assert.equal(range([...tides, low(lower)], record).bottom, 1);
  const beyond = range([high(upper + 0.5), low(lower - 0.5)], record);
  assert.equal(beyond.top, 0);
  assert.equal(beyond.bottom, 1);
  assert.ok(beyond.description.includes(`Today's high is ${formatHeight(upper + 0.5, 'm')}`));
  const quarter = lower + (upper - lower) / 4;
  const interior = range([high(quarter), low(lower - 0.1)], record);
  assert.ok(Math.abs(interior.top - 0.75) < 1e-9);
  assert.equal(interior.bottom, 1);
  assert.equal(range([high(2)], record), null);
  assert.equal(range(tides, null), null);
  assert.equal(range(tides, {...record, high: record.high.map(() => lower)}), null);
  assert.equal(range(tides, {...record, year: 2025}), null);
});
