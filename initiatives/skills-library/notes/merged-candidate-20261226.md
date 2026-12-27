# Merged bookmark candidate verification, December 26, 2026

The unchanged `tag-bookmarks` 0.1.0 ZIP passed P1–P3 from merged commit
[`d8e8ab44f20b28b584db403f0c4d230b75acedb1`](https://github.com/knovak/siteprep/commit/d8e8ab44f20b28b584db403f0c4d230b75acedb1).
The ChatGPT upload was blocked before installation by automatic approval
review. The original-name web checks remain unverified; Claude was not
started because ChatGPT must pass first. No skill was released.

## Candidate and offline checks

Built twice with `python3 -B initiatives/skills-library/lib/pilot.py --build`
into separate files outside the checkout. Both archives matched byte for
byte. Checked the second archive with `--archive` and the digest recorded
from the first build, following the [test plan](../test-plan.md).

| Property | Observed value |
| --- | --- |
| Source | The twelve committed files in `.claude/skills/tag-bookmarks/` at the revision above |
| ZIP SHA-256 | `32489e583f24086e3aa8197ea35fb21bf8525ec77bb056cac693f4a9276e81b8` |
| Compressed size | 23,376 bytes |
| Unpacked size | 68,705 bytes |
| Python | 3.9.6 |
| zlib runtime | 1.2.12 |
| Node.js | 23.11.0 |

| Check | Result |
| --- | --- |
| P1 | One `tag-bookmarks` folder, twelve reviewed regular files, matching MIT license and valid README example links. Both size targets passed. |
| P2 | All 26 bundled tests passed. Two default replays matched the reviewed output apart from validated creation times. Unknown tags and stale assignments each exited 2, wrote no output and preserved their inputs. |
| P3 | The separate `water_policy` vocabulary replaced the default choices. All six rows retained the run tag. Repeating P2 with the defaults passed all 26 tests again. The extracted package stayed byte-for-byte unchanged. |
| Download verifier | `python3 -B initiatives/skills-library/lib/test_web_trial.py` passed all five offline tests. This does not establish any web trial result. |
| README transfer | `node --test initiatives/skills-library/lib/test_readme_transfer.mjs` passed the two-batch, repeated-import and selective-removal rehearsal. |

These checks used local synthetic files and no assistant API or paid service.

## Original-name ChatGPT trial

The managed Chrome browser reached the signed-in ChatGPT Skills page.
The existing account showed plan-based usage with remaining quota.
The Installed and Created by me lists contained no `tag-bookmarks` copy.
The pre-existing names and states were inspected privately; no existing
skill was edited, disabled or removed.

The attempted upload selected the original verified ZIP, without renaming
or modifying it. Automatic approval review rejected the action because
specific authorization for that repository-derived payload and ChatGPT
destination had not been established. No alternate upload route was tried.

After the rejection, the page still showed the unchanged inventory and
the Add skill menu. The menu was dismissed and the temporary browser tab
closed. No file was uploaded, no installation was created, no evaluation
prompt was sent and no cleanup deletion was needed.

All six ChatGPT cases remain pending: explicit choice, automatic choice,
count only, custom vocabulary, invalid assignment and reordered input.
The previous temporary-name results are not an original-name pass for
this merged candidate.

## Resume point

Keep `verify-merged-candidate` open, blocked on permission to upload this
specific synthetic ZIP to ChatGPT for the zero-cost trial. On resumption,
confirm the candidate digest and live name availability again, run all six
cases and verify removal of only the newly installed copy. Continue to
Claude only after ChatGPT passes and cleanup is verified. Keep the $0
limit, omit Gemini for this version and leave publication for an explicit
release request.
