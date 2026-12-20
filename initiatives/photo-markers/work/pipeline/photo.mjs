// Read the original clock as text. Converting to a JS Date first can change
// the day or normalize a time that never occurred in the browser's zone.
import { createReader } from "exifreader/core";
import { jpeg, heic, avif, png, tiff, webp } from "exifreader/formats";
import { gps, xmp } from "exifreader/groups";
import { DateTimeOriginal, OffsetTimeOriginal, DateTimeDigitized, OffsetTimeDigitized } from "exifreader/tags/exif";
import { CountryPrimaryLocationName, CountryPrimaryLocationCode, DateCreated, TimeCreated } from "exifreader/tags/iptc";
import { borders, feature } from "@rapideditor/country-coder";
import { isFixedOffset, resolveTime } from "./settings.mjs";

function capture({ exif = {}, iptc = {}, xmp = {} }) {
  const day = iptc["Date Created"]?.description;
  const clock = iptc["Time Created"]?.description;
  for (const [value, offset] of [
    [exif.DateTimeOriginal?.description, exif.OffsetTimeOriginal?.description],
    [xmp.DateTimeOriginal?.value, xmp.OffsetTimeOriginal?.value],
    [xmp.DateCreated?.value], [day && clock && day + "T" + clock],
    [exif.DateTimeDigitized?.description, exif.OffsetTimeDigitized?.description],
    [xmp.CreateDate?.value],
  ]) {
    if (typeof value !== "string") continue;
    const match = /^(\d{4}[:-]\d\d[:-]\d\d)[ T](\d\d:\d\d(?::\d\d)?)(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/.exec(value.trim());
    if (!match) continue;
    const date = match[1].replaceAll(":", "-");
    const time = match[2].length === 5 ? match[2] + ":00" : match[2];
    try {
      resolveTime({ date, time, timezone: "UTC" });
    } catch { continue; }
    const raw = match[3] || offset;
    const zone = raw === "Z" ? "+00:00" : String(raw).replace(/^([+-]\d\d)(\d\d)$/, "$1:$2");
    const fields = { date, time };
    if (isFixedOffset(zone))
      fields.timezone = zone === "+00:00" ? "UTC" : zone;
    return fields;
  }
  return {};
}

// Country tags often contain the short English name (e.g. "United States")
// while the boundary data uses the formal name. Index both and both ISO codes.
const countries = new Map();
const english = new Intl.DisplayNames("en", { type: "region" });
for (const { properties: p } of borders.features) {
  if (!p.iso1A2 || !p.iso1A3 || !["country", "territory"].includes(p.level)) continue;
  const name = p.iso1A2 === "PS" ? "Palestine" : english.of(p.iso1A2).split(" (")[0];
  const title = name.match(/\p{L}/gu).length > 8 ? p.iso1A3 : name;
  for (const key of [name, p.nameEn, p.iso1A2, p.iso1A3, ...(p.aliases || [])])
    countries.set(key.toLowerCase(), { name, title });
}

function country({ xmp = {}, iptc = {}, gps }) {
  const created = xmp.LocationCreated?.value;
  const location = Array.isArray(created) ? created[0] : created;
  for (const tag of [
    location?.CountryCode?.value, location?.CountryName?.value,
    xmp.CountryCode?.value, xmp.Country?.value, xmp.CountryName?.value,
    iptc["Country/Primary Location Code"]?.description, iptc["Country/Primary Location Name"]?.description,
  ]) {
    if (typeof tag !== "string") continue;
    const match = countries.get(tag.trim().toLowerCase());
    if (match) return match;
  }
  if (!gps || !Number.isFinite(gps.Latitude) || !Number.isFinite(gps.Longitude)
      || Math.abs(gps.Latitude) > 90 || Math.abs(gps.Longitude) > 180) return;
  const code = feature([gps.Longitude, gps.Latitude])?.properties.iso1A2;
  return countries.get(code?.toLowerCase());
}

export async function readPhoto(file, domParser) {
  const reader = createReader({
    formats: [jpeg, heic, avif, png, tiff, webp], groups: [gps, xmp], domParser,
    tags: [DateTimeOriginal, OffsetTimeOriginal, DateTimeDigitized, OffsetTimeDigitized,
      CountryPrimaryLocationName, CountryPrimaryLocationCode, DateCreated, TimeCreated],
  });
  const tags = await reader.load(file);
  const fields = capture(tags);
  const place = country(tags);
  if (place) fields.title = place.title;
  return { fields, country: place?.name };
}
