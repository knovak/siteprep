import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DOMParser, onErrorStopParsing } from "@xmldom/xmldom";
import { readPhoto as importPhoto } from "../photo.mjs";
import { resolveSettings, validateSnapshot } from "../settings.mjs";
import { markerCSV } from "../marker-session.mjs";
import { parseCSV, reviewRows } from "../csv.mjs";
import { photo } from "./photo-fixture.mjs";

const readPhoto = file => importPhoto(file, new DOMParser({ onError: onErrorStopParsing }));
const quito = [["S", 0, 13, 12], ["W", 78, 30, 0]];

test("original EXIF time, seconds and offset survive a day boundary, worker validation and CSV", async () => {
  const data = photo({
    timestamp: { local: "2024:02:29 00:03:45", offset: "+05:45" },
    xmp: 'photoshop:Country="Australia" xmp:CreateDate="2026-12-19T08:00:01Z"',
  });
  const { fields, country } = await readPhoto(data);
  assert.deepEqual(fields, { date: "2024-02-29", time: "00:03:45", timezone: "+05:45", title: "AUS" });
  assert.equal(country, "Australia");
  const settings = resolveSettings(fields);
  assert.equal(validateSnapshot(settings).timestamp.instant, "2024-02-28T18:18:45Z");
  const [row] = reviewRows(parseCSV(markerCSV(fields)).rows, { timezone: "UTC" });
  assert.equal(row.settings.timestamp.instant, settings.timestamp.instant);
});

test("use ISO codes for long names, count letters only, resolve common names and codes", async () => {
  for (const [name, title] of [
    ["Portugal", "Portugal"], ["Sri Lanka", "Sri Lanka"], ["New Zealand", "NZL"],
    ["United States", "USA"], ["United Kingdom", "GBR"], ["JPN", "Japan"], ["ie", "Ireland"],
  ]) {
    const result = await readPhoto(photo({ xmp: 'photoshop:Country="' + name + '"' }));
    assert.deepEqual(result.fields, { title });
  }
});

test("GPS hemispheres and zero degrees resolve locally", async () => {
  assert.deepEqual((await readPhoto(photo({ gps: quito }))).fields, { title: "Ecuador" });
  const sydney = [["S", 33, 52, 0], ["E", 151, 12, 0]];
  assert.deepEqual((await readPhoto(photo({ gps: sydney }))).fields, { title: "AUS" });
  assert.deepEqual((await readPhoto(photo({ gps: [["N", 0, 0, 0], ["E", 0, 0, 0]] }))).fields, {});
});

test("IPTC creation values and country take precedence over GPS", async () => {
  const data = photo({ iptc: { 55: "20261022", 60: "192203-0500", 101: "Peru" }, gps: quito });
  assert.deepEqual((await readPhoto(data)).fields, {
    title: "Peru", date: "2026-10-22", time: "19:22:03", timezone: "-05:00",
  });
});

test("missing fields, invalid dates and invalid offsets never replace unrelated inputs", async () => {
  assert.deepEqual((await readPhoto(photo())).fields, {});
  const bad = photo({ xmp: 'exif:DateTimeOriginal="2025-02-29T02:17:05" Iptc4xmpCore:CountryCode="CR"' });
  assert.deepEqual((await readPhoto(bad)).fields, { title: "CRI" });
  const clock = photo({ xmp: 'exif:DateTimeOriginal="2026-03-08T02:30:17.321" exif:OffsetTimeOriginal="+99:00"' });
  assert.deepEqual((await readPhoto(clock)).fields, { date: "2026-03-08", time: "02:30:17" });
  await assert.rejects(readPhoto(Buffer.from("invalid file")));
});

test("a HEIC photo with a nonzero base offset supplies time and country", async () => {
  // Black 96px square with synthetic Brisbane EXIF, encoded with libheif.
  const bytes = await readFile(new URL("brisbane.heic", import.meta.url));
  const result = await readPhoto(new File([bytes], "photo.heic", { type: "image/heic" }));
  assert.deepEqual(result.fields, { date: "2026-01-02", time: "01:23:45", timezone: "+10:00", title: "AUS" });
});
