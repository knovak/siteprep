// Tide Here Arrow, a widget for the Claude app on iPhone and iPad.
// It shows the tides of the coast nearest to you, chosen by the rules of the Tide Here site: NOAA (US) and CHS (Canada)
// are read directly, the Bureau of Meteorology's ports (Australia) and the FES2022 model through the site.
// How to install it, and what it sends where: index.html beside this file.
const SITE = "https://tide-here-five-coast-local-days.ken-novak.chatgpt.site";
const NOAA = "https://api.tidesandcurrents.noaa.gov", CHS = "https://api-sine.dfo-mpo.gc.ca/api/v1/stations";
const FULL = { maxHeight: "infinity", maxWidth: "infinity" };
// A layer over the whole widget, and a part of it at a fixed place and size.
const pin = (...parts) => ZStack({ ...FULL, frameAlign: "topLeading", align: "topLeading" }, parts);
const box = (left, top, width, height, ...parts) => ZStack({ width, height, offset: { x: left, y: top }, frameAlign: "topLeading", align: "topLeading" }, parts);
const typedPlace = ctx => `${ctx.settings?.location ?? ""}`.trim();

// Dates at the coast. A day is a whole number: the days from 1970-01-01 to that date.
const HOUR = 3600000, DAY = 24 * HOUR, formats = {};
const formatOf = (locale, options) => (formats[locale + Object.entries(options)] ??= new Intl.DateTimeFormat(locale, options));
const CLOCK_FIELDS = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
// What the clock and the calendar on the wall say in a zone, to the minute, written as if that were UTC.
const wallClock = (ms, timeZone) => {
  const field = Object.fromEntries(formatOf("en-US", { ...CLOCK_FIELDS, timeZone }).formatToParts(ms).map(part => [part.type, Number(part.value)]));
  return Date.UTC(field.year, field.month - 1, field.day, field.hour % 24, field.minute);
};
const dayOf = (ms, zone) => Math.floor(wallClock(ms, zone) / DAY);
const yearOfDay = day => new Date(day * DAY).getUTCFullYear();
const isoDay = day => new Date(day * DAY).toISOString().slice(0, 10);
// The second pass corrects the first when the clocks change that day.
const midnightOf = (day, zone) => { let ms = day * DAY; for (const _ of [1, 2]) ms += day * DAY - wallClock(ms, zone); return ms; };

// The lit part of the moon, 0 to 1, from its angle to the sun and the largest corrections to it (Meeus, Astronomical Algorithms, chapter 48).
const moonLit = ms => {
  const centuries = (ms / DAY - 10957.5) / 36525, sine = degrees => Math.sin(degrees * Math.PI / 180);
  const fromSun = 297.8502 + 445267.1114 * centuries, sunAt = 357.5291 + 35999.0503 * centuries, moonAt = 134.9634 + 477198.8675 * centuries;
  const phase = 180 - fromSun - 6.289 * sine(moonAt) + 2.1 * sine(sunAt) - 1.274 * sine(2 * fromSun - moonAt) - 0.658 * sine(2 * fromSun) - 0.214 * sine(2 * moonAt) - 0.11 * sine(fromSun);
  return (1 + Math.cos(phase * Math.PI / 180)) / 2;
};
// Sunrise and sunset around the middle of a day, to about a minute. null when the sun does not cross the horizon.
const sunOf = (mid, lat, lng) => {
  const r = Math.PI / 180, s = Math.sin, noon = (Math.round(mid / DAY - 0.5 + lng / 360) + 0.5 - lng / 360) * DAY, n = noon / DAY - 10957.5, M = (357.5291 + 0.98560028 * n) * r;
  const L = (280.466 + 0.98564736 * n + 1.9146 * s(M) + 0.02 * s(2 * M)) * r, dec = Math.asin(s(23.4393 * r) * s(L)), top = noon + DAY * (0.0053 * s(M) - 0.0069 * s(2 * L));
  const c = (s(-0.833 * r) - s(lat * r) * s(dec)) / (Math.cos(lat * r) * Math.cos(dec)), half = Math.acos(c) / (2 * Math.PI) * DAY;
  return Math.abs(c) > 1 ? null : [top - half, top + half];
};

