// Apply the same policy to generated pages and standalone HTML copied into the
// build. Latin-1 maps bytes one-to-one, preserving the original page encoding.
import { readFileSync, writeFileSync } from 'node:fs';
import { stripStamp } from './channel_stamp.mjs';

const tag = '<meta name="robots" content="noindex, nofollow">';
const insertion = '\n  ' + tag;
const [mode, ...files] = process.argv.slice(2);

for (const file of files) {
  let page = readFileSync(file);
  if (mode === 'strip-stamped') page = stripStamp(page);
  const html = page.toString('latin1');
  const head = /<head(?:\s[^>]*)?>/i.exec(html);
  if (!head) throw new Error(`${file}: missing <head> for robots metadata`);
  const at = head.index + head[0].length;

  if (mode === 'apply') {
    if (!html.startsWith(insertion, at)) {
      writeFileSync(file, html.slice(0, at) + insertion + html.slice(at), 'latin1');
    }
  } else if (mode === 'check') {
    if (!html.startsWith(insertion, at) || html.indexOf(tag, at + insertion.length) !== -1) {
      throw new Error(`${file}: expected one robots tag immediately inside <head>`);
    }
  } else if (mode === 'strip' || mode === 'strip-stamped') {
    if (!html.startsWith(insertion, at)) throw new Error(`${file}: missing robots tag`);
    process.stdout.write(html.slice(0, at) + html.slice(at + insertion.length), 'latin1');
  } else {
    throw new Error(`unknown robots command: ${mode}`);
  }
}
