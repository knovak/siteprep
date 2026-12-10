// SBDC Night-Sky Simulator — settings files (beta). Developed by Ken Novak and David Sandalow, draft for review 2026-07-20
/**
 * sbdc settings — every user setting as one data object, and the text file
 * that carries it. No DOM and no simulation here: this module only describes
 * the settings, writes them as YAML, and reads YAML back.
 *
 *   SETTINGS_FIELDS       the schema: one row per setting
 *   defaultSettings()     the simulator's defaults as a settings object
 *   settingsToYaml(s)     settings object -> commented YAML text
 *   settingsFromYaml(t)   YAML text -> { name, category, description, author, created, source,
 *                         settings, notes, errors }
 *   settingsFromJson(t)   the same from JSON text
 *   settingsFromText(t)   either: JSON when the text starts with "{", otherwise YAML
 *   settingsPresetCheck(got, names)  what stops a file being a preset; the
 *                         rules build.js applies to presets/ and the page to cloud presets
 *   settingsToQuery(s)    settings object -> the part of a page address after "#"
 *   settingsFromQuery(t)  that text -> { name, settings, notes, errors }
 *   SETTINGS_PANEL        the groups of controls, and which each shows by default
 *
 * The same format serves an exported file, an imported file, a preset
 * (presets/*.yaml or *.json, embedded by the build) and a cloud preset (read
 * from a shared folder while the page starts; see cloud.js). A key left out
 * of a file takes its default, so a preset lists only what it changes.
 *
 * The YAML read here is a small subset, enough for a file a person edits by
 * hand: comments, `key: value` lines, and one level of indented sections.
 * The same settings can be written as JSON: one object, with the text fields
 * and one object per section inside it.
 *
 * Every top-level name starts with "settings" or "SETTINGS" because the build
 * puts all source files in one scope.
 */
import { parseShellSpec } from "./model.js";

const SETTINGS_MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                              "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SETTINGS_MONTH_FULL = ["january", "february", "march", "april", "may", "june", "july",
                             "august", "september", "october", "november", "december"];
const SETTINGS_MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/* ------------------------- dates and times ------------------------- */

/** Day of year (1-365, the model's calendar has no Feb 29) -> "Oct 20". */
export function settingsFormatDate(doy) {
  let d = doy;
  for (let i = 0; i < 12; i++) {
    if (d <= SETTINGS_MONTH_LENGTHS[i]) return `${SETTINGS_MONTH_NAMES[i]} ${d}`;
    d -= SETTINGS_MONTH_LENGTHS[i];
  }
  return "Dec 31";
}

/** "Oct 20", "October 20", "20 Oct" or "10-20" -> day of year, or null. */
export function settingsParseDate(text) {
  const s = String(text).trim();
  let month = null, day = null, m;
  // a month is its full name or a short form of it: Oct, Sept, October
  const monthIndex = (word) => SETTINGS_MONTH_FULL.findIndex((n) => n.startsWith(word.toLowerCase()));
  if ((m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})$/))) {
    month = monthIndex(m[1]); day = +m[2];
  } else if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?$/))) {
    month = monthIndex(m[2]); day = +m[1];
  } else if ((m = s.match(/^(\d{1,2})[-/](\d{1,2})$/))) {
    month = +m[1] - 1; day = +m[2];
  }
  if (month == null || month < 0 || month > 11) return null;
  if (day < 1 || day > SETTINGS_MONTH_LENGTHS[month]) return null;
  let doy = day;
  for (let i = 0; i < month; i++) doy += SETTINGS_MONTH_LENGTHS[i];
  return doy;
}

/**
 * A time setting is one of
 *   { clock: minutes }                 local solar time, 0-1439
 *   { ref: "sunset"|"dawn", offsetMin }  minutes after (+) or before (-)
 * "dawn" is the simulator's own name for sunrise; files say "sunrise".
 */