// The site's rules for the coast: an official station within 25 km that is clearly the closest, else a model point within 40 km, else the closest station within 150 km.
const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
const zoneOf = s => { const o = +s.timezonecorr, at = { HI: "Pacific/Honolulu", AS: "Pacific/Pago_Pago", GU: "Pacific/Guam", PR: "America/Puerto_Rico", VI: "America/Puerto_Rico" }[s.state];
  return at ?? (o === -10 ? (s.state === "AK" ? "America/Adak" : s.lng < -165 ? "Pacific/Honolulu" : "Pacific/Tahiti") : { "-11": "Pacific/Pago_Pago", "-9": "America/Anchorage", "-8": "America/Los_Angeles", "-7": "America/Denver", "-6": "America/Chicago", "-5": "America/New_York", "-4": "America/Puerto_Rico", 6: "Etc/GMT-6", 7: "Etc/GMT-7", 9: "Pacific/Palau", 10: "Pacific/Guam", 12: "Pacific/Kwajalein", 13: "Pacific/Apia" }[o] ?? null); };
const get = async (url, what) => { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status + " for " + what + ": " + (await r.text()).slice(0, 200)); return r.json(); };
// The site answers these reads only to a POST. A 4xx is its "no data here".
const ask = async (path, body) => { const r = await fetch(SITE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); if (r.status >= 500) throw new Error("HTTP " + r.status + " for Tide Here " + path); return r.ok ? r.json() : null; };
const BOM = "australia-standard-ports", FES = "fes2022";

async function stationsNear(p, now) {
  const kept = storage.get("near2", null);
  if (kept && now - kept.at < 7 * DAY && km(kept, p) < 25) return kept.rows;
  let rows;
  if (p.lat >= -45 && p.lat <= -8 && p.lng >= 90 && p.lng <= 175) rows = ((await get(SITE + "/stations?provider=" + BOM, "the Australian ports")).stations ?? []).map(s => ({ p: BOM, id: s.id, n: s.name, lat: s.latitude, lng: s.longitude, z: s.timeZone }));
  else {
    const canada = p.lat > 41.5 && p.lng > -142 && p.lng < -43;
    const [us, ca] = await Promise.all([get(NOAA + "/mdapi/prod/webapi/stations.json?type=tidepredictions", "the NOAA stations"), canada ? get(CHS + "?time-series-code=wlp-hilo", "the CHS stations") : []]);
    rows = [...(us.stations ?? []).map(s => ({ p: "noaa", id: s.id, n: s.name, lat: s.lat, lng: s.lng, z: zoneOf(s), st: s.state })), ...ca.map(s => ({ p: "chs", id: s.id, n: s.officialName, lat: s.latitude, lng: s.longitude, z: null }))];
  }
  rows = rows.map(s => ({ ...s, km: km(p, s) })).filter(s => s.km < 200).sort((a, b) => a.km - b.km).slice(0, 250);
  // us: a US station, by its state. A few have none: then by a neighbor that has one.
  rows = rows.map(({ km: far, st, ...s }) => ({ ...s, us: s.p === "noaa" && (st ? st !== "FM" : rows.some(o => o.st && o.st !== "FM" && km(o, s) < 40)) }));
  storage.set("near2", { lat: p.lat, lng: p.lng, at: now, rows });
  return rows;
}
const model = async p => { const m = await ask("/resolve", { provider: FES, latitude: p.lat, longitude: p.lng }), s = m?.station; return s ? { p: FES, id: s.id, n: "", lat: s.latitude, lng: s.longitude, z: s.timeZone } : null; };
async function coastOf(p, now) {
  const [a, b] = (await stationsNear(p, now)).map(s => ({ ...s, km: km(p, s) })).sort((x, y) => x.km - y.km);
  if (a && a.km <= 25 && (!b || a.km <= 0.6 * b.km)) return a;
  const near = a && a.km <= 150 ? a : null;
  try { return (await model(p)) ?? near; } catch (e) { if (near) return near; throw e; }
}
const event = (at, h, high) => ({ t: Date.parse(at), h: +h, k: high ? 1 : -1 });
const noaaTides = async (id, from, to) => ((await get(NOAA + "/api/prod/datagetter?product=predictions&application=tide-here&datum=MLLW&time_zone=gmt&units=metric&interval=hilo&format=json&station=" + id + "&begin_date=" + from + "&end_date=" + to, "the NOAA tides")).predictions ?? []).map(e => event(e.t.replace(" ", "T") + ":00Z", e.v, e.type === "H"));
const chsTides = async (id, from, to) => { const all = (await get(CHS + "/" + id + "/data?time-series-code=wlp-hilo&from=" + from + "&to=" + to, "the CHS tides")).map(e => [e.eventDate, +e.value]);
  return all.map(([at, h], i) => { const by = [all[i - 1], all[i + 1]].filter(Boolean).map(e => e[1]); return event(at, h, h > by.reduce((x, y) => x + y, 0) / by.length); }); };
