# Design outline, 2026-12-04

Written at the user's request in the conversation that started this initiative,
after the survey in `../background.md` and before any objectives. Nothing here
is adopted: `objectives.md` and `spec.md` decide what is kept. The decisions at
the end were open when this was written; answers are recorded in
`../decisions.md`.

## Summary

`skills/` becomes a fourth top-level content area. Each folder in it is one
complete skill that people can install: the formal `SKILL.md`, a README written
for people with example outputs near the top, examples built from fake data
that double as test cases, and a `CHANGELOG.md`. The build turns each folder
into every format people install from. The workflow skills for this repository
(`merge-prs`, `deploy-test`, `write-brief` and the others) stay in
`.claude/skills/` and are marked internal.

## What the repository shows today

Measured 2026-12-04.

1. **All 16 skills in `.claude/skills/` are already installable by anyone.**
   `npx skills add knovak/siteprep` scans `.claude/skills/`, and the repository
   is public, so an outside install today would offer `merge-prs` and
   `release-initiative` along with `tag-bookmarks`.
2. **The repository is too large to install from.** It is about 150 MB packed
   and 313 MB checked out, mostly under `initiatives/`. Every git-based
   installer (`npx skills`, `gh skill`, `/plugin marketplace add`) clones the
   repository, so a user installing one skill of a few kilobytes would download
   all of it.
3. **Portability varies.** Counted by references to repository paths outside
   the skill's own folder:
   - `tag-bookmarks` has none, and already has a README, a unit test, a fixture
     and vocabularies.
   - `deploy-to-chatgpt-sites` has one.
   - `research-package-options` refers to `decks/` five times.
   - `tag-newsletter-stories` and `harvest-newsletter-stories` depend on the
     newsletter initiative's code.
   - The initiative, deploy, PR and deck-events skills exist to operate on this
     repository.

## Where LLMs and skills are heading, and what each trend implies