export function settingsFormatTime(t) {
  if (t.ref) {
    const word = t.ref === "dawn" ? "sunrise" : "sunset";
    if (!t.offsetMin) return word;
    return `${word} ${t.offsetMin > 0 ? "+" : "-"}${Math.abs(t.offsetMin)}`;
  }
  const hh = Math.floor(t.clock / 60), mm = t.clock % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** "20:41", "sunset", "sunset +30", "sunrise -30" -> time setting, or null. */
export function settingsParseTime(text) {
  const s = String(text).trim();
  let m;
  if ((m = s.match(/^(\d{1,2}):(\d{2})$/))) {
    const hh = +m[1], mm = +m[2];
    if (hh > 23 || mm > 59) return null;
    return { clock: hh * 60 + mm };
  }
  if ((m = s.match(/^(sunset|sunrise|dawn)(?:\s*([+\-−])\s*(\d{1,3})(?:\s*(?:m|min|mins|minutes))?)?$/i))) {
    const ref = m[1].toLowerCase() === "sunset" ? "sunset" : "dawn";
    const offsetMin = m[3] == null ? 0 : (m[2] === "+" ? 1 : -1) * +m[3];
    if (Math.abs(offsetMin) > 720) return null;
    return { ref, offsetMin };
  }
  return null;
}

/* ------------------------- the control panel ------------------------- */

/**
 * The groups of controls on the page, and the controls in each, in the order
 * they appear under "Details". A control is named by the key of its setting
 * where it has one; the names that are not settings keys are time (the solar
 * time slider), time_jumps (the Sunset, +30 min ... buttons), playback, view
 * (with "Aim at densest sky"), clustering (with its two sliders), moon (with
 * the year and the phase), and the three parts of the Night & year group.
 *
 * Each group shows up to three of its controls, `show` by default, and keeps
 * the rest under a "Details" section that starts closed. A group may show
 * none, so that it is only its title and its Details. The `panel` section
 * of a settings file chooses both, so a preset can show the controls it is
 * about. The Presets & settings group is not listed: it is the same for every
 * preset.
 */
export const SETTINGS_PANEL = [
  { group: "observer",
    controls: ["latitude", "date", "time", "time_jumps", "hold_time_to_twilight", "playback"],
    show: ["latitude", "date", "time_jumps"] },
  { group: "constellation",
    controls: ["satellites", "sso_percent", "shells", "plane_layout", "plane_spread_deg", "brightness_mag",
               "brightness_scatter_mag", "phase_law", "launch_trains", "clustering"],
    show: ["satellites", "brightness_mag", "clustering"] },
  { group: "display",
    controls: ["view", "sky_limit_mag", "ambient_light", "moon", "show_stars", "long_exposure"],
    show: ["view"] },
  { group: "night",
    controls: ["compute", "hours", "chart"],
    show: [] },
  { group: "advanced",
    controls: ["seed", "naked_eye_threshold", "tint_by_orbit_family", "mark_celestial_pole",
               "satellites_move_in_fast_forward", "cluster_membership_variation", "cluster_diameter_variation"],
    show: [] },
];
/** The most controls a group shows outside its Details section. */
export const SETTINGS_PANEL_MAX = 3;

/* ------------------------- the schema ------------------------- */

/**
 * One row per setting, in the order the file is written. Sections follow the
 * four groups of controls on the page, then `panel`, which arranges the
 * controls and changes nothing in the sky. Types:
 *   number  a number within [min, max]; `digits` decimals when written
 *   int     a whole number within [min, max]
 *   bool    true or false
 *   choice  one of `options`
 *   text    free text
 *   date    month and day, held as a day of year
 *   time    clock time or a twilight-relative time (see settingsParseTime)
 *   controls  names from `options`, written separated by commas, or "none";
 *           held as a list
 * Ranges are the ranges of the page's controls. Where a slider has coarser
 * steps than the file allows, the page moves to the nearest step on import.
 */
export const SETTINGS_FIELDS = [
  { section: "observer", key: "latitude", type: "number", min: -90, max: 90, digits: 1, def: 40,
    note: "degrees, -90 (south pole) to 90 (north pole), to a tenth of a degree" },
  { section: "observer", key: "date", type: "date", def: 172,
    note: "month and day, e.g. Oct 20" },
  { section: "observer", key: "time", type: "time", def: { ref: "sunset", offsetMin: 30 },
    note: "sunset or sunrise, plus or minus minutes; or a clock time such as \"21:30\"" },
  { section: "observer", key: "year", type: "int", min: 1900, max: 2100, def: 2026,
    note: "used for the Moon's position when display.moon is date; the Sun and stars do not depend on it" },
  { section: "observer", key: "hold_time_to_twilight", type: "bool", def: false,
    note: "keep the time relative to sunset or sunrise when latitude or date change" },

  { section: "constellation", key: "satellites", type: "int", min: 10000, max: 1000000, def: 300000,
    note: "10000 to 1000000" },
  { section: "constellation", key: "sso_percent", type: "int", min: 0, max: 100, def: 70,
    note: "percent in Sun-synchronous orbits; the rest are in the 30-degree shell" },
  { section: "constellation", key: "shells", type: "choice",
    options: ["low", "mid", "spread", "filed-sso", "custom"], def: "spread",
    note: "low, mid, spread, filed-sso (the 54 filed Sun-synchronous levels), or custom" },
  { section: "constellation", key: "custom_shells", type: "text", def: "",
    note: "used when shells is custom: altitude:share pairs, e.g. \"550:0.5, 1200:0.5\"" },
  { section: "constellation", key: "plane_layout", type: "choice", options: ["spread", "filed"], def: "spread",
    note: "spread: 72 planes per shell, satellites at random; filed: 2 planes per shell level, evenly spaced" },
  { section: "constellation", key: "plane_spread_deg", type: "number", min: 0, max: 30, digits: 2, def: 11.25,
    note: "how far the Sun-synchronous planes spread to each side of the dawn-dusk line, degrees, 0 to 30" },
  { section: "constellation", key: "brightness_mag", type: "number", min: -7, max: 7, digits: 1, def: 0.5,
    note: "population median at 1,000 km and 90 degrees phase; not an apparent-magnitude target" },
  { section: "constellation", key: "brightness_scatter_mag", type: "number", min: 0, max: 2, digits: 1, def: 1.3,
    note: "spread in brightness between satellites, magnitudes (1 sigma), 0 to 2; 0 makes them identical" },
  { section: "constellation", key: "phase_law", type: "choice", options: ["lambert", "mini"], def: "lambert",
    note: "lambert: diffuse sphere; mini: the measured Starlink Gen2 Mini curve in mitigation mode" },
  { section: "constellation", key: "launch_trains", type: "int", min: 0, max: 10, def: 1,
    note: "0 to 10" },
  { section: "constellation", key: "clustering", type: "bool", def: false,
    note: "group satellites into data-center clusters" },
  { section: "constellation", key: "satellites_per_cluster", type: "int", min: 10, max: 1000, def: 100,
    note: "10 to 1000" },
  { section: "constellation", key: "cluster_diameter_km", type: "number", min: 0.2, max: 10, digits: 1, def: 1,
    note: "0.2 to 10" },

  { section: "display", key: "view", type: "choice", options: ["horizon", "perspective", "fisheye"], def: "horizon",
    note: "horizon (a panorama), perspective (as a camera sees it), or fisheye (the whole sky)" },
  { section: "display", key: "facing", type: "number", min: 0, max: 360, digits: 1, def: 0,
    note: "horizon and perspective views: compass direction at the center, degrees (0 north, 90 east)" },
  { section: "display", key: "look_altitude", type: "number", min: -5, max: 80, digits: 1, def: 28,
    note: "horizon and perspective views: altitude at the center, degrees, -5 to 80" },
  { section: "display", key: "field_of_view", type: "number", min: 20, max: 140, digits: 1, def: 110,
    note: "horizon and perspective views: width of the view, degrees, 20 to 140 (perspective draws at most 120)" },
  { section: "display", key: "sky_limit_mag", type: "number", min: 4, max: 6.5, digits: 1, def: 6,
    note: "faintest magnitude this observer sees under a dark sky, 4.0 to 6.5" },
  { section: "display", key: "ambient_light", type: "int", min: 1, max: 9, def: 1,
    note: "Bortle class, 1 (no artificial light) to 9 (inner city); brightens the sky" },
  { section: "display", key: "moon", type: "choice", options: ["off", "date", "phase"], def: "date",
    note: "off; date: the Moon of observer.year on this date; phase: the Moon at moon_age_days" },
  { section: "display", key: "moon_age_days", type: "number", min: 0, max: 29.5, digits: 1, def: 14.8,
    note: "used when moon is phase: days since new Moon, 0 to 29.5; 7.4 first quarter, 14.8 full" },
  { section: "display", key: "show_stars", type: "bool", def: true, note: "" },
  { section: "display", key: "long_exposure", type: "bool", def: false,
    note: "30-second camera view" },

  { section: "advanced", key: "seed", type: "int", min: -2147483648, max: 2147483647, def: 12345,
    note: "same seed, same constellation" },
  { section: "advanced", key: "tint_by_orbit_family", type: "bool", def: false, note: "" },
  { section: "advanced", key: "mark_celestial_pole", type: "bool", def: true, note: "" },
  { section: "advanced", key: "satellites_move_in_fast_forward", type: "bool", def: true, note: "" },
  { section: "advanced", key: "naked_eye_threshold", type: "choice", options: ["table", "schaefer"], def: "table",
    note: "how sky brightness sets the faintest visible magnitude: table, or the stricter schaefer formula" },
  { section: "advanced", key: "cluster_membership_variation", type: "number", min: 0, max: 1, digits: 2, def: 0.35,
    note: "0 to 1" },
  { section: "advanced", key: "cluster_diameter_variation", type: "number", min: 0, max: 1, digits: 2, def: 0.35,
    note: "0 to 1" },

  // the control panel: for each group, the controls shown outside its
  // Details section, and whether that section starts open
  ...SETTINGS_PANEL.flatMap((g) => [
    { section: "panel", key: g.group, type: "controls", options: g.controls, def: g.show,
      note: `none, or up to ${SETTINGS_PANEL_MAX} of ${g.controls.join(", ")}` },
    { section: "panel", key: `${g.group}_details`, type: "choice", options: ["closed", "open"], def: "closed",
      note: "closed or open" },
  ]),
];

export const SETTINGS_SECTIONS = [...new Set(SETTINGS_FIELDS.map((f) => f.section))];
const SETTINGS_BY_PATH = new Map(SETTINGS_FIELDS.map((f) => [`${f.section}.${f.key}`, f]));

/** The simulator's defaults, as a fresh settings object. */
export function defaultSettings() {
  const out = {};
  for (const f of SETTINGS_FIELDS) {
    if (!out[f.section]) out[f.section] = {};
    out[f.section][f.key] = f.type === "time" ? { ...f.def } : f.type === "controls" ? [...f.def] : f.def;
  }
  return out;
}

/** A copy of a settings object without its `panel` section: the settings
 *  that decide the picture. Two settings objects that differ only in how the
 *  controls are arranged give the same sky. */
export function settingsWithoutPanel(settings) {
  const { panel, ...rest } = settings;
  return rest;
}

/**
 * A preset's text fields, which describe it and set nothing: its `name`, the
 * title in the preset list; a one- or two-sentence `description`; an
 * optional `category`, the heading it is listed under; and three optional
 * fields that say where it came from: its `author`, the date it was
 * `created` (YYYY-MM-DD), and its `source`, the paper, project or page it is
 * based on.
 */
export const SETTINGS_PRESET_TEXT = ["name", "category", "description", "author", "created", "source"];
/** The longest description a preset may have, in characters. */
export const SETTINGS_DESCRIPTION_MAX = 320;
/** The longest each text field may be, in characters. */
export const SETTINGS_TEXT_MAX = {
  name: 160, category: 60, description: SETTINGS_DESCRIPTION_MAX, author: 100, created: 10, source: 240,
};

/** "2026-12-09" is a date; "Dec 2026" and "2026-02-30" are not. */
export function settingsIsIsoDate(text) {
  const m = String(text).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const month = +m[2], day = +m[3], year = +m[1];
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const length = month === 2 && leap ? 29 : SETTINGS_MONTH_LENGTHS[month - 1];
  return month >= 1 && month <= 12 && day >= 1 && day <= length;
}

/**
 * What stops a read settings file from being a preset, and what is worth
 * saying about one that can be. `got` is a result of settingsFromText;
 * `names` holds the names other presets already have. Returns
 * { errors, notes }: any error means it is not a preset. build.js refuses a
 * preset with either; the page loads a cloud preset that has only notes.
 */
export function settingsPresetCheck(got, names = new Set()) {
  const errors = [...got.errors], notes = [...got.notes];
  if (!got.name) errors.push("it needs a name, which is its title in the preset list");
  else if (names.has(got.name)) errors.push(`another preset is already named "${got.name}"`);
  if (!got.description) errors.push("it needs a description, one or two sentences shown under its name");
  else if (got.description.length > SETTINGS_DESCRIPTION_MAX) {
    errors.push(`its description is ${got.description.length} characters; keep it to one or two sentences, ` +
      `at most ${SETTINGS_DESCRIPTION_MAX}`);
  }
  for (const key of SETTINGS_PRESET_TEXT) {
    if (key === "description" || key === "created" || !got[key]) continue;
    if (got[key].length > SETTINGS_TEXT_MAX[key]) {
      errors.push(`its ${key} is ${got[key].length} characters; at most ${SETTINGS_TEXT_MAX[key]}`);
    }
  }
  return { errors, notes };
}

/* ------------------------- writing ------------------------- */

/** A string as a YAML scalar: plain where that is unambiguous, else quoted. */
function settingsQuote(text) {
  const s = String(text);
  const plain = s !== "" && s === s.trim() &&
    !/^[-?:,[\]{}#&*!|>'"%@`]/.test(s) && !/: |:$| #|[\n\t]/.test(s) &&
    !/^(true|false|yes|no|on|off|null|~)$/i.test(s) && !/^[-+.]?\d/.test(s);
  return plain ? s : `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** One setting as it is written in a file. Also used to compare two values. */
export function settingsFormatValue(field, value) {
  switch (field.type) {
    case "int": return String(Math.round(value));
    case "number": return Number(value).toFixed(field.digits);
    case "bool": return value ? "true" : "false";
    case "date": return settingsFormatDate(value);
    case "time": return value.ref ? settingsFormatTime(value) : `"${settingsFormatTime(value)}"`;
    case "text": return settingsQuote(value);
    case "controls": return value.length ? value.join(", ") : "none";
    default: return String(value);
  }
}

/**
 * Settings object -> YAML text. `options.name`, `options.category` and
 * `options.description` add the lines that describe a preset; `options.date`
 * (YYYY-MM-DD) is noted in the header. `options.panel: false` leaves out the
 * panel section, which is how the settings reference of a picture is made:
 * opening a Details section does not change the sky.
 */
export function settingsToYaml(settings, options = {}) {
  const lines = [
    "# SBDC Night-Sky Simulator settings",
    options.date ? `# Exported ${options.date}.` : null,
    "#",
    "# Change any value, save the file, and load it with \"Import settings\".",
    "# Text after a # is a comment. A key that is left out takes its default.",
    "",
  ].filter((l) => l !== null);
  const described = SETTINGS_PRESET_TEXT.filter((key) => options[key]);
  for (const key of described) lines.push(`${key}: ${settingsQuote(options[key])}`);
  if (described.length) lines.push("");
  for (const section of SETTINGS_SECTIONS) {
    if (section === "panel" && options.panel === false) continue;
    lines.push(`${section}:`);
    const rows = SETTINGS_FIELDS.filter((f) => f.section === section).map((f) => {
      const value = settings[section] && f.key in settings[section] ? settings[section][f.key] : f.def;
      return [`  ${f.key}: ${settingsFormatValue(f, value)}`, f.note];
    });
    const width = Math.max(...rows.map((r) => r[0].length));
    for (const [left, note] of rows) lines.push(note ? `${left.padEnd(width)}  # ${note}` : left);
    lines.push("");
  }
  return lines.join("\n");
}

/* ------------------------- reading ------------------------- */

/** Cut a trailing comment: a # at the start or after a space, outside quotes. */
function settingsStripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === "\\" && quote === '"') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      // a quote opens a string only where a value starts
      const before = line.slice(0, i).trim();
      if (before === "" || before.endsWith(":")) quote = c;
    } else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

