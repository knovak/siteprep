---
name: weeks-planner
description: Produce a traditional 7-days-wide calendar where each event is a horizontal colored bar across the days it spans, its description inside the bar. Use when the user gives a list/table of items with a description, start date and end date and wants them on a month-grid-style calendar (bars, not cell fills). Triggers include "weeks planner", "bar calendar", "Gantt-style calendar", "travel calendar", "what's upcoming on a calendar", or any request to show trips/events as bars across days. Default data source is the Google Sheet "home stuff", tab "upcoming"; use events the user supplies or another source they name instead, and save wherever they ask. Looks are set with --style (fit default), --packing (tight default, back-to-back events share a row), --caps (pill default). Not for the vertical one-row-per-week planner — use years-planner. Not for a month-per-page wall calendar either.
metadata:
  version: "0.4.0"
---

# weeks-planner

Renders a traditional 7-column calendar (Sun–Sat across, weeks down) where each event is drawn as a colored horizontal **bar** spanning from the middle of its start day to the middle of its end day. The event's description is written inside the bar. Events that span week boundaries are split into segments automatically. **One-day events fill their entire day cell.**

Part of the Calendar-makers family, alongside `years-planner`. Each skill has its own Python CLI, with one file per concern and pluggable renderers.

## When to use

Trigger on any of:
- "weeks planner" / "bar calendar" / "calendar with bars"
- "show these trips/events on a month-grid calendar"
- "who is where calendar" / "travel schedule calendar"
- A list of items with **description, start date, end date** and a request to see them visualized across calendar weeks
- A bare "make me a weeks planner" with **no data supplied** (use the default source below)

Do **not** use for:
- The vertical one-row-per-week planner with month/events columns — that's `years-planner`.
- A plain month-per-page wall calendar with just date numbers — different skill.

## Where events come from and where files go

