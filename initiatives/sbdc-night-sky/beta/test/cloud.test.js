// Cloud presets (beta): the configuration the build checks, and the loader
// the page starts at boot, driven here with a stand-in for fetch. No browser
// and no network: tests/e2e/sbdc-beta.spec.js drives the page itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  cloudCheckConfig, cloudLoadAll, cloudDriveFolderId, cloudDriveListUrl, cloudDriveFileUrl,
  cloudFromGoogleDoc, cloudSortFiles, CLOUD_MAX_BYTES, CLOUD_TIMEOUT_DEFAULT,
} from "../src/cloud.js";
import { settingsFromText, settingsPresetCheck } from "../src/settings.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const FOLDER = "1AbCdEfGhIjKlMnOpQrStUv";
const KEY = "AIzaTESTKEY0123456789abcdefghijklmnop";
const drive = { kind: "google-drive", label: "Shared presets", folder: FOLDER, key: KEY };

/** A stand-in for fetch: `routes` maps a test on the address to an answer
 *  { status, body }, a function returning one, "throw", or "hang". Every
 *  address asked for is kept in `asked`. */
function fakeFetch(routes) {
  const asked = [];
  const fn = (url, options = {}) => {
    asked.push({ url, options });
    const route = routes.find(([match]) => (typeof match === "string" ? url.includes(match) : match.test(url)));
    if (!route) return Promise.resolve(answer({ status: 404, body: "{}" }));
    let reply = route[1];
    if (typeof reply === "function") reply = reply(url);
    if (reply === "throw") return Promise.reject(new TypeError("Failed to fetch"));
    if (reply === "hang") {
      return new Promise((resolve, reject) => {
        if (options.signal) options.signal.addEventListener("abort", () => reject(new Error("The operation was aborted")));
      });
    }
    return Promise.resolve(answer(reply));
  };
  fn.asked = asked;
  return fn;
}
function answer({ status = 200, body = "" }) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return { ok: status >= 200 && status < 300, status, text: () => Promise.resolve(text) };
}
const listing = (files) => ({ body: { files } });

/* ------------------------- configuration ------------------------- */

test("the shipped cloud-presets.json is a valid configuration", () => {
  const { config, errors } = cloudCheckConfig(JSON.parse(read("../cloud-presets.json")));
  assert.deepEqual(errors, []);
  assert.ok(Array.isArray(config.sources));
  assert.ok(config.timeout_seconds >= 1 && config.timeout_seconds <= 60);
});

