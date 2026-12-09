import assert from 'node:assert/strict';
import {test} from 'node:test';

import {fiveLocalDays, localDateForInstant, localMidnightUtc} from '../../phase-1/src/day-model.mjs';
import {MemoryObjectStore} from '../../phase-9/src/object-store.mjs';
import {forecastViewModel} from '../../phase-6/src/page-view.mjs';
import {createStageFiveApp} from '../../phase-13/src/stage-five.mjs';
import {initializeStageFour} from '../../phase-12/src/stage-four.mjs';
import {extremityTarget} from '../../phase-15/src/extremity-cache.mjs';
import {loadAustraliaPreparedOfficial} from '../fixtures/australia-prepared-official.mjs';

const provider = 'australia-standard-ports';
const base = await loadAustraliaPreparedOfficial();
// Synthetic second archive: deliberately not published or marked as official.
// Shift the baseline series by a UTC year; the test only forecasts late
// December and early January when the selected ports keep the same offset.
const shifted = {
  ...base,
  dataset: {
    ...base.dataset, year: 2027, version: '2027-test-fixture', coverageStart: '2027-01-01',
    coverageEnd: '2027-12-31', dataClass: 'test-fixture', isOfficial: false,
  },
  events: base.events.map(event => ({
    ...event, at: new Date(Date.parse(event.at) + 365 * 86_400_000).toISOString(),
  })),
};

async function request(app, path, data) {
  return app.fetch(new Request(`http://localhost${path}`, data === undefined ? undefined : {
    method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(data),
  }));
}

test('gateway uses both station-local years and the first card controls the scale', async () => {
  const store = new MemoryObjectStore();
  const app = createStageFiveApp({storeFactory: () => store, logger: {info() {}}});
  const options = {annualReleases: [async () => shifted]};
  await initializeStageFour(store, options);
  const again = await initializeStageFour(store, options);
  assert.deepEqual(again.registry.created, []);
  assert.deepEqual(again.registry.updated, []);

  const health = await (await request(app, '/health')).json();
  assert.equal(health.providers.find(item => item.id === provider).annualDatasets['2027'].version, '2027-test-fixture-ports-r2');

  for (const id of ['au-qld-brisbane-bar', 'au-nsw-sydney']) {
    const station = base.stations.find(port => port.id === id);
    const {timeZone} = station;
    for (const [start, versions] of [
      ['2026-12-27', ['2026-bom-v2']],
      ['2026-12-28', ['2026-bom-v2', '2027-test-fixture']],
      ['2027-01-01', ['2027-test-fixture']],
    ]) {
      const rows = fiveLocalDays(localMidnightUtc(start, timeZone), timeZone);
      const response = await request(app, '/forecast', {provider, station, timeZone, rows,
        context: {input: {display: station.name}, place: {name: station.name}, coast: {name: station.name}},
      });
      assert.equal(response.status, 200, `${id} ${start}`);
      const forecast = await response.json();
      assert.deepEqual(forecast.days.map(day => day.date), rows.map(row => row.date));
      assert.deepEqual(forecast.sources.map(source => source.datasetVersion), versions);
      assert.equal(forecast.sources[0].official, start.startsWith('2026'));
      for (const day of forecast.days) {
        const archive = day.date.startsWith('2027') ? shifted : base;
        const expected = archive.events.filter(event => event.stationId === id
          && event.at >= rows.find(row => row.date === day.date).startUtc
          && event.at < rows.find(row => row.date === day.date).endUtc);
        assert.ok(expected.length > 0, day.date);
        assert.deepEqual(day.tides.map(tide => [tide.at, tide.height]), expected.map(tide => [tide.at, tide.height]));
      }
      const target = extremityTarget(forecast);
      assert.equal(target.year, Number(start.slice(0, 4)));
      const record = await (await request(app, '/extremity', {provider, station, year: target.year})).json();
      assert.equal(record.year, target.year);
      const model = forecastViewModel(forecast, new Date(Date.parse(rows[0].startUtc) + 12 * 3_600_000), {extremity: record});
      assert.match(model.days[0].tideProgress.range.description, new RegExp(`^For ${target.year},`));
      const portEvents = (target.year === 2027 ? shifted : base).events.filter(event => event.stationId === id
        && localDateForInstant(event.at, timeZone).startsWith(String(target.year)));
      assert.equal(record.highCount, portEvents.filter(event => event.type === 'high').length);
      assert.equal(record.lowCount, portEvents.filter(event => event.type === 'low').length);
      if (start === '2027-01-01') {
        assert.ok(forecast.days[0].tides.some(tide => tide.at.startsWith('2026-12-31')));
        assert.ok(forecast.previousTide.at < rows[0].startUtc);
        const last2026 = base.events.filter(event => event.stationId === id).at(-1);
        assert.equal(forecast.previousTide.at, last2026.at);
        assert.equal(forecast.days[0].tides[0].offsetMinutes, id.includes('sydney') ? 660 : 600);
      }
    }
  }
});

test('without the next archive, refuse the mixed official request explicitly', async () => {
  const store = new MemoryObjectStore();
  await initializeStageFour(store);
  const app = createStageFiveApp({storeFactory: () => store, logger: {info() {}}});
  const station = base.stations.find(port => port.id === 'au-qld-brisbane-bar');
  const {timeZone} = station;
  const response = await request(app, '/forecast', {provider, station, timeZone,
    rows: fiveLocalDays(localMidnightUtc('2026-12-28', timeZone), timeZone),
    context: {input: {display: station.name}, place: {name: station.name}, coast: {name: station.name}},
  });
  assert.equal(response.status, 422);
  assert.equal((await response.json()).code, 'dataset-year-unavailable');
});
