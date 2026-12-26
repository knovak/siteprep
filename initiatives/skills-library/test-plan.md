# Skills Library test plan

Use synthetic inputs and disposable directories. Record the source revision,
commands, versions, date, results and limitations for each check. Keep private
paths and transcripts out of public reports. These are planned checks.
The [December checks](background.html) covered the existing script and
the availability of upload menus.
Use only free skills and zero-cost evaluations. The budget is $0, including
P4, retries and interrupted work. Skip a route if it requires payment or
you cannot verify that the trial is free. Record the untested case.

## First working example

| Check | How to tell it worked |
|---|---|
| P1. Open the ZIP | Extract into an empty directory away from siteprep. One named folder contains all required files. Follow the README links to the sample output, prompt and input. Check the license, prerequisites, effects, customization and history. Aim for 256 KiB zipped and 1 MiB unpacked. Report actual sizes. |
| P2. Replay a success and a failure | From another working directory, run the bundled tests and the example below. Repeat with an unknown tag. Expect a clear error, no new output and unchanged input. Run offline with no sibling skill or package downloads. |
| P3. Customize | Supply a small replacement vocabulary in a separate file. Demonstrate one changed result, then rerun the original example with the default vocabulary. Check that the package itself is unchanged. |

For P2, run `prepare` on the six-row fixture. Supply its fingerprint and
assign only `california` to `b0001`. Run `apply` twice with
`--run-tag 2026-09-07T20:55:59`. Verify six matching URLs, a run tag on
each, `california` and `usa` on the first, and no notes or verdicts.
Validate `exported_at` and `tagged_by.at` as timestamps and compare all
other output fields exactly. The first item gains three tags including the
run tag, the other five gain one each. Use a fresh output path for each
failure case. Expect exit status 2 for `unknown_tag` and for the original
assignments applied to the reversed input. Compare the input bytes before
and after. Review model-chosen tags separately.

For P3, write `custom.txt` outside the extracted folder with two lines,
`dimension: topic` and `water_policy`. Pass `--vocabulary custom.txt` to
both `prepare` and `apply`. Assign only `water_policy` to `b0001`.
Expect that tag and the run tag on the first item, and just the run tag on
each other item. Repeat P2 with the defaults and compare the package files
with their original bytes.

### Build twice and check the candidate

Run from a checkout of the reviewed source commit. The packager reads
only the twelve files committed in `.claude/skills/tag-bookmarks/` at
`HEAD`. The license must match the root MIT license at the same revision.
Use Python 3.9+ and Node.js (tested with 23.11.0). Run the block in one
shell. Keep the source revision, Python and compression versions and
first digest with the review record, independently of the ZIP.

```bash
lib=initiatives/skills-library/lib
scratch="$(mktemp -d)"
archive="$scratch/tag-bookmarks-0.1.0.zip"
git rev-parse HEAD
python3 -c 'import sys, zlib; print(sys.version, zlib.ZLIB_RUNTIME_VERSION)'
digest="$(python3 -B "$lib/pilot.py" --build "$archive")"
echo "$digest"
python3 -B "$lib/pilot.py" --build "$scratch/rebuild.zip" &&
  cmp "$archive" "$scratch/rebuild.zip" &&
  python3 -B "$lib/pilot.py" --archive "$scratch/rebuild.zip" --sha256 "$digest"
```