Every location below is a default that the user can change. Take each one
from this request if it says, then from a standing preference (project
instructions, memory or a scheduled task's prompt), then from this table.

| Location | Default | The user can instead |
|---|---|---|
| Events | Google Sheet `home stuff`, tab `upcoming` | Paste or describe events in the conversation, attach or name a file, or name another sheet, tab, calendar or app |
| Planner | `weeks-planner-YYYY-MM-DD.pdf` in the `Calendar makers` folder | Name any folder, file name or format |
| Events copy | `weeks-planner-YYYY-MM-DD-events.tsv` beside the planner | Name another path, or skip it |
| Always-current copies | `weeks-planner.pdf` in two cloud folders (see *Always-current copies*) | Name other paths, change or skip either one, or skip both |
| Sunday cleanup | The `Calendar makers` folder | Name another folder to clean, or skip the cleanup |

- **A named output replaces the default outputs.** "Save it as
  `~/Desktop/trips.pdf`" produces that one file. Skip the dated file, the
  events copy, the always-current copies and the Sunday cleanup unless the
  user asks for them.
- **A change to one row leaves the others alone.** "Skip the iCloud copy" or
  "use `~/Planners` in place of `Calendar makers`" changes only that
  location. Supplying different events changes only the events.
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
Porto trip	2027-04-10	2027-04-14	blue green
Concert	2027-04-17
EVENTS
```

`--events` also takes the path of any text file in the format described under
*Input format*. The script cannot read a spreadsheet file. For `.xlsx`, read
the rows with `openpyxl` and pass them on standard input. For "the sheet plus
these extra trips", fetch the sheet, append the extra rows and run once.

## Fetching the default sheet

Skip this section when the user supplied events or named another source. The
`upcoming` tab has the columns `title | start | end | colors`. Use it when a
request names no source, including a scheduled `update-weeks-calendar` run.

The CLI has no Google access, so Claude fetches the rows and writes a TSV first:

1. Google Drive `search_files` with
   `title contains 'home stuff' and mimeType = 'application/vnd.google-apps.spreadsheet'`
   → take the file titled exactly **`home stuff`** (ignore the "backup of …" / "home stuff to …" copies).
   The Drive tools are exposed under a per-session server prefix, so match on the tool *name*
   (`search_files`, `download_file_content`, `read_file_content`) rather than a hardcoded full name.
2. Google Drive `download_file_content` with
   `exportMimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'`.
   The result is base64 and will exceed the tool's inline limit — it gets saved to a file; decode that
   file's `content` field to `home_stuff.xlsx`. This is the preferred path because it preserves sheet
   names. If the spill file can't be decoded, see *Fallback* below.
3. Read the `upcoming` sheet with `openpyxl` (`data_only=True`), map the header row, and write a
   4-column TSV: `title <TAB> start <TAB> end <TAB> colors`. Dates format as `YYYY-MM-DD`.
   **Leave the end field out entirely when the sheet's end cell is blank** — do not emit an empty
   column.
4. Run the CLI with `--from-date tomorrow` (see below).

Then echo the parsed events back in chat as CSV, noting which rows were dropped as past.

### Fallback when the Drive export won't decode

Step 2 above assumes the base64 spill file can be decoded. In some sessions it can't: the spill file is
written to a **host-side path outside the bash sandbox**, so `base64 -d` has nothing to read, and `Grep`
refuses to print the file because it is a single enormous line. When that happens, don't retry the
download — switch to this path:

1. Call `read_file_content` on the same `fileId`. It overflows too, but it spills a *markdown* rendering
   of the workbook, which `Read` can page through.
2. That rendering has **no sheet names** — every tab is an unlabelled markdown table, concatenated.
   Find `upcoming` by its **header row**, which is distinctive:
   `| title | start | end | colors |`
   (Don't go by position; tab order in the export is not stable.)
3. `Read` the spill file and transcribe the rows under that header into the TSV by hand. `Read` will
   report a truncated partial view — the `upcoming` table sits early enough in `home stuff` that the
   first page covers it, but confirm you reached the blank row that ends the table before
   trusting the transcription.
4. **Do not** reach for the built-in browser as a substitute. `docs.google.com` requires an approval it
   can't get in an unattended scheduled run, so `gviz/tq?tqx=out:csv&sheet=upcoming` will simply be
   denied. Chrome (`mcp__claude-in-chrome__*`) is a valid fallback only in an interactive session.

Note in the run summary that the fallback path was used, so the transcription can be spot-checked.

## Input format

A CSV or TSV with **description, start date, end date, colors** — the last two are optional. The parser is tolerant — it also handles:
- Tab-separated, comma-separated, or mixed-whitespace rows where the dates sit in the middle/tail (e.g. `Warsaw 5/21 5/24`, `lake cabin 9/18 9/22 orange red`).
- Hyphen ranges in one field (e.g. `Lakeside Home Exchange 5/30-6/6`).
- Dates as `M/D`, `M/D/YY`, `M/D/YYYY`, or `YYYY-MM-DD`.
- **A missing end date — the row is then a one-day event** (`concert  10/2`).
- Anything after the last date field is a **tag**: the colors column (see below). This also swallows
  a years-planner-style `firm`/`soft`/`others` type column harmlessly.

If `M/D` is given without a year, the parser picks the next occurrence within 10 months (same rule as `years-planner`).

## Quick start

Run the script bundled in the `scripts/` folder beside this file, unless the
user names another copy. `<skill-dir>` is the folder that contains this file.

```bash
cd <skill-dir>
python3 scripts/planner.py --events examples/sample_events.tsv --output /path/to/weeks.pdf

# from the 'upcoming' tab, starting tomorrow, past events dropped
python3 scripts/planner.py --events upcoming.tsv --from-date tomorrow --output /path/to/weeks.pdf
```

Give `--output` a full path outside the skill folder. An installed copy can be
read-only.

## Command reference

```
python3 scripts/planner.py [options]

Events (required in practice — no events means no calendar):
  --events PATH             CSV/TSV/whitespace-delimited file of events.
                            Pass '-' to read from stdin.

Output:
  --output PATH             Output path. Extension picks format unless --format given.
                            Default: weeks-planner-YYYYMMDD.pdf in the current folder.
                            Pass --output every time, so the name follows the
                            rules under 'Default outputs'.
  --format {pdf,html}       Override format. Default: inferred from --output.

Range (optional — if omitted, range is inferred from event dates):
  --from-date WHEN          'today', 'tomorrow', or YYYY-MM-DD. Drops every event that
                            ENDED before that date and starts the calendar there.
                            Use 'tomorrow' for the 'upcoming' sheet workflow.
  --start YYYY-MM-DD        Force start (rounded back to Sunday).
  --end YYYY-MM-DD          Force end (rounded forward to Saturday).
  --pad-weeks N             Add N blank weeks of padding on each side. Default: 0.

Styling:
  --style {fit,quiet,legacy}   Visual style, PDF only. Default: fit. See below.
  --packing {tight,loose}   How back-to-back events share bar rows. Default: tight.
                            See 'Row packing and bar ends'.
  --caps {pill,none,chevron,cap,hairline}   How a bar's real start/end edge is
                            drawn. PDF only. Default: pill.
  --min-rows N              Minimum bar rows per week. Default: 3.
  --max-rows N              Cap on bar rows per week. Default: unlimited
                            (weeks grow tall enough to fit every overlapping event).
  --bar-gap PT              Gap between adjacent bars on the same row. Default: 3.
  --palette {bright,muted,warm,cool}    Fallback palette for rows with no colors value.
  --paper {letter,a4}       Default: letter. PDF only.
  --orientation {portrait,landscape}    Default: portrait. PDF only.
  --title TEXT              Page title. Default: "Calendar <start> – <end>"
```

## Styles

`--style` selects the visual treatment. **`fit` is the default** — don't pass `--style` unless the user
asks for a particular look. PDF only; the HTML renderer ignores it.

| Style | What it does | Reach for it when |
|---|---|---|
| **`fit`** *(default)* | Darker rules (grid 0.8pt `#97a1b0`, a 1.2pt rule between weeks) and weeks stretched to fill the page. Bars and labels scale with the cells — 7.5pt labels become ~11pt on a typical 9-week range. | The normal case. |
| `quiet` | `fit`, but bars are filled with a pale tint of their hue and labelled in a dark shade of the same colour, with a thin darker outline. | Maximum text contrast, printing in greyscale, or when white-on-colour labels are hard to read. |
| `legacy` | The original look: light `#dde1e7` grid, no week rules, fixed week height, solid bars with small white labels. | Matching calendars produced before styles existed. |

Two things worth knowing about `fit`:

- It only stretches when the **whole range already fits on one page**. A longer range falls back to
  natural sizing so every page stays consistent with the others — so `fit` never changes the page count.
- The stretch is capped at 2.6× and labels at 13.5pt, so a two-week calendar doesn't turn into a poster.

Styles live in `scripts/styles.py` as plain data. Adding one is a new entry in `STYLES`; it appears in
`--style` automatically. Changing the default means changing `DEFAULT_STYLE` there.

`legacy` is a regression fixture, not just a fallback. Run it as
`--style legacy --packing loose --caps none` and it reproduces the pre-style renderer. Since 0.3.0
bars are drawn as an explicit path rather than reportlab's `roundRect`, so the corners differ by a
few antialiased pixels (~470 out of 2.1M at 150dpi, all in 5x5 clusters at bar ends). Anything
larger than that — a bar in a different place, a different width, a shifted label — is a bug.

## How colors work

Two layers:

1. **Grouping.** Events whose **first two whitespace-delimited words** match (case-insensitive) share a color. So `Ana/Ben in Porto`, `Ana/Ben in Braga`, and `Ana/Ben in Faro` all get the same hue. Single-word descriptions are keyed by that one word.
2. **The colors column** names which colors a row is *allowed* to use — a free-form list like
   `blue green`, `orange red`, `purple, brown`, `teal`, or literal hex (`#2471a3`).
   Each named color expands to a ramp of four shades (`colors.py` → `COLOR_SHADES`), and the ramps
   are **interleaved**, so consecutive groups sharing a spec alternate hue first and then deepen:
   `blue green` → deep blue, green, mid blue, dark green, …
   Recognised names: blue, green, teal, orange, red, purple, brown, grey, pink, yellow, navy, olive, rust
   plus aliases (`gray`, `violet`, `amber`, `maroon`, `crimson`, `turquoise`, `warm`, `cool`, …).
   `rust` is its own shade family — a burnt reddish-brown distinct from both `orange` and `brown` — so a
   spec can safely combine e.g. `orange` in one group and `rust` in another without the two colliding.
   Separators `space , / | + &` and `-` all work, and `and`/`or` are ignored — `purple or brown`
   parses fine.

Rows with an empty or unrecognised colors value fall back to the `--palette` colors.

## How bar layout works

- Events are sorted by start date, then by duration (longest first), then assigned to the **lowest row index** that's free across every week the event touches. This keeps a multi-week trip on the same row all the way across.
- Bars start at the **horizontal center of the start day** (`+ bar_gap/2`) and end at the center of the end day (`- bar_gap/2`). On week boundaries the bar continues to the cell edge.
- **A one-day event is the exception: it fills its whole day cell** (minus `bar_gap/2` each side) rather than collapsing to a zero-width mid-to-mid bar.
- Every week row has the same height: `max(min_rows, highest_row_used) * row_height`.
- **Back-to-back events share a row** (`--packing tight`, the default): a trip that ends the day the next one begins sits on the same row, because the two bars meet at the middle of the shared day and never actually overlap. `--packing loose` restores the old behaviour, where any shared day pushes the later event down a row.

## Row packing and bar ends

`--packing` decides when two events may share a bar row.

| Packing | Rule | Effect |
|---|---|---|
| `tight` (default) | Compares the extents the renderer really paints, in half-days: a multi-day bar occupies mid-start-day → mid-end-day, a one-day bar its whole cell. Rows conflict only when those genuinely overlap. | A chain of consecutive trips (`Porto` 9/18–22, `Braga` 9/22–23, `Faro` 9/23–28) runs along one row, meeting cleanly at each travel day. Weeks stay short. |
| `loose` | Compares whole days: a shared endpoint day counts as a collision. | Every handoff costs a row. |

One-day events keep their full-cell extent under `tight`, so they never land on top of a bar that starts or ends that day.

`--caps` decides how a bar's **real** start/end edge is drawn. An edge that continues into the next week is always square, so a multi-week trip still reads as one bar across the break.

| Caps | Look | Notes |
|---|---|---|
| `pill` (default) | Semicircular ends. | Each trip reads as its own lozenge, so a run of same-family colors stays tellable apart under tight packing. Survives a laser print — it's shape, not fine detail. |
| `none` | The pre-0.3.0 rounded corners. | Pin this to match older calendars. |
| `chevron` | Pointed end, notched start. | Expressive — reads as a journey — but eats label width and a trailing point implies the trip continues. |
| `cap` | A darker block at each end. | Strongest separation; can read as a defect at small sizes. |
| `hairline` | A pale rule just inside each end. | Nearly invisible on paper. |

The HTML renderer ignores `--caps` but always pills its real start/end edges, matching the default.

## Steps for each run

1. Settle the locations (see *Where events come from and where files go*).
   With nothing specified, use every default. For the default sheet, add
   `--from-date tomorrow`.
2. If the default outputs apply and today is a Sunday, run the cleanup first.
3. Echo the parsed events back in chat as CSV so the user can check the parse.
   Say which rows were dropped as past.
4. Render. Use PDF (portrait) and the default style, packing and caps unless
   the user asks otherwise. Pass `--style`, `--packing` or `--caps` only when
   they name a look, and mention which style was used in the summary.
5. Deliver the planner and say where it was saved. For the default outputs,
   also save the events beside it as `weeks-planner-YYYY-MM-DD-events.tsv` and
   update each always-current copy.

## Default outputs

These apply unless the user chose other locations above.

### File names

Files go in the user's `Calendar makers` folder. In a Cowork session with that
folder connected, the shell sees it at `$HOME/mnt/Calendar makers`. Names are
lowercase with hyphens and an ISO date last, such as
`weeks-planner-2026-09-03.pdf`. Its events go in
`weeks-planner-2026-09-03-events.tsv`. A second render on the same day gets a
`-alt` suffix before the extension. Avoid underscores, spaces
and compact `YYYYMMDD` dates in default names. Use a file name the user gives
exactly as given.

### Always-current copies

Copy the finished PDF over an undated `weeks-planner.pdf` in each of these folders:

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

Dated files accumulate in the `Calendar makers` folder. **Only when the day
this skill runs is a Sunday**, delete old ones before generating:

- Look at files ending in `.pdf` or `.tsv` directly in the folder.
- Read the first date in the file name, as `YYYY-MM-DD` or `YYYYMMDD`.
- Delete the file if that date is **more than 20 days before today**.
- Leave everything else, including files with no date and all subfolders.

Clean only the `Calendar makers` folder or a folder the user named for
cleanup. Choosing a new output folder does not make it a cleanup folder. In
any folder other than `Calendar makers`, this code deletes only files whose
names start with `weeks-planner-` or `years-planner-`.

```bash
python3 - "<folder to clean>" <<'PY'
import datetime, os, re, sys
folder = sys.argv[1]
today = datetime.date.today()
if today.weekday() != 6:                      # Monday=0 ... Sunday=6
    raise SystemExit("not Sunday, skipping cleanup")
default = os.path.basename(os.path.abspath(folder)) == "Calendar makers"
cutoff = today - datetime.timedelta(days=20)
pat = re.compile(r"(20\d{2})-?(\d{2})-?(\d{2})")
for name in sorted(os.listdir(folder)):
    if not name.lower().endswith((".pdf", ".tsv")):
        continue
    if not default and not name.startswith(("weeks-planner-", "years-planner-")):
        continue
    m = pat.search(name)
    if not m:
        continue
    try:
        d = datetime.date(*map(int, m.groups()))
    except ValueError:
        continue
    if d < cutoff:
        os.remove(os.path.join(folder, name))
        print("deleted", name, d)
PY
```

If a delete fails with `Operation not permitted`, call
`allow_cowork_file_delete` with the path and retry. List the deleted files in
the summary.

## Architecture (for evolution)

```
weeks-planner/
├── SKILL.md              ← this file
├── README.md             ← operator-facing docs
├── CHANGELOG.md
├── LICENSE
├── scripts/
│   ├── planner.py        ← CLI entry point (+ --from-date cutoff)
│   ├── events.py         ← tolerant CSV/TSV/whitespace parser (+ trailing tag column)
│   ├── colors.py         ← grouping, palettes, colors-column specs
│   ├── styles.py         ← named visual styles (fit / quiet / legacy) + color mixing
│   ├── layout.py         ← week grid + bar row assignment + week segments
│   └── renderers/
│       ├── __init__.py
│       ├── pdf.py        ← reportlab
│       └── html.py       ← standalone HTML/CSS
├── examples/             ← made-up events and the planner they produce
└── test/
    └── test_planner.py   ← input, output and layout checks
```

Extension seams:

| Requirement | Where to change |
|---|---|
| New date or row format | `scripts/events.py` → `_parse_date` / `parse_events_text` |
| New tag/extra column semantics | `scripts/events.py` → `_strip_trailing_tag` |
| New grouping rule (e.g. first THREE words) | `scripts/colors.py` → `group_key` |
| New named color or shade ramp | `scripts/colors.py` → `COLOR_SHADES` / `COLOR_ALIASES` |
| New fallback palette | `scripts/colors.py` → `PALETTES` |
| New visual style, or a different default | `scripts/styles.py` → `STYLES` / `DEFAULT_STYLE` |
| New row-assignment strategy (e.g. pack by priority) | `scripts/layout.py` → `assign_rows` / `_span_half_days` |
| New bar end shape | `scripts/renderers/pdf.py` → `_bar_path`; `scripts/styles.py` → `CAP_KINDS` / `DEFAULT_CAPS` |
| Change gap, minimum rows, corner rounding, one-day bar shape | Renderer `_draw_segment` / `_bar_left_right_pct` |
| New output format (DOCX, SVG, PNG) | Add `scripts/renderers/<fmt>.py`, register in `renderers/__init__.py` |
| Another default data source (a second sheet, a calendar feed) | This file's *Where events come from and where files go* section |

## Dependencies

- Python 3.9+
- `reportlab` (PDF output). HTML output uses only the standard library.
- `openpyxl`, only for reading an `.xlsx` file, including the exported Google Sheet.

