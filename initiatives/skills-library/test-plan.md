# Skills Library test plan

Use synthetic inputs and disposable directories. Record the source revision,
commands, versions, date, results and limitations for each check. Keep private
paths and transcripts out of public reports. These are planned checks.
The [December trial](background.html) covered only the existing script.
Any paid test, including P4, needs the user's approval of the service and
an enforceable per-run spending limit first.

## First working example

| Check | How to tell it worked |
|---|---|
| P1. Open the ZIP | Extract into an empty directory away from siteprep. One named folder contains all required files. Follow the README links to the sample output, prompt and input. Check the license, prerequisites, effects, customization and history. Aim for 256 KiB zipped and 1 MiB unpacked. Report actual sizes. |
| P2. Replay a success and a failure | From another working directory, run the bundled tests and the example below. Repeat with an unknown tag. Expect a clear error, no new output and unchanged input. Run offline with no sibling skill or package downloads. |
| P3. Customize | Supply a small replacement vocabulary in a separate file. Demonstrate one changed result, then rerun the original example with the default vocabulary. Check that the package itself is unchanged. |
| P4. Try each assistant | Copy only the unpacked folder into each project's skill directory. Check discovery and explicit invocation. In fresh sessions ask “Tag this Bookmark Sorter export” and “Count the bookmarks in this file.” Only the first should run the tagging workflow. Check the output format and review the choices. Aim for ten minutes per install and example, excluding prerequisites. |

For P2, run `prepare` on the six-row fixture. Supply its fingerprint and
assign only `california` to `b0001`. Run `apply` twice with
`--run-tag 2026-09-07T20:55:59`. Verify six matching URLs, a run tag on
each, `california` and `usa` on the first, and no notes or verdicts.
Validate `exported_at` and `tagged_by.at` as timestamps and compare all
other output fields exactly. Review model-chosen tags separately.

## Before calling a release complete

- **R1. Package and select.** Require P1–P4 on the final candidate. Rebuild
  twice with a fixed toolchain, entry order, times and permissions. Compare
  ZIP hashes. Reject unsafe paths, links, collisions, hooks, unreviewed files,
  missing rights, invalid versions, broken pointers and missing commits.
  Display sample HTML without executing it. Check links on phone and desktop.
- **R2. Rehearse locally.** Select A and B, omit C, then edit A's working
  files. Nothing published changes. Advance A alone, interrupt before and
  after mirror publication and retry. Reuse only matching artifacts. Then
  advance B and roll back A. Check that B stays at its newer version, C
  stays absent and old downloads still work. Ordinary builds use no
  publishing credentials or model calls.
- **R3. Verify delivery.** After a requested release, fetch the actual tag,
  mirror files, ZIP, catalog, examples and history. Match the recorded
  commits, version, size and hash. Run the example from the download.
  Report partial delivery until all checks pass.

## As each extension is tried

- **I1. Import twice.** Reject traversal, links, duplicate paths and excessive
  expansion before extraction. Plant fake secrets, private paths and a hook.
  Check that nothing executes or leaks into Git, archives or logs. Import
  the reviewed generic copy, add tests, reimport edits and a deletion.
  Preserve additions, flag conflicts and restore the original byte for byte.
- **G1. Add a route.** Record product, account type, package format and
  version. Install, invoke every member by task, check missing permissions,
  update and remove. Compare each bundled folder with its listed release.
  Changing one standalone release must leave the existing bundle intact.
  Verify local edits survive or trigger review. For a CLI, verify the
  selected name and mirror commit.
- **G2. Share a helper.** Compare the helper version and bytes in each
  extracted skill. Test against disposable workbooks with no plugin parent.
  Reimport the same source reference and verify one set of rows, correct
  formulas and unchanged unrelated entries.
- **E1. Measure model behavior.** Use repeated, matched trials with and
  without the skill. Keep grading answers out of both workspaces. Record
  model, tools, cases, failures, ties and cost. Count retries and interrupted
  work against the approved spending limit.
