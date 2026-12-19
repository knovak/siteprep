import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserRss, monitorMemory } from './process-memory.mjs';

test('sum one browser tree, excluding the driver, ps and other sessions', () => {
  const table = `
    10  1 10 500
    11 10 10 100
    21 20 20  30
    20 10 20  40
    22 21 22  50
    30  1 30 600
    23 20 20  60`;
  assert.deepEqual(browserRss(table, 10), {processes: 4, rssKiB: 180});
  assert.throws(() => browserRss(table, 99), /found 0/);
  assert.throws(() => browserRss(table + '\n40 10 40 100', 10), /found 2/);
  assert.throws(() => browserRss('20 10 20 ?', 10), /Invalid browser RSS/);
});

test('retain concurrent high-water sample separately from the release reading', async () => {
  const readings = [100, 350, 200];
  const monitor = monitorMemory(async () => ({processes: 2, rssKiB: readings.shift()}));
  try {
    for (const label of ['before', 'busy', 'released']) await monitor.mark(label);
  } finally {
    await monitor.stop();
  }
  assert.equal(monitor.report.peak.rssKiB, 350);
  assert.equal(monitor.report.peak.checkpoint, 'busy');
  assert.equal(monitor.report.samples.at(-1).rssKiB, 200);
});

test('missing process data cannot count as a successful observation', async () => {
  const monitor = monitorMemory(async () => { throw Error('unavailable'); });
  try {
    await assert.rejects(monitor.mark('before'), /unavailable/);
    assert.equal(monitor.report.peak, null);
    assert.equal(monitor.report.error, 'unavailable');
  } finally {
    await monitor.stop();
  }
});
