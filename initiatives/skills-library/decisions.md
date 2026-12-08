# Decisions

Questions raised in `notes/design-outline-20261204.md`, answered by the user in
review comments on the pull request that started this initiative.

## 2026-12-08 — Install from a mirror repository, or straight from siteprep?

**A mirror repository, `knovak/skills`.**

"Assume we will start with a knovak/skills repo."

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| Mirror repository `knovak/skills` | Installs download kilobytes; the skills.sh listing is named for the collection; only released skills are published there | One more repository, and a workflow with a deploy token to copy into it |
| Install straight from siteprep | Nothing extra to set up | Installers clone about 150 MB; the listing carries a travel-site repository's name; moving later starts the skills.sh listing over |

### What this settles, and what it does not

- Every install channel (`npx skills`, `gh skill`, the Claude plugin
  marketplace) points at `knovak/skills` from the first release, so install
  counts and the skills.sh listing accrue there.
- Per-skill release tags live in the mirror, which holds only released skills.
- Not settled: when the repository is created, and the workflow and deploy
  token that copy released skills into it. Creating both is the user's to do or
  to authorize, and belongs in the plan.

## 2026-12-08 — Where do private skills live, given that siteprep is public?

**In siteprep, with a file that says which skills are released.**

"I would hope they can live in siteprep, and there would be a file (e.g. a json
structure) that would define which skills are meant to be released and shared,
and which are meant to stay private. Since siteprep is public, we're not
stopping anyone from using any skill, but we're not publishing some skills via
knovak/skills, and not giving them the full documentation and test cases."

### What this settles, and what it does not

- "Private" here means unreleased, not confidential. Anyone can read and install
  any skill in siteprep; an unreleased skill is simply not published to
  `knovak/skills` and does not get the full README, examples and evals.
- The outline used a skill's folder (`skills/` against `.claude/skills/`) to say
  whether it is public. A release file now carries that. Whether folder location
  still means anything, and which of the two is authoritative if both exist, is
  for the spec.
- The outline's R9 ("internal ones cannot be installed by accident") is relaxed:
  nothing stops an install from siteprep, and the requirement becomes "only
  released skills are published to `knovak/skills`".
- The build checks for documentation, examples and evals apply to released
  skills, not to every skill.
- Not settled: the release file's name, location and fields, which are spec
  work.
- Not settled, and raised as `confidential-skills`: because everything in
  siteprep is public, a skill whose content cannot be made public, such as one
  holding personal financial details, still needs somewhere else to live, or
  stays out of the repository.

## 2026-12-08 — May the initiatives sweep propose skill refinements, or do skills change only when the user asks?

**Skills can be developed; releasing one for sharing is the user's decision.**

"private skills can be developed, but release for sharing is by the user"

Asked whether that covers skills already released: "yes, a sweep may write a PR
to modify a skill that is already released"

### What this settles, and what it does not

- The sweep may develop any skill through pull requests, released or not.
- Releasing a skill for sharing — marking it released, publishing it to
  `knovak/skills`, tagging a version — happens only when the user asks, the same
  rule `release-initiative` follows for production.
- A sweep's change to a released skill lands in siteprep and reaches users only
  at the user's next release of that skill, since `knovak/skills` holds released
  versions.

## 2026-12-08 — Is a custom domain wanted, so the site can serve a well-known skills index?

**Not at this time; possibly in future.**

"not at this time, possibly in future."

### What this settles, and what it does not

- The well-known discovery index is deferred. No other channel needs it:
  `npx skills` and `gh skill` install from the GitHub repository, the Claude
  plugin marketplace reads `knovak/skills`, and zips download from the Pages
  site at its current address.
- The build can still generate the index file, so adding a domain later means
  moving one file.
- Nothing to revisit until a domain is wanted.