test("configuration: a Drive folder is its ID or its link, and the defaults are filled in", () => {
  assert.equal(cloudDriveFolderId(FOLDER), FOLDER);
  assert.equal(cloudDriveFolderId(`https://drive.google.com/drive/folders/${FOLDER}?usp=sharing`), FOLDER);
  assert.equal(cloudDriveFolderId(`https://drive.google.com/open?id=${FOLDER}`), FOLDER);
  assert.equal(cloudDriveFolderId("not a folder"), null);
  assert.equal(cloudDriveFolderId(""), null);

  const { config, errors } = cloudCheckConfig({
    _about: "a comment",
    sources: [{ kind: "google-drive", folder: `https://drive.google.com/drive/folders/${FOLDER}`, key: KEY }],
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(config, {
    sources: [{ kind: "google-drive", label: "Google Drive", folder: FOLDER, key: KEY }],
    timeout_seconds: CLOUD_TIMEOUT_DEFAULT,
  });
  assert.deepEqual(cloudCheckConfig({ sources: [] }).config.sources, []);
  assert.deepEqual(cloudCheckConfig({}).errors, []);
});

test("configuration: mistakes are named", () => {
  const errors = (raw) => cloudCheckConfig(raw).errors;
  assert.match(errors([])[0], /one object/);
  assert.match(errors({ sources: {} })[0], /sources: a list/);
  assert.match(errors({ sources: [{ kind: "dropbox" }] })[0], /kind is one of google-drive, index/);
  assert.match(errors({ sources: [{ kind: "google-drive", folder: "x", key: KEY }] })[0], /folder is the folder's ID/);
  assert.match(errors({ sources: [{ kind: "google-drive", folder: FOLDER, key: "short" }] })[0], /Google API key/);
  assert.match(errors({ sources: [{ kind: "index", url: "http://example.org/a.json" }] })[0], /https/);
  assert.match(errors({ sources: [{ ...drive, colour: "red" }] })[0], /"colour" is not a setting/);
  assert.match(errors({ sources: [{ ...drive, label: "x".repeat(41) }] })[0], /at most 40/);
  assert.match(errors({ timeout_seconds: 0 })[0], /1 to 60/);
  assert.match(errors({ sources: [], extra: 1 })[0], /"extra" is not a setting/);
  assert.match(errors({ sources: Array(6).fill(drive) })[0], /at most 5/);
});

test("the Drive API addresses: a folder's files, a file's text, a Google Doc's plain-text export", () => {
  const list = new URL(cloudDriveListUrl(drive));
  assert.equal(list.origin + list.pathname, "https://www.googleapis.com/drive/v3/files");
  assert.equal(list.searchParams.get("q"), `'${FOLDER}' in parents and trashed = false`);
  assert.equal(list.searchParams.get("key"), KEY);
  assert.match(list.searchParams.get("fields"), /files\(id, name, mimeType, size, modifiedTime\)/);
  assert.equal(new URL(cloudDriveListUrl(drive, "next")).searchParams.get("pageToken"), "next");
  assert.equal(cloudDriveFileUrl(drive, { id: "f1", mimeType: "text/plain" }),
    `https://www.googleapis.com/drive/v3/files/f1?alt=media&key=${KEY}`);
  assert.equal(cloudDriveFileUrl(drive, { id: "f2", mimeType: "application/vnd.google-apps.document" }),
    `https://www.googleapis.com/drive/v3/files/f2/export?mimeType=text%2Fplain&key=${KEY}`);
});

test("a Google Doc's curly quotes, non-breaking spaces and CRLF become plain text", () => {
  assert.equal(cloudFromGoogleDoc("﻿name: “A”\r\nb: it’s\r\n"), 'name: "A"\nb: it\'s\n');
  const got = settingsFromText(cloudFromGoogleDoc("name: “Quito”\r\ndescription: x\r\nobserver:\r\n  latitude: 3\r\n"));
  assert.deepEqual(got.errors, []);
  assert.equal(got.name, "Quito");
});

test("files are in the order of the numbers their names start with", () => {
  assert.deepEqual(cloudSortFiles([{ name: "100-a.yaml" }, { name: "20-b.json" }, { name: "3-c.yaml" }]).map((f) => f.name),
    ["3-c.yaml", "20-b.json", "100-a.yaml"]);
});

/* ------------------------- loading ------------------------- */

const quito = "name: Quito\ndescription: The equator.\nauthor: Ken Novak\ncreated: 2026-12-09\nobserver:\n  latitude: -0.2\n";
const oslo = JSON.stringify({ name: "Oslo", description: "Midsummer.", observer: { latitude: 59.9, date: "Jun 21" } });

test("a Drive folder: its preset files are read at once, in order, and other files are left alone", async () => {
  const fetchFn = fakeFetch([
    ["drive/v3/files?", listing([
      { id: "f2", name: "20-oslo.json", mimeType: "application/json", size: "120" },
      { id: "f1", name: "10-quito.yaml", mimeType: "application/x-yaml", size: "90", modifiedTime: "2026-12-09T10:00:00Z" },
      { id: "f3", name: "README.txt", mimeType: "text/plain", size: "10" },
      { id: "f4", name: "drafts", mimeType: "application/vnd.google-apps.folder" },
      { id: "f5", name: "30-sheet.yaml", mimeType: "application/vnd.google-apps.spreadsheet" },
      { id: "f6", name: "40-huge.yaml", mimeType: "text/plain", size: String(CLOUD_MAX_BYTES + 1) },
      { id: "f7", name: "50-doc.yaml", mimeType: "application/vnd.google-apps.document" },
    ])],
    ["files/f1?alt=media", { body: quito }],
    ["files/f2?alt=media", { body: oslo }],
    ["files/f7/export", { body: "﻿name: “Doc”\r\ndescription: From a Doc.\r\n" }],
  ]);
  const [r] = await cloudLoadAll({ sources: [drive], timeout_seconds: 5 }, { fetch: fetchFn });
  assert.equal(r.ok, true);
  assert.equal(r.error, null);
  assert.deepEqual(r.files.map((f) => f.file), ["10-quito.yaml", "20-oslo.json", "50-doc.yaml"]);
  assert.equal(r.files[0].modified, "2026-12-09T10:00:00Z");
  assert.equal(r.files[2].text, 'name: "Doc"\ndescription: From a Doc.\n');
  assert.equal(r.skipped.length, 2);
  assert.match(r.skipped[0], /^30-sheet\.yaml: only text files and Google Docs are read/);
  assert.match(r.skipped[1], /^40-huge\.yaml: \d+ bytes/);
  // the README and the folder were never fetched; no cookies are sent
  assert.equal(fetchFn.asked.length, 4);
  assert.ok(fetchFn.asked.every((a) => a.options.credentials === "omit"));
  for (const f of r.files) assert.deepEqual(settingsPresetCheck(settingsFromText(f.text)).errors, [], f.file);
});

test("a Drive folder: a file that cannot be read is skipped and the rest are kept", async () => {
  const fetchFn = fakeFetch([
    ["drive/v3/files?", listing([{ id: "f1", name: "10-quito.yaml" }, { id: "f2", name: "20-private.yaml" }])],
    ["files/f1?alt=media", { body: quito }],
    ["files/f2?alt=media", { status: 403, body: { error: { message: "The user does not have sufficient permissions" } } }],
  ]);
  const [r] = await cloudLoadAll({ sources: [drive], timeout_seconds: 5 }, { fetch: fetchFn });
  assert.equal(r.ok, true);
  assert.deepEqual(r.files.map((f) => f.file), ["10-quito.yaml"]);
  assert.deepEqual(r.skipped, ["20-private.yaml: could not be read (HTTP 403: The user does not have sufficient permissions)"]);
});

test("a Drive folder listed over several pages", async () => {
  const fetchFn = fakeFetch([
    [/pageToken=p2/, listing([{ id: "f2", name: "20-oslo.json" }])],
    ["drive/v3/files?", { body: { files: [{ id: "f1", name: "10-quito.yaml" }], nextPageToken: "p2" } }],
    ["files/f1?", { body: quito }],
    ["files/f2?", { body: oslo }],
  ]);
  const [r] = await cloudLoadAll({ sources: [drive], timeout_seconds: 5 }, { fetch: fetchFn });
  assert.deepEqual(r.files.map((f) => f.file), ["10-quito.yaml", "20-oslo.json"]);
});

test("a source that cannot be reached, refuses, answers with a web page, or does not answer: a result, never a rejection", async () => {
  const cases = [
    ["throw", "unreachable", /Failed to fetch/],
    [{ status: 403, body: { error: { message: "Requests from referer null are blocked." } } }, "refused",
      /^HTTP 403: Requests from referer null are blocked\.$/],
    [{ status: 500, body: "<html>oops</html>" }, "refused", /^HTTP 500$/],
    [{ body: "<html><body>Sign in to this network</body></html>" }, "unreadable", /not a Drive file list/],
    [{ body: { kind: "drive#something" } }, "unreadable", /not a Drive file list/],
    ["hang", "timeout", /no answer within 0 seconds/],
  ];
  for (const [reply, code, detail] of cases) {
    const fetchFn = fakeFetch([["drive/v3/files?", reply]]);
    const started = Date.now();
    const [r] = await cloudLoadAll({ sources: [drive], timeout_seconds: 5 }, { fetch: fetchFn, timeoutMs: 60 });
    assert.equal(r.ok, false, code);
    assert.equal(r.error.code, code);
    assert.match(r.error.detail, detail, code);
    assert.deepEqual(r.files, []);
    assert.ok(Date.now() - started < 2000, `${code} gave up promptly`);
    if (reply === "hang") assert.equal(fetchFn.asked[0].options.signal.aborted, true, "the request is cancelled");
  }
});

test("the timeout covers the whole folder: a file that does not answer ends the source", async () => {
  const fetchFn = fakeFetch([
    ["drive/v3/files?", listing([{ id: "f1", name: "10-quito.yaml" }])],
    ["files/f1?", "hang"],
  ]);
  const [r] = await cloudLoadAll({ sources: [drive], timeout_seconds: 5 }, { fetch: fetchFn, timeoutMs: 60 });
  assert.equal(r.error.code, "timeout");
});

test("sources are read side by side, and one that fails does not stop the others", async () => {
  const index = { kind: "index", label: "Index", url: "https://presets.example.org/sbdc/index.json" };
  const fetchFn = fakeFetch([
    ["drive/v3/files?", "throw"],
    ["example.org/sbdc/index.json", { body: { presets: [
      { file: "10-quito.yaml", text: quito },
      { file: "20-oslo.json", url: "oslo.json" },
      { file: "30-nothing.yaml" },
      { file: "40-plain.yaml", url: "http://presets.example.org/plain.yaml" },
    ] } }],
    ["example.org/sbdc/oslo.json", { body: oslo }],
  ]);
  const results = await cloudLoadAll({ sources: [drive, index], timeout_seconds: 5 }, { fetch: fetchFn });
  assert.deepEqual(results.map((r) => [r.source.label, r.ok]), [["Shared presets", false], ["Index", true]]);
  assert.deepEqual(results[1].files.map((f) => f.file), ["10-quito.yaml", "20-oslo.json"]);
  assert.deepEqual(results[1].skipped, [
    '30-nothing.yaml: an entry needs a "text" or a "url"',
    "40-plain.yaml: its url is not an https:// address",
  ]);
  // the relative url is read from beside the index
  assert.ok(fetchFn.asked.some((a) => a.url === "https://presets.example.org/sbdc/oslo.json"));
});

test("an index that is not a list of presets is unreadable", async () => {
  const index = { kind: "index", label: "Index", url: "https://presets.example.org/index.json" };
  const [r] = await cloudLoadAll({ sources: [index], timeout_seconds: 5 },
    { fetch: fakeFetch([["index.json", { body: { files: [] } }]]) });
  assert.equal(r.error.code, "unreadable");
  assert.match(r.error.detail, /no "presets" list/);
});

test("no sources: nothing is fetched", async () => {
  const fetchFn = fakeFetch([]);
  assert.deepEqual(await cloudLoadAll({ sources: [], timeout_seconds: 5 }, { fetch: fetchFn }), []);
  assert.equal(fetchFn.asked.length, 0);
});