async function tidesOf(s, now) {
  const today = dayOf(now, s.z), rowsFrom = first => Array.from({ length: 5 }, (_, i) => ({ date: isoDay(first + i), startUtc: new Date(midnightOf(first + i, s.z)).toISOString(), endUtc: new Date(midnightOf(first + i + 1, s.z)).toISOString() }));
  const from = midnightOf(today, s.z) - DAY, to = midnightOf(today + 5, s.z), plain = t => isoDay(Math.floor(t / DAY)).replace(/-/g, "");
  if (s.p === "noaa") return noaaTides(s.id, plain(from), plain(to));
  if (s.p === "chs") return chsTides(s.id, new Date(from).toISOString(), new Date(to).toISOString());
  const read = async first => { const f = await ask("/forecast", { provider: s.p, context: { input: { display: "Widget" }, place: { name: "Widget" }, coast: { name: "Widget" } }, station: s.p === FES ? { id: s.id, latitude: s.lat, longitude: s.lng, country: null } : { id: s.id }, timeZone: s.z, rows: rowsFrom(first) }); return f?.days ? [f.previousTide, ...f.days.flatMap(x => x.tides)].filter(Boolean).map(e => event(e.at, e.height, e.type === "high")) : []; };
  const all = await read(today), last = Date.UTC(yearOfDay(today), 11, 31) / DAY;
  // The Bureau's tables end with the year: near its end, ask for the last 5 days that they hold.
  return !all.length && s.p === BOM && today > last - 5 ? read(last - 4) : all;
}
async function placeOf(ctx) {
  const typed = typedPlace(ctx), pair = typed.match(/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/);
  if (!typed) { const here = await location.current({ maxAge: 600, place: true }); return { lat: +here.latitude.toFixed(4), lng: +here.longitude.toFixed(4), name: here.place?.city ?? here.place?.name ?? "" }; }
  if (pair) return Math.abs(pair[1]) <= 90 && Math.abs(pair[2]) <= 180 ? { lat: +pair[1], lng: +pair[2], name: typed } : null;
  const key = "place:" + typed.toLowerCase(), kept = storage.get(key, null);
  if (kept) return kept;
  const r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&q=" + encodeURIComponent(typed));
  if (!r.ok) throw new Error("HTTP " + r.status + " for the place");
  const all = await r.json(), towns = ["city", "town", "village", "hamlet", "municipality"], v = all[0]?.category === "boundary" ? all.find(x => x.category === "place" && towns.includes(x.type)) ?? all[0] : all[0];
  if (!v) return null;
  const a = v.address ?? {}, code = a["ISO3166-2-lvl4"], area = ["us", "ca", "au"].includes(a.country_code) && code ? code.split("-")[1] : a.country;
  const found = { lat: +v.lat, lng: +v.lon, name: (v.name || v.display_name.split(",")[0]) + (area ? ", " + area : "") };
  storage.set(key, found);
  return found;
}

// The colors, and the text and the button that all sizes share.
const ground = { light: "#0C1B2E", dark: "#081422" }, well = { light: "#0F2A39", dark: "#0B2230" };
const ink = "#FFFFFF", gray = "#FFFFFFB3", past = "#FFFFFFA6", accent = "#4FE0D0";
const t = (value, size, weight, more) => Text(`${value}`, { lineLimit: 1, color: ink, weight, font: size, ...more });
const second = (value, size = 15, more) => t(value, size, "regular", { color: gray, ...more });
const refreshButton = frameAlign => Button({ action: "refresh" }, Icon("arrow-clockwise", { width: 32, height: 32, frameAlign, font: 17, color: gray, label: "Refresh" }));
const SEA = { light: "#163846", dark: "#12313C" };   // the panel under the arrow
const M = 20, digits = { monospacedDigit: true }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
// Feet on the coasts of the US, meters everywhere else.
const US_ZONES = /^(America\/(New_York|Detroit|Chicago|Denver|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Puerto_Rico|St_Thomas)|Pacific\/(Honolulu|Guam|Saipan|Pago_Pago))$/;
const inFeet = s => (s.p === "noaa" ? !!s.us : s.p === FES && US_ZONES.test(s.z));
const ht = (m, ctx) => (ctx.state.d?.ft ?? ctx.units.system === "us" ? (m / 0.3048).toFixed(1) + " ft" : m.toFixed(2) + " m").replace("-", "−");
// A time of the coast as its digits and its AM or PM.
const clock = (ms, ctx, zone) => { const twelve = ctx.units.hours === 12, parts = formatOf(twelve ? ctx.locale : "en-GB", { hour: twelve ? "numeric" : "2-digit", minute: "2-digit", hourCycle: twelve ? "h12" : "h23", timeZone: zone }).formatToParts(new Date(ms));
  const half = parts.find(p => p.type === "dayPeriod")?.value.replace(/[.\s]/g, "") ?? ""; return { digits: parts.filter(p => p.type !== "dayPeriod").map(p => p.value).join("").trim(), half }; };