/** A YAML scalar -> string, number, boolean or null. Throws on a bad quote. */
function settingsScalar(raw) {
  const s = raw.trim();
  if (s[0] === '"') {
    if (s.length < 2 || s[s.length - 1] !== '"') throw new Error("a quoted value needs a closing \"");
    return s.slice(1, -1).replace(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c === "t" ? "\t" : c));
  }
  if (s[0] === "'") {
    if (s.length < 2 || s[s.length - 1] !== "'") throw new Error("a quoted value needs a closing '");
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (/^(true|yes|on)$/i.test(s)) return true;
  if (/^(false|no|off)$/i.test(s)) return false;
  if (/^(null|~)$/i.test(s)) return null;
  if (/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return Number(s);
  return s;
}

/**
 * The YAML subset -> { values, errors }. `values` maps "key" and
 * "section.key" to { value, line }. Errors are { line, message }.
 */
export function settingsParseYaml(text) {
  const values = new Map();
  const errors = [];
  const sections = new Set();
  let section = null;
  const rows = String(text).replace(/^﻿/, "").split(/\r?\n/);
  rows.forEach((row, index) => {
    const line = index + 1;
    const body = settingsStripComment(row).replace(/\s+$/, "");
    if (body.trim() === "" || body === "---" || body === "...") return;
    const indentText = body.match(/^\s*/)[0];
    if (indentText.includes("\t")) {
      errors.push({ line, message: "indent with spaces, not tabs" });
      return;
    }
    const content = body.trim();
    if (/^-(\s|$)/.test(content)) {
      errors.push({ line, message: "lists are not used in a settings file" });
      return;
    }
    const m = content.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:(?:\s+(.*))?$/);
    if (!m) {
      errors.push({ line, message: `expected "key: value", found "${content}"` });
      return;
    }
    const key = m[1].toLowerCase();
    const hasValue = m[2] !== undefined && m[2].trim() !== "";
    const indented = indentText.length > 0;
    if (!indented && !hasValue) {
      if (sections.has(key)) errors.push({ line, message: `section "${key}" appears twice` });
      sections.add(key);
      section = key;
      return;
    }
    if (indented && section == null) {
      errors.push({ line, message: `"${key}" is indented but is not under a section` });
      return;
    }
    if (indented && !hasValue) {
      errors.push({ line, message: `"${key}" has no value` });
      return;
    }
    if (!indented) section = null;
    const path = indented ? `${section}.${key}` : key;
    if (values.has(path)) {
      errors.push({ line, message: `"${path}" appears twice` });
      return;
    }
    try {
      values.set(path, { value: settingsScalar(m[2]), line });
    } catch (e) {
      errors.push({ line, message: `${path}: ${e.message}` });
    }
  });
  return { values, errors };
}

