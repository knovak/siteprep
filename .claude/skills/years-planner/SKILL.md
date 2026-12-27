---
name: years-planner
description: Produce a vertical week-by-week planner spanning up to one year — the "years-planner" (sibling of `weeks-planner`). Use when the user asks for a "years planner", "years calendar", "year planner", "yearly calendar", "12-month calendar", "week-by-week planner" or "annual planner", or wants events across many months on one printable sheet (PDF or HTML). Each row is one week, with the month label, the seven days and that week's events. Event types are "firm" (cool fill), "soft" (warm fill), "others" (colored border), and "high"/"low" — a seasonal bar, a slim pastel band left of the Month column for a season-long block such as a ski season or travel window, deeper over the high season. Default data source is the Google Sheet "home stuff", tab "who is where"; use events the user supplies or another source they name instead, and save wherever they ask. Looks are set with --style (legible default), --span-style (plateau default). Not for month-grid wall calendars — use a different skill for that.
metadata:
  version: "0.6.0"
---

# years-planner

Part of the Calendar-makers family, alongside `weeks-planner`.

**Naming.** Say "years planner" in conversation. Users may still ask for the "years calendar" (its older
name) or a "year planner". Treat those the same way. "who is where" names only the *tab in the Google
Sheet* the events are read from.

Generates a vertical, week-by-week planner for a configurable span (default: rolling 12 months from today). Each week is one row: `[month label | Sun Mon Tue Wed Thu Fri Sat | events]`. Based on the "Interactive Weekly Calendar Generator" artifact — same visual language (firm/soft/others event types, palette + size options) but reshaped into a CLI-driven skill with extensible renderers.

## When to use

Trigger when the user asks for any of:
- "the years planner" / "years-planner" / "the years calendar" / "years-calendar"
- "a year planner" / "annual planner" / "12-month calendar"
- "week-by-week view of my year"
- "a planner showing all my events on one page"
- A PDF or printable layout that spans many months at a glance

**Do not** use this for traditional month-grid wall calendars (one month per page with a 7×5 grid) — that's a different output style.

## Where events come from and where files go

