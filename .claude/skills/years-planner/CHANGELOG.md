# Changes

## Unreleased

### 0.6.0 · December 26, 2026

First version prepared for sharing, in the `calendar-makers` plugin.

- The user can change every input and output location: the events source, the
  planner, the always-current copies and the Sunday cleanup. The defaults are
  the same as before.
- Naming an output file or folder now replaces all the default outputs.
- Events in the conversation go to the script on standard input. No input file
  is needed.
- The Sunday cleanup runs only in `Calendar makers` or a folder the user names
  for cleanup. It only deletes recognized dated planner files in either case.
- A separate Gemini ZIP includes instructions for Task mode.
- `--format html` now defaults to an HTML file name.
- The skill runs its own bundled script. Before this, it preferred a separate
  working copy in the `Calendar makers` folder when one was connected.
- Replaced the examples with made-up events and added tests. The script itself
  is unchanged.

## Earlier versions

These were not published.

- **0.5.0, September 2026.** Renamed from `year-planner`. Added the
  always-current copies.
- **0.4.x, September 2026.** Seasonal bars with `high` and `low` rows, four
  gradient looks, darker labels and room for 8 bars.
- **0.3.0, September 2026.** Bars in the left margin for long blocks of time
  (`--span-style`).
- **0.2.0, August 2026.** Named visual styles (`--style`), with a line under the
  day for `others` events and condensed type.
- **0.1.x, April to August 2026.** Week-by-week grid with `firm`, `soft` and
  `others` events, three palettes, two sizes, PDF and HTML output, the default
  Google Sheet source and the Sunday cleanup.
