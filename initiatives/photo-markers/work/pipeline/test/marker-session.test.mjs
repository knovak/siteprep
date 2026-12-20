import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readMarker, rememberMarker, markerCSV } from '../marker-session.mjs';
import { defaults } from '../settings.mjs';
import { parseCSV, reviewRows } from '../csv.mjs';

function makeTab() {
  const entries = new Map();
  return {
    location: { href: 'https://example.org/branch/next/photo-markers/' },
    sessionStorage: {
      getItem: k => entries.get(k) ?? null,
      setItem: (k, v) => entries.set(k, v),
    },
  };
}

test('only named marker settings follow this tab and deployment directory', () => {
  const tab = makeTab();
  assert.equal(readMarker(tab), null);
  const input = { ...defaults, shape: 'star', center_color: 'blue', date: '2027-05-', file: 'ignore' };
  assert.equal(rememberMarker(input, tab), true);
  tab.location.href += 'batch.html?x=1#columns';
  const draft = readMarker(tab);
  assert.equal(draft.shape, 'star');
  assert.equal(draft.center_color, 'blue');
  assert.equal(draft.date, '2027-05-');
  assert.equal(draft.time, '');
  assert.equal(draft.file, undefined);
  tab.location.href = 'https://example.org/demos/photo-markers/index.html';
  assert.equal(readMarker(tab), null);
  assert.equal(readMarker(makeTab()), null);
});

test('a sample with quotes and a repeated hour round trips through the batch parser', () => {
  const tab = makeTab();
  rememberMarker({ ...defaults, title: 'Quito, "day one"', date: '2026-11-01', time: '01:30',
    timezone: 'America/Los_Angeles', occurrence: 'later', shape_color: 'light blue', size: 2048 }, tab);
  const draft = readMarker(tab);
  const csv = markerCSV(draft);
  const { rows } = parseCSV(csv);
  assert.deepEqual(rows.map(row => row.values), [draft]);
  const [row] = reviewRows(rows, { timezone: 'UTC', size: 500 });
  assert.equal(row.error, null);
  assert.equal(row.settings.timestamp.offset, '-08:00');
  assert.equal(row.settings.shape_color, '#a8c8e8');
  assert.equal(row.settings.size, 2048);
  assert.equal(row.settings.title, draft.title);
});

test('missing or blocked session storage never prevents editing', () => {
  const tab = makeTab();
  for (const value of ['{}', '[', '{"title":false}']) {
    tab.sessionStorage.getItem = () => value;
    assert.equal(readMarker(tab), null);
  }
  Object.defineProperty(tab, 'sessionStorage', { get() { throw Error('blocked'); } });
  assert.equal(readMarker(tab), null);
  assert.equal(rememberMarker(defaults, tab), false);
});