const time = (ms, ctx, zone) => { const c = clock(ms, ctx, zone); return c.digits + (c.half ? " " + c.half : ""); };
const turn = p => (p.k > 0 ? "High" : "Low");
// The time that is left, as "3h14m" or "14m".
const left = ms => { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + "h" + String(m % 60).padStart(2, "0") + "m" : m + "m"; };
const nextOf = ctx => (ctx.state.d?.tides ?? []).filter(p => p.t > ctx.now);
const EMPTY = { coast: ["Inland", "No coast nearby"], place: ["No match", "Place not found"], location: ["Off", "Location is off"], wait: ["–", "Finding coast"], late: ["–", "Tides on their way"] };
const emptyOf = ctx => EMPTY[ctx.state.d ? ctx.state.d.miss ?? "late" : "wait"];
const tidy = n => { const s = String(n).split(/[,(]/)[0].trim(); return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()) : s; };

// How today's range stands in the year's, as on the site: the 80, 90 and 95% lines of the high tides and the 5, 10 and 20% lines of the low ones.
async function yearOf(s, year) {
  const key = s.id + ":" + year, kept = storage.get("year", null);
  if (kept?.key === key) return kept;
  let hi, lo;
  if (s.p === "noaa" || s.p === "chs") {
    const all = (s.p === "noaa" ? await noaaTides(s.id, year + "0101", year + "1231") : await chsTides(s.id, year + "-01-01T00:00:00Z", year + 1 + "-01-01T00:00:00Z")).filter(e => new Date(e.t).getUTCFullYear() === year);
    const line = (k, q) => { const v = all.filter(e => e.k === k).map(e => e.h).sort((a, b) => a - b); return v.length < 100 ? NaN : v[Math.floor(q * v.length)]; };
    hi = [0.8, 0.9, 0.95].map(q => line(1, q)); lo = [0.05, 0.1, 0.2].map(q => line(-1, q));
  } else { const r = await ask("/extremity", { provider: s.p, station: s.p === FES ? { id: s.id, latitude: s.lat, longitude: s.lng } : { id: s.id }, year }); hi = [8, 9, 10].map(i => r?.high?.[i]); lo = [2, 3, 4].map(i => r?.low?.[i]); }
  if (![...hi, ...lo].every(Number.isFinite) || hi[1] <= lo[1]) return null;
  const found = { key, hi, lo };
  storage.set("year", found);
  return found;
}

