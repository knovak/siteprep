// Settings files and presets (beta): the data object, its YAML file, and the
// presets/*.yaml files the build embeds. Pure-module tests, no browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  SETTINGS_FIELDS, defaultSettings, settingsToYaml, settingsFromYaml,
  settingsParseYaml, settingsParseDate, settingsFormatDate,
  settingsParseTime, settingsFormatTime, settingsToQuery, settingsFromQuery,
  SETTINGS_PANEL, SETTINGS_PANEL_MAX, SETTINGS_DESCRIPTION_MAX, settingsWithoutPanel,
  settingsFromJson, settingsFromText, settingsPresetCheck, settingsIsIsoDate, SETTINGS_PRESET_TEXT, SETTINGS_TEXT_MAX,
} from "../src/settings.js";
import { DEFAULT_VIEW } from "../src/render.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const choicesOf = (section, key) => SETTINGS_FIELDS.find((x) => x.section === section && x.key === key).options;

test("dates: every day of the year survives a round trip", () => {
  for (let doy = 1; doy <= 365; doy++) {
    assert.equal(settingsParseDate(settingsFormatDate(doy)), doy);
  }
  assert.equal(settingsFormatDate(293), "Oct 20");
});

test("dates: the spellings a person might type", () => {
  assert.equal(settingsParseDate("Oct 20"), 293);
  assert.equal(settingsParseDate("October 20"), 293);
  assert.equal(settingsParseDate("20 Oct"), 293);
  assert.equal(settingsParseDate("10-20"), 293);
  assert.equal(settingsParseDate("mar 15"), 74);
  assert.equal(settingsParseDate("Jun 20"), 171);
  assert.equal(settingsParseDate("Feb 29"), null);   // the model's year has 365 days
  assert.equal(settingsParseDate("Oct 32"), null);
  assert.equal(settingsParseDate("Octember 3"), null);
  assert.equal(settingsParseDate("tomorrow"), null);
});

test("times: clock and twilight-relative forms", () => {
  assert.deepEqual(settingsParseTime("21:30"), { clock: 1290 });
  assert.deepEqual(settingsParseTime("0:05"), { clock: 5 });
  assert.deepEqual(settingsParseTime("sunset"), { ref: "sunset", offsetMin: 0 });
  assert.deepEqual(settingsParseTime("sunset +30"), { ref: "sunset", offsetMin: 30 });
  assert.deepEqual(settingsParseTime("Sunset + 60 min"), { ref: "sunset", offsetMin: 60 });
  assert.deepEqual(settingsParseTime("sunrise -30"), { ref: "dawn", offsetMin: -30 });
  assert.deepEqual(settingsParseTime("dawn -60"), { ref: "dawn", offsetMin: -60 });
  assert.equal(settingsParseTime("24:00"), null);
  assert.equal(settingsParseTime("12:75"), null);
  assert.equal(settingsParseTime("noon"), null);
  assert.equal(settingsParseTime("sunset +999"), null);
  for (const t of [{ clock: 0 }, { clock: 1439 }, { ref: "sunset", offsetMin: 0 },
                   { ref: "sunset", offsetMin: 60 }, { ref: "dawn", offsetMin: -30 }]) {
    assert.deepEqual(settingsParseTime(settingsFormatTime(t)), t);
  }
});

