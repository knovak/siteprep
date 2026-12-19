# Portable bookmark example · December 19, 2026

**P1–P3 passed locally.** The candidate is
`work/tag-bookmarks-0.1.0.zip`. Its SHA-256 is
`e3dd3bfd3205c7dd9083da10f6e6a93d56d1b26a2a2b9129737073cf43a97798`.
Version 0.1.0 identifies this unreleased pilot. There was no upload,
installation, model trial, mirror change or publication.

## What the ZIP contains

The seven files under `.claude/skills/tag-bookmarks/` and the root license
matched the [reviewed source](https://github.com/knovak/siteprep/tree/0399cc57a16b17ccfabeca99119a9eb6d76040b3/.claude/skills/tag-bookmarks)
at `0399cc57a16b17ccfabeca99119a9eb6d76040b3` when compared with
`fe128877e6f447c6dc7db09841a67d223b263997`.

| Files in the archive | Source |
| --- | --- |
| Helper, tests, input fixture, default vocabulary and OpenAI manifest | Original bytes from the reviewed commit |
| `LICENSE` | Original MIT license, including Ken Novak's copyright |
| `SKILL.md` and `README.md` | Revised instructions under `work/source/`. The template `SKILL.md.in` becomes `SKILL.md` inside the ZIP. The name and description are unchanged. |
| `CHANGELOG.md` and `examples/` | New history, prompt, fixed choices and reviewed output under `work/source/` |

## Repeat the checks

The recipient needs only the extracted folder and Node.js. The maintainer
can also check the candidate against the reviewed Git revision using
Python 3.9 or later with the standard library and a full checkout. From
the repository root, run the following command.

```bash
python3 initiatives/skills-library/lib/pilot.py
```

Append `--build` to replace the candidate from the listed sources before
checking it. The builder uses a fixed file list, order, timestamps and
permissions. Two builds produced identical bytes with Python 3.9.6 on
macOS arm64. The verifier extracts the ZIP in a new temporary directory
outside the checkout and runs Node.js 23.11.0 in separate empty work
directories. It needs no sibling skills, credentials or package downloads.

## Results

- **P1.** The archive held one `tag-bookmarks/` folder with 12 regular
  files, 22,455 bytes zipped and 66,157 bytes unpacked. All eight distinct
  README links resolved inside the folder. The guide describes setup,
  privacy, file changes, customization, compatibility and updates.
- **P2.** All 26 bundled tests passed. Two applications of the fixed
  assignments matched the reviewed result, apart from the two validated
  creation timestamps. All six URLs and titles stayed in order. The first
  item gained `california`, `usa` and the run tag. The other five gained
  only `tag_run:2026-09-07T20:55:59`. No item included notes or verdicts.
- **P2 errors.** The unknown tag and the original assignments on reversed
  input each returned status 2, identified the error and left the requested
  output absent. Reversing the rows changed the fingerprint from
  `16f1e8b342c24050` to `a3ae1427e96ed36b`. Input bytes stayed unchanged.
- **P3.** A separate `custom.txt` supplied only `water_policy` under
  `topic` to both commands. Only the first bookmark gained that tag. All
  six gained the run tag. Repeating P2 with the defaults passed all
  checks. Every extracted file still matched the original ZIP.

The README commands also passed with a temporary Node preload that
rejected fetch, socket connections, UDP creation and DNS lookups. The
host did not permit an additional OS network sandbox. These checks cover
local script execution. The next test is a temporary ChatGPT web install
and cleanup. Claude follows a pass there. Gemini remains optional.