// The site's arrow, in its box of 48 x 80: up to a high tide, down to a low one. The aqua fill rises to the high tide and sinks to the low one, by time.
// Its two ends are today's highest and lowest tide on the year's scale. A blue or amber edge marks a tide among the year's highest or lowest 20%, a thick one 5%.
const HIGH = "#6DB3FF", LOW = "#FFB454";
const arrow = (w, h, ctx) => {
  const d = ctx.state.d, nx = nextOf(ctx)[0], frame = { width: w, height: h, cornerRadius: 14, background: SEA };
  if (!nx) return ZStack(frame, Icon("waves", { font: 28, color: gray, label: "No tide" }));
  const today = d.tides.filter(p => dayOf(p.t, d.zone) === dayOf(ctx.now, d.zone)), of = k => today.filter(p => p.k === k).map(p => p.h), high = Math.max(...of(1)), low = Math.min(...of(-1)), y = d.year;
  const at = v => Math.min(1, Math.max(0, (y.hi[1] - v) / (y.hi[1] - y.lo[1]))), scaled = y && high > low && Number.isFinite(high - low), top = scaled ? 1 + 78 * at(high) : 9, bottom = scaled ? 1 + 78 * at(low) : 71;
  const up = nx.k > 0, tip = up ? top : bottom, tail = up ? bottom : top, wing = tip + (tail - tip) * 0.4, shape = [[24, tip], [42, wing], [32, wing], [32, tail], [16, tail], [16, wing], [6, wing]];
  const before = d.tides.filter(p => p.t <= ctx.now).pop(), gone = before && before.k !== nx.k ? (ctx.now - before.t) / (nx.t - before.t) : null, cut = gone == null ? null : bottom - (bottom - top) * (up ? gone : 1 - gone);
  // The part of the arrow under the level of the fill.
  const filled = cut == null ? [] : shape.flatMap((a, i) => { const b = shape[(i + 1) % shape.length], inA = a[1] >= cut, inB = b[1] >= cut, cross = inA === inB ? [] : [[a[0] + (b[0] - a[0]) * (cut - a[1]) / (b[1] - a[1]), cut]]; return inA ? [a, ...cross] : cross; });
  const line = p => [...p.map(([x, v], i) => [i ? "L" : "M", x / 48, v / 80]), ["Z"]], draw = (p, o) => Path({ d: line(p), width: w, height: h - 14, offset: { x: 0, y: 7 }, ...o });
  const edge = (on, thick, fill, y) => (on ? Rectangle({ fill, width: w, height: thick ? 6 : 3, offset: { x: 0, y: y ? h - (thick ? 6 : 3) : 0 } }) : null);
  return ZStack({ ...frame, align: "topLeading", frameAlign: "topLeading", label: up ? "Rising tide" : "Falling tide" },
    y ? edge(high >= y.hi[0], high >= y.hi[2], HIGH, 0) : null, y ? edge(low <= y.lo[2], low <= y.lo[0], LOW, 1) : null,
    draw(shape, { fill: "#FFFFFF2E" }), filled.length > 2 ? draw(filled, { fill: accent }) : null, draw(shape, { stroke: ink, lineWidth: 2 }));
};

