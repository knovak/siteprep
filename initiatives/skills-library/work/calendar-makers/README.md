# Calendar makers

Two skills that turn a list of events into a printable PDF or HTML planner.

| Skill | What it makes | Ask for |
|---|---|---|
| [weeks-planner](skills/weeks-planner/README.md) | A calendar seven days wide, with a colored bar for each event. Suits a few weeks or months. | "a weeks planner", "a bar calendar", "a travel calendar" |
| [years-planner](skills/years-planner/README.md) | One row per week, with the events listed at the side. Suits a whole year on one or two sheets. | "a years planner", "a 12-month calendar", "an annual planner" |

Open the samples first: [weeks](skills/weeks-planner/examples/sample_planner.html)
and [years](skills/years-planner/examples/sample_planner.html). All events in
them are made up.

## Install

- **Claude web or desktop.** Choose **Customize**, **Add**, **Upload plugin**
  and select the ZIP. Turn on code execution. If you already have
  weeks-planner or years-planner installed separately, remove or disable them
  first so that only one copy answers.
- **Claude Code.** Unzip the file and run
  `claude --plugin-dir /path/to/calendar-makers`.
- **Gemini web.** Upload `weeks-planner.zip` or `years-planner.zip` separately
  under **Customize → Skills**. Each has `SKILL.md` at its root. Gemini
  rejected the combined plugin. Start a new **Task** with **Helium**, type
  `@weeks-planner` or `@years-planner`, and select the matching skill. Paste
  events or attach a file. Ask for PDF and HTML downloads in chat only.
  The two skill guides above include example prompts. Regular Chat failed
  to run the scripts in testing.
- **One skill alone.** Each folder under `skills/` works by itself. Copy it
  wherever your assistant looks for skills.

PDF output needs Python 3.9 or later and `reportlab`.

## Your files and folders

You choose where events come from and where planners are saved. Type or paste
the events into the conversation, attach a file, or name a sheet. Name a file
or folder for the result, and nothing is written anywhere else.

If you name neither, the skills use the author's defaults: a Google Sheet
called `home stuff`, a folder called `Calendar makers` and two cloud copies.
Each skill's README lists these defaults, including a Sunday cleanup that
removes only dated planner PDFs and event TSVs over 20 days old in `Calendar makers`, and shows how to change them.

Copyright 2026 Ken Novak. See the [MIT license](LICENSE).
