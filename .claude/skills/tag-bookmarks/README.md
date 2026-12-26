# Tag bookmarks

**[See the result](examples/tagged.json)** · [Six sample bookmarks](test/fixtures/export-sample.json) · [Prompt](examples/prompt.md) · [Tag choices](examples/assignments.json)

The first bookmark describes California water rules. Give it one tag,
`california`, and the default vocabulary adds `usa`. All six bookmarks
receive the same run tag, so you can find the whole group later. The
example deliberately leaves the other five without topic or location tags.
An assistant choosing tags for itself may find more.

## Before you start

- **Install locally.** Unzip the archive and keep the entire `tag-bookmarks`
  folder together. The example needs Node.js (tested on 23.11.0), a shell
  and local files. It uses only built-in Node modules. No downloads,
  connectors, accounts, network access or model calls are needed to replay it.
  Web and desktop assistant installs are unverified.
- **Use a new, empty folder for your work.** Allow reading the skill and
  export, and writing files in your work folder. Commands overwrite existing
  output paths. Tests also launch Node processes and write temporary files.
- **Review before sharing.** The worksheet includes notes and paths. A
  report can name bookmarks. The import file includes the collection,
  URLs, nonempty titles and new tags. It omits existing tags, added dates,
  notes and verdicts. A web assistant receives any files you upload.

## Replay the example offline

Open a terminal in your empty work folder. Replace the first path with the
absolute path of the extracted folder. Keep the quotes around file paths.

```bash
SKILL="/path/to/tag-bookmarks"
INPUT="$SKILL/test/fixtures/export-sample.json"
node --test "$SKILL/test/tag-bookmarks.test.mjs"
node "$SKILL/scripts/tag-bookmarks.mjs" prepare "$INPUT" -o worksheet.json
node "$SKILL/scripts/tag-bookmarks.mjs" apply "$INPUT" "$SKILL/examples/assignments.json" \
  --run-tag 2026-09-07T20:55:59 -o tagged.json
```

Expect 26 passing tests. The worksheet lists six refs and a
`source.fingerprint` of `16f1e8b342c24050`. Compare `tagged.json` with
the [sample result](examples/tagged.json). The two creation times
(`exported_at` and `tagged_by.at`) will vary. The other fields should match.

## Try your own tags

Save a copy of the [choices](examples/assignments.json) as
`choices.json` in the work folder. Change `california` to `water_policy`.
In the same terminal, run these commands.

```bash
printf 'dimension: topic\nwater_policy\n' > custom.txt
node "$SKILL/scripts/tag-bookmarks.mjs" prepare "$INPUT" --vocabulary custom.txt -o custom-sheet.json
node "$SKILL/scripts/tag-bookmarks.mjs" apply "$INPUT" choices.json --vocabulary custom.txt \
  --run-tag 2026-09-07T20:55:59 -o custom-tagged.json
```

Only the first bookmark gains `water_policy`. All six retain the run tag.
For a failure example, change `water_policy` in `choices.json` to
`unknown_tag` and rerun the last command with `-o invalid.json`.
Expect a vocabulary error and no `invalid.json`. Rerun the original
commands in a fresh directory to return to the defaults.

## Split the sample into two batches

Use another empty work folder. Keep `SKILL` and `INPUT` set as above.

```bash
TOOL="$SKILL/scripts/tag-bookmarks.mjs"
node "$TOOL" prepare "$INPUT" --offset 0 --limit 3 -o first.json
node "$TOOL" prepare "$INPUT" --offset 3 --limit 3 -o second.json
```

The two worksheets share a fingerprint. Copy `examples/assignments.json`
to `batch-0.json` and `batch-3.json`. Leave the first copy as it is.
In the second, change `b0001` to `b0005` and `california` to `ai`.
Combine both sets of choices in one pass.

```bash
node "$TOOL" apply "$INPUT" batch-0.json batch-3.json --run-tag 2026-09-07T20:55:59 -o tagged.json
```

The first bookmark gains `california` and `usa`. The fifth gains only
`ai` besides the run tag because it already has `technology`.

### Check the import and reverse it

Use a disposable Bookmark Sorter collection containing only the six
original bookmarks. Check the open collection, choose **Import**, select
the two-batch `tagged.json` and choose **Import files**. Expect zero new
bookmarks and six merges. Importing the same file again leaves the
bookmarks unchanged.

**Undo does not reverse an import.** It may undo an earlier change in
your session. To remove the sample additions, go to **Select and tag**,
enable all five verdicts and clear any marked cards. For each selection
below, choose **Open selection** and check the count and URLs. Enter the
tags, choose **Untag items** from the arrow beside **Tag items** and
apply the removal. With no cards marked, this affects the whole selection.

| Selection | Count | Tags to remove |
| --- | --- | --- |
| `tag_run:2026-09-07T20:55:59 and california` | 1 | `california, usa` |
| `tag_run:2026-09-07T20:55:59 and ai` | 1 | `ai` |
| `tag_run:2026-09-07T20:55:59` | 6 | `tag_run:2026-09-07T20:55:59` |

Use **Undo** immediately if you remove the wrong tags. For a real pass,
compare the original export with the tagged file by URL. Remove only
verified additions from the relevant bookmarks. Remove the run tag last.

## Use a real export

1. In Bookmark Sorter, open **Export** and choose **Current collection**
   or **Current selection**. Keep the
   original file private. For an assistant with Node and file access, supply
   the [instructions](SKILL.md) and folder, attach the export and ask
   “Tag this Bookmark Sorter export.” A text-only assistant can suggest
   choices. You need the script to create and check the import file.
2. To make your own choices, run `prepare` on your export. Use the new
   worksheet's refs and fingerprint in an assignments file. The fingerprint
   checks URL order only. Recheck your choices after changing a title or
   note. Run `apply` with your export and assignments, a fresh `-o` path and
   no fixed timestamp. Add `--report report.md` for a private summary.
3. Review the result before importing it into the same collection. Bookmark
   Sorter matches by URL and adds the new tags. Use **Select and tag** to
   find the pass by its `tag_run:` timestamp.

The [default vocabulary](vocabularies/default.json) covers topic, location,
period and source type. For a story from 2024 about current events, the
period is `post-2020`. For a historical story use the era it describes.
Leave a tag out when evidence is missing. Never open the URLs to tag them.
Use `--dimensions topic,location` on both commands to narrow the pass.
Use `--no-implied` on `apply` to omit automatic additions or
`--no-run-tag` to skip the timestamp. Without the timestamp, bookmarks
with no new tags are omitted by default. Keep exports, worksheets,
choices and reports private and outside the skill folder.

## Updates

This is the unreleased 0.1.0 pilot. For a new version, read the
[change history](CHANGELOG.md), extract it separately, replay the example
and try your own vocabulary before replacing the older folder. Keep any
local edits and a copy of the previous version for recovery.

Copyright 2026 Ken Novak. See the [MIT license](LICENSE).