/** Check one value against its field. Returns { value } or { error }, with an optional note. */
function settingsCoerce(field, raw) {
  switch (field.type) {
    case "int":
    case "number": {
      if (typeof raw !== "number" || !Number.isFinite(raw)) return { error: "expected a number" };
      let v = field.type === "int" ? Math.round(raw) : raw;
      let note = null;
      if (v < field.min || v > field.max) {
        v = Math.min(field.max, Math.max(field.min, v));
        note = `is outside ${field.min} to ${field.max}; using ${v}`;
      }
      return { value: v, note };
    }
    case "bool":
      return typeof raw === "boolean" ? { value: raw } : { error: "expected true or false" };
    case "choice": {
      // the YAML reader takes a bare off or on as false or true; where a
      // choice has that word as an option, the word is what was meant
      const word = raw === false ? "off" : raw === true ? "on" : null;
      const v = word && field.options.includes(word) ? word : String(raw).toLowerCase();
      return field.options.includes(v) ? { value: v }
        : { error: `expected one of ${field.options.join(", ")}` };
    }
    case "text":
      return { value: String(raw).trim() };
    case "date": {
      const doy = settingsParseDate(raw);
      return doy == null ? { error: "expected a month and day, such as Oct 20" } : { value: doy };
    }
    case "time": {
      const t = settingsParseTime(raw);
      return t == null
        ? { error: "expected a time such as \"21:30\", sunset +30, or sunrise -30" }
        : { value: t };
    }
    case "controls": {
      const expected = `expected none, or up to ${SETTINGS_PANEL_MAX} of ${field.options.join(", ")} ` +
        "separated by commas";
      if (typeof raw !== "string") return { error: expected };
      if (raw.trim().toLowerCase() === "none") return { value: [] };   // the group shows only its Details
      const names = raw.split(",").map((n) => n.trim().toLowerCase()).filter(Boolean);
      const unknown = [...new Set(names.filter((n) => !field.options.includes(n)))];
      const value = [...new Set(names.filter((n) => field.options.includes(n)))];
      if (names.length === 0 || value.length > SETTINGS_PANEL_MAX) return { error: expected };
      const listed = unknown.map((n) => `"${n}"`).join(", ");
      return {
        value,
        note: unknown.length === 0 ? null : unknown.length === 1
          ? `lists ${listed}, which is not a control of this group and was ignored`
          : `lists ${listed}, which are not controls of this group and were ignored`,
      };
    }
    default:
      return { error: "unknown setting type" };
  }
}

