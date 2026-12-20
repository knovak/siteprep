---
name: update-festival-calendar
description: Refresh the Festival Calendar Option deck with worldwide arts festivals for the current month and the next 12 months. Use for targeted monthly research, date corrections or a new edition of this calendar. For trip-specific Events topics use update-deck-events.
---

# Update the Festival Calendar

Use the latest main branch of `knovak/siteprep` and read `AGENTS.md` and
[FESTIVAL_CALENDAR_TECHDOC.md](../../../FESTIVAL_CALENDAR_TECHDOC.md).
If an earlier calendar refresh is open, reconcile that work before creating a
second pull request. Respect unrelated changes. Use a clean checkout.
For a dry run, report the plan and findings without changing files or GitHub.

## Set the research window

Run `python3 scripts/festival_calendar.py --plan` from the repository root.
For a requested as-of date, pass it after `--plan` as YYYY-MM-DD.
Use the first day of the current Los Angeles month through the last day
of month 13, inclusive. In January 2027 this covers January 2027 through
January 2028. Include events already underway. Use local festival dates.
Read the existing CSV and index it by ID before editing.

## Research

1. Cover every month in `newMonths`, including missed months after a skipped
   run. Check `priorYearLeads` for repeat editions. Search beyond that list
   in each region for newly announced events. Use local languages, arts
   councils, tourism and cultural calendars, festival networks and film and
   book festival directories. Follow the links to the program or organizer.
   Check the year on the page itself. A URL, undated headline, search snippet
   or ticket sale date alone cannot establish the festival dates.
2. Favor recurring city and regional festivals of roughly one week to one month.
   Seek multidisciplinary programs and fringe festivals as in Edinburgh and
   Australia's capitals, plus theatre, dance, comedy, classical and other music,
   books, cinema and visual arts. Include substantial shorter programs such as
   Jaipur Literature Festival and longer or biennial events where useful.
   Exclude isolated concerts, routine seasons and trade shows. Distinguish a
   separately programmed festival from a second listing of the same event.
3. Use the other plan groups as a targeted work queue. Start with uncertain
   `upcoming` rows and imminent changes, cancellations and conflicting dates.
   Check a batch of the oldest `uncertain` rows, then the `rotation` sample of
   published rows. Spread coverage across regions and art forms. Use Checked
   to prioritize stale sources and avoid repeating recent research without a
   reason. Report unreviewed counts if the queue exceeds available time.
4. Prefer the organizer's dated announcement, then a host venue, city, tourism
   authority or credible reporting. Check the public source for every change.
   Retain a working HTTPS evidence URL and short caveats. Resolve conflicts
   conservatively. Never copy last year's days into a new edition.
   For a documented recurring festival without announced dates, use
   **Usual timing** and qualifying months. Check cadence, host changes,
   postponements and cancellations before assuming recurrence.
   Silence or a broken link alone does not establish cancellation.

## Update and verify

- Edit only the calendar data for a routine refresh. Keep stable IDs for
  corrections. Allocate a new ID for a new edition, including a repeat in
  month 13. Reconcile overlapping estimates before adding a dated edition.
  Keep the full dates for `carryOver` entries. Remove `expired` editions from
  the active file, and record any cancellation evidence in the PR. Git history
  preserves retired rows. Keep place coordinates for reuse.
- Use the documented date classifications, month and day rules. Check
  coordinates against the named country and region, including ambiguous
  place names. Supply a representative anchor for regional events.
  Update Checked only for evidence actually reviewed. Set updated to the
  as-of date once the entering months have been researched. If research
  was blocked, report missing coverage without claiming a complete refresh.
- Run `python3 scripts/festival_calendar.py`, inspect the diff and verify
  month counts including both edges. Validate the site with `npm ci` and
  `npm run build` once after edits. Follow the repository's managed-browser
  and screenshot rules. Check a changed festival on the map, in the list
  and in the filtered CSV. Leave local shell browser launches disabled.
- For changes, commit, push and open or update one ready-for-review PR under
  the repository's instructions. Do not merge or deploy to production. Report
  the window, additions, retirements, date/status changes, checks and remaining
  gaps with the review link. If unchanged, report that without an empty PR.
