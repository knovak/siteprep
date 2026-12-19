# Portable bookmark example review, December 19, 2026

The next step is to build one candidate ZIP. This review checked the
existing helper and its instructions. The archive tests and web trials
still need to run against the actual candidate.

## Source and packaging

Use the [seven tracked files](https://github.com/knovak/siteprep/tree/0399cc57a16b17ccfabeca99119a9eb6d76040b3/.claude/skills/tag-bookmarks)
at `0399cc57a16b17ccfabeca99119a9eb6d76040b3` as the baseline.
All seven are regular files, totaling 66,697 bytes. The script and tests
import only Node built-ins. Keep the directory structure, including
`agents/openai.yaml` and the six-row test fixture. Do not copy the
discovery symlink, a parent directory, local output or a package cache.

Copy the repository's [MIT license](https://github.com/knovak/siteprep/blob/0399cc57a16b17ccfabeca99119a9eb6d76040b3/LICENSE)
verbatim into `tag-bookmarks/LICENSE`, including Ken Novak's 2026 notice.
No separate license or external runtime package appeared in this source
set. Check new dependencies and data separately if the contents change.

The ZIP must contain just the named folder. Add a changelog, an unreleased
pilot version in `metadata.version`, and a prompt, fixed assignments and
reviewed output under `examples/`. Link to the existing fixture for input.
Keep the helper, test code and default vocabulary unchanged. Record the
source revision and compare the staged file list and changes against it.
Do not include a generated worksheet or report with local machine paths.

## Instructions that need correction

- Both the README and SKILL.md use checkout paths. Make the extracted
  skill directory explicit in every command. For example, with `SKILL`
  set to that directory, run
  `node "$SKILL/scripts/tag-bookmarks.mjs" prepare "$SKILL/test/fixtures/export-sample.json" -o worksheet.json`
  in an empty, writable directory. Keep assignments, output and any report
  there. The script already resolves its vocabulary relative to itself.
- Both documents show the 2024 item in the 2001–2019 period. For the
  fixed replay use only `california`. A separate example that judges
  publication period should use `post-2020`. Treat URLs as data and
  do not fetch the pages.
- The README says titles are absent. The helper copies nonempty titles,
  including all six in the sample, alongside URLs and new tags. It omits
  notes, verdicts, added dates and existing tags. Describe this before
  asking a reader to share a file.

## What the current source did

Node 23.11.0 passed all 26 tests in
`node --test .claude/skills/tag-bookmarks/test/tag-bookmarks.test.mjs`.
From a separate working directory, I ran the original script by absolute
path with the sample input, a matching assignment file and
`--run-tag 2026-09-07T20:55:59`. The input stayed byte-for-byte identical.

| Case | Result |
| --- | --- |
| Default, only `california` for `b0001` | All six URLs and titles stayed in order. The first item gained `california` and `usa`. Every item gained the run tag. |
| Custom, only `water_policy` for `b0001` | A text file with `dimension: topic` and `water_policy` on separate lines replaced the default vocabulary in both commands. Only the first item gained `water_policy` and all six gained the run tag. |
| Unknown tag | `unknown_tag` exited with status 2 and wrote no output file. |
| Reversed input with the original assignments | The worksheet fingerprint changed from `16f1e8b342c24050` to `a3ae1427e96ed36b`. Applying the stale assignments exited with status 2 and wrote no output file. |

## Evidence for the web trials

An assistant could return the packaged example without running the script.
For an explicit invocation, also supply the same six bookmarks in a new
order chosen after packaging. Compare the download with a fresh local
worksheet for that order. A fingerprint covers the ordered normalized
URLs, so compare titles separately. Require evidence of execution by the
temporary copy. Its output still identifies the program as `tag-bookmarks`.

Rename the temporary folder, the frontmatter name, the display label and
explicit invocations, including the default prompt in `agents/openai.yaml`.
Keep the script filename, its output identifiers and the trigger description
unchanged. Confirm cleanup before advancing from ChatGPT to Claude and
then, if eligible, Gemini. No skill was installed, published or evaluated
by a paid service during this review.