/**
 * YAML text -> { name, category, description, author, created, source,
 * settings, notes, errors }.
 *
 * `name`, `category`, `description`, `author`, `created` and `source` are a
 * preset's text (SETTINGS_PRESET_TEXT), or null.
 * `settings` is complete: every key the file leaves out has its default.
 * `errors` (strings) mean the file cannot be used and `settings` is null.
 * `notes` (strings) report what was read but changed or ignored: a value
 * moved into range, or a key this version does not know.
 */
export function settingsFromYaml(text) {
  const { values, errors: parseErrors } = settingsParseYaml(text);
  return settingsFromValues(values, parseErrors.map((e) => ({ line: e.line, text: e.message })),
    "line", "the file has no settings in it");
}

/**
 * Check a set of read values against the schema. `values` maps "name" and
 * "section.key" to { value, line }. `where` is the word for a value's
 * position in messages: a "line" of a file, or an "item" of a link.
 */
function settingsFromValues(values, problems, where, emptyMessage) {
  const notes = [];
  const settings = defaultSettings();
  const text = Object.fromEntries(SETTINGS_PRESET_TEXT.map((key) => [key, null]));
  const at = (line) => (line == null ? "" : `${where} ${line}: `);

  for (const [path, { value, line }] of values) {
    if (SETTINGS_PRESET_TEXT.includes(path)) {
      if (value != null) text[path] = String(value).trim() || null;
      if (path === "created" && text.created && !settingsIsIsoDate(text.created)) {
        notes.push(`${at(line)}created "${text.created}" is not a date written like 2026-12-09; ` +
          "it is shown as written");
      }
      continue;
    }
    const field = SETTINGS_BY_PATH.get(path);
    if (!field) {
      notes.push(`${at(line)}"${path}" is not a setting and was ignored`);
      continue;
    }
    if (value == null) continue;                      // an explicit null is "use the default"
    const got = settingsCoerce(field, value);
    if (got.error) {
      problems.push({ line, text: `${path}: ${got.error}` });
      continue;
    }
    if (got.note) notes.push(`${at(line)}${path} ${got.note}`);
    settings[field.section][field.key] = got.value;
  }

  const errors = problems.sort((a, b) => (a.line || 0) - (b.line || 0)).map((e) => `${at(e.line)}${e.text}`);
  if (!errors.length && settings.constellation.shells === "custom" &&
      !parseShellSpec(settings.constellation.custom_shells)) {
    errors.push("constellation.shells is custom, so constellation.custom_shells needs " +
      "altitude:share pairs such as \"550:0.5, 1200:0.5\"");
  }
  if (!errors.length && values.size === 0) errors.push(emptyMessage);
  return { ...text, settings: errors.length ? null : settings, notes, errors };
}