test("defaults match the page's own starting values", () => {
  // The controls in index.html and the renderer's DEFAULT_VIEW are where the
  // simulator's defaults live. A default that changes there has to change in
  // SETTINGS_FIELDS too, or a preset would no longer mean "the defaults".
  const html = read("../src/index.html");
  const attr = (id, name) => {
    const tag = html.match(new RegExp(`<input id="${id}"[^>]*>`));
    assert.ok(tag, `control #${id} is in index.html`);
    const m = tag[0].match(new RegExp(`\\b${name}="([^"]*)"`));
    return m ? m[1] : null;
  };
  const checked = (id) => / checked/.test(html.match(new RegExp(`<input id="${id}"[^>]*>`))[0]);
  const selected = (id) => {
    const block = html.match(new RegExp(`<select id="${id}">[\\s\\S]*?</select>`))[0];
    return block.match(/<option value="([^"]*)" selected>/)[1];
  };
  const d = defaultSettings();

  assert.equal(d.observer.latitude, +attr("lat", "value"));
  assert.equal(d.observer.date, +attr("date", "value"));
  assert.equal(d.observer.hold_time_to_twilight, checked("timelock"));
  assert.equal(d.constellation.sso_percent, +attr("sso", "value"));
  assert.equal(d.constellation.shells, selected("shells"));
  assert.equal(d.constellation.brightness_mag, +attr("brightness", "value") / 10);
  assert.equal(d.observer.latitude, +attr("lat-num", "value"));
  assert.equal(d.constellation.plane_layout, selected("planes"));
  assert.equal(d.constellation.plane_spread_deg, +attr("planespread", "value") / 4);
  assert.equal(d.constellation.brightness_scatter_mag, +attr("scatter", "value") / 10);
  assert.equal(d.constellation.phase_law, selected("phaselaw"));
  assert.equal(d.constellation.launch_trains, +attr("trains", "value"));
  assert.equal(d.constellation.clustering, checked("clusteron"));
  assert.equal(d.display.view, selected("viewmode"));
  assert.equal(d.display.sky_limit_mag, +attr("starlim", "value") / 10);
  assert.equal(d.display.ambient_light, +attr("ambient", "value"));
  assert.equal(d.display.moon, selected("moon"));
  assert.equal(d.display.moon_age_days, +attr("moonage", "value") / 10);
  assert.equal(d.observer.year, +attr("year", "value"));
  assert.equal(d.advanced.naked_eye_threshold, selected("eyemodel"));
  assert.equal(d.display.show_stars, checked("show-stars"));
  assert.equal(d.display.long_exposure, checked("longexp"));
  assert.equal(d.advanced.seed, +attr("seed", "value"));
  assert.equal(d.advanced.tint_by_orbit_family, checked("tint"));
  assert.equal(d.advanced.mark_celestial_pole, checked("markpole"));
  assert.equal(d.advanced.satellites_move_in_fast_forward, checked("shimmer"));
  assert.equal(d.advanced.cluster_membership_variation, +attr("cvar", "value") / 100);
  assert.equal(d.advanced.cluster_diameter_variation, +attr("cdvar", "value") / 100);

  assert.equal(d.display.view, DEFAULT_VIEW.mode);
  assert.equal(d.display.facing, DEFAULT_VIEW.centerAz);
  assert.equal(d.display.look_altitude, DEFAULT_VIEW.centerAlt);
  assert.equal(d.display.field_of_view, DEFAULT_VIEW.fovDeg);

  // ranges of the plain sliders
  const range = (section, key) => {
    const f = SETTINGS_FIELDS.find((x) => x.section === section && x.key === key);
    return [f.min, f.max];
  };
  assert.deepEqual(range("observer", "latitude"), [+attr("lat", "min"), +attr("lat", "max")]);
  assert.deepEqual(range("constellation", "sso_percent"), [+attr("sso", "min"), +attr("sso", "max")]);
  assert.deepEqual(range("constellation", "launch_trains"), [+attr("trains", "min"), +attr("trains", "max")]);
  assert.deepEqual(range("constellation", "brightness_mag"),
    [+attr("brightness", "min") / 10, +attr("brightness", "max") / 10]);
  assert.deepEqual(range("display", "sky_limit_mag"),
    [+attr("starlim", "min") / 10, +attr("starlim", "max") / 10]);
  assert.deepEqual(range("observer", "latitude"), [+attr("lat-num", "min"), +attr("lat-num", "max")]);
  assert.deepEqual(range("constellation", "plane_spread_deg"),
    [+attr("planespread", "min") / 4, +attr("planespread", "max") / 4]);
  assert.deepEqual(range("constellation", "brightness_scatter_mag"),
    [+attr("scatter", "min") / 10, +attr("scatter", "max") / 10]);
  assert.deepEqual(range("display", "ambient_light"), [+attr("ambient", "min"), +attr("ambient", "max")]);
  assert.deepEqual(range("display", "moon_age_days"), [+attr("moonage", "min") / 10, +attr("moonage", "max") / 10]);
  assert.deepEqual(range("observer", "year"), [+attr("year", "min"), +attr("year", "max")]);

  // every choice a file may name is a choice on the page
  const options = (id) => [...html.match(new RegExp(`<select id="${id}">[\\s\\S]*?</select>`))[0]
    .matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
  const choices = (section, key) => SETTINGS_FIELDS.find((x) => x.section === section && x.key === key).options;
  assert.deepEqual(options("shells"), choices("constellation", "shells"));
  assert.deepEqual(options("planes"), choices("constellation", "plane_layout"));
  assert.deepEqual(options("phaselaw"), choices("constellation", "phase_law"));
  assert.deepEqual(options("eyemodel"), choices("advanced", "naked_eye_threshold"));
  assert.deepEqual(options("moon"), choices("display", "moon"));
  assert.deepEqual(options("viewmode"), choices("display", "view"));
});

test("reading: a bare off is the choice named off, where there is one", () => {
  // The YAML reader takes off, on, yes and no as true or false. "moon: off"
  // has to mean the Moon setting named off; an export writes it that way.
  const got = settingsFromYaml("display:\n  moon: off\n  show_stars: off\n");
  assert.deepEqual(got.errors, []);
  assert.equal(got.settings.display.moon, "off");
  assert.equal(got.settings.display.show_stars, false);
  assert.equal(settingsFromYaml('display:\n  moon: "date"\n').settings.display.moon, "date");
  assert.equal(settingsFromYaml("display:\n  moon: Phase\n").settings.display.moon, "phase");
  // a choice with no such option still refuses it
  assert.match(settingsFromYaml("display:\n  view: off\n").errors[0], /expected one of horizon, perspective, fisheye/);
  // and a link reads the same way
  assert.equal(settingsFromQuery("display.moon=off&display.moon_age_days=3").settings.display.moon, "off");
  assert.equal(settingsFromQuery("display.moon=phase&observer.year=2027").settings.observer.year, 2027);
});

