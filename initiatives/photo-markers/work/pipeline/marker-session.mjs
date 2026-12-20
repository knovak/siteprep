import { columns } from './csv.mjs';

// The two editors share a directory. A demo, its branch previews and another
// installation on the same origin must not read one another's drafts.
export function draftKey(url) {
  return 'photo-markers:one:v1:' + new URL('.', url).pathname;
}

const fields = columns.filter(name => name !== 'filename');

export function readMarker(tab = window) {
  try {
    const draft = JSON.parse(tab.sessionStorage.getItem(draftKey(tab.location.href)));
    if (draft && fields.every(key => typeof draft[key] === 'string')) {
      return Object.fromEntries(fields.map(key => [key, draft[key]]));
    }
  } catch { /* Storage may be disabled, or an old draft may be unreadable. */ }
  return null;
}

export function rememberMarker(values, tab = window) {
  try {
    // Keep the typed values, even while editing an incomplete date. Never
    // store font files, generated images or the provisional current time.
    const draft = Object.fromEntries(fields.map(key => [key, String(values[key] ?? '')]));
    tab.sessionStorage.setItem(draftKey(tab.location.href), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function markerCSV(draft) {
  function cell(value) {
    return /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
  }
  return fields.join(',') + '\n' + fields.map(key => cell(draft[key])).join(',');
}