/* ------------------------- JSON ------------------------- */

/**
 * Where each key of a JSON text is, as [{ path, line }] in document order:
 * the keys of the outer object ("name", "observer") and of the objects inside
 * it ("observer.latitude"). JSON.parse has already accepted the text; this
 * only finds line numbers for messages, and repeated keys, which JSON.parse
 * would quietly take the last of.
 */
function settingsJsonKeyLines(text) {
  const out = [], stack = [];
  let line = 1, section = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") line++;
    else if (c === "{" || c === "[") stack.push(c);
    else if (c === "}" || c === "]") stack.pop();
    else if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      let k = j + 1;
      while (k < text.length && /\s/.test(text[k])) k++;
      // a key is a string inside an object, followed by a colon
      if (text[k] === ":" && stack[stack.length - 1] === "{" && stack.length <= 2) {
        const key = String(JSON.parse(text.slice(i, j + 1))).toLowerCase();
        if (stack.length === 1) section = key;
        out.push({ path: stack.length === 1 ? key : `${section}.${key}`, line });
      }
      i = j;                                           // a JSON string holds no raw line break
    }
  }
  return out;
}

/** The line a JSON.parse error points at, where the browser says. */
function settingsJsonErrorLine(error, text) {
  const message = String(error && error.message);
  let m = message.match(/line (\d+)/);
  if (m) return +m[1];
  m = message.match(/position (\d+)/);
  return m ? text.slice(0, +m[1]).split("\n").length : null;
}