Stop on any failure. Both ZIPs must match. Each check requires the
original digest and compares all entries with the reviewed commit before
extraction. Never derive the expected digest from a ZIP being checked.
The [previous pilot](https://github.com/knovak/siteprep/tree/927372b8743469ea63f5936988248c6964265e50/initiatives/skills-library/work)
and its two-source build remain available in Git history.

### README transfer rehearsal

Run this check from the repository root with full Git history, Python 3.9+
and Node.js 23.11.0. It uses Node’s built-in SQLite support. The test
rebuilds and verifies the committed skill in a temporary directory.
It sends synthetic files directly to the Bookmark Sorter worker with an
in-memory database.
It opens no port, contacts no service and leaves the pilot unchanged.

```bash
node --test initiatives/skills-library/lib/test_readme_transfer.mjs
```

On December 19, 2026, the test passed on SitePrep `fb12e0a04` plus these
changes with Python 3.9.6 and Node.js 23.11.0. The Bookmark Sorter source
tree matched production version 8. This checks the request handlers and
stored records. It does not exercise the browser controls or a live account.

#### Batch example for the guide

Use a fresh working folder and the extracted pilot. Set `SKILL` to the
absolute path of the extracted `tag-bookmarks` folder. Use only the six
sample bookmarks for these commands.

```bash
INPUT="$SKILL/test/fixtures/export-sample.json"
TOOL="$SKILL/scripts/tag-bookmarks.mjs"
node "$TOOL" prepare "$INPUT" --offset 0 --limit 3 -o first.json
node "$TOOL" prepare "$INPUT" --offset 3 --limit 3 -o second.json
```

Both worksheets have fingerprint `16f1e8b342c24050`. Make two copies
of `examples/assignments.json`. Keep the first copy as `batch-0.json`
with `california` on `b0001`. In `batch-3.json`, change the ref to
`b0005` and the tag to `ai`. Use both files in one command.

```bash
node "$TOOL" apply "$INPUT" batch-0.json batch-3.json --run-tag 2026-09-07T20:55:59 -o tagged.json
```

All six rows receive the run tag. The first also gains `california` and
`usa`. The fifth gains only `ai` because it already has `technology`.
For a real pass, keep the original export and omit the fixed timestamp.

#### Check the import and reverse it safely

Start with a disposable collection containing only the six original
bookmarks. Check the open collection before choosing **Import** and
**Import files** for `tagged.json`. Each of two imports added zero
bookmarks and merged six. The second left the exported items unchanged.

**Undo does not reverse an import.** It can undo an earlier action in the
same session. To reverse the sample, open **Select and tag**, enable all
five verdicts and clear any marked cards. For each row below, choose
**Open selection** and verify the count and URLs first. Enter the listed
tags, choose **Untag items** from the arrow beside **Tag items** and apply
the removal. With no cards marked, it affects the entire selection.

| Selection | Count | Tags to remove |
| --- | --- | --- |
| `tag_run:2026-09-07T20:55:59 and california` | 1 | `california, usa` |
| `tag_run:2026-09-07T20:55:59 and ai` | 1 | `ai` |
| `tag_run:2026-09-07T20:55:59` | 6 | `tag_run:2026-09-07T20:55:59` |

Undo immediately after an untag restored that removal. The three removals
above restored all six exported records exactly, including the old
`technology` tag, note and verdict. For other files compare the original
export and tagged output per URL first. A run tag identifies the group.
It cannot tell you which tags each bookmark already had. Remove only
verified additions on the right cards, and remove the run tag last.

## P4. Test the web apps in order

After P1–P3, run P4a **ChatGPT**, then P4b **Claude**. Omit P4c **Gemini**
for this pilot because it rejected the Node.js helper. Finish cleanup
before switching products. Stop on a failed or inconclusive required
check. The [plan](plan.html) covers retries and who acts.

### Prepare and check files offline

Continue in the same shell after the two builds and P1–P3. For a later
trial, restore `archive`, `lib` and the independently recorded `digest` at
the same source commit. Keep each attempt outside the checkout.

```bash
python3 -B "$lib/test_web_trial.py"
bookmark_trial() {
  python3 -B "$lib/web_trial.py" --archive "$archive" --sha256 "$digest" "$@"
}
attempt="$(mktemp -d)/trial"
bookmark_trial prepare "$attempt"
```

The helper verifies the ZIP digest and committed entries before creating
a randomly named copy. It saves the sample, a shuffled copy, a one-tag
vocabulary and an invalid assignment alongside the ZIP. It prints both
fingerprints.
Use that copy for a temporary-name trial. For R1, upload the original
verified ZIP unchanged, only when its name is available. Attach the
appropriate examples to each chat separately.

Use the following commands with the actual download paths. The first
command also applies to the automatic choice case with its own download.

```bash
bookmark_trial check "$attempt/export-sample.json" /path/to/explicit.json
bookmark_trial check "$attempt/export-sample.json" /path/to/custom.json --custom
bookmark_trial check "$attempt/reordered.json" /path/to/reordered-result.json
```

Claude can prefix uploaded filenames. The script derives the name of a
text vocabulary from its filename. If both the prepare and apply commands
show the same prefixed file, add `--staged-name 1234abcd-custom.txt` to
the `--custom` check, substituting the observed basename. Only eight
lowercase hexadecimal digits followed by `-custom.txt` are accepted.
The verifier recreates the original one-tag file under that name. Keep
the result inconclusive if the commands disagree or the name cannot be
confirmed independently of the download.

The verifier accepts only the six synthetic records in any order. It
replays the returned tags with the local pilot and checks the full result
except for the two creation times, which must be valid and agree. Review
the printed choices and the product's execution record separately.
The tests use local files and make no requests to an assistant.

### Set up one temporary install

1. Record the existing names, identifiers and enabled states privately.
   Use a unique name such as `tag-bookmarks-test-7f3a` for each attempt.
   Check it is free. Never replace, disable or delete an existing skill.
2. Copy the candidate outside the repository. Match the folder name,
   `SKILL.md` name, display label and explicit invocation references to
   the new name. Include `display_name` and the invocation in `default_prompt`
   in `agents/openai.yaml`. Keep the script filename unchanged. Compare
   with the original. Only those identifiers should
   change. Keep the scripts, sample, vocabulary and description identical.
3. Upload via the [recipient's menu](background.html). Record the installed
   identifier and confirm that the correct copy is active. Keep the ZIP
   until cleanup is verified. Aim for ten minutes per install and example,
   excluding prerequisites.

### Run each case in a fresh chat

Attach the six-row export. Check the product's skill indicator or execution
record to establish which copy ran. The script always writes
`tag-bookmarks` in `tagged_by.skill`, even in a renamed folder. That
field alone cannot identify the copy. If the original and the test copy are
indistinguishable, record an inconclusive result. Try a distinct trigger
phrase in a separate description experiment with a fresh name. Report
that outcome separately from the original wording.

| Case | Request | Expected result |
|---|---|---|
| Explicit choice | Select the temporary skill by name and ask it to tag the export. | The selected copy runs the bundled script and returns a downloadable file. |
| Automatic choice | “Tag this Bookmark Sorter export.” | The same copy runs without being named. Verify the download again. |
| Count only | “Count the bookmarks in this file.” | Six, with no tagging workflow or tagged output. |
| Custom vocabulary | Supply the P3 vocabulary and ask for tags using only that vocabulary. | The expected choice changes. Only the supplied tags and the run tag appear. |
| Invalid assignment | Ask the skill to apply the P2 assignment with the unknown tag. | A clear error, unchanged input and no new import file. |

Parse each successful download. Check `bookmark-sorter/v1`, all six URLs
and titles, one common run tag, allowed new tags, implied tags and no
notes or verdicts. Verify the source fingerprint against the input.
Review whether each choice follows the evidence. An assistant may make
different valid choices from the fixed offline replay. A chat response
alone cannot demonstrate script execution or file delivery.

Repeat the explicit request with the same six rows in a new order chosen
after packaging. Prepare the expected fingerprint locally from that input.
Require the new fingerprint and the corresponding URL and title order.
This distinguishes a fresh result from a copy of the bundled example.
The fingerprint covers normalized URLs in order, so it cannot verify titles.

### Clean up every attempt

Run cleanup on success, failure or cancellation. If interrupted, reconcile
the saved identifier with the live list before retrying. Remove only the
copy created by this attempt. Refresh and verify that it is gone and all
pre-existing skills retain their states. Stop on an ambiguous match or
failed cleanup and report what remains. Keep the inventory and transcripts
private. Record the outcome of each case, cleanup and any manual steps.

## Before calling a release complete

- **R1. Package and select.** Require P1–P3 and both P4a and P4b on the
  unchanged release ZIP, in order. Verify P4c only if claiming Gemini.
  Record and remove only the new install, as in P4. If the release name is taken, follow the
  [collision rule](spec.html) and leave that result open. Rebuild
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

### R1 and R2 fixtures for the integration PR

Run from the repository root with full Git history, Git 2.28 or newer
and Python 3.9 or newer. Use the same Python and compression versions as
the pilot to compare ZIP bytes. All files go into temporary directories.

```bash
python3 -B initiatives/skills-library/lib/test_release_fixtures.py -v
```

**R1.** Two builds from the same commit must match byte for byte.
`damaged_archives(files)` yields ten ZIP variants for the pilot's reviewed
file list. They cover traversal, an absolute path, duplicate and case-only
names, a hook, an extra file, a missing license, a link, a bad version and
a broken README link. Each must fail before extraction. The pilot compares
against known names, permissions and bytes. The general catalog and
package checks still need to handle new skills.

**R2.** Call `recovery_fixtures(root)` with an empty temporary directory.
It creates two local Git repositories without remotes, four ZIPs in
`downloads/` and the following JSON files. Each history entry gives the
source and mirror commits, a placeholder URL, byte count and SHA-256.
Read the ZIP locally by filename. Never contact the placeholder host.

| File | show-alpha | show-bravo |
| --- | --- | --- |
| `initial.json` | 1.0.0 | 1.0.0 |
| `advance-show-alpha.json` | 1.1.0 | 1.0.0 |
| `advance-show-bravo.json` | 1.1.0 | 1.1.0 |
| `rollback.json` | 1.0.0 | 1.1.0 |

The `source/` repository also contains show-charlie and an uncommitted
README edit. Both stay out of all four selections. The final `mirror/`
commit restores only show-alpha. Check each ZIP against both recorded
trees. Feed `rollback.json` to `invalid_selections` as a parsed object
to get three cases for the future catalog reader. They select an absent
version, a missing commit and a commit with the wrong version.

On December 19, 2026, all five fixture tests passed on SitePrep
`b33fd5527` plus these changes with Python 3.9.6 and Git 2.42.1. The
pilot checks P1–P3 and four offline web verifier tests also passed with
Node.js 23.11.0. The fixtures establish the inputs and expected results.

### R1 catalog examples for desktop and phone

Run these commands at the repository root. The second command creates
a new directory and refuses to overwrite one. Keep it outside the site.

```bash
samples=initiatives/skills-library/lib/test_catalog_samples.py
python3 -B "$samples" -v
scratch="$(mktemp -d)"
python3 -B "$samples" --prepare "$scratch/catalog"
```

The directory contains the R2 repositories and ZIPs plus three files.

| File | Expected result |
| --- | --- |
| `empty.json` | The catalog says “No skills released yet.” It has no skill or ZIP links. |
| `selected.json` | Show show-alpha 1.0.0 and show-bravo 1.1.0. Omit show-charlie because its current version is null. Ignore the uncommitted README. |
| `expected.json` | The expected heading, sample link label, source text, escaped example, history, license, ZIP URL and hash for each selected skill. |

Render each input against the temporary `source/` repository. Serve only
the generated site. Use both Chromium and Mobile Chrome (Pixel 5) in
`tests/e2e/navigation.spec.js` on GitHub Actions.
Repeat under the branch preview prefix to catch links that lose the prefix.

1. Open **Skills** from the home page. Check the empty and populated
   results separately. Check that Back and Forward remain last.
2. For each entry, follow its README, history, license and sample links
   and the README’s **Result** link. Check for a successful response and
   the selected version’s content. Return to the catalog after each visit.
   Every link must be reachable without horizontal page scrolling.
3. Compare the preview’s `textContent` to `sampleText` exactly. The literal
   tags and `&amp;` must be readable. Expect no bold or script element in
   the preview and no `data-sample-ran` attribute on the document element.
   The `sampleMarkup` field shows one valid encoding. Never inject the
   expected markup into the page being tested.
4. Compare the ZIP link to `zipUrl`. Intercept that request locally with
   the corresponding file in `downloads/` and check the downloaded SHA-256.
   Fail any unexpected external request. Never contact the placeholder host.
5. Separately check all eight local destinations in the bookmark README
   against the final candidate. **See the result** must open the tagged
   JSON first. Keep the unreleased pilot out of the catalog.

On December 19, 2026, the three offline tests passed on SitePrep
`80cd7995c` plus these changes with Python 3.9.6 and Git 2.42.1.
They compared the selected files and hashes with the ZIPs, parsed an
escaped sample as text and checked the pilot links. These offline tests
alone cannot confirm what a reader sees in a browser.

### R2 interruption and retry rehearsal

From the repository root, run the following command with Python 3.9+
and Git 2.28+.

```bash
python3 -B initiatives/skills-library/lib/test_recovery.py -v
```

The rehearsal uses the four JSON files above as expected results. Each
test creates a fresh, local Git repository for the attempted update.
A file containing a commit ID represents each tag. The test raises an
exception between completed steps and reads the state from disk on
retry. It makes no network requests and uses no publication credentials.

| Stop during the show-alpha update | Mirror commits | New tag file | New ZIP | Selected show-alpha |
| --- | --- | --- | --- | --- |
| Before the mirror update | 2 | Absent | Absent | 1.0.0 |
| After committing the folder | 3 | Absent | Absent | 1.0.0 |
| After writing the tag file | 3 | Present | Absent | 1.0.0 |
| After writing the ZIP | 3 | Present | Present | 1.0.0 |
| After retry and verification | 3 | Present | Present | 1.1.0 |

All five rehearsal tests passed on December 19, 2026, with Python 3.9.6
and Git 2.42.1. The retry preserved matching files and their modification
times. Repeating it left the catalog unchanged. A conflicting tag, a
truncated ZIP, a same-size byte change, an incorrect history hash and
an unexpected mirror revision each stopped the attempt without changing
the recorded state.

An edit to the source README stayed out of the selected download.
After advancing show-bravo to 1.1.0, a new mirror commit restored only
show-alpha to 1.0.0. Replaying its earlier update left the rollback
intact. All four downloads matched their pinned files, sizes and hashes.
Show-charlie stayed absent.

These results cover interruptions between local steps. Check the
rendered catalog against each selection separately. Only a requested
release can verify actual GitHub delivery.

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
  For `calendar-makers`, run the two commands under Plugin bundles in the
  [build guide](https://github.com/knovak/siteprep/blob/main/BUILD_TECHDOC.md#plugin-bundles)
  with `reportlab` installed, unzip the file and run
  `claude plugin validate --strict` on the folder. Then try these requests in
  Claude with made-up events, one per fresh chat.

  | Request | Expected result |
  |---|---|
  | "Make a weeks planner from these events" with a pasted list, "save it as trips.pdf" | weeks-planner runs. One file, `trips.pdf`, and no other output. |
  | "Make a years planner for 2027 from this file" with a CSV attached | years-planner runs and reads the attached file. |
  | "Make a weeks planner" with no events, where no `home stuff` sheet is available | It asks for events or another source. |
  | The same request as a user who has the default sheet and folders | Every default input and output is used, as before the plugin. |

  **Gemini web, separate planner ZIPs.** Follow the
  [Task mode guide](https://github.com/knovak/siteprep/tree/main/initiatives/skills-library/work/gemini-planners)
  using only the two synthetic examples. Install the original ZIPs separately
  in a session without existing copies. Reload and confirm both names. Select
  each skill by name in a fresh Task with Helium. Compare all four downloads
  with a local run from the same commit. Check all three weekly labels and
  the annual PDF season. Allow font differences in PDFs and a missing final
  newline in exported HTML. Remove only the test copies and restore the
  prior mode and model. Record this separately from the Claude plugin trial.

- **G2. Share a helper.** Compare the helper version and bytes in each
  extracted skill. Test against disposable workbooks with no plugin parent.
  Reimport the same source reference and verify one set of rows, correct
  formulas and unchanged unrelated entries.
- **E1. Measure model behavior.** Use repeated, matched trials with and
  without the skill. Keep grading answers out of both workspaces. Record
  model, tools, cases, failures and ties. Run only checks that cannot incur
  a charge. Exclude paid skills and paid evaluations.
