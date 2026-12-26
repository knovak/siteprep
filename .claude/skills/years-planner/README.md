# Years planner

**[See the sample planner](examples/sample_planner.html)** · [Events it was made from](examples/sample_events.csv) · [Instructions for the assistant](SKILL.md)

A planner with one row per week for up to a year or more: the month, the seven
days, and the events in that week. `examples/sample_planner.pdf` shows the same
events with the seasonal bars, which HTML output leaves out. All events in the
examples are made up.

Ask for it in plain words:

> Make me a years planner for 2027 with a cabin week February 8 to 14 and a
> Porto trip April 10 to 17. Save it as 2027.pdf on my Desktop.

## Gemini on the web

1. Open **Customize → Skills**, choose the upload option and select
   `years-planner.zip`. Keep the ZIP intact. Confirm the name and create the skill.
   The combined Claude plugin has a different layout.
2. Start a new conversation. Select **Task** and **Helium**. Type
   `@years-planner` and choose the skill from the list. Regular Chat did
   not complete the script in our tests.
3. Paste events or attach a file, then send a request like this one.

> Make a 2027 years planner for a trade fair on May 18–22 and a picnic on November 24. Use the bundled scripts/planner.py. Return PDF and HTML downloads here only. Skip cloud copies and cleanup.

Open the PDF to print or download the HTML to view in a browser. If Task is
unavailable, use the offline instructions below. No upgrade is needed to
run the scripts locally.

## Before you start

- **Python 3.9 or later.** PDF output also needs `reportlab`
  (`pip install reportlab`). HTML output needs nothing else. Reading an
  `.xlsx` file needs `openpyxl`.
- **Font.** The PDF uses DejaVu Sans Condensed when it is installed in
  `/usr/share/fonts/truetype/dejavu`, and Helvetica when it is not. Helvetica
  is wider, so more event names are cut short.
- **What it reads and writes.** The script reads the one events file you name,
  or standard input, and writes the one output file you name. It uses no
  network, account or paid service. The assistant handles everything else,
  such as reading a Google Sheet.

## Choose where events come from and where files go

The defaults suit the author's setup. You can replace each one.

| Location | Default | Say something like |
|---|---|---|
| Events | Google Sheet `home stuff`, tab `who is where` | "Use these events: ..." or "Use ~/trips.csv" |
| Planner | `years-planner-YYYY-MM-DD.pdf` in `Calendar makers` | "Save it as ~/Desktop/2027.pdf" |
| Always-current copies | `years-planner.pdf` in iCloud Drive `0 top` and Google Drive `My Drive` | "No cloud copies" |
| Sunday cleanup | Removes only dated planner PDFs and event TSVs over 20 days old in `Calendar makers` | "Skip the cleanup" |

Naming an output file, folder or chat download replaces the default outputs, so nothing
else is written or deleted. To change a default for good, put it in your
project instructions, for example: "For the years planner, read events from
~/Planners/year.csv, save in ~/Planners and make no other copies."

## Try it offline

Replace the first path with the location of this folder. Run it in an empty
folder of your own.

```bash
SKILL="/path/to/years-planner"
python3 "$SKILL/test/test_planner.py"
python3 "$SKILL/scripts/planner.py" --events "$SKILL/examples/sample_events.csv" --calendar-year 2027 --output sample.html
```

`sample.html` should match the sample planner exactly. To supply events
without a file:

```bash
printf 'Porto trip,2027-04-10,2027-04-17,firm\nTrade fair,2027-05-03,2027-05-07,soft\n' |
  python3 "$SKILL/scripts/planner.py" --events - --start 2027-04-01 --months 3 --output trips.html
```

`python3 "$SKILL/scripts/planner.py" --help` lists every option for the date
range, colors, styles and paper.

## Event format

One event per line: name, start, end, type. The last two are optional. Separate
fields with commas, or with tabs if a name contains a comma.

- Dates are `M/D`, `M/D/YY`, `M/D/YYYY` or `YYYY-MM-DD`. With no year, the
  script picks the next occurrence within 10 months.
- With no end date, the event lasts one day.
- Lines that start with `#` are ignored.

| Type | How it looks |
|---|---|
| `firm` | Days filled with a cool color |
| `soft` | Days filled with a warm color |
| `others`, or no type | A colored line under the days |
| `low` and `high` | A seasonal bar in the left margin, darker for `high`. Rows with the same name make one bar. |

Two events on one day split it diagonally. Three or more make stripes.

## Limitations

- A name too long for the events column is cut with an ellipsis.
- Seasonal bars and styles apply to PDF only. At most 8 seasonal bars fit.
- A range is 1 to 60 weeks or 1 to 24 months. Weeks start on Sunday.

## Change it

`SKILL.md` lists which file to edit for a new date format, event type, palette,
style or output format. Run the tests again after a change. For a new version,
read the [change history](CHANGELOG.md) and keep a copy of your edited folder.

Copyright 2026 Ken Novak. See the [MIT license](LICENSE).