| Trend | Implication for the design |
|---|---|
| The spec is moving to neutral governance, and more products keep adopting it | Core behavior only in spec fields. Product-specific extras in separate files. Validate against the spec in the build. |
| Claude and OpenAI both now distribute skills inside plugins; the skill is what you write | Generate plugin manifests from each skill folder instead of writing them by hand |
| Skills fetch live data through MCP servers and connectors | Each skill declares what it needs: connectors, code execution, network hosts (the newsletter harvester needs Gmail) |
| Models absorb generic know-how; there is published research on when to retire a skill | Record, per model and date, how much the skill improves results, and flag skills whose improvement falls to about zero. The skills that last encode what no model can know: personal formats, vocabularies, and rules of judgement such as item numbers and reject pages. |
| Agents draft and revise skills themselves; research names "skill misevolution" as a failure mode | Assume an agent wrote the first draft. Evals catch regressions. Version bumps and publishing stay the user's decision. |
| The supply chain is tightening: lockfiles with hashes, pinned versions, registry audits, probably signing next | Tag every release, build reproducible zips with SHA-256 hashes, and download nothing while a skill runs |
| Skills are reaching chat apps (claude.ai, ChatGPT's `@`, mobile) and can be found from websites | A skill must work without a repository checkout, say when it needs code execution, and be downloadable from the Pages site |

## Requirements beyond the wish

Numbered R9-R22, following the eight bullets in the wish.

- **R9.** Public and internal skills are kept apart, and internal ones cannot be
  installed by accident.
- **R10. Portability lint.** A public skill refers only to files inside its own
  folder: no `decks/`, `initiatives/` or `scripts/` paths, and no absolute
  paths.
- **R11. Privacy review on import.** Day-to-day skills can hold personal details
  (addresses, institutions, account numbers). On import, personal values move
  into a `config.example.json` that each user fills in with their own. A skill
  that cannot be made generic stays private, and this repository is public.
- **R12.** Fixtures are synthetic only, and marked as synthetic.
- **R13. Declared requirements.** Code execution, network hosts, connectors and
  tools are stated in `compatibility` and in the README.
- **R14. Security posture.**
  - Scripts are readable, and nothing is obfuscated.
  - No `curl | sh`.
  - No fetching packages at run time (for example `npx pkg@latest`).
  - Standard libraries are preferred; any dependency is pinned.
- **R15. Install size budget.** Installing a skill downloads kilobytes, not the
  repository.
- **R16. Pinnable versions.** Every release is tagged, so a bad output can be
  replayed against the version that produced it.
- **R17. Documented customization points.** The README says which files are
  meant to be edited, and how to keep edits through an update. `npx skills`
  installs by symlink by default, so an update overwrites local edits unless the
  user installed with `--copy` or forked.
- **R18. Trigger tests.** Each skill has prompts that should and should not
  activate it, because descriptions compete for a shared context budget.
- **R19. Model drift record.** Each eval run records the model, date, score and
  improvement over running without the skill.
- **R20.** Each skill states its license, and credits imported third-party
  content.
- **R21. One copy for the user's own use.** After a skill is imported, the user
  runs the repository version, and drift from a personal copy is detected.
- **R22. Eval cost control.** Evals never run in the build on every push. They
  run only during refine and release, under a cost ceiling, in line with this
  repository's rules on scheduled spending.

## The design

### Layout

```
skills/
  README.md                  # generated catalog: skill, version, status, examples, install
  <name>/                    # one installable skill; everything in it ships
    SKILL.md                 # for agents; metadata.version is the single version source
    README.md                # for people; "See it work" is the first section
    CHANGELOG.md             # newest first; "Unreleased" at top
    skill.json               # catalog record (below)
    agents/openai.yaml
    scripts/  references/  assets/
    config.example.json      # personalization points, if any
    examples/<case>/         # prompt.md, input/, output/ (reviewed), notes.md
    evals/evals.json         # cases referencing examples/, plus edge and trigger cases
    test/                    # unit tests for scripts, run in the build
.claude/skills/<name> -> ../../skills/<name>     # symlinks, so the skill is still used here
.agents/skills/<name> -> ../../skills/<name>
.claude/skills/merge-prs/ …                       # internal: real folders, metadata.internal: "true"
```

- **Examples double as eval cases.** One set of fake data serves the README, the
  website and the evals.
- **Tests and examples ship with the skill.** Someone who modifies it has the
  means to check the change.
- **Large outputs stay out of the folder.** Images and long reports go on the
  site and are linked.

**`skill.json`** holds:
- `status`: experimental, stable, deprecated or retired
- `audience`
- `requires`: code execution, network hosts, connectors
- `examples`: each with an id, title, input, output and rendered link
- `origin`: where the skill was imported from and when
- an optional `initiative` slug
- `evals_history`: one entry per run, with version, date, model, runner, score
  with the skill, score without it, improvement and cost

The version lives in one place, `SKILL.md` `metadata.version`. The build checks
that the top `CHANGELOG.md` entry agrees with it.

### What the build generates from each public skill

- **`<name>.zip`.** The skill folder at the root of the zip, built byte-for-byte
  reproducibly, with a SHA-256 hash. For claude.ai upload and manual installs.
- **`<name>.md`.** One file with `SKILL.md` and its references inlined, for chat
  LLMs that do not support skills. It says the scripts are unavailable there.
- **Site pages.** `skills/index.html` as the catalog, and one page per skill
  with the README, example inputs beside their outputs, download buttons, and
  install commands to copy.
- **`skills/index.json`** in the discovery index format, ready to move to a
  well-known location later.
- **The marketplace manifest, and the generated README blocks** (install
  commands, examples table, last eval), placed between markers the way
  `scripts/skills_index.mjs` maintains the README index today.
- **Checks:**
  - spec rules: name equals folder, description length, `SKILL.md` at most 500
    lines
  - the portability lint
  - version and changelog agree
  - required README sections exist
  - every example file exists
  - unit tests pass
  - the symlinks exist
  - internal skills carry the internal flag
  - fixtures contain nothing that looks like personal data or a secret

### Publishing through a mirror repository

Skills are written in siteprep. On merge to `main`, a workflow copies the public
skills and the generated manifests into a small repository such as
`knovak/skills` and tags the release. Users install from there:

```bash
npx skills add knovak/skills --skill tag-bookmarks
```
```bash
gh skill install knovak/skills tag-bookmarks
```
```bash
claude plugin marketplace add knovak/skills
```

The mirror gives installs of kilobytes, a skills.sh listing named for the
collection rather than for a travel-site repository, and no path for internal
skills to leak. It costs one more repository and a deploy token. The choice has
to be made before the first outside install, because skills.sh counts installs
per repository name and moving later starts the listing over.

### Lifecycle and versioning

Statuses run experimental, stable, deprecated, retired. Versions use semver:

- **Patch:** wording changes; eval results unchanged.
- **Minor:** a new capability or a new optional input.
- **Major:** a changed input or output format, which may break forks.

Four internal skills, named verb-first:

- **`new-skill`.** Creates the folder, the README skeleton, one example,
  `evals.json` and the symlinks.
- **`refine-skill`.** The incremental loop, like deck promote and reject:
  1. The user says "it filed X under Y; it should be Z."
  2. The agent adds an eval case that reproduces the problem with fake data,
     and watches it fail.
  3. It edits the skill and reruns the cases.
  4. It adds a line under "Unreleased" and opens a PR.
- **`release-skill`.** Only when the user asks:
  1. Runs the evals with and without the skill, on a pinned model, under a cost
     ceiling.
  2. Adds the results to `evals_history`.
  3. Bumps `metadata.version` and moves the changelog entry under it.
  4. Tags the release on merge.
- **`import-skill`.** Described below.

**Relationship to initiatives.** A skill that needs real design work gets an
initiative holding the wish, spec, decisions and log, and the skill folder is
that initiative's output (a new `outputs[]` kind). The folder itself carries
only `CHANGELOG.md`, the history its users need. Small skills need no
initiative. This reuses `decisions.md`, briefs and the sweep instead of
rebuilding them inside `skills/`.

### Import: bringing day-to-day skills into the repository

**Sources:**
- `~/.claude/skills/`
- `~/.claude/skills/synced/` (claude.ai skills synced to Claude Code)
- a ZIP from claude.ai's Download menu
- `~/.agents/skills/`
- another repository

A cloud session cannot see the user's home folder, so imports run in a local
session, from an attached computer, or from a ZIP.

**Steps:**
1. Copy the skill into `skills/<name>/` on a new branch. If the skill already
   exists there, show the diff and draft a changelog entry; the repository-only
   files (examples, evals) are kept.
2. **Privacy pass.** Look for names, addresses, emails, phone numbers, account
   numbers, institutions, keys and hostnames. The user decides on each finding:
   a placeholder in `config.example.json`, or the whole skill stays private.
3. **Portability pass.** Replace repository and machine paths, and flag
   frontmatter that only Claude reads.
4. Draft the README.
5. The agent invents two or three fake inputs and runs the skill on them. The
   user reviews the outputs; approved ones become examples.
6. Set the status to experimental and open a PR.
7. Make a local zip copy of the user's old skill files, for recovery if
   something breaks.
8. Replace the user's personal copy with an install of the repository version,
   so there is one copy.

### README template

1. One-sentence purpose.
2. **See it work:** a table linking each rendered output with its input.
   Generated.
3. **Install:** one line per channel. Generated.
4. Example prompts.
5. **What it needs and touches:** code execution, hosts, connectors, files it
   writes.
6. **Customize:** which files to edit, the config file, and how to keep changes
   through updates.
7. **Version:** current version, last eval (date, model, improvement), link to
   the changelog. Generated.
8. License.

### Evals: one format, plus an adapter

- **Format:** `evals/evals.json` from agentskills.io, because any agent can run
  it.
- **Adapter:** writes the cases out as `claude plugin eval` case folders when
  its runner is wanted, for the with/without comparison, graders, JSON report
  and cost ceiling.
- **Trigger cases** sit alongside the regular cases.
- **Storage:** full run outputs are ignored by git; only the summary goes into
  `skill.json`.

### Changes to the rest of the repository

- Rewrite the Skills section of `AGENTS.md` for the two kinds of skill.
- Teach `scripts/skills_index.mjs` about `skills/`.
- Add a `SKILLS_TECHDOC.md`.
- Add one `README.md` paragraph for the new top-level area.

### Which skills move first

| Group | Skills | Why |
|---|---|---|
| Pilot | `tag-bookmarks` | No references outside its folder; already has a README, a test, a fixture and vocabularies |
| Next | `deploy-to-chatgpt-sites` | One reference to fix |
| Needs a split | `research-package-options` | A portable core, plus a siteprep wrapper that knows deck conventions |
| Tests the import path | Shareable claude.ai skills | Exercises the privacy and portability passes |
| Stays internal | The initiative, deploy, PR, deck-events and tide skills | Written for this repository |
| Waits | The newsletter skills | Until their library graduates to `shared/` |

### Phases

0. **Half-day check of the assumptions:**
   - confirm that `npx skills` lists all 16 skills today
   - confirm that `metadata.internal` hides a skill
   - test whether `skills.sh.json` `paths` changes CLI discovery (the docs
     contradict each other)
   - test whether tags containing a slash work in `@ref`
   - time an install from siteprep against one from a mirror
   - upload `tag-bookmarks` as a ZIP to claude.ai
1. Pilot `tag-bookmarks` with the full layout, build checks, site page and zip.
2. `new-skill`, `refine-skill`, `release-skill` and the eval adapter, plus a
   first recorded eval run.
3. `import-skill`, used on one or two claude.ai skills.
4. Mirror repository, manifests and badge. skills.sh lists the collection once
   people install.
5. Later:
   - a Codex plugin manifest once OpenAI's format settles
   - a well-known index (Pages serves this repository under `/siteprep/`, so
     this needs a custom domain or a `knovak.github.io` repository)
   - signing, if registries start to require it

## Decisions

These were open when the outline was written. The user answered 1, 2, 3 and 5
on 2026-12-08; the answers and what they leave open are in `../decisions.md`.

1. Install from a mirror repository, or straight from siteprep? *Answered: a
   mirror, `knovak/skills`.*
2. Where do private skills live, given that siteprep is public? A separate
   private repository with the same layout? *Answered: in siteprep, with a file
   that says which skills are released.*
3. May the initiatives sweep propose skill refinements, or do skills change only
   when the user asks? *Answered: the sweep may open pull requests on any skill,
   released or not; release for sharing is the user's decision.*
4. Which model or models are evals recorded against, and what is the cost
   ceiling per release? *Open.*
5. Is a custom domain wanted, so the site can serve a well-known skills index?
   *Answered: not at this time.*
