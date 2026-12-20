import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const intervalMs = 250;

// Playwright starts one detached browser at a time. The ps subprocess
// inherits Node's group, so it cannot be mistaken for the browser.
export function browserRss(table, parent) {
  const rows = table.trim().split('\n').map(line => line.trim().split(/\s+/).map(Number));
  const roots = rows.filter(([pid, ppid, group]) => ppid === parent && pid === group);
  if (roots.length !== 1) throw Error(`Expected one browser process tree, found ${roots.length}`);
  const queue = [roots[0]];
  let rssKiB = 0;
  for (const [pid, , , rss] of queue) {
    rssKiB += rss;
    queue.push(...rows.filter(([, ppid]) => ppid === pid));
  }
  if (!Number.isSafeInteger(rssKiB) || rssKiB <= 0) throw Error('Invalid browser RSS');
  return { processes: queue.length, rssKiB };
}

async function readMemory() {
  const {stdout} = await run('ps', ['-e', '-o', 'pid=,ppid=,pgid=,rss='], {timeout: 5000});
  return browserRss(stdout, process.pid);
}

export function monitorMemory(read = readMemory) {
  const report = { intervalMs, samples: [], peak: null };
  const start = performance.now();
  let pending;
  async function sample(checkpoint) {
    try {
      const entry = { checkpoint, elapsedMs: Math.round(performance.now() - start), ...await read() };
      report.samples.push(entry);
      if (!report.peak || entry.rssKiB > report.peak.rssKiB) report.peak = entry;
    } catch (error) {
      report.error = error.message;
    }
  }
  // Never overlap two process listings or leave an active timer on failure.
  const timer = setInterval(() => {
    if (!pending && !report.error) pending = sample().finally(() => { pending = null; });
  }, intervalMs);
  return {
    report,
    async mark(checkpoint) {
      if (pending) await pending;
      pending = sample(checkpoint).finally(() => { pending = null; });
      await pending;
      if (report.error) throw Error(report.error);
    },
    async stop() {
      clearInterval(timer);
      await pending;
    },
  };
}

// Installed by Playwright before the batch page loads. Keep only URL strings,
// media types and sizes so the observer itself cannot keep a Blob alive.
export function trackOutputUrls(scope = globalThis) {
  const live = new Map();
  const create = scope.URL.createObjectURL.bind(scope.URL);
  const revoke = scope.URL.revokeObjectURL.bind(scope.URL);
  scope.URL.createObjectURL = blob => {
    const url = create(blob);
    if (blob.type === 'image/jpeg' || blob.type === 'application/zip') {
      live.set(url, { type: blob.type, size: blob.size });
    }
    return url;
  };
  scope.URL.revokeObjectURL = url => {
    revoke(url);
    live.delete(url);
  };
  scope.deliveryOutputs = () => {
    const result = { jpegs: 0, zips: 0, bytes: 0 };
    for (const { type, size } of live.values()) {
      result[type === 'image/jpeg' ? 'jpegs' : 'zips']++;
      result.bytes += size;
    }
    return result;
  };
}

// Observe only the transferred buffers in successful export replies. The test
// never keeps the result itself or forces a collection. A surviving buffer
// might merely be waiting for the browser's next garbage collection.
export function watchExportBuffers(scope = globalThis) {
  const exports = [];
  scope.Worker = class extends scope.Worker {
    constructor(...args) {
      super(...args);
      this.addEventListener('message', ({ data }) => {
        const { bytes, preview } = data.result ?? {};
        if (!bytes || !preview) return;
        exports.push({
          jpeg: new WeakRef(bytes.buffer),
          preview: new WeakRef(preview.data.buffer),
        });
      });
    }
  };
  // Mark the boundary by successful reply count. Every fixture repeats
  // identical rows, so byte totals alone cannot identify an older batch.
  scope.deliveryBuffers = (earlierCount = 0) => {
    if (!Number.isInteger(earlierCount) || earlierCount < 0 || earlierCount > exports.length)
      throw Error('Invalid previous export count');
    const earlier = { received: earlierCount, jpegBytes: 0, previewBytes: 0 };
    let jpegBytes = 0, previewBytes = 0;
    for (const [i, entry] of exports.entries()) {
      const jpeg = entry.jpeg.deref()?.byteLength ?? 0;
      const preview = entry.preview.deref()?.byteLength ?? 0;
      jpegBytes += jpeg;
      previewBytes += preview;
      if (i < earlierCount) {
        earlier.jpegBytes += jpeg;
        earlier.previewBytes += preview;
      }
    }
    return { received: exports.length, jpegBytes, previewBytes, earlier };
  };
}
