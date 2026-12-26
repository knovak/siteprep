# Skills Library specification

**Maintain each skill once and ship a complete folder.** A plugin can group
related skills for one install. Changing the packaging should leave the
instructions, examples and tests usable on their own.

## Cost and eligibility

Support, use and distribute only free skills. The total budget for skills
and evaluations is $0, including retries and comparisons. Check the terms
before importing a skill or running an evaluation. Exclude paid skills,
paid APIs, billable tests and flows that require a purchase. If a route
cannot be verified as free, skip it and record the gap. The catalog has
no pricing or billing options.

## What a reader tries first

The `tag-bookmarks` README opens with **See the result**, a link to
a tagged Bookmark Sorter file. Beside it are the synthetic input, the prompt
and a file of sample tag choices. The reader can replay the example offline
or ask an assistant to choose the tags.

For example, assign `california` to the first bookmark about California water
rules. The vocabulary also adds `usa`. All six bookmarks get the run tag,
including the five without a choice. The original file stays untouched.
An assistant can reasonably choose more tags. The supplied choices let a
reader check the software independently of that judgment.

## One download

The ZIP opens into one folder named after the skill. Build the bookmark
example from the committed `.claude/skills/tag-bookmarks/` folder.

| Inside `tag-bookmarks/` | What it provides |
|---|---|
| `SKILL.md` | A verb-first name matching the folder, a short description of when to use it, instructions and a version string in `metadata.version` |
| `README.md` | Result first, then how to install, run, customize and update, with limitations and tested versions |
| `scripts/` and `vocabularies/` | The command and its default vocabulary |
| `examples/` and `test/` | Prompt, synthetic files, reviewed output and rerunnable checks. Link to an existing fixture where possible |
| `LICENSE` and `CHANGELOG.md` | Redistribution terms, credits, version history and compatibility changes |

Resolve resources from the installed skill folder, even when the user starts
in another directory. Write results to the user's chosen workspace. Document
runtime versions, dependencies, network access, connectors, permissions and
file changes before the first command. Pin external dependencies. The pilot
needs Node.js and local files. Someone working in a text-only chat can read
the tagging rules, but generating and checking the import file requires the
script.

### What counts as support

Start with one ZIP. Use the [ordered web tests](test-plan.html) on ChatGPT,
then Claude, then optionally Gemini. Test the actual upload, selection,
script execution, download and removal in each client. Record the date,
product, version if visible, install method, permissions and limitations.
Use a separate package only if a reproducible incompatibility requires it.
Generate it from the same source and identify exactly which file passed.

Use temporary names for repeat trials. Keep scripts, vocabulary and the
default description unchanged. Test other descriptions separately.
Before advertising a release, verify its unchanged ZIP on each claimed
route when the original name is free. If an existing installation would
be replaced, leave it alone and report the exact install as unverified.
The [compatibility review](background.html) distinguishes app uploads,
desktop clients, project folders and managed workspaces.

## Where changes go

- Edit `.claude/skills/<name>/` in siteprep. Keep the list flat. Use the
  existing `.agents/skills/<name>` symlink convention for Codex discovery.
  Never ship a symlink or require the checkout.
- The build uses `skills/releases.json` to generate the top-level catalog
  at `skills/index.html`. Each entry links to a rendered README, sample
  outputs, version history and ZIP. The `knovak/skills` mirror holds real
  `skills/<name>/` folders for selected releases only.
- All of siteprep is public, including unreleased work. Keep confidential
  originals, recovery copies, personal settings, credentials and real data
  outside it. An unreleased skill needs no public documentation suite.

## When two skills belong together

Try a skills-only plugin. Give the bundle a version and list the exact
release of each member. Put those complete folders under `skills/<name>/`.
Generate the smallest manifest the chosen installer accepts. Test each
skill alone and in the bundle. Reuse one archive wherever it passes.
Gemini web rejected the nested calendar plugin. For Gemini, package each
validated member with `SKILL.md` at the ZIP root. Use the same files as the
plugin, including its tests. Check both review archives against the committed
sources in BUILD-25.
Publish or update a bundle only on request. Releasing a member separately
leaves the bundle unchanged.

For example, “Add the January statement” and “Build last year's workbook”
call for different rental accounting skills. Manual entries and closing a
period could follow. Keep the workbook schema, formulas, transaction writer
and occupancy rules in one library. Copy the needed files from a pinned
revision into each dependent skill's `scripts/` before testing and releasing
it. Record that revision and verify the copies match. Keep real workbooks
and settings private. A helper change ships with a new skill version.

## How a release works

Start with a manual checklist. A normal PR records changes under
`Unreleased`. Neither a development merge nor the automated sweep can mark
a release, tag a version or publish to the mirror.

1. On Ken's request, choose a reviewed source commit with the version and
   dated changelog already set. Use `major.minor.patch` for breaking changes,
   compatible additions and fixes. Build the ZIP from that commit and verify
   the unpacked example, license, permissions and required ChatGPT and
   Claude web results. Include Gemini only if it passed.
2. Update only the chosen skill in `knovak/skills`. Tag the mirror commit
   `skill-<name>-v<version>` and attach `<name>-<version>.zip` to that release.
   Fetch the files and compare them to the tested folder and ZIP hash.
3. In a follow-up PR, record the verified release in `skills/releases.json`.
   For each name keep a `current` version and a history keyed by version.
   Each history entry permanently records the full siteprep and mirror
   commits, ZIP URL, byte count and SHA-256. Check the version against the
   pinned `SKILL.md`. Omit skills with no entry or a null `current` from
   the current catalog.
4. Render each page and example from its recorded siteprep commit. Fail if
   the commit is missing. Check the served page, tag and download agree
   before declaring success.

If delivery stops, report the last verified step. Keep the previous published
page until the new record lands. Reuse matching files on retry and stop on a
conflicting tag or hash. Never overwrite a release. For a requested rollback,
restore only that skill in a new mirror commit and point the catalog at its
earlier record. Keep other skills and all historical tags intact.

## Bringing in another skill

Inspect a free skill from a permitted folder, export or repository in private staging before
copying anything to siteprep. Check archive paths and sizes before extracting.
Run no imported code during review. Back up the original, confirm usage rights,
replace personal values with placeholders and create synthetic examples.
Stop on unresolved findings or unavailable source. Keep only reviewed,
shareable provenance.

Import the generic copy through a PR. On a later import compare the last
reviewed copy, the new source and library edits. Preserve independent changes
and show conflicting edits or deletions for review. State which copy is in
use. Switching an installed copy needs explicit direction and a tested restore
path. Use the same comparison for a reader's customized install.

## Alternatives considered

| Choice | Decision |
|---|---|
| One skill for many tasks | Give distinct requests their own names, descriptions and examples. A single long description makes selection hard to test. |
| A helper skill or a library beside the skills | A plugin can provide shared files. Extracting one member loses access to those files. Bundle each skill's dependencies with it. |
| A second editable repository or separate vendor copies | Keep the [agreed mirror](decisions.html) for distribution. Generate any plugin manifests from the same released folders. This avoids editing two versions of the instructions. |
| A release flag on the latest source | Pin the commit so that even a README edit waits for a requested release. |

The [roadmap](plan.html) describes when to try each extension. The first
example needs no plugin, installer service or new metadata format.