test("the defaults of the model settings are the data file's values", () => {
  // The page passes these to the model on every build of the constellation.
  // If a default here drifted from the data file, the opening view would no
  // longer be the constellation the golden fixtures freeze.
  const data = JSON.parse(read("../data/sbdc-data.json"));
  const d = defaultSettings();
  assert.equal(d.constellation.plane_spread_deg * 4, data.scenario.ssoLtanSpreadMinutes.value);
  assert.equal(d.constellation.brightness_scatter_mag, data.photometry.m0Sigma.value);
  assert.equal(d.constellation.brightness_mag, data.photometry.referenceBrightness.value.default);
  for (const key of choicesOf("constellation", "shells")) {
    if (key !== "custom") assert.ok(data.scenario.shellPresets.value[key], `shell option ${key} is in the data file`);
  }
  assert.deepEqual(Object.keys(data.scenario.planeLayouts.value), choicesOf("constellation", "plane_layout"));
  assert.deepEqual(Object.keys(data.photometry.phaseLaws.value), choicesOf("constellation", "phase_law"));
  // ambient light: one entry for each Bortle class the control offers
  const ambient = SETTINGS_FIELDS.find((x) => x.section === "display" && x.key === "ambient_light");
  const classes = Object.keys(data.skyBrightness.artificialByBortle.value).map(Number);
  assert.deepEqual(classes, Array.from({ length: ambient.max - ambient.min + 1 }, (_, k) => ambient.min + k));
  assert.equal(data.skyBrightness.artificialByBortle.value[String(d.display.ambient_light)], null,
    "the default class adds no light");
  assert.equal(d.display.sky_limit_mag, data.limitingMagnitude.userLimitingMagCap.value);
  assert.ok(data.limitingMagnitude.closedForm.value.a > 0, "the schaefer threshold is in the data file");
});

test("an exported file reads back as the same settings", () => {
  const s = defaultSettings();
  assert.deepEqual(settingsFromYaml(settingsToYaml(s)).settings, s);

  Object.assign(s.observer, { latitude: -24, date: 171, time: { clock: 1290 }, hold_time_to_twilight: true });
  Object.assign(s.constellation, {
    satellites: 63000, sso_percent: 45, shells: "custom", custom_shells: "550:0.5, 1200:0.5",
    brightness_mag: -2.5, launch_trains: 0, clustering: true, satellites_per_cluster: 398,
    cluster_diameter_km: 4.7,
  });
  Object.assign(s.display, {
    view: "fisheye", facing: 271.3, look_altitude: -5, field_of_view: 20, sky_limit_mag: 4.2,
    show_stars: false, long_exposure: true,
  });
  Object.assign(s.advanced, {
    seed: -987654321, tint_by_orbit_family: true, mark_celestial_pole: false,
    satellites_move_in_fast_forward: false, cluster_membership_variation: 0.05,
    cluster_diameter_variation: 1,
  });
  const text = settingsToYaml(s, { name: "Night: all changed # really", date: "2026-11-11" });
  const back = settingsFromYaml(text);
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.notes, []);
  assert.deepEqual(back.settings, s);
  assert.equal(back.name, "Night: all changed # really");
  assert.match(text, /^# Exported 2026-11-11\.$/m);
});

