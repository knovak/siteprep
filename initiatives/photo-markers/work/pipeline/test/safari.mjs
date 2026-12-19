// Drive only the built pages. Capture the Blob URLs before any OS save dialog.
const stage = document.querySelector('p');
const frame = document.querySelector('iframe');
const get = id => frame.contentDocument.getElementById(id);
const pause = () => new Promise(resolve => setTimeout(resolve, 100));

async function waitFor(description, condition) {
  stage.textContent = description;
  const end = performance.now() + 45000;
  while (!condition()) {
    const error = frame.contentDocument.querySelector('[role="alert"]:not([hidden])');
    if (error || performance.now() >= end) {
      const status = [...frame.contentDocument.querySelectorAll('[role="status"]')];
      throw Error(description + ' — ' + (error?.textContent || status.map(n => n.textContent).join(' ')));
    }
    await pause();
  }
}

async function openPage(page, runtime) {
  frame.src = 'app/' + page;
  await waitFor('Preparing ' + page, () => get(runtime)?.textContent.startsWith('Ready'));
}

async function capture(link, name, hash = '') {
  if (link.protocol !== 'blob:') throw Error('Missing Blob for ' + name);
  const bytes = await (await frame.contentWindow.fetch(link.href)).arrayBuffer();
  const response = await fetch(name, {method:'POST', body:bytes, headers:{'X-JPEG-Hash':hash}});
  if (!response.ok) throw Error(await response.text());
}

try {
  await openPage('index.html', 'runtime');
  for (const [id, value] of Object.entries({
    title:'Star', shape:'star', date:'2026-10-22', timezone:'Australia/Brisbane'
  })) {
    get(id).value = value;
    get(id).dispatchEvent(new Event('input', {bubbles:true}));
  }
  await waitFor('Rendering draft', () => !get('draft').hidden);
  get('generate').click();
  await waitFor('Verifying single JPEG', () => get('progress').textContent.startsWith('Verified.'));
  if (get('download').download !== 'star-20261022-000000-0001.jpg') throw Error('Unexpected JPEG name');
  const hash = get('result-details').textContent.match(/SHA-256 ([a-f0-9]{64})/)[1];
  await capture(get('download'), 'single.jpg', hash);

  await openPage('batch.html', 'batch-runtime');
  get('csv-text').closest('details').open = true;
  get('csv-text').value = [
    'title,shape,date,time,timezone,size',
    'Ring,donut,2026-10-22,12:34:56,UTC,512',
    'Solid,solid,2026-10-22,,Asia/Kathmandu,512'
  ].join('\n');
  get('import-text').click();
  if (!get('review-summary').textContent.startsWith('2 valid')) throw Error('Unexpected CSV review');
  get('batch-generate').click();
  await waitFor('Generating two batch records', () => get('batch-cancel').hidden);
  const message = get('batch-progress').textContent;
  if (!message.startsWith('Finished.')) throw Error(message);

  // The ZIP button creates a detached anchor. Intercept only this frame's dispatch.
  let zip;
  frame.contentWindow.HTMLAnchorElement.prototype.click = function () { zip = this; };
  const buttons = get('part-list').querySelectorAll('button:enabled');
  [...buttons].find(b => b.textContent === 'Download ZIP').click();
  await waitFor('Checking ZIP', () => zip?.download.endsWith('-part-001.zip'));
  await capture(zip, 'batch.zip');
  stage.textContent = 'PASS — Pillow checked three JPEGs, EXIF, ZIP contents and hashes. No Files save was tested.';
} catch (error) {
  stage.textContent = 'FAIL — ' + error.message;
  await fetch('failure', {method:'POST', body:stage.textContent.slice(0, 1000)}).catch(() => {});
}
frame.remove();
