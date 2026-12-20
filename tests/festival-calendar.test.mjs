import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, filterRows, sortRows, cluster, toCsv } from '../decks/festival-calendar/assets/model.mjs';

const festival = {
  id: 'F0001', name: 'Sounds, "Music"', city: 'Mérida', country: 'Mexico', region: 'Latin America & Caribbean',
  kind: 'Fringe', timing: '29 Dec 2027 – 3 Jan', status: 'Published', days: 6,
  months: ['2027-12', '2028-01'], start: '2027-12-29', end: '2028-01-03',
  note: '', url: 'https://example.org/', checked: '2027-06-20', lat: 21, lon: -90,
  search: normalize('Sounds, "Music" Mérida Mexico Fringe'),
};
const estimated = { ...festival, id: 'F0002', months: ['2028-01'], status: 'Usual timing',
  start: '', end: '', days: null, timing: 'Jan', name: 'Winter Music', search: 'winter music' };

test('filters intersect and distinguish the repeated month across years', () => {
  const rows = [estimated, festival];
  const filter = (options = {}) => filterRows(rows, { query: '', duration: '', ...options });
  assert.deepEqual(filter({ month: '2027-01' }), []);
  assert.deepEqual(filter({ month: '2028-01', query: 'MEriDA  sounds', kind: 'both', duration: '4,6' }), [festival]);
  assert.deepEqual(filter({ country: 'Mexico', status: 'days' }), [festival]);
  assert.deepEqual(filter({ region: 'Europe' }), []);
  assert.deepEqual(filter({ duration: 'unknown' }), [estimated]);
  assert.deepEqual(filter({ selection: new Set(['F0002']), month: '2027-12' }), []);
  assert.deepEqual(filter({ selection: new Set(['F0002']) }), [estimated]);
});

test('estimates sort after precise dates, and unknown lengths always go last', () => {
  const later = { ...festival, start: '2028-01-18', days: 11 };
  const ordered = (key, asc) => sortRows([estimated, festival, later], key, asc);
  assert.deepEqual(ordered('timing', true), [festival, later, estimated]);
  assert.deepEqual(ordered('days', true), [festival, later, estimated]);
  assert.deepEqual(ordered('days', false), [later, festival, estimated]);
});

test('CSV preserves accents, commas, quotes, blank lengths and displayed order', () => {
  const csv = toCsv([estimated, festival]);
  assert.ok(csv.startsWith('\ufeff"Festival"'));
  assert.ok(csv.endsWith('\r\n'));
  const [, first, second] = csv.split('\r\n');
  assert.ok(first.includes('"Usual timing","","","","2028-01"'));
  assert.ok(second.startsWith('"Sounds, ""Music""","Mérida"'));
  assert.ok(second.includes('"2027-12, 2028-01"'));
});

test('zoom splits nearby sites, keeps shared coordinates together and loses no rows', () => {
  const nearby = { ...festival, id: 'F0003', lat: 22 };
  const group = scale => cluster([nearby, estimated, festival],
    (lat, lon) => ({ x: scale * lon, y: scale * lat }), 35);
  assert.deepEqual(group(12).map(g => g.rows.length), [3]);
  const zoomed = group(60);
  assert.deepEqual(zoomed.map(g => g.rows.length), [2, 1]);
  assert.deepEqual(zoomed.flatMap(g => g.rows.map(r => r.id)).sort(), ['F0001', 'F0002', 'F0003']);
});
