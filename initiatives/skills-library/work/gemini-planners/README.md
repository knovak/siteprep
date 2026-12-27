# Calendar planners for Gemini

Download either ZIP or both. These are review copies for Gemini on the web.

| Download | Use it for |
|---|---|
| [weeks-planner.zip](weeks-planner.zip?raw=true) | A Sunday-to-Saturday calendar with colored bars for trips and appointments |
| [years-planner.zip](years-planner.zip?raw=true) | A year at a glance with one row per week and optional seasonal bars in the PDF |

## Install each planner

1. Sign in to [Gemini Skills](https://gemini.google.com/customize/skills) or open **Customize → Skills** in Gemini.
2. Check **Installed** first. If you already have a planner with the same name, keep a backup of your copy before replacing it.
3. Choose **Create → Upload → files**. Select one ZIP, still compressed. If your browser expanded it, select its extracted **folder** with `SKILL.md` at the top level.
4. Wait for Gemini to fill in the name and show the Python files. Check that the name matches the planner you chose and select **Create**. Confirm it appears under **Installed**.
5. Repeat for the second planner if needed.

The combined `calendar-makers.zip` is for Claude. Gemini rejected it because it looks for one `SKILL.md` at the top level.

## Run a planner in Task mode

1. Start a new conversation and choose **Task**. Choose **Helium** from the model menu. If the menu is hidden, start typing the skill name first. Ordinary Chat did not run the scripts in our tests.
2. Type `@weeks-planner` or `@years-planner`. **Select the matching suggestion** so the skill appears in the message.
3. Add a request like one below, then send. Paste events directly or choose **Upload & tools → Upload files** for a CSV. Gemini should show **Using skill** with the name you selected.

### Weekly example with pasted events

After selecting `@weeks-planner`, paste the following text. The last row is a one-day event.

```text
Make a weeks planner from these CSV rows using the bundled scripts/planner.py.
Return PDF and HTML downloads here only. Skip cloud copies and cleanup.
Indigo ferry,2027-04-09,2027-04-12,blue
Coral fair,2027-04-12,2027-04-15,orange
Maple recital,2027-04-17
```

### Annual example with an attachment

Save the following rows as `annual-events.csv`, with no header. Attach it after selecting `@years-planner`.

```csv
Amber season,2027-02-01,2027-05-15,low
Amber season,2027-03-07,2027-04-12,high
Copper walk,2027-02-10,2027-02-13,firm
Indigo fair,2027-05-18,2027-05-22,soft
Silver picnic,2027-11-24,2027-11-24,others
```

> Make a years planner for calendar year 2027 from the attached CSV. Use the bundled scripts/planner.py with --calendar-year 2027. Return PDF and HTML downloads here only. Skip cloud copies and cleanup.

The two Amber season rows form one seasonal bar in the PDF. The HTML shows the three ordinary events.

## Save the results

- In the PDF preview choose **Export → PDF**.
- In the HTML planner preview choose **Export → Download code**. Open the saved HTML file in a browser. A separate **Download code** button on a text block saves only that block.
- Keep the download-only instruction for one-off planners. Without a location the skills have defaults for a connected Google Sheet, a planner folder, cloud copies and Sunday cleanup. See the [weekly guide](../../../../.claude/skills/weeks-planner/README.md) or [annual guide](../../../../.claude/skills/years-planner/README.md) for details.
- If Task or Helium is unavailable, both guides include local instructions. HTML needs only Python. PDF also requires ReportLab.

To remove a test copy, open **Customize → Skills** and use the menu next to its name. Choose **Uninstall** to stop using it or **Delete** to remove the copy. Check the name first and keep any edits you want to reuse.
