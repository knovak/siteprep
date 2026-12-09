// SBDC Night-Sky Simulator — cloud presets (beta). Developed by Ken Novak and David Sandalow
/**
 * cloud presets — preset files read from a shared folder while the page
 * starts, as a supplement to the presets the build embeds. No DOM here, and
 * nothing that reads a preset's contents: this module fetches text, and
 * settings.js reads it, by the same rules as every other settings file.
 *
 *   cloudCheckConfig(raw)      cloud-presets.json -> { config, errors }; the build
 *                              refuses a file with errors
 *   cloudLoadAll(config, opts) -> a Promise of one result per source. It never
 *                              rejects: a source that cannot be read is a result
 *                              with an error, so the page carries on without it.
 *
 * A source is one of
 *
 *   { kind: "google-drive", folder, key, label }
 *       A Google Drive folder shared as "Anyone with the link", read through
 *       the Drive API with a browser API key. The folder may be given as its
 *       ID or as its link. Files whose names end in .yaml, .yml or .json are
 *       read; so are Google Docs with such a name, as plain text.
 *   { kind: "index", url, label }
 *       Any https address that answers with
 *       { "presets": [ { "file": "10-a.yaml", "text": "..." }, { "file": "...", "url": "..." } ] }
 *       - a file on any web host, or a small Google Apps Script. A `url`
 *       entry is read relative to the index.
 *
 * Every top-level name starts with "cloud" or "CLOUD" because the build puts
 * all source files in one scope.
 */

export const CLOUD_KINDS = ["google-drive", "index"];
/** The names of the files in a folder that are read as presets. */
export const CLOUD_FILE_NAME = /\.(ya?ml|json)$/i;
/** The most files read from one source, and the largest file. */
export const CLOUD_MAX_FILES = 100;
export const CLOUD_MAX_BYTES = 64 * 1024;
export const CLOUD_MAX_SOURCES = 5;
/** How long a source may take, from the start of loading, before the page
 *  stops waiting for it. */
export const CLOUD_TIMEOUT_DEFAULT = 10;
export const CLOUD_DRIVE_API = "https://www.googleapis.com/drive/v3/files";
const CLOUD_GOOGLE_DOC = "application/vnd.google-apps.document";
const CLOUD_DEFAULT_LABEL = { "google-drive": "Google Drive", index: "the shared folder" };

/* ------------------------- configuration ------------------------- */

/** A Drive folder ID, from the ID or from a folder link; null if neither. */
export function cloudDriveFolderId(text) {
  const s = String(text == null ? "" : text).trim();
  const m = s.match(/\/folders\/([A-Za-z0-9_-]{10,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{10,})/) ||
    s.match(/^([A-Za-z0-9_-]{10,})$/);
  return m ? m[1] : null;
}

/**
 * Check the cloud configuration and fill in its defaults. Returns
 * { config: { sources, timeout_seconds }, errors }. Keys that start with "_"
 * are comments and are ignored.
 */
export function cloudCheckConfig(raw) {
  const errors = [];
  const config = { sources: [], timeout_seconds: CLOUD_TIMEOUT_DEFAULT };
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return { config, errors: ['the cloud configuration is one object, { "sources": [ ... ] }'] };
  }
  const known = (obj, keys, where) => {
    for (const key of Object.keys(obj)) {
      if (!key.startsWith("_") && !keys.includes(key)) errors.push(`${where}: "${key}" is not a setting`);
    }
  };
  known(raw, ["sources", "timeout_seconds"], "the cloud configuration");
  if (raw.timeout_seconds !== undefined) {
    const t = raw.timeout_seconds;
    if (typeof t !== "number" || !(t >= 1 && t <= 60)) errors.push("timeout_seconds: a number of seconds, 1 to 60");
    else config.timeout_seconds = t;
  }
  const sources = raw.sources === undefined ? [] : raw.sources;
  if (!Array.isArray(sources)) {
    errors.push("sources: a list, [ ... ], empty for no cloud presets");
    return { config, errors };
  }
  if (sources.length > CLOUD_MAX_SOURCES) errors.push(`sources: at most ${CLOUD_MAX_SOURCES}`);
  sources.slice(0, CLOUD_MAX_SOURCES).forEach((s, i) => {
    const where = `sources[${i}]`;
    if (s == null || typeof s !== "object" || Array.isArray(s)) {
      errors.push(`${where}: an object with a "kind"`);
      return;
    }
    if (!CLOUD_KINDS.includes(s.kind)) {
      errors.push(`${where}: kind is one of ${CLOUD_KINDS.join(", ")}`);
      return;
    }
    const out = { kind: s.kind, label: CLOUD_DEFAULT_LABEL[s.kind] };
    if (s.label !== undefined) {
      if (typeof s.label !== "string" || !s.label.trim() || s.label.length > 40) {
        errors.push(`${where}: label is a short name, at most 40 characters`);
      } else out.label = s.label.trim();
    }
    if (s.kind === "google-drive") {
      known(s, ["kind", "label", "folder", "key"], where);
      out.folder = cloudDriveFolderId(s.folder);
      if (!out.folder) errors.push(`${where}: folder is the folder's ID or its link`);
      if (typeof s.key !== "string" || !/^[A-Za-z0-9_-]{20,}$/.test(s.key)) {
        errors.push(`${where}: key is a Google API key, which starts AIza`);
      } else out.key = s.key;
    } else {
      known(s, ["kind", "label", "url"], where);
      if (typeof s.url !== "string" || !/^https:\/\/[^\s]+$/.test(s.url)) errors.push(`${where}: url is an https:// address`);
      else out.url = s.url;
    }
    config.sources.push(out);
  });
  return { config, errors };
}

