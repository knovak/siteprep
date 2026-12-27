# Weeks planner

**[See the sample planner](examples/sample_planner.html)** · [Events it was made from](examples/sample_events.tsv) · [Instructions for the assistant](SKILL.md)

A calendar seven days wide where each event is a colored bar across the days
it covers. The same calendar is in `examples/sample_planner.pdf`. All names
and trips in the examples are made up.

Ask for it in plain words:

> Make me a weeks planner: Porto April 10 to 14, a concert on April 17,
> Oslo April 20 to 23. Save it as trips.pdf on my Desktop.

## Gemini on the web

1. Open **Customize → Skills**, choose the upload option and select
   `weeks-planner.zip`. Keep the ZIP intact. Confirm the name and create the skill.
   The combined Claude plugin has a different layout.
2. Start a new conversation. Select **Task** and **Helium**. Type
   `@weeks-planner` and choose the skill from the list. Regular Chat did
   not complete the script in our tests.
3. Paste events or attach a file, then send a request like this one.

> Make a weeks planner for a ferry trip on April 9–12, 2027 and a recital on April 17, 2027. Use the bundled scripts/planner.py. Return PDF and HTML downloads here only. Skip cloud copies and cleanup.

Open the PDF to print or download the HTML to view in a browser. If Task is
unavailable, use the offline instructions below. No upgrade is needed to
run the scripts locally.

## Before you start

- **Python 3.9 or later.** PDF output also needs `reportlab`
  (`pip install reportlab`). HTML output needs nothing else. Reading an
  `.xlsx` file needs `openpyxl`.
- **What it reads and writes.** The script reads the one events file you name,
  or standard input, and writes the one output file you name. It uses no
  network, account or paid service. The assistant handles everything else,
  such as reading a Google Sheet.

## Choose where events come from and where files go

The defaults suit the author's setup. You can replace each one.

| Location | Default | Say something like |
|---|---|---|
| Events | Google Sheet `home stuff`, tab `upcoming` | "Use these events: ..." or "Use ~/trips.csv" |
| Planner | `weeks-planner-YYYY-MM-DD.pdf` in `Calendar makers` | "Save it as ~/Desktop/trips.pdf" |
| Events copy | `weeks-planner-YYYY-MM-DD-events.tsv` beside the planner | "Don't keep the events file" |
| Always-current copies | `weeks-planner.pdf` in iCloud Drive `0 top` and Google Drive `My Drive` | "No cloud copies" |
| Sunday cleanup | Removes only dated planner PDFs and event TSVs over 20 days old in `Calendar makers` | "Skip the cleanup" |

Naming an output file, folder or chat download replaces the default outputs, so nothing
else is written or deleted. To change a default for good, put it in your
project instructions, for example: "For the weeks planner, read events from
~/Planners/trips.csv, save in ~/Planners and make no other copies."

## Try it offline

Replace the first path with the location of this folder. Run it in an empty
folder of your own.

```bash
SKILL="/path/to/weeks-planner"
python3 "$SKILL/test/test_planner.py"
python3 "$SKILL/scripts/planner.py" --events "$SKILL/examples/sample_events.tsv" --output sample.html
```

`sample.html` should match the sample planner exactly. To supply events
without a file:

```bash
printf 'Porto trip\t2027-04-10\t2027-04-14\nOpera\t2027-04-17\n' |
  python3 "$SKILL/scripts/planner.py" --events - --output trips.html
```

`python3 "$SKILL/scripts/planner.py" --help` lists every option for dates,
colors, styles and paper.

## Event format

One event per line: description, start, end, colors. The last two are optional.

- Separate fields with tabs or commas. If a line has neither, the dates at its
  end are read as start and end.
- Dates are `M/D`, `M/D/YY`, `M/D/YYYY` or `YYYY-MM-DD`. `5/30-6/6` in one
  field is a start and an end. With no year, the script picks the next
  occurrence within 10 months.
- With no end date, the event lasts one day.
- Colors are names such as `blue green` or a code such as `#2471a3`.
- Events whose first two words match share a color. `Ana/Ben in Porto` and
  `Ana/Ben in Braga` match.
- Lines that start with `#` are ignored.

## Limitations

- The fitted PDF reduces the label size before using an ellipsis. A crowded
  week continues on the next page with the dates repeated.
- Styles and bar ends other than the default apply to PDF only.
- Weeks start on Sunday.

## Change it

`SKILL.md` lists which file to edit for a new date format, color, style or
output format. Run the tests again after a change. For a new version, read the
[change history](CHANGELOG.md) and keep a copy of your edited folder.

Copyright 2026 Ken Novak. See the [MIT license](LICENSE).
