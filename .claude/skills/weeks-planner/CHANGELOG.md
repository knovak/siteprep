# Changes

## Unreleased

### 0.4.0 · December 26, 2026

First version prepared for sharing, in the `calendar-makers` plugin.

- The user can change every input and output location: the events source, the
  planner, the events copy, the always-current copies and the Sunday cleanup.
  The defaults are the same as before.
- Naming an output file or folder now replaces all the default outputs.
- Events in the conversation go to the script on standard input. No input file
  is needed.
- The Sunday cleanup runs only in `Calendar makers` or a folder the user names
  for cleanup. It only deletes recognized dated planner files in either case.
- A separate Gemini ZIP includes instructions for Task mode.
- `--format html` now defaults to an HTML file name.
- Two-field CSV rows work for single days. Short PDF bars keep their labels
  and very busy weeks continue onto another page.
- HTML output works without `reportlab`. Before this, the script failed to
  start without it.
- Replaced the examples with made-up events and added tests.

## Earlier versions

These were not published. Some version numbers were used twice.

- **0.3.x, September 2026.** Back-to-back events share a bar row
  (`--packing tight`). Bars have semicircular ends, with four other choices
  (`--caps`). Added the always-current copies.
- **0.2.0, August 2026.** Named visual styles (`--style`). Default Google Sheet
  source, `--from-date`, free-form color lists and one-day events with no end
  date.
- **0.1.1 to 0.1.5, August 2026.** One-day events fill their day cell. Added a
  colors column, the Sunday cleanup and file name rules.
- **0.1.0, April 2026.** Seven-column calendar with bars, color grouping, four
  palettes, and PDF and HTML output.