/* ------------------------- reading ------------------------- */

/** A failure that stops a whole source: code is unreachable, timeout,
 *  refused or unreadable, and detail says more, in English. */
function cloudError(code, detail) {
  const e = new Error(detail || code);
  e.cloudCode = code;
  e.cloudDetail = detail || "";
  return e;
}

/** Fetch one address. A failure to connect, an answer that is not 2xx, and
 *  an answer too large to be a preset each throw a cloudError. */
async function cloudFetch(fetchFn, url, signal) {
  let response;
  try {
    // no cookies, no custom headers: a simple request, with no preflight
    response = await fetchFn(url, { signal, credentials: "omit", redirect: "follow" });
  } catch (e) {
    throw cloudError("unreachable", e && e.message ? String(e.message) : "");
  }
  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = JSON.parse(await response.text());
      if (body && body.error && body.error.message) detail += `: ${body.error.message}`;
    } catch (e) { /* the status is enough */ }
    throw cloudError("refused", detail);
  }
  let text;
  try {
    text = await response.text();
  } catch (e) {
    throw cloudError("unreachable", e && e.message ? String(e.message) : "");
  }
  return text;
}

async function cloudFetchJson(fetchFn, url, signal, what) {
  const text = await cloudFetch(fetchFn, url, signal);
  try {
    return JSON.parse(text);
  } catch (e) {
    // a captive portal or a proxy's page answers with HTML
    throw cloudError("unreadable", `the answer was not ${what}`);
  }
}

/** Plain text exported from a Google Doc, made readable as a settings file:
 *  the Doc's curly quotes and non-breaking spaces become plain ones. */
export function cloudFromGoogleDoc(text) {
  return String(text).replace(/^﻿/, "")
    .replace(/[“”„‟«»]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[   ]/g, " ")
    .replace(/\r\n?/g, "\n");
}

/** Files in the order their names' numbers give, as the built-in presets:
 *  "100-…" follows "60-…". */
