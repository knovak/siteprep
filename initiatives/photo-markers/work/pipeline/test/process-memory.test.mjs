import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserRss, monitorMemory, trackOutputUrls, watchExportBuffers } from './process-memory.mjs';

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

test('count live output URLs individually and leave auxiliary downloads alone', () => {
  const revoked = [];
  let next = 0;
  const scope = { URL: {
    createObjectURL: () => 'blob:' + ++next,
    revokeObjectURL: url => revoked.push(url),
  } };
  trackOutputUrls(scope);
  const jpeg = new Blob(['abc'], { type: 'image/jpeg' });
  const first = scope.URL.createObjectURL(jpeg);
  const second = scope.URL.createObjectURL(jpeg);
  const zip = scope.URL.createObjectURL(new Blob(['12345'], { type: 'application/zip' }));
  const report = scope.URL.createObjectURL(new Blob(['{}'], { type: 'application/json' }));
  assert.deepEqual(scope.deliveryOutputs(), { jpegs: 2, zips: 1, bytes: 11 });
  for (const url of [zip, first, first]) scope.URL.revokeObjectURL(url);
  assert.deepEqual(scope.deliveryOutputs(), { jpegs: 1, zips: 0, bytes: 3 });
  scope.URL.revokeObjectURL(second);
  assert.deepEqual(scope.deliveryOutputs(), { jpegs: 0, zips: 0, bytes: 0 });
  scope.URL.revokeObjectURL(report);
  assert.deepEqual(revoked, [zip, first, first, second, report]);
});

test('observe export buffers without counting drafts, progress or errors', () => {
  const scope = { Worker: class extends EventTarget {} };
  watchExportBuffers(scope);
  const worker = new scope.Worker();
  const send = data => worker.dispatchEvent(new MessageEvent('message', { data }));
  send({ type: 'progress' });
  send({ type: 'error' });
  send({ result: { image: { data: new Uint8ClampedArray(4) } } });
  const empty = { received: 0, jpegBytes: 0, previewBytes: 0 };
  assert.deepEqual(scope.deliveryBuffers(), { ...empty, earlier: empty });
  for (const length of [7, 8]) {
    send({ result: { bytes: new Uint8Array(length), preview: { data: new Uint8ClampedArray(4) } } });
  }
  // New weak references stay valid until the current job ends.
  const totals = { received: 2, jpegBytes: 15, previewBytes: 8 };
  assert.deepEqual(scope.deliveryBuffers(), { ...totals, earlier: empty });
  assert.deepEqual(scope.deliveryBuffers(1), {
    ...totals, earlier: { received: 1, jpegBytes: 7, previewBytes: 4 },
  });
  assert.deepEqual(scope.deliveryBuffers(2), { ...totals, earlier: totals });
  for (const boundary of [-1, 0.5, 3]) {
    assert.throws(() => scope.deliveryBuffers(boundary), /Invalid previous export count/);
  }
});

test('equal byte totals can come from different batches', () => {
  function measure(detachIndex) {
    const scope = { Worker: class extends EventTarget {} };
    watchExportBuffers(scope);
    const worker = new scope.Worker();
    const replies = [0, 1].map(() => ({
      bytes: new Uint8Array(12),
      preview: { data: new Uint8ClampedArray(8) },
    }));
    for (const result of replies) worker.dispatchEvent(new MessageEvent('message', { data: { result } }));
    // Detach one pair deterministically, independent of garbage collection.
    const { bytes, preview } = replies[detachIndex];
    structuredClone(null, { transfer: [bytes.buffer, preview.data.buffer] });
    return scope.deliveryBuffers(1);
  }
  const total = { received: 2, jpegBytes: 12, previewBytes: 8 };
  assert.deepEqual(measure(0), { ...total, earlier: { received: 1, jpegBytes: 0, previewBytes: 0 } });
  assert.deepEqual(measure(1), { ...total, earlier: { received: 1, jpegBytes: 12, previewBytes: 8 } });
});