test("an exported file lists every setting once, with a comment line a person can follow", () => {
  const text = settingsToYaml(defaultSettings());
  for (const f of SETTINGS_FIELDS) {
    const hits = text.match(new RegExp(`^  ${f.key}: `, "gm")) || [];
    assert.equal(hits.length, 1, `${f.section}.${f.key} is written once`);
  }
  assert.match(text, /^observer:$/m);
  assert.match(text, /^  time: sunset \+30 +# /m);
  assert.match(text, /^  date: Jun 21 +# /m);
  assert.doesNotMatch(text, /^name:/m);
});

test("a key left out of a file takes its default", () => {
  const got = settingsFromYaml("observer:\n  latitude: -24\n");
  const want = defaultSettings();
  want.observer.latitude = -24;
  assert.deepEqual(got.settings, want);
  assert.equal(got.name, null);
});

test("reading: comments, quotes, blank lines, CRLF and a byte-order mark", () => {
  const text = "﻿# a comment\r\n---\r\nname: 'Ken''s sky'   # trailing comment\r\n\r\n" +
    "observer:\r\n    latitude:   12   # indented by four\r\n    time: \"06:15\"\r\n" +
    "constellation:\r\n  custom_shells: \"600:1 # not a comment\"\r\n  CLUSTERING: Yes\r\n";
  const got = settingsFromYaml(text);
  assert.deepEqual(got.errors, []);
  assert.equal(got.name, "Ken's sky");
  assert.equal(got.settings.observer.latitude, 12);
  assert.deepEqual(got.settings.observer.time, { clock: 375 });
  assert.equal(got.settings.constellation.custom_shells, "600:1 # not a comment");
  assert.equal(got.settings.constellation.clustering, true);
});

test("reading: a value out of range is moved into range and reported", () => {
  const got = settingsFromYaml("observer:\n  latitude: 95\nconstellation:\n  satellites: 5\n");
  assert.deepEqual(got.errors, []);
  assert.equal(got.settings.observer.latitude, 90);
  assert.equal(got.settings.constellation.satellites, 10000);
  assert.equal(got.notes.length, 2);
  assert.match(got.notes[0], /^line 2: observer\.latitude is outside -90 to 90; using 90$/);
});

test("reading: an unknown key is ignored and reported", () => {
  const got = settingsFromYaml("observer:\n  latitude: 10\n  longitude: 74\ncolour: red\n");
  assert.deepEqual(got.errors, []);
  assert.equal(got.settings.observer.latitude, 10);
  assert.deepEqual(got.notes, [
    'line 3: "observer.longitude" is not a setting and was ignored',
    'line 4: "colour" is not a setting and was ignored',
  ]);
});

test("reading: a file with a mistake is refused, with the line of each mistake", () => {
  const got = settingsFromYaml(
    "observer:\n  latitude: north\n  date: Feb 30\n\ttime: 9\n  hold_time_to_twilight: maybe\n" +
    "constellation:\n  shells: wide\n  - item\n  satellites 5\n");
  assert.equal(got.settings, null);
  assert.deepEqual(got.errors, [
    "line 2: observer.latitude: expected a number",
    "line 3: observer.date: expected a month and day, such as Oct 20",
    "line 4: indent with spaces, not tabs",
    "line 5: observer.hold_time_to_twilight: expected true or false",
    "line 7: constellation.shells: expected one of low, mid, spread, filed-sso, custom",
    "line 8: lists are not used in a settings file",
    'line 9: expected "key: value", found "satellites 5"',
  ]);
});

test("reading: repeated keys, stray indentation and empty files are refused", () => {
  assert.match(settingsFromYaml("observer:\n  latitude: 1\n  latitude: 2\n").errors[0], /appears twice/);
  assert.match(settingsFromYaml("  latitude: 1\n").errors[0], /not under a section/);
  assert.match(settingsFromYaml("name: x\n  latitude: 1\n").errors[0], /not under a section/);
  assert.match(settingsFromYaml("").errors[0], /no settings/);
  assert.match(settingsFromYaml("# only a comment\n").errors[0], /no settings/);
  assert.match(settingsFromYaml('name: "unfinished\n').errors[0], /closing/);
  assert.match(settingsFromYaml("{\"observer\": {\"latitude\": 3}}").errors[0], /expected "key: value"/);
});

test("reading: custom shells need a shell list", () => {
  const bad = settingsFromYaml("constellation:\n  shells: custom\n");
  assert.equal(bad.settings, null);
  assert.match(bad.errors[0], /custom_shells needs/);
  const good = settingsFromYaml("constellation:\n  shells: custom\n  custom_shells: \"550:0.5, 1200:0.5\"\n");
  assert.deepEqual(good.errors, []);
  assert.equal(good.settings.constellation.shells, "custom");
});

test("the YAML subset keeps line numbers and types", () => {
  const { values, errors } = settingsParseYaml("a: 1\nb:\n  c: -2.5\n  d: off\n  e: text here\n  f: ~\n");
  assert.deepEqual(errors, []);
  assert.deepEqual(values.get("a"), { value: 1, line: 1 });
  assert.deepEqual(values.get("b.c"), { value: -2.5, line: 3 });
  assert.deepEqual(values.get("b.d"), { value: false, line: 4 });
  assert.deepEqual(values.get("b.e"), { value: "text here", line: 5 });
  assert.deepEqual(values.get("b.f"), { value: null, line: 6 });
});

/* ------------------------- links ------------------------- */

test("a link holds the settings that differ from the defaults, and reads back the same", () => {
  assert.equal(settingsToQuery(defaultSettings()), "", "the opening view needs no settings in its link");

  const s = defaultSettings();
  Object.assign(s.observer, { latitude: 37.2, date: 265, time: { ref: "sunset", offsetMin: 80 } });
  Object.assign(s.constellation, {
    satellites: 500000, sso_percent: 100, shells: "filed-sso", plane_layout: "filed", plane_spread_deg: 10,
    brightness_mag: 6.2, brightness_scatter_mag: 0, phase_law: "mini", launch_trains: 0,
  });
  Object.assign(s.display, { facing: 315, look_altitude: 25, field_of_view: 90, sky_limit_mag: 6.5 });
  const query = settingsToQuery(s, { name: "A name, with a comma & an ampersand" });
  assert.ok(!/[ "#]/.test(query), "nothing in a link needs quoting: " + query);
  const back = settingsFromQuery("#" + query);
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.notes, []);
  assert.equal(back.name, "A name, with a comma & an ampersand");
  assert.deepEqual(back.settings, s);

  // a clock time and a custom shell list are written without YAML quotes
  const t = defaultSettings();
  t.observer.time = { clock: 21 * 60 + 30 };
  t.constellation.shells = "custom";
  t.constellation.custom_shells = "550:0.5, 1200:0.5";
  assert.deepEqual(settingsFromQuery(settingsToQuery(t)).settings, t);
});

test("a link with a mistake is refused, with the item of each mistake", () => {
  const got = settingsFromQuery("observer.latitude=north&display.facing=315&observer.date&display.facing=10");
  assert.equal(got.settings, null);
  assert.deepEqual(got.errors, [
    "item 1: observer.latitude: expected a number",
    'item 3: expected "key=value", found "observer.date"',
    'item 4: "display.facing" appears twice',
  ]);
  assert.match(settingsFromQuery("").errors[0], /no settings/);
  assert.match(settingsFromQuery("#").errors[0], /no settings/);
  assert.match(settingsFromQuery("observer.date=%E0%A4%A").errors[0], /not readable/);
  // an unknown key is reported and the rest is used, as in a file
  const loose = settingsFromQuery("observer.latitude=12.5&utm_source=mail");
  assert.deepEqual(loose.errors, []);
  assert.equal(loose.settings.observer.latitude, 12.5);
  assert.deepEqual(loose.notes, ['item 2: "utm_source" is not a setting and was ignored']);
});

/* ------------------------- the preset files ------------------------- */

const presetFiles = readdirSync(new URL("../presets/", import.meta.url))
  .filter((name) => /\.(ya?ml|json)$/.test(name)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const presets = presetFiles.map((file) => ({ file, ...settingsFromText(read(`../presets/${file}`)) }));

test("every preset file reads cleanly and has a name of its own", () => {
  assert.ok(presets.length > 0, "there is at least one preset");
  for (const p of presets) {
    assert.deepEqual(p.errors, [], `${p.file} has no errors`);
    assert.deepEqual(p.notes, [], `${p.file} has nothing ignored or moved into range`);
    assert.ok(p.name, `${p.file} has a name`);
    assert.ok(p.description, `${p.file} has a description`);
    assert.ok(p.description.length <= SETTINGS_DESCRIPTION_MAX, `${p.file}: the description is one or two sentences`);
  }
  assert.equal(new Set(presets.map((p) => p.name)).size, presets.length, "preset names are unique");
  // the build's own rule, which the page applies to cloud presets as well
  const names = new Set();
  for (const p of presets) {
    assert.deepEqual(settingsPresetCheck(p, names), { errors: [], notes: [] }, p.file);
    names.add(p.name);
  }
});

test("the place presets: place, date and time, and nothing else", () => {
  const want = [
    ["New York City, 30 minutes after sunset, October 20",
      { latitude: 40.7, date: "Oct 20", time: { ref: "sunset", offsetMin: 30 } }],
    ["Taos, New Mexico, 30 minutes before sunrise, March 15",
      { latitude: 36.4, date: "Mar 15", time: { ref: "dawn", offsetMin: -30 } }],
    ["Alice Springs Australia, 60 minutes after sunset, June 20",
      { latitude: -23.7, date: "Jun 20", time: { ref: "sunset", offsetMin: 60 } }],
  ];
  const places = presets.slice(0, want.length);
  assert.deepEqual(places.map((p) => p.name), want.map((w) => w[0]));
  places.forEach((p, i) => {
    const expected = defaultSettings();
    expected.observer.latitude = want[i][1].latitude;
    expected.observer.date = settingsParseDate(want[i][1].date);
    expected.observer.time = want[i][1].time;
    assert.deepEqual(p.settings, expected, `${p.file} differs from the defaults only in place, date and time`);
  });
});

test("the sdross0 presets: that project's constellation, with its two brightness models", () => {
  const sdross0 = presets.filter((p) => /^sdross0 /.test(p.name));
  assert.deepEqual(sdross0.map((p) => p.name), [
    "sdross0 default, no mitigation - 37.2 N, 80 minutes after sunset, September 22",
    "sdross0 default, optimistic mitigation - 37.2 N, 80 minutes after sunset, September 22",
    "sdross0 optimistic mitigation - 37.2 N, 92 minutes after sunset, December 21",
  ]);
  assert.equal(presets.length, 6, "three place presets and three sdross0 presets");
  for (const p of sdross0) {
    // what that project's layout fixes, whichever brightness model is chosen
    assert.equal(p.settings.observer.latitude, 37.2);
    assert.deepEqual(
      { ...p.settings.constellation, brightness_mag: null, phase_law: null },
      { ...defaultSettings().constellation, satellites: 500000, sso_percent: 100, shells: "filed-sso",
        plane_layout: "filed", plane_spread_deg: 10, brightness_scatter_mag: 0, launch_trains: 0,
        brightness_mag: null, phase_law: null },
      p.file);
    assert.deepEqual(p.settings.display,
      { ...defaultSettings().display, facing: 315, look_altitude: 25, field_of_view: 90, sky_limit_mag: 6.5,
        moon: "off" }, p.file);
    // that project's threshold formula, and no artificial light
    assert.deepEqual(p.settings.advanced, { ...defaultSettings().advanced, naked_eye_threshold: "schaefer" }, p.file);
    assert.equal(p.settings.display.ambient_light, 1, p.file);
  }
  const model = (p) => [p.settings.constellation.phase_law, p.settings.constellation.brightness_mag];
  assert.deepEqual(sdross0.map(model), [["lambert", 0.8], ["mini", 6.2], ["mini", 6.2]]);
  assert.deepEqual(sdross0.map((p) => [settingsFormatDate(p.settings.observer.date), p.settings.observer.time]), [
    ["Sep 22", { ref: "sunset", offsetMin: 80 }],
    ["Sep 22", { ref: "sunset", offsetMin: 80 }],
    ["Dec 21", { ref: "sunset", offsetMin: 92 }],
  ]);
});

/* ------------------------- the control panel ------------------------- */

test("the panel: every group in the page has the controls SETTINGS_PANEL names, shown as it says", () => {
  // The page's markup is the default arrangement, so that nothing moves when
  // it loads. It has to match the list here, which is what a file or a
  // preset is checked against.
  const html = read("../src/index.html");
  for (const g of SETTINGS_PANEL) {
    const start = html.indexOf(`data-group="${g.group}"`);
    assert.ok(start > 0, `the ${g.group} group is in index.html`);
    const end = html.indexOf("</section>", start);
    const block = html.slice(start, end);
    const units = [...block.matchAll(/class="unit" data-control="([a-z_]+)"/g)].map((m) => m[1]);
    assert.deepEqual([...units].sort(), [...g.controls].sort(), `the ${g.group} group's controls`);
    const shown = block.slice(0, block.indexOf('<details class="more">'));
    assert.deepEqual([...shown.matchAll(/data-control="([a-z_]+)"/g)].map((m) => m[1]), g.show,
      `the ${g.group} group shows its default controls, in order`);
    assert.ok(g.show.length <= SETTINGS_PANEL_MAX, `${g.group} shows at most ${SETTINGS_PANEL_MAX}`);
  }
  // every group's Details start closed; Night & year and Advanced show
  // nothing else
  assert.doesNotMatch(html, /<details class="more"[^>]* open/);
  const shownOf = (group) => SETTINGS_PANEL.find((g) => g.group === group).show;
  assert.deepEqual(shownOf("observer"), ["latitude", "date", "time_jumps"]);
  assert.deepEqual(shownOf("constellation"), ["satellites", "brightness_mag", "clustering"]);
  assert.deepEqual(shownOf("display"), ["view"]);
  assert.deepEqual([shownOf("night"), shownOf("advanced")], [[], []]);
  const d = defaultSettings();
  for (const g of SETTINGS_PANEL) {
    assert.deepEqual(d.panel[g.group], g.show);
    assert.equal(d.panel[`${g.group}_details`], "closed");
  }
});

test("the panel: a file chooses the controls each group shows and whether its Details are open", () => {
  const got = settingsFromYaml("panel:\n  constellation: phase_law, brightness_mag\n  night_details: open\n");
  assert.deepEqual(got.errors, []);
  assert.deepEqual(got.notes, []);
  assert.deepEqual(got.settings.panel.constellation, ["phase_law", "brightness_mag"], "in the order given");
  assert.equal(got.settings.panel.night_details, "open");
  assert.deepEqual(got.settings.panel.observer, defaultSettings().panel.observer, "a group left out keeps its default");
  // the panel changes nothing else
  assert.deepEqual(settingsWithoutPanel(got.settings), settingsWithoutPanel(defaultSettings()));

  // it round-trips through a file and a link
  const s = got.settings;
  assert.deepEqual(settingsFromYaml(settingsToYaml(s)).settings, s);
  const query = settingsToQuery(s);
  assert.equal(query, "panel.constellation=phase_law%2C%20brightness_mag&panel.night_details=open");
  assert.deepEqual(settingsFromQuery(query).settings, s);
  assert.equal(settingsToQuery(s, { panel: false }), "", "a link without the panel is the opening view's");
  assert.doesNotMatch(settingsToYaml(s, { panel: false }), /^panel:/m);
  assert.match(settingsToYaml(s), /^  constellation: phase_law, brightness_mag +# none, or up to 3 of satellites, /m);
  assert.match(settingsToYaml(s), /^  night: none +# none, or up to 3 of compute, hours, chart$/m);
});

test("the panel: none, or up to three controls of the group, and names it does not have are reported", () => {
  const many = settingsFromYaml("panel:\n  observer: latitude, date, time, playback\n");
  assert.equal(many.settings, null);
  assert.match(many.errors[0], /^line 2: panel\.observer: expected none, or up to 3 of latitude, date, time, /);
  assert.equal(settingsFromYaml("panel:\n  observer: ,\n").settings, null, "an empty list is written none");
  // "none": the group shows only its Details, and it round-trips
  const bare = settingsFromYaml("panel:\n  observer: none\n  constellation: NONE\n");
  assert.deepEqual(bare.errors, []);
  assert.deepEqual([bare.settings.panel.observer, bare.settings.panel.constellation], [[], []]);
  assert.deepEqual(settingsFromYaml(settingsToYaml(bare.settings)).settings, bare.settings);
  assert.deepEqual(settingsFromQuery(settingsToQuery(bare.settings)).settings, bare.settings);
  // a group that shows something by default can be given to show nothing, and back
  assert.deepEqual(settingsFromYaml("panel:\n  night: compute\n").settings.panel.night, ["compute"]);
  // a name from another group, or a misspelling, is ignored and reported
  const odd = settingsFromYaml("panel:\n  observer: date, satellites, tiem\n");
  assert.deepEqual(odd.errors, []);
  assert.deepEqual(odd.settings.panel.observer, ["date"]);
  assert.deepEqual(odd.notes,
    ['line 2: panel.observer lists "satellites", "tiem", which are not controls of this group and were ignored']);
  // a name given twice is shown once; case does not matter
  assert.deepEqual(settingsFromYaml("panel:\n  display: Moon, moon\n").settings.panel.display, ["moon"]);
  // a list of names the group does not have shows nothing, and says so
  const typo = settingsFromYaml("panel:\n  display: mon\n");
  assert.deepEqual(typo.settings.panel.display, []);
  assert.equal(typo.notes.length, 1);
  assert.match(settingsFromYaml("panel:\n  display_details: half\n").errors[0], /expected one of closed, open/);
});

test("a preset's name, category and description are read and written", () => {
  const text = settingsToYaml(defaultSettings(), {
    name: "A place", category: "Places", description: "One sentence: with a colon. And a second one.",
  });
  assert.match(text, /^name: A place\ncategory: Places\ndescription: "One sentence: with a colon\. And a second one\."$/m);
  const back = settingsFromYaml(text);
  assert.deepEqual([back.name, back.category, back.description],
    ["A place", "Places", "One sentence: with a colon. And a second one."]);
  // a colon in an unquoted description, as a person writes one, is part of it
  assert.equal(settingsFromYaml("description: The setup: 500,000 satellites.\n").description,
    "The setup: 500,000 satellites.");
  assert.equal(settingsFromYaml("observer:\n  latitude: 3\n").category, null);
});

test("the presets: each arranges the panel as the defaults do, and the sdross0 presets have no Moon", () => {
  for (const p of presets) {
    assert.deepEqual(p.settings.panel, defaultSettings().panel, p.file);
    // the place presets show the Moon of their date, the default
    if (p.category === "Places") assert.equal(p.settings.display.moon, "date", p.file);
  }
  for (const p of presets.filter((x) => /^sdross0 /.test(x.name))) {
    assert.equal(p.settings.display.moon, "off", `${p.file}: that project has no Moon`);
    assert.equal(p.category, "Compared with sdross0", p.file);
  }
  assert.deepEqual([...new Set(presets.map((p) => p.category))], ["Places", "Compared with sdross0"]);
});

/* ------------------------- JSON, and where a preset came from ------------------------- */

test("a JSON file reads as the same settings as the YAML file it matches", () => {
  const yaml = [
    "name: Quito", "category: Places", "description: The equator at the equinox.",
    "author: Ken Novak", "created: 2026-12-09", "source: a test",
    "observer:", "  latitude: -0.2", "  date: Mar 20", "  time: sunset +45",
    "constellation:", "  satellites: 500000", "  shells: custom", '  custom_shells: "550:0.5, 1200:0.5"',
    "display:", "  moon: off", "panel:", "  constellation: satellites, phase_law", "  night: none", "",
  ].join("\n");
  const json = JSON.stringify({
    name: "Quito", category: "Places", description: "The equator at the equinox.",
    author: "Ken Novak", created: "2026-12-09", source: "a test",
    observer: { latitude: -0.2, date: "Mar 20", time: "sunset +45" },
    constellation: { satellites: 500000, shells: "custom", custom_shells: ["550:0.5", "1200:0.5"] },
    display: { moon: "off" },
    panel: { constellation: ["satellites", "phase_law"], night: [] },
  }, null, 2);
  const a = settingsFromYaml(yaml), b = settingsFromText(json);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(b.errors, []);
  assert.deepEqual(b, a);
  assert.deepEqual(settingsFromText("\uFEFF" + json), a, "a byte-order mark is allowed");
  // an exported file read back as JSON gives the same settings too
  assert.deepEqual(settingsFromJson(JSON.stringify({ observer: { latitude: 40 } })).settings, defaultSettings());
});

test("JSON: a key left out takes its default, as in YAML", () => {
  const got = settingsFromJson('{ "name": "N", "description": "D", "observer": { "latitude": 12.3 } }');
  const want = defaultSettings();
  want.observer.latitude = 12.3;
  assert.deepEqual(got.settings, want);
});

test("JSON: mistakes are refused with the line of each, and notes keep their lines", () => {
  const bad = '{\n  "observer": {\n    "latitude": "north",\n    "date": "Feb 29"\n  }\n}\n';
  assert.deepEqual(settingsFromJson(bad).errors, [
    "line 3: observer.latitude: expected a number",
    "line 4: observer.date: expected a month and day, such as Oct 20",
  ]);
  const noted = settingsFromJson('{\n  "observer": { "latitude": 120 },\n  "advanced": {\n    "colour": 3\n  }\n}');
  assert.deepEqual(noted.errors, []);
  assert.deepEqual(noted.notes, [
    "line 2: observer.latitude is outside -90 to 90; using 90",
    'line 4: "advanced.colour" is not a setting and was ignored',
  ]);
  // not JSON at all: the line where reading stopped, where the engine says
  const broken = settingsFromJson('{\n  "observer": {\n    "latitude": 40,\n  }\n}');
  assert.equal(broken.settings, null);
  assert.match(broken.errors[0], /^line 4: this is not readable as JSON/);
  assert.match(settingsFromJson('{ "observer": {}, "observer": {} }').errors[0], /"observer" appears twice/);
  assert.match(settingsFromJson('{ "observer": { "latitude": 1, "latitude": 2 } }').errors[0],
    /"observer.latitude" appears twice/);
  assert.match(settingsFromJson('{ "observer": { "where": { "latitude": 1 } } }').errors[0], /only one level of sections/);
  assert.match(settingsFromJson('{ "observer": [1, 2] }').errors[0], /is a list; a section is an object/);
  assert.match(settingsFromText("[1, 2]").errors[0], /one object/);
  assert.deepEqual(settingsFromJson("{}").errors, ["the file has no settings in it"]);
  // a brace or bracket inside a string is not structure
  assert.deepEqual(settingsFromJson('{ "name": "a { b ] c", "description": "x\\"y", "observer": { "latitude": 1 } }').errors, []);
});

test("JSON or YAML is chosen by the first character of the text", () => {
  assert.equal(settingsFromText("  {\"observer\": {\"latitude\": 5}}").settings.observer.latitude, 5);
  assert.equal(settingsFromText("observer:\n  latitude: 5\n").settings.observer.latitude, 5);
  assert.match(settingsFromText("# a comment\n{ }").errors[0], /expected "key: value"/);
});

test("a preset's author, created date and source are read, written and checked", () => {
  const options = {
    name: "A place", category: "Places", description: "One sentence.",
    author: "Ken Novak", created: "2026-12-09", source: "sdross0/orbital-datacenter-brightness: README",
  };
  const text = settingsToYaml(defaultSettings(), options);
  assert.match(text, /^author: Ken Novak\ncreated: "2026-12-09"\nsource: "sdross0\/orbital-datacenter-brightness: README"$/m);
  const back = settingsFromYaml(text);
  for (const key of SETTINGS_PRESET_TEXT) assert.equal(back[key], options[key], key);
  assert.deepEqual(back.notes, []);
  // the unquoted date a person types reads the same
  assert.equal(settingsFromYaml("created: 2026-12-09\nobserver:\n  latitude: 3\n").created, "2026-12-09");
  // a date written another way is kept as written, with a note
  const loose = settingsFromYaml("created: December 2026\nobserver:\n  latitude: 3\n");
  assert.equal(loose.created, "December 2026");
  assert.match(loose.notes[0], /^line 1: created "December 2026" is not a date written like 2026-12-09/);
  assert.equal(settingsIsIsoDate("2026-12-09"), true);
  assert.equal(settingsIsIsoDate("2028-02-29"), true);
  assert.equal(settingsIsIsoDate("2026-02-29"), false);
  assert.equal(settingsIsIsoDate("2026-13-01"), false);
  // without these options nothing is written, so a picture's settings reference is unchanged
  assert.doesNotMatch(settingsToYaml(defaultSettings()), /^(author|created|source):/m);
});

test("what makes a file a preset: a name of its own, a description, and text fields of a sensible length", () => {
  const got = (text) => settingsFromText(text);
  const ok = got("name: N\ndescription: D\nobserver:\n  latitude: 3\n");
  assert.deepEqual(settingsPresetCheck(ok), { errors: [], notes: [] });
  assert.deepEqual(settingsPresetCheck(ok, new Set(["N"])).errors, ['another preset is already named "N"']);
  assert.deepEqual(settingsPresetCheck(got("observer:\n  latitude: 3\n")).errors, [
    "it needs a name, which is its title in the preset list",
    "it needs a description, one or two sentences shown under its name",
  ]);
  const long = got(`name: N\ndescription: ${"d".repeat(SETTINGS_DESCRIPTION_MAX + 1)}\n` +
    `author: ${"a".repeat(SETTINGS_TEXT_MAX.author + 1)}\nobserver:\n  latitude: 3\n`);
  assert.equal(settingsPresetCheck(long).errors.length, 2);
  assert.match(settingsPresetCheck(long).errors[1], /its author is 101 characters; at most 100/);
  // a file with a mistake is not a preset; a note does not stop one
  assert.match(settingsPresetCheck(got("name: N\ndescription: D\nobserver:\n  latitude: x\n")).errors[0], /expected a number/);
  const noted = settingsPresetCheck(got("name: N\ndescription: D\nobserver:\n  latitude: 100\n"));
  assert.deepEqual(noted.errors, []);
  assert.equal(noted.notes.length, 1);
});