widget = {
  layout: 2,
  settings: { location: { title: "Location", type: "text", default: "", reload: true } },
  perSettings: ["d"],
  initialState: { d: null },
  refreshMinutes: 60,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    let p;
    try { p = await placeOf(ctx); } catch (e) { if (ctx.state.d && !typedPlace(ctx)) { ctx.state.d = { miss: "location", name: "Location" }; return; } throw e; }
    if (!p) { ctx.state.d = { miss: "place", name: "Location" }; return; }
    let s = await coastOf(p, ctx.now);
    if (s?.p === "chs") s = { ...s, z: (await get(CHS + "/" + s.id + "/metadata", "the CHS station")).timeZoneCode };
    let tides = s ? await tidesOf(s, ctx.now) : [];
    if (s && s.p !== FES && !tides.some(e => e.t > ctx.now)) { const m = await model(p); if (m) { s = m; tides = await tidesOf(s, ctx.now); } }   // no official table for these days: the model
    if (!s) { ctx.state.d = { miss: "coast", name: p.name || "Here" }; return; }
    if (!tides.length) throw new Error("No tides for this coast");
    let year = null;
    try { year = await yearOf(s, yearOfDay(dayOf(ctx.now, s.z))); } catch (e) { console.log("no year scale"); }   // without it the arrow stands centered, as on the site
    ctx.state.d = { name: p.name || tidy(s.n) || "Here", from: s.n ? tidy(s.n) : "", zone: s.z, ft: inFeet(s), lat: s.lat, lng: s.lng, at: ctx.now, year, tides: tides.sort((a, b) => a.t - b.t).slice(0, 32) };
  },
  timeline(ctx) {
    // Small counts down in steps of 5 minutes, the least that iOS allows, set so that they end at the turn of the tide.
    if (ctx.family === "small") { const five = 300000, all = nextOf(ctx), at = []; let last = ctx.now;
      for (const p of all) { for (let t = p.t - Math.floor((p.t - last - 1) / five) * five; t < p.t && at.length < 56; t += five) if (t - last >= five || !at.length) at.push(last = t); if (at.length >= 56) break; at.push(last = p.t + 1000); }
      return at.map(t => ({ at: t, state: {} })); }
    const half = HOUR / 2, first = Math.ceil((ctx.now + 1000) / half) * half, end = first + 11 * half; return [...Array.from({ length: 12 }, (_, i) => first + i * half), ...nextOf(ctx).map(p => p.t + 1000).filter(at => at < end)].sort((a, b) => a - b).map(at => ({ at, state: {} })); },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const n = nextOf(ctx)[0]; return VStack({ spacing: 0 }, Icon(n ? (n.k > 0 ? "arrow-fat-up" : "arrow-fat-down") : "waves", { font: 20, style: n ? "fill" : "bold", label: n ? (n.k > 0 ? "Rising" : "Falling") : "Tide" }), Text(n ? clock(n.t, ctx, ctx.state.d.zone).digits : "–", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const d = ctx.state.d, n = nextOf(ctx)[0], line = s => Text(s, { font: 15, lineLimit: 1, minScale: 0.8 });
      return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(d?.name ?? "Tide", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.8 }), line(n ? turn(n) + " " + time(n.t, ctx, d.zone) : emptyOf(ctx)[1]), n ? line((n.k > 0 ? "Rising to " : "Falling to ") + ht(n.h, ctx)) : null); },
    inline: ctx => { const n = nextOf(ctx)[0]; return Text(n ? (n.k > 0 ? "Rising, high " : "Falling, low ") + time(n.t, ctx, ctx.state.d.zone) : "No tide here"); },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, wide = f === "extraWide", xl = f === "extraLarge", tall = wide || xl || f === "large", small = f === "small", big = wide || xl;
    const d = ctx.state.d, all = d?.tides ?? [], zone = d?.zone ?? ctx.timeZone, today = dayOf(ctx.now, zone), next = nextOf(ctx), nx = next[0], PW = wide ? W / 2 : W;   // PW: the width of the arrow's side
    const root = { ...FULL, fullBleed: true, align: "topLeading", lineGap: 3, tint: accent, color: ink, containerBackground: { linear: [ground, ground] } }, name = second(d?.name || "Tide here", 15, { minScale: 0.87 }), [word, why] = nx ? [] : emptyOf(ctx);
    if (small && nx) return ZStack(root, pin(
      box(M, M, W - 2 * M, 18, name), box(16, 43, 42, 103, arrow(42, 103, ctx)),
      box(66, 43, W - 66 - 12, 103, VStack({ align: "leading", spacing: 4, ...FULL, frameAlign: "leading" },
        VStack({ align: "leading", spacing: 2 }, t(nx.k > 0 ? "Rising" : "Falling", 20, "bold", { accentable: true }), second("to " + ht(nx.h, ctx), 13)),
        VStack({ align: "leading", spacing: 2 }, second(turn(nx) + " in", 13), t(left(nx.t - ctx.now), 17, "semibold", { color: accent, ...digits }), second("at " + time(nx.t, ctx, zone), 13))))));

    // The words beside the arrow: when the tide turns next as the hero, its height, and today's tides as the site lists them.
    const c = nx ? clock(nx.t, ctx, zone) : null, size = big ? 34 : 28, stale = d?.at && ctx.now - d.at > 2 * HOUR;
    const hero = VStack({ align: "leading", spacing: 2 }, name, HStack({ spacing: 4, align: "baseline" }, t(c ? c.digits : word, size, "bold", { contentTransition: "numericText", accentable: true }), c?.half ? t(c.half, 15, "semibold") : null));
    if (small) return ZStack(root, pin(box(M, M, W - 2 * M, H - 2 * M, VStack({ align: "leading", spacing: 4, ...FULL, frameAlign: "topLeading" }, hero, second(why, 13, { color: accent }), Spacer({ minLength: 0 }), Icon("waves", { font: 28, color: gray, label: "No tide" })))));
    const [aw, ah] = { medium: [78, H - 32], large: [96, 160], extraLarge: [120, 204], extraWide: [132, nx ? 244 : H - 32] }[f], x = 16 + aw + 16, turns = all.filter(p => dayOf(p.t, zone) === today).slice(-4), font = big ? 15 : 13;
    const lead = nx ? t((nx.k > 0 ? "Rising to high, " : "Falling to low, ") + ht(nx.h, ctx), 15, "semibold", { color: accent }) : t(why, 15, "semibold");
    const rest = !nx ? (d ? second("Set a beach in Edit Widget", 15, { lineLimit: 2 }) : null)
      : !tall ? VStack({ align: "leading", spacing: 4 }, stale ? Text({ date: d.at, style: "relative" }, { font: 13, color: gray, lineLimit: 1 }) : null, next.slice(1, stale ? 2 : 3).map(p => second(turn(p) + " " + time(p.t, ctx, zone) + ", " + ht(p.h, ctx), 13)))
      : VStack({ align: "leading", spacing: big ? 8 : 4, padding: { top: big ? 8 : 4 }, ...LEFT }, turns.map(p => HStack({ spacing: 8, ...LEFT }, t(time(p.t, ctx, zone), font, "semibold", { width: big ? 78 : 66, frameAlign: "leading", color: p === nx ? accent : p.t < ctx.now ? past : ink, ...digits }), second(turn(p) + " " + ht(p.h, ctx), font, { color: p.t < ctx.now ? past : gray }))));
    const beside = VStack({ align: "leading", spacing: big || !tall || !nx ? 6 : 4, ...LEFT }, hero, lead, rest);
    const head = [box(16, 16, aw, ah, Link(SITE + "/", arrow(aw, ah, ctx))), box(x, M, PW - x - M, ah, beside), wide ? null : box(W - M - 32, M, 32, 32, refreshButton("topTrailing"))];
    if (!tall) return ZStack(root, pin(head));

    // Extra large: the sun and the moon at that coast. Large and up: the tides of the days to come.
    const start = midnightOf(today, zone), sun = d?.lat != null ? sunOf((start + midnightOf(today + 1, zone)) / 2, d.lat, d.lng) : null, cells = [["Sunrise", sun ? time(sun[0], ctx, zone) : "None"], ["Sunset", sun ? time(sun[1], ctx, zone) : "None"], ["Moon", Math.round(moonLit(ctx.now) * 100) + "% lit"]];
    const sky = big && nx ? VStack({ align: "leading", padding: 12, cornerRadius: 16, background: well, width: PW - 32, height: 62, offset: { x: 16, y: xl ? 232 : H - 78 } }, HStack({ spacing: 8, align: "top", maxWidth: "infinity" },
      cells.map(([k, v], i) => { const a = i === 2 ? "trailing" : "leading"; return VStack({ align: a, spacing: 4, maxWidth: "infinity", frameAlign: a }, second(k, 13), t(v, 13, "semibold", digits)); }))) : null;
    const later = all.filter(p => p.t > ctx.now && dayOf(p.t, zone) > today), top = wide ? M : xl ? (nx ? 302 : 220) : 184, end = xl || wide ? 10 : 12, room = H - top - end - 32, n = Math.max(2, Math.floor(room / (wide ? 42 : 32))), rh = Math.floor(room / n * 10) / 10;
    const row = p => HStack({ spacing: 8, height: rh, maxWidth: "infinity" }, second(formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(p.t)), 15, { color: past, width: 40, frameAlign: "leading" }),
      t(time(p.t, ctx, zone), 15, "semibold", { width: 82, frameAlign: "leading", ...digits }), second(turn(p), 15, LEFT), second(ht(p.h, ctx), 15, { width: 72, frameAlign: "trailing", ...digits }));
    const list = later.length
      ? List({ id: "tides", spacing: 0, tint: ink, padding: { horizontal: M, bottom: end, top: wide ? top : 0 } }, Header({ spacing: 8, height: 32, padding: { trailing: wide ? 32 : 0 } }, t(d.from ? d.from + " tides" : "Modeled tides", 17, "semibold", { minScale: 0.76, ...LEFT })), later.map(row))
      : VStack({ ...FULL, spacing: 8, background: well, cornerRadius: 16, margin: { horizontal: 16, bottom: 16, top: wide ? 60 : 8 } }, Icon("waves", { font: 40, color: accent }), second(nx ? "No more days yet" : "Tides show at the coast"));
    return wide ? HStack({ ...root, spacing: 0 }, ZStack({ width: PW, height: H, align: "topLeading" }, pin(head, sky)), ZStack({ align: "topTrailing", ...FULL }, list, VStack({ padding: { top: M, trailing: M } }, refreshButton(later.length ? "trailing" : "topTrailing"))))
      : ZStack(root, pin(head, sky), VStack({ spacing: 0, ...FULL }, Spacer({ height: top, minLength: top }), list));
  },
};