/**
 * JSON text -> the same result as settingsFromYaml. The file is one object:
 *
 *   { "name": "...", "description": "...",
 *     "observer": { "latitude": 40.7, "date": "Oct 20", "time": "sunset +30" } }
 *
 * Values are written as in YAML: a date as "Oct 20", a time as "sunset +30"
 * or "21:30". A list is read as its items separated by commas, so a panel
 * group's controls can be ["satellites", "brightness_mag"], and [] is none.
 */
export function settingsFromJson(text) {
  const source = String(text).replace(/^\uFEFF/, "");
  const empty = "the file has no settings in it";
  let data;
  try {
    data = JSON.parse(source);
  } catch (e) {
    return settingsFromValues(new Map(),
      [{ line: settingsJsonErrorLine(e, source), text: `this is not readable as JSON (${e.message})` }], "line", empty);
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return settingsFromValues(new Map(),
      [{ line: 1, text: "a JSON settings file is one object, { ... }, with a section object for each group" }],
      "line", empty);
  }
  const lines = new Map(), problems = [];
  for (const { path, line } of settingsJsonKeyLines(source)) {
    if (lines.has(path)) problems.push({ line, text: `"${path}" appears twice` });
    else lines.set(path, line);
  }
  const values = new Map();
  const put = (path, value) => values.set(path, { value, line: lines.has(path) ? lines.get(path) : null });
  for (const [rawKey, value] of Object.entries(data)) {
    const key = rawKey.toLowerCase();
    if (Array.isArray(value)) {
      problems.push({ line: lines.get(key), text: `"${key}" is a list; a section is an object, "${key}": { ... }` });
    } else if (value === null || typeof value !== "object") {
      put(key, value);
    } else {
      for (const [rawSub, sub] of Object.entries(value)) {
        const path = `${key}.${rawSub.toLowerCase()}`;
        if (Array.isArray(sub) && sub.every((item) => item === null || typeof item !== "object")) {
          const field = SETTINGS_BY_PATH.get(path);
          put(path, sub.length ? sub.join(", ") : field && field.type === "controls" ? "none" : "");
        } else if (sub !== null && typeof sub === "object") {
          problems.push({ line: lines.get(path), text: `${path}: only one level of sections is read` });
        } else {
          put(path, sub);
        }
      }
    }
  }
  return settingsFromValues(values, problems, "line", empty);
}