export function cloudSortFiles(files) {
  return [...files].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

/** The Drive API address that lists a folder's files. */
export function cloudDriveListUrl(source, pageToken) {
  const params = new URLSearchParams({
    q: `'${source.folder}' in parents and trashed = false`,
    fields: "nextPageToken, files(id, name, mimeType, size, modifiedTime)",
    pageSize: "100",
    orderBy: "name",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
    key: source.key,
  });
  if (pageToken) params.set("pageToken", pageToken);
  return `${CLOUD_DRIVE_API}?${params}`;
}

/** The Drive API address of one file's text: its contents, or for a Google
 *  Doc its plain-text export. */
export function cloudDriveFileUrl(source, file) {
  const id = encodeURIComponent(file.id), key = encodeURIComponent(source.key);
  return file.mimeType === CLOUD_GOOGLE_DOC
    ? `${CLOUD_DRIVE_API}/${id}/export?mimeType=text%2Fplain&key=${key}`
    : `${CLOUD_DRIVE_API}/${id}?alt=media&key=${key}`;
}

async function cloudReadDrive(source, fetchFn, signal) {
  const listed = [];
  let pageToken = null;
  do {
    const body = await cloudFetchJson(fetchFn, cloudDriveListUrl(source, pageToken), signal, "a Drive file list");
    if (!body || !Array.isArray(body.files)) throw cloudError("unreadable", "the answer was not a Drive file list");
    listed.push(...body.files.filter((f) => f && typeof f.name === "string" && typeof f.id === "string"));
    pageToken = typeof body.nextPageToken === "string" ? body.nextPageToken : null;
  } while (pageToken && listed.length < CLOUD_MAX_FILES * 2);

  const skipped = [];
  let wanted = [];
  for (const f of cloudSortFiles(listed)) {
    if (!CLOUD_FILE_NAME.test(f.name)) continue;       // a folder, a README, a picture: not a preset
    if (f.mimeType && f.mimeType.startsWith("application/vnd.google-apps.") && f.mimeType !== CLOUD_GOOGLE_DOC) {
      skipped.push(`${f.name}: only text files and Google Docs are read`);
      continue;
    }
    if (f.size != null && +f.size > CLOUD_MAX_BYTES) {
      skipped.push(`${f.name}: ${f.size} bytes; a preset file is at most ${CLOUD_MAX_BYTES}`);
      continue;
    }
    wanted.push(f);
  }
  if (wanted.length > CLOUD_MAX_FILES) {
    skipped.push(`only the first ${CLOUD_MAX_FILES} preset files are read; ${wanted.length - CLOUD_MAX_FILES} more were not`);
    wanted = wanted.slice(0, CLOUD_MAX_FILES);
  }
  // every file at once, so the folder takes as long as its slowest file
  const read = await Promise.all(wanted.map(async (f) => {
    try {
      let text = await cloudFetch(fetchFn, cloudDriveFileUrl(source, f), signal);
      if (f.mimeType === CLOUD_GOOGLE_DOC) text = cloudFromGoogleDoc(text);
      if (text.length > CLOUD_MAX_BYTES) return { skip: `${f.name}: longer than ${CLOUD_MAX_BYTES} characters` };
      return { file: f.name, text, modified: f.modifiedTime || null };
    } catch (e) {
      return { skip: `${f.name}: could not be read (${e.cloudDetail || e.message})` };
    }
  }));
  return {
    files: read.filter((r) => !r.skip),
    skipped: [...skipped, ...read.filter((r) => r.skip).map((r) => r.skip)],
    listed: listed.length,
  };
}

async function cloudReadIndex(source, fetchFn, signal) {
  const body = await cloudFetchJson(fetchFn, source.url, signal, "a list of presets");
  if (!body || !Array.isArray(body.presets)) throw cloudError("unreadable", 'the answer has no "presets" list');
  const skipped = [];
  let entries = body.presets;
  if (entries.length > CLOUD_MAX_FILES) {
    skipped.push(`only the first ${CLOUD_MAX_FILES} presets are read; ${entries.length - CLOUD_MAX_FILES} more were not`);
    entries = entries.slice(0, CLOUD_MAX_FILES);
  }
  const read = await Promise.all(entries.map(async (entry, i) => {
    const name = entry && typeof entry.file === "string" && entry.file ? entry.file : `item ${i + 1}`;
    try {
      let text;
      if (entry && typeof entry.text === "string") text = entry.text;
      else if (entry && typeof entry.url === "string") {
        const url = new URL(entry.url, source.url).href;
        if (!/^https:/.test(url)) return { skip: `${name}: its url is not an https:// address` };
        text = await cloudFetch(fetchFn, url, signal);
      } else return { skip: `${name}: an entry needs a "text" or a "url"` };
      if (text.length > CLOUD_MAX_BYTES) return { skip: `${name}: longer than ${CLOUD_MAX_BYTES} characters` };
      return { file: name, text, modified: entry.modified || null };
    } catch (e) {
      return { skip: `${name}: could not be read (${e.cloudDetail || e.message})` };
    }
  }));
  return {
    files: read.filter((r) => !r.skip),
    skipped: [...skipped, ...read.filter((r) => r.skip).map((r) => r.skip)],
    listed: body.presets.length,
  };
}

/**
 * Read one source, giving up after `timeoutMs`. Resolves to
 *   { source, ok: true, files: [{ file, text, modified }], skipped, listed, error: null }
 * or, when the source as a whole cannot be read,
 *   { source, ok: false, files: [], skipped: [], listed: 0, error: { code, detail } }.
 * `skipped` lists, in English, the files that were found but not read.
 */
export async function cloudLoadSource(source, { fetch: fetchFn, timeoutMs }) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const signal = controller ? controller.signal : undefined;
  let timer = null;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      if (controller) controller.abort();
      reject(cloudError("timeout", `no answer within ${Math.round(timeoutMs / 1000)} seconds`));
    }, timeoutMs);
  });
  try {
    const reader = source.kind === "google-drive" ? cloudReadDrive : cloudReadIndex;
    const got = await Promise.race([reader(source, fetchFn, signal), timeout]);
    return { source, ok: true, ...got, error: null };
  } catch (e) {
    return {
      source, ok: false, files: [], skipped: [], listed: 0,
      error: { code: e && e.cloudCode ? e.cloudCode : "unreachable", detail: e && (e.cloudDetail || e.message) || "" },
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Read every source of a checked configuration at once. Resolves, never
 * rejects, to one result per source in the configuration's order (see
 * cloudLoadSource). `opts.fetch` is the browser's fetch, or a stand-in in tests.
 */
export function cloudLoadAll(config, opts = {}) {
  const fetchFn = opts.fetch || (typeof fetch === "function" ? fetch : null);
  const timeoutMs = opts.timeoutMs || config.timeout_seconds * 1000;
  return Promise.all(config.sources.map((source) => {
    if (!fetchFn) {
      return Promise.resolve({ source, ok: false, files: [], skipped: [], listed: 0,
        error: { code: "unreachable", detail: "this browser cannot fetch" } });
    }
    return cloudLoadSource(source, { fetch: fetchFn, timeoutMs }).catch((e) => ({
      source, ok: false, files: [], skipped: [], listed: 0,
      error: { code: "unreachable", detail: String(e && e.message) },
    }));
  }));
}
