// Browser-side fixture for serve-acceptance.sh. Use only the local rehearsal.
// The app, database, random organizer sessions and exports are disposable.
const frame = document.querySelector('iframe'),
  out = document.getElementById('report');
const log = (...args) => {
  out.textContent += args.join(' ') + '\n';
};
let step = '',
  num = 0,
  errors = 0;
// Optional progress uses local status GETs with only the fixed step names.
// No page data, account values or URLs from the app are reported.
const params = new URLSearchParams(location.search);
function progress(label) {
  step = label;
  document.title = 'Flings · ' + label;
  document.getElementById('phase').textContent = label;
  if (params.has('progress') && location.origin === 'http://localhost:5191')
    void fetch('/api/flings/native/status?step=' + encodeURIComponent(label), {
      cache: 'no-store',
      credentials: 'omit',
    }).catch(() => {});
}
const doc = () => frame.contentDocument,
  win = () => frame.contentWindow;
const all = (sel) => [...doc().querySelectorAll(sel)];
const find = (sel, t) => all(sel).find((x) => x.textContent.trim() === t);
const clickable = (x) =>
  x &&
  !x.disabled &&
  x.getAttribute('aria-disabled') !== 'true' &&
  !!x.getClientRects().length;
const btn = (t) => find('button', t);
const check = (cond, t) => {
  if (!cond) throw Error(t);
  num++;
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (t) => doc().body.innerText.includes(t);
async function wait(query, label) {
  progress(label);
  const start = performance.now();
  while (performance.now() - start < 30000) {
    let result;
    try {
      result = query();
    } catch {
      /* A frame can be between documents during navigation. */
    }
    if (result) return result;
    await pause(90);
  }
  throw Error('timeout for ' + label);
}
async function go(path) {
  progress('load ' + path);
  const onload = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Error('local load timeout')), 30000);
    frame.onload = () => {
      clearTimeout(t);
      frame.onload = null;
      resolve();
    };
  });
  frame.src = path;
  await onload;
}
async function click(name, kind = 'button') {
  await wait(() => clickable(find(kind, name)), name);
  find(kind, name).click();
  await pause(100);
}
async function layout(name, scan = false) {
  progress(name + ' font check, ' + document.visibilityState);
  let timeout;
  try {
    await Promise.race([
      doc().fonts.ready,
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(Error('Fonts still loading after 2 seconds')),
          2000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
  progress(name + ' layout, ' + document.visibilityState);
  await pause(250);
  const root = doc().documentElement;
  const width = win().innerWidth;
  if (root.scrollWidth > width) {
    errors++;
    log('WIDTH FAIL', name, root.scrollWidth, width);
  } else num++;
  if (!scan) return;
  progress(name + ' accessibility');
  if (!win().axe) {
    await new Promise((resolve, reject) => {
      const a = doc().createElement('script');
      a.src = '/axe.min.js';
      a.onload = resolve;
      a.onerror = () => reject(Error('local axe'));
      doc().head.appendChild(a);
    });
  }
  const r = await win().axe.run(doc());
  log(
    name,
    width + 'px',
    'axe ' + win().axe.version,
    'pass=' + r.passes.length,
    'incomplete=' +
      r.incomplete.map((t) => t.id).join(',') +
      ' (' +
      r.incomplete.length +
      ')',
    'violations=' + r.violations.length,
  );
  for (const v of r.violations) {
    errors++;
    log(
      v.id,
      v.impact,
      v.nodes.length,
      v.nodes
        .slice(0, 2)
        .map((n) => n.target.join(' '))
        .join(', '),
      v.nodes[0].failureSummary.slice(0, 200),
    );
  }
}
async function select(sel, value) {
  const field = await wait(() => doc().querySelector(sel), sel);
  field.value = value;
  field.dispatchEvent(new (win().Event)('change', { bubbles: true }));
  await pause(120);
}
async function role(name, ids) {
  await click(name);
  await wait(() => {
    const found = all('.gatherings article h2 a')
      .map((x) => x.getAttribute('href').split('/').pop())
      .filter((id) => ['outing', 'wedding', 'concerts'].includes(id));
    return found.length === ids.length && ids.every((id) => found.includes(id));
  }, 'assigned ' + name);
  num++;
}
async function upload(raw) {
  const input = await wait(
    () => doc().querySelector('[type=file]'),
    'file input',
  );
  const transfer = new (win().DataTransfer)();
  transfer.items.add(
    new (win().File)([raw], 'fictional.json', { type: 'application/json' }),
  );
  input.files = transfer.files;
  input.dispatchEvent(new (win().Event)('change', { bubbles: true }));
  await pause(100);
  await click('Check backup file');
}
async function run(width) {
  const title =
    'Local fictional rehearsal ' +
    width +
    ' ' +
    crypto.randomUUID().slice(0, 6);
  frame.width = width;
  frame.height = width === 390 ? 844 : 900;
  log('Starting', width);
  await go('/organizer');
  await wait(() => btn('Casey'), 'organizer mode');
  await role('Casey', ['outing', 'wedding']);
  await role('Rowan', ['wedding']);
  await role('Sam', ['concerts']);
  await role('Casey', ['outing', 'wedding']);
  log('Assignments OK');
  await click('A movie, then dinner', 'a');
  await wait(() => btn('Manage participation'), 'activity');
  await click('Manage participation');
  await wait(() => text('Limit participation'), 'limit');
  await layout('Organizer', true);
  await click('Cancel participation edit');
  await wait(() => btn('Manage participation'), 'cancel');
  await upload('{bad');
  await wait(() => text('not valid UTF-8 JSON'), 'invalid backup');
  const example = await (await fetch('/recovery/example-v1.json')).json();
  example.records.flings[0].title = title;
  example.records.events[0].title = 'Edited dinner check';
  await upload(JSON.stringify(example));
  await wait(() => text('File checks passed.'), 'backup accepted');
  await click('Load organizer choices');
  const first = '[aria-label="Account for historical organizer 1"]';
  await select(first, 'history');
  check(!clickable(btn('Review restore preview')), 'second mapping required');
  await select('[aria-label="Account for historical organizer 2"]', 'history');
  const restore = 'Confirm and create restored gathering';
  await click('Review restore preview');
  const consent = await wait(
    () => doc().querySelector('#restore-gathering-confirm'),
    'review',
  );
  check(!clickable(btn(restore)), 'missing consent');
  consent.click();
  await wait(() => clickable(btn(restore)), 'consent accepted');
  await select(first, 'account:a');
  check(!btn(restore), 'old consent invalidated');
  await click('Review restore preview');
  const consent2 = await wait(
    () => doc().querySelector('#restore-gathering-confirm'),
    'review again',
  );
  check(!clickable(btn(restore)), 'new consent required');
  await layout('Restore review', true);
  consent2.click();
  await click(restore);
  await wait(() => text('No member links were created'), 'restored');
  await click('Open restored gathering', 'a');
  await wait(
    () => find('h1', title) && btn('Delete this gathering…'),
    'opened new copy',
  );
  check(text('Edited dinner check'), 'restored edit');
  const ready = 'Prepare JSON export';
  check(!clickable(btn(ready)), 'export consent');
  const exportConsent = doc().querySelector(
    '[aria-label="Export gathering records"] [role=checkbox]',
  );
  check(exportConsent, 'export field');
  exportConsent.click();
  await click(ready);
  const link = await wait(
    () => find('a', 'Save JSON file'),
    'JSON file prepared',
  );
  const result = await (await win().fetch(link.href)).json();
  check(
    result.records.flings[0].title === title && result.fling_id !== 'outing',
    'distinct copy',
  );
  check(
    result.records.events.some((e) => e.title === 'Edited dinner check'),
    'edit saved',
  );
  check(
    result.records.assignments.length === 1 &&
      result.records.assignments[0].organizer === 'a',
    'one importer',
  );
  check(
    Object.keys(result.counts).length === 22 &&
      !/#code=|#preview=|ciphertext|"sessions"/.test(JSON.stringify(result)),
    '22 collections, no credentials',
  );
  await layout('Restored gathering');
  log('Restore, consent and 22-collection export OK');
  check(find('h1', title), 'matching local copy');
  await click('Delete this gathering…');
  const del = await wait(
    () => doc().getElementById('delete-gathering-title'),
    'delete dialog',
  );
  const set = (v) => {
    Object.getOwnPropertyDescriptor(
      win().HTMLInputElement.prototype,
      'value',
    ).set.call(del, v);
    del.dispatchEvent(new (win().Event)('input', { bubbles: true }));
  };
  set('Wrong title');
  doc().getElementById('delete-gathering-confirm').click();
  await pause(120);
  check(
    !clickable(btn('Permanently delete gathering')),
    'wrong title rejected',
  );
  set(title);
  await click('Permanently delete gathering');
  await wait(
    () => find('a', 'A movie, then dinner'),
    'workspace after deletion',
  );
  check(!text(title), 'removed local copy');
  await go('/');
  await click('Open member page');
  await wait(() => text('Welcome, Alex Morgan.'), 'accepted member');
  check(
    !win().location.hash && text('Use the side entrance.'),
    'accepted member details',
  );
  await layout('Member', true);
  await go('/f/outing/member');
  await wait(() => text('Welcome, Alex Morgan.'), 'member reload');
  check(!btn('Manage participation'), 'member isolation');
  log(width, 'completed, checks=' + num);
}
// Interrupt just one local read in the test frame, then let the retry reach D1.
async function interruptedRead(target, failure, retry, present, privateText) {
  const w = win(),
    original = w.fetch.bind(w);
  let hits = 0;
  w.fetch = async function (url, options) {
    if (url === target && !hits && (options?.method ?? 'GET') === 'GET') {
      hits++;
      if (failure === 'network')
        throw new w.TypeError('Local connection interrupted');
      if (failure === 'malformed') return new Response('Interrupted data');
      if (failure === 'shape') return new Response('{}');
      return new Response(
        JSON.stringify({ error: 'Local service unavailable' }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }
    return original(url, options);
  };
  try {
    w.dispatchEvent(new w.Event('focus'));
    await wait(
      () =>
        hits === 1 &&
        clickable(btn(retry)) &&
        doc().querySelector('[role=alert]'),
      retry + ' ' + failure,
    );
    check(!text(privateText) && !present(), 'stale data during ' + failure);
    await layout('Retry ' + failure);
  } finally {
    w.fetch = original;
  }
  await click(retry);
  await wait(
    () =>
      present() && text(privateText) && !doc().querySelector('[role=alert]'),
    'recovered ' + failure,
  );
  check(hits === 1, 'one interruption');
}
async function retries(width) {
  frame.width = width;
  frame.height = width === 390 ? 844 : 900;
  log('Retry checks', width);
  await go('/organizer');
  await wait(() => btn('Casey'), 'organizer mode');
  await role('Casey', ['outing', 'wedding']);
  await click('A movie, then dinner', 'a');
  await wait(() => btn('Manage participation'), 'organizer loaded');
  for (const failure of ['network', 'server', 'malformed', 'shape']) {
    await interruptedRead(
      '/api/flings/native/status',
      failure,
      'Reload workspace',
      () => btn('Manage participation'),
      'A movie, then dinner',
    );
    log('Organizer recovered', failure);
  }
  await go('/');
  await click('Open member page');
  await wait(() => text('Welcome, Alex Morgan.'), 'member loaded');
  for (const failure of ['network', 'server']) {
    await interruptedRead(
      '/api/flings/outing/member/alex-outing',
      failure,
      'Reload member page',
      () => btn('Save profile'),
      'Use the side entrance.',
    );
    log('Member recovered', failure);
  }
  log(width, 'retries complete, checks=' + num);
}

(async () => {
  progress('Opening isolated test');
  check(location.origin === 'http://localhost:5191', 'loopback only');
  const s = await (await fetch('/api/flings/native/status')).json();
  check(s.rehearsal === true && s.native === false, 'fictional rehearsal only');
  log(navigator.userAgent);
  const only = params.get('width');
  const suite = params.get('mode') === 'retry' ? retries : run;
  for (const width of only === '390'
    ? [390]
    : only === '1280'
      ? [1280]
      : [1280, 390]) {
    try {
      progress('Starting ' + width);
      await suite(width);
    } catch (e) {
      errors++;
      log('FAILED', width, step, e.message.slice(0, 125));
      progress('Failed ' + width + ' at ' + step);
    }
  }
  log('FINISHED', num, 'checked,', errors, 'failures');
  progress('Finished ' + num + ' checks, ' + errors + ' failures');
})().catch((e) => log('STOP', step, e.message));