Every location below is a default that the user can change. Take each one
from this request if it says, then from a standing preference (project
instructions, memory or a scheduled task's prompt), then from this table.

| Location | Default | The user can instead |
|---|---|---|
| Events | Google Sheet `home stuff`, tab `who is where` | Paste or describe events in the conversation, attach or name a file, or name another sheet, tab, calendar or app |
| Planner | `years-planner-YYYY-MM-DD.pdf` in the `Calendar makers` folder | Name any folder, file name or format |
| Always-current copies | `years-planner.pdf` in two cloud folders (see *Always-current copies*) | Name other paths, change or skip either one, or skip both |
| Sunday cleanup | The `Calendar makers` folder | Name another folder to clean, or skip the cleanup |

- **A planner file, folder or chat download replaces all default outputs.**
  "Save it in ~/Planners" makes just the dated planner there. "Save it as
  ~/Desktop/trips.pdf" makes just that file. Return a requested download in
  chat from the session workspace. In each case, skip all other copies and
  cleanup unless explicitly requested. For multiple formats, run the bundled
  script once per format with a separate output path.
- **Changing the event source or one optional copy affects only that item.**
  For example, "skip the iCloud copy" keeps the other defaults.
- **Create a folder only when the user named it.** The script does not create
  folders, so run `mkdir -p` first.
- **Report a location that fails.** If the user named it, say what went wrong
  and ask. Never switch to a default without saying so, because the user
  would get a planner that is not the one they asked for. If the default
  sheet cannot be found, ask for events or another source. If the
  `Calendar makers` folder cannot be reached, save the planner in the
  session's working folder and say where it is.

### Events from the conversation

Pass events on standard input. No input file is needed.

```bash
python3 scripts/planner.py --events - --output /path/to/trips.pdf <<'EVENTS'
Porto trip,2027-04-10,2027-04-14,firm
Trade fair,2027-05-03,2027-05-07,soft
EVENTS
```

`--events` also takes the path of any text file in the format described under
*Input format*. The script cannot read a spreadsheet file. For `.xlsx`, read
the rows with `openpyxl` and pass them on standard input. For "the sheet plus
these extra trips", fetch the sheet, append the extra rows and run once.

## Fetching the default sheet

Skip this section when the user supplied events or named another source. Use
the `who is where` tab when a request names no source, including a scheduled
`update-years-planner` run. Its columns are:
`A description | B start | C end | D type (firm / soft / high / low / blank) | E unused | F TRUE flag | G unused`.
A blank type maps to `others`. Rows typed `high` or `low` become the seasonal
bars down the left edge (see *Seasonal bars*).

1. Google Drive `search_files` with
   `title contains 'home stuff' and mimeType = 'application/vnd.google-apps.spreadsheet'`
   → take the file titled exactly **`home stuff`** (ignore the "backup of …" / "home stuff to …" copies).
   The Drive tools are exposed under a per-session server prefix, so match on the tool *name*
   (`search_files`, `download_file_content`, `read_file_content`) rather than a hardcoded full name.
2. Google Drive `download_file_content` with
   `exportMimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'`, then read the
   `who is where` tab with `openpyxl` (`data_only=True`).
3. Tab names are exact. A CSV export with a mistyped `sheet=` name **silently falls back to the first
   tab** rather than erroring — always verify you're on the right tab before acting.

### When the Drive export won't decode

`download_file_content` returns base64 that routinely blows past the tool's inline token limit. The tool
then spills the result to a file and names the path in the error.

**Try that path first.** In a Cowork session whose shell runs in the Anthropic cloud container, the spill
file *is* readable there (it sits under `~/.claude/projects/.../tool-results/`), so the whole workbook
comes back cleanly:

```python
import json, base64, openpyxl
d = json.load(open("<spill path from the error>"))
open("/tmp/home_stuff.xlsx", "wb").write(base64.b64decode(d["content"]))
ws = openpyxl.load_workbook("/tmp/home_stuff.xlsx", data_only=True)["who is where"]
```

Note this is the **container** shell (`Bash`), not the shell on the user's computer (`device_bash`) — the
spill lands in the container. If the file genuinely can't be read from either, fall back to this path:

1. Call `read_file_content` on the same `fileId`. It overflows too, but it spills a *markdown* rendering
   of the workbook, which `Read` can page through.
2. That rendering has **no sheet names** — every tab is an unlabelled markdown table, concatenated. Find
   `who is where` by its **row shape**, not its position:
   `| <description> | <M/D/YY> | <M/D/YY> | firm | | TRUE |`
   Careful: **`old who was where` has the identical shape.** Disambiguate by date — `who is where` holds
   current and future events, `old who was where` holds only past ones. If you see rows from 2025 and
   earlier, you are in the wrong table.
3. `Read` the spill file and transcribe the rows into the events CSV by hand. `Read` reports a truncated
   partial view, so confirm you reached the end of the table (a blank row, then a differently-shaped
   header) before trusting the transcription.
4. **Do not** reach for the built-in browser as a substitute. `docs.google.com` needs an approval it
   can't get in an unattended scheduled run. Chrome (`mcp__claude-in-chrome__*`) is a valid fallback only
   in an interactive session.

Note in the run summary that the fallback was used, so the transcription can be spot-checked. The
fallback is **read-only** — if the run was also supposed to move past events into `old who was where`,
say that the move was skipped rather than guessing.

## Input format

One event per line, comma-separated or tab-separated, with `#` for comments:

```
Name, start [, end] [, type]
```

- Dates are `M/D`, `M/D/YY`, `M/D/YYYY` or `YYYY-MM-DD`. With no year,
  the script picks the next occurrence within 10 months. Give years when a list
  covers more than a few months.
- With no end date, the event lasts one day. Leave the field out or repeat
  the start date. An empty field between two commas is an error.
- The type is `firm`, `soft`, `others`, `high` or `low`. With no type, or one
  that is not recognized, it is `others`.
- A name cannot contain a comma unless the line uses tabs.

## Quick start

Run the script bundled in the `scripts/` folder beside this file, unless the
user names another copy. `<skill-dir>` is the folder that contains this file.

```bash
cd <skill-dir>
python3 scripts/planner.py --events examples/sample_events.csv --output /path/to/planner.pdf
```

That covers a rolling 12 months starting today, using the default `light` palette and `small` row height.
Give `--output` a full path outside the skill folder. An installed copy can be
read-only.

## Command reference

```
python3 scripts/planner.py [options]

Range (pick one, or use defaults):
  --start YYYY-MM-DD        Start date (default: today). Grid starts on the Sunday on/before.
  --months N                Rolling months from start (default: 12). Mutually exclusive with --weeks.
  --weeks N                 Fixed number of weeks (1–60).
  --calendar-year YYYY      Shortcut for Jan 1 of that year, 12 months.

Events:
  --events PATH             CSV/TSV file of events (see "Input format").
                            Pass '-' to read from stdin.
                            If omitted, the planner renders with no events.

Output:
  --output PATH             Output path. Extension picks the format unless --format is given.
                            Default: years-planner-YYYYMMDD.pdf in the current folder.
                            With --format html the default extension is .html.
                            Pass --output every time, so the name follows the
                            rules under 'Default outputs'.
  --format {pdf,html}       Override format. Default: inferred from --output extension.

Styling:
  --style {legible,underline,legacy}  Visual style, PDF only. Default: legible. See below.
  --span-style {plateau,season,core,taper,rail,capped,spine,outline}
                                      Look of the left-hand seasonal bars, PDF only.
                                      Default: plateau. See "Seasonal bars" below.
  --palette {standard,light,pastel}   Default: light
  --size {normal,small}               Default: small
  --paper {letter,a4}                 Default: letter. PDF only.
  --orientation {portrait,landscape}  Default: landscape. PDF only.
  --title TEXT                        Page title. Default: "Years Planner"
```

## Styles

`--style` selects the visual treatment. **`legible` is the default** — don't pass `--style` unless the
user asks for a particular look. PDF only; the HTML renderer ignores it.

The problem the new styles solve: the original draws an `others` (optional) event as a **nested border
inside the day cell**. A border competes with the cell's own stroke, reads as chrome rather than content,
and disappears entirely once the cell carries a firm/soft fill. Both new styles move the mark to a region
of its own — a 3.2pt bar hugging the bottom edge of the cell, split horizontally when several optional
events coincide, so it survives a filled cell and never crowds the day number.

| Style | What it does | Reach for it when |
|---|---|---|
| **`legible`** *(default)* | Underline marks, plus a wider events column (52pt taken from the day columns), 9.5pt/8.5pt condensed type, and optional events named in their own colour instead of grey italic. | The normal case. |
| `underline` | Underline marks with condensed bold names and a darker grid, but column widths and type sizes closer to legacy. | The wider events column crowds the day cells, or the two stacked text lines feel tight at `--size small`. |
| `legacy` | The original look: nested colour borders, Helvetica names, light `#dddddd` grid. | Matching planners produced before styles existed. |

Both new styles set event names in **DejaVu Sans Condensed**, which fits roughly 15% more characters per
inch than Helvetica at the same optical weight — that is what a one-line events column needs. See
*Dependencies* for the font's availability rules.

Styles live in `scripts/styles.py` as plain data. Adding one is a new entry in `STYLES`; it appears in
`--style` automatically. Changing the default means changing `DEFAULT_STYLE` there. A style leaving
`event_size` / `others_size` as `None` inherits them from the `--size` profile, which is how `legacy`
stays correct at both `small` and `normal`.

`legacy` is a regression fixture, not just a fallback: it renders pixel-for-pixel identical to the
pre-style renderer at both sizes. If a change to `pdf.py` alters `legacy` output, that change is a bug.

## Seasonal bars

A **seasonal bar** is a block of time that dwarfs a single week — a travel window, a ski season, a
stretch of house sitting. Rendering it inside the grid would swamp months of day cells, so it gets a lane
of its own: a slim vertical band in the left margin, **left of the Month column**, running from its first
week to its last, with the description set rotated 90 degrees inside the band.

A bar carries an intensity as well as an extent:

- **`low`** rows give the bar its reach — the whole window in which the thing is possible.
- **`high`** rows mark the core of the season inside it.
- Rows sharing a description are one bar. Its extent is the union of all its rows.
- Where high and low overlap, **high wins** — intensity is a maximum, never a sum.
- The fill is deeper over the high stretch, dimmer over the low, blended across a ramp so the change
  reads as a gradient rather than a seam.
- For example, these two rows are one bar that is deeper from April 20 to June 1:

  ```
  Whale season,2027-01-15,2027-06-30,low
  Whale season,2027-04-20,2027-06-01,high
  ```

- A description with only `low` rows is an even, dim bar; a bare `span` row is an even, deep one.

Mechanics:

- Up to **8** bars fit, laid out left to right in the order the descriptions first appear. Bars falling
  entirely outside the rendered date range are dropped first, so an out-of-window season never takes a
  slot a visible one needs. **If more than 8 remain, say so in the run summary** — the extras are
  silently cut otherwise.
- Colours come from `scripts/spanstyles.py` → `SPAN_COLORS` — pastel and low-chroma on purpose, because
  the label sits *inside* the bar and even the deepest stretch has to stay readable under dark ink.
- The description is set in near-black (the bar's hue darkened by `ink_shade`, 0.78). Keep it that dark:
  a mid-tone ink that looks fine on screen goes muddy on a laser print, which is where these get used.
- A bar never fills a day cell and never appears in the Events column.
- Redrawn on every page it reaches, label included, so a season crossing a page break stays identifiable.
- Bars steal their width from the Events column, which absorbs the remainder of the page.
- HTML output ignores seasonal bars (PDF-only); the CLI drops those rows rather than mis-drawing them.

`--span-style` picks the treatment.

| Style | What it does | Reach for it when |
|---|---|---|
| **`plateau`** *(default)* | Short five-day blends, so the high season reads as a distinct block with soft edges, ruled off at its exact first and last day. | The normal case. |
| `core` | A long three-week gradient, with the description sitting inside the high season where the colour is deepest. | The season fades in and out gradually and you want the word on its heart. |
| `season` | The same long gradient, description centred on the whole bar. | The bar is mostly one long shoulder. |
| `taper` | The bar narrows as the season fades, so strength reads as width as well as tint. | You want the shape legible from across the room. |
| `rail`, `capped`, `spine`, `outline` | The pre-seasonal looks: an evenly filled bar that ignores high/low. `capped` adds end caps and dates; `spine` a saturated inner edge and a label chip; `outline` a rounded outline. | Matching an earlier printout, or data with no high/low split. |

## Steps for each run

1. Settle the locations (see *Where events come from and where files go*).
   With nothing specified, use every default. If the user asks for a planner
   with no events, leave out `--events` and the script draws an empty one.
2. On Sunday, run cleanup for default outputs unless skipped, or when
   explicitly requested. Follow *Sunday cleanup* below.
3. Don't ask about range settings the user didn't mention. The defaults
   (rolling 12 months from today, `light`, `small`) are the intended ones.
4. Render. Use PDF and the default style unless the user asks otherwise. Pass
   `--style` only when they name a look, and mention which style was used in the
   summary.
5. Deliver the planner and say where it was saved, with a `computer://` link in
   Cowork. For the default outputs, update each always-current copy for PDF only.

## Default outputs

These apply unless the user chose other locations above.

### File names

Files go in the user's `Calendar makers` folder. In a Cowork session with that
folder connected, the shell sees it at `$HOME/mnt/Calendar makers`. Names are
lowercase with hyphens and an ISO date last, such as
`years-planner-2026-09-03.pdf`. A second render on the same day gets a
`-alt` suffix before the extension. Avoid underscores, spaces
and compact `YYYYMMDD` dates in default names. Use a file name the user gives
exactly as given.

### Always-current copies

Copy the finished PDF over an undated `years-planner.pdf` in each of these folders:

- iCloud Drive: `~/Library/Mobile Documents/com~apple~CloudDocs/0 top/`
- Google Drive: `~/Library/CloudStorage/GoogleDrive-<account>/My Drive/`,
  where `<account>` is the user's Google account

In a Cowork session the shell sees connected folders at `.../mnt/0 top` and
`.../mnt/My Drive`. Read, Write, Edit, Grep and Glob use the real paths. Copy
the file, and do not render it again. If a folder is missing or not connected,
skip that copy, say so in the summary and continue. Never create these
folders. If there are several Google accounts, use the `My Drive` that is
connected to the session. If that does not settle it, ask, or skip the copy in
an unattended run.

### Sunday cleanup

Run only on Sunday in the connected default folder or a folder explicitly
chosen for cleanup. Skip cleanup if the location is unavailable or ambiguous.
An output folder alone never authorizes cleanup. Apply the same rule everywhere,
even in another folder called `Calendar makers`.

Remove only regular files directly in that folder whose complete names match
a dated weeks or years planner PDF or events TSV. Accept ISO or compact dates
and `-alt` copies. Keep the last 20 days, undated files, links, subfolders
and all other names. Report any failures and list the files removed.

```bash
python3 - "<folder to clean>" <<'PY'
import datetime, re, sys
from pathlib import Path

folder = Path(sys.argv[1])
today = datetime.date.today()
if today.weekday() != 6:
    sys.exit(0)
if folder.is_symlink() or not folder.is_dir():
    raise SystemExit("Cleanup requires a directory, not a link")
cutoff = today - datetime.timedelta(days=20)
pattern = re.compile(
    r"(?:weeks|years)-planner-(20\d{2}-\d{2}-\d{2}|20\d{6})"
    r"(?:(?:-alt)?\.pdf|(?:-events)?(?:-alt)?\.tsv)"
)
for path in sorted(folder.iterdir()):
    match = pattern.fullmatch(path.name)
    if not match or path.is_symlink() or not path.is_file():
        continue
    try:
        stamp = datetime.datetime.strptime(match[1].replace("-", ""), "%Y%m%d").date()
    except ValueError:
        continue
    if stamp < cutoff:
        path.unlink()
        print("deleted", path.name, stamp)
PY
```

## Architecture (for evolution)

Each concern is a separate module so new requirements can slot in without rewriting the core.

```
years-planner/
├── SKILL.md              ← triggering + quick reference (this file)
├── README.md             ← user-facing operating docs
├── CHANGELOG.md          ← record each evolution
├── LICENSE
├── scripts/
│   ├── planner.py        ← CLI entry point; assembles range + events + renderer
│   ├── events.py         ← event parsing (CSV/TSV, date formats, types)
│   ├── time_range.py     ← start date + span → list of weeks
│   ├── palettes.py       ← named color palettes
│   ├── styles.py         ← named visual styles (legible / underline / legacy)
│   ├── spanstyles.py     ← span-column looks + pastel band colours
│   └── renderers/
│       ├── __init__.py   ← renderer dispatch (format → renderer)
│       ├── pdf.py        ← reportlab PDF renderer (default)
│       └── html.py       ← standalone HTML (parity with original artifact)
├── examples/             ← made-up events and a planner made from them
└── test/
    └── test_planner.py   ← input, output and range checks
```

Extension seams — when the user adds a requirement, these are the places to change:

| Requirement | Where to change |
|---|---|
| New date format (e.g. ISO 8601, "Apr 22") | `scripts/events.py` → `_parse_date` |
| New event type (e.g. `priority`, `blackout`) | `scripts/events.py` → `TYPE_ALIASES`; then `renderers/pdf.py` → `_style_for_event` |
| New palette | `scripts/palettes.py` → `PALETTES` dict |
| New visual style, or a different default | `scripts/styles.py` → `STYLES` / `DEFAULT_STYLE` |
| New seasonal-bar look, band colours, or a different default | `scripts/spanstyles.py` → `SPAN_STYLES` / `SPAN_COLORS` / `DEFAULT_SPAN_STYLE` |
| More than 8 seasonal bars | `scripts/spanstyles.py` → `MAX_SPAN_COLUMNS` (they take width from the Events column) |
| How high/low rows become one bar | `scripts/events.py` → `build_spans` |
| New 'others' marker shape | `scripts/styles.py` → `others_mode`; then `renderers/pdf.py` → `_draw_day_cell` |
| New range mode (e.g. school year, rolling 6 months) | `scripts/time_range.py` → `make_range` |
| New output format (DOCX, XLSX, SVG, iCal) | Add `scripts/renderers/<fmt>.py`, register in `renderers/__init__.py` |
| New column in the planner (e.g. "Week #", "Notes") | `scripts/renderers/pdf.py` → `COLUMN_SPECS` |
| Another default data source (a second sheet, a calendar feed) | This file's *Where events come from and where files go* section |
| Load events from Google Calendar / .ics | Add `scripts/events_<source>.py` returning the same Event objects as `events.py` |

## Dependencies

Python 3.9+ and `reportlab` (for PDF). No headless browser required. HTML output has no dependencies
beyond the standard library.

**DejaVu Sans Condensed** (`/usr/share/fonts/truetype/dejavu`) is used by the `legible` and `underline`
styles. It ships with the Linux sandbox the CLI runs in, not with the skill. If the files are missing the
renderer falls back to Helvetica automatically — output stays valid, just wider and more prone to
truncation in the events column. reportlab **embeds** the face in the PDF, so the file itself is portable
and opens correctly on machines that don't have the font.