/** A settings file in either format: JSON when its text starts with "{" (or
 *  "["), otherwise YAML. A YAML settings file cannot start with either. */
export function settingsFromText(text) {
  return /^\uFEFF?\s*[{[]/.test(String(text)) ? settingsFromJson(text) : settingsFromYaml(text);
}

/* ------------------------- links ------------------------- */

/**
 * Settings object -> the text after "#" in a page address. Only the settings
 * that differ from the defaults are written, as section.key=value pairs
 * joined by "&", so the link to the opening view is empty and most links are
 * short. `options.name` adds a name, which the page shows when it loads.
 * `options.panel: false` leaves out the panel section.
 */
export function settingsToQuery(settings, options = {}) {
  const parts = [];
  if (options.name) parts.push(`name=${encodeURIComponent(options.name)}`);
  for (const f of SETTINGS_FIELDS) {
    if (f.section === "panel" && options.panel === false) continue;
    const value = settings[f.section][f.key];
    if (settingsFormatValue(f, value) === settingsFormatValue(f, f.def)) continue;
    // a link needs no YAML quoting: a time or a text is written as it is
    const plain = f.type === "time" ? settingsFormatTime(value)
      : f.type === "text" ? String(value)
      : settingsFormatValue(f, value);
    parts.push(`${f.section}.${f.key}=${encodeURIComponent(plain)}`);
  }
  return parts.join("&");
}

/**
 * The text after "#" in a page address -> { name, settings, notes, errors },
 * the same result as settingsFromYaml. A key that is left out takes its
 * default, as in a file.
 */
export function settingsFromQuery(text) {
  const values = new Map();
  const problems = [];
  String(text).replace(/^#/, "").split("&").forEach((part, index) => {
    if (part === "") return;
    const item = index + 1;
    const cut = part.indexOf("=");
    if (cut < 1) {
      problems.push({ line: item, text: `expected "key=value", found "${part}"` });
      return;
    }
    let path, raw;
    try {
      path = decodeURIComponent(part.slice(0, cut)).trim().toLowerCase();
      raw = decodeURIComponent(part.slice(cut + 1));
    } catch (e) {
      problems.push({ line: item, text: `"${part}" is not readable as part of a link` });
      return;
    }
    if (values.has(path)) {
      problems.push({ line: item, text: `"${path}" appears twice` });
      return;
    }
    // dates, times, names and free text are taken as written; everything
    // else is read as a number or true/false, as in a file
    const field = SETTINGS_BY_PATH.get(path);
    const asWritten = SETTINGS_PRESET_TEXT.includes(path) ||
      (field && ["text", "date", "time", "controls"].includes(field.type));
    values.set(path, { value: asWritten ? raw : settingsScalar(raw), line: item });
  });
  return settingsFromValues(values, problems, "item", "the link has no settings in it");
}
