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

## 2026-12-08 — Proposal: where should genuinely confidential skills live?

This is a recommendation for review, not an answer already given by the user.
It addresses `confidential-skills` without changing the earlier decision that
unreleased, publicly readable skills can remain in siteprep.

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| A. Keep confidential originals in their existing private location outside the siteprep checkout; import only a reviewed, generic copy | Requires no new repository or service; preserves the working original; a reusable procedure can still enter the public library once personal inputs are separated | The public library cannot version, back up, or synchronize the confidential original; its owner must maintain that separately |
| B. Use a separate private repository with a similar skill layout | Adds version history and a shared source for multiple authorized devices or collaborators | Needs a separately chosen repository, access and backup arrangements; adds another publishing boundary to maintain |
| C. Exclude confidential skills from this workflow entirely | Smallest maintenance scope; no private storage workflow to design | Gives up a route for bringing the reusable, nonconfidential part into the library |

### Recommendation

**Recommend A for the initial library.** Leave each confidential original in
its existing private location outside siteprep. When it has a useful generic
procedure, prepare a separate copy outside the public checkout, replace personal
inputs with placeholders, and use explicitly synthetic examples. Only the
reviewed generic copy enters siteprep. If the procedure itself cannot be made
public, keep the entire skill outside the repository.

The release file distinguishes released from unreleased public source. Neither
an unreleased flag, an internal marker, nor an ignored folder inside siteprep is
the storage boundary for confidential material. Import tooling must review the
candidate before copying it into the public checkout, and keep recovery copies,
real inputs, outputs and private configuration outside it as well.

### What would change the answer

Choose B if confidential skills need shared version history, synchronization
across machines, or access by other people. Choose C if maintaining even a
generic public copy is unwanted. A review comment saying "use B" or "use C"
is enough to redirect this proposal; no justification is required.

### What this would settle, and what it leaves open

- Adopting this proposal settles the initial storage policy, not a migration.
  This change creates no private repository, moves no skill and grants no
  access. The blocker on main remains until the PR is merged.
- Preserve the user's release decisions: publicly readable unreleased skills
  may live in siteprep, only user-approved releases go to `knovak/skills`, and
  development through sweep PRs does not itself release a skill.
- The specification must define import staging, review findings, placeholder
  handling, recovery and how a generic copy relates to its private original.
  It must not record private contents or identifying local paths in public
  metadata or logs.
- Private backup and cross-device synchronization are outside the initial
  library. Revisit B if those become requirements; creating that repository
  and choosing its access would need a separate user instruction.

## 2026-12-19 — Which installations should the pilot test, and in what order?

**Test ChatGPT first, Claude second and Gemini only after Claude works.**
Ken chose ChatGPT first “since I have the most usage available there.”
The intended recipient uses the web or desktop app. Start on the web and
record desktop results separately.

Use the existing accounts. Ken wants the agent to handle setup, run the
tests and remove its temporary skill after each run. Give each copy a fresh
name. Keep the original description for the first trial so we can tell
whether the released wording helps the assistant select the skill.

### Alternatives considered

| Approach | What it tells us | Limit |
|---|---|---|
| Temporary copy in an existing account | Tests upload, selection, file handling and removal alongside other skills | Existing skills or account settings can affect selection |
| Separate accounts | Would reproduce a new user's starting point | No spare accounts are available |
| Fresh CLI projects | Useful for repeating local checks | They skip the recipient's upload and download steps |

### What remains open

- ChatGPT and Claude must each pass. If Claude stalls, leave its result
  open and skip Gemini. Major Gemini errors can end the Gemini trial
  without delaying the other two. Record any omission and its reason.
- Test a different description separately if selection is ambiguous.
  A renamed copy alone cannot prove the exact release works.
- CLI installs and Antigravity are optional. The [test plan](test-plan.html)
  defines success for each product. Paid evaluations and publication
  still require separate authorization.

## 2026-12-19 — May a sweep send the six synthetic test prompts to ChatGPT web?

**“Yes, for this and future SitePrep sweeps.”** Ken approved using the
signed-in ChatGPT web account for the six synthetic bookmark checks,
with one disposable copy and removal of that copy after the trial.

### Alternatives considered

| Choice | Benefit | Limit |
| --- | --- | --- |
| This and future sweeps | Allows the same checks to be repeated on later candidates | Each run still depends on account and upload access |
| This sweep alone | Limits the trial to one occasion | Requires a new decision for each rerun |
| Offline only | Keeps the samples local | Cannot test product selection or actual downloads |

### What remains open

The browser controls file uploads separately. This approval does not
override a declined upload, authorize real bookmark data or add a paid
evaluation budget. The ChatGPT result and cleanup checks still determine
when Claude can start.

## 2026-12-19 — Which other assistants may receive the six web tests?

**“Yes, Claude and then Gemini for this and future SitePrep sweeps.”**
Ken approved installing a temporary bookmark skill in the signed-in
web apps, sending the six synthetic cases, checking the downloads and
removing the copy. Use a fresh name for each installation and leave
all existing skills alone.

### Alternatives considered

Testing only Claude would verify the second required app. Including
Gemini also tests the optional route, at the cost of another trial.
Approval for one run would require a new decision for every repeat.

### What remains open

Gemini must wait for a Claude pass, including cleanup. This approval
covers neither real bookmarks nor paid API calls. It does not change
the spending decision, release checks or publication permissions.

## 2026-12-25 — Which skills and evaluations can the library use?

**Free skills and zero-cost evaluations only.** Ken ruled out supporting
or using any paid skill or paid skill evaluation. The maximum spend is
$0 across the initiative, including retries.

### Alternatives considered

A positive spending limit would allow metered comparisons and require
billing controls. A zero limit keeps the examples reproducible without a
purchase. Ken chose the zero limit and excluded paid skills themselves.

### Consequences

Do not import, list, recommend, install, run or evaluate a paid skill.
Skip any trial that requires payment, paid credits or a separately billed
service. If the cost is unclear, leave the result unverified. Use offline
checks or a confirmed no-charge route. This supersedes the earlier request
for a service and spending ceiling. There is no outstanding budget decision.

## 2026-12-25 — May the integration change files outside the initiative?

**Yes, in a separate integration PR.** Ken authorized transferring
`tag-bookmarks` to its canonical folder, creating the empty catalog and
connecting the build, navigation and tests. These changes cross the
sweep's normal write boundaries. Those boundaries remain in place.

The catalog starts with no selections. The bookmark example remains
unreleased. This decision leaves mirror setup, publication credentials,
tagging and release outside the integration. The original-name ZIP still
needs its own no-charge compatibility checks before any release.

## 2026-12-26 — What may a user of the calendar plugin change, and which defaults stay?

**Every input and output location can be changed, and the current defaults
stay.** Ken asked for one plugin with years-planner and weeks-planner. "I'd
like to be sure that all input and output file locations are open to
definition by the user (including supplying data in a session without having
a separate input file), but retaining the current default inputs and outputs."

### What the check found

The two scripts already read any file or standard input and write to any path.
The instructions did not allow the same for outputs. They fixed the output
folder, two always-current copies and the Sunday cleanup, and years-planner
preferred a script in a separate folder. The shared copies now let the user
change or skip each of these.

### Consequences

- Naming an output replaces all the default outputs. A one-off planner no
  longer overwrites the always-current copies or triggers the cleanup.
- A new output folder is never cleaned. The cleanup deletes files, so it runs
  only in the default folder or one the user names for it.
- The default cloud copies are written as `~` paths with the Google account
  left out. They lead to the same places without publishing an email address.
- The examples, changelogs and code comments held real names and plans. The
  shared copies use made-up events.
- The two names stay as they are, although new skills here start with a verb.
  Existing requests and scheduled tasks use them.

### What remains open

- The plugin has not been tried in Claude or ChatGPT, and no release was
  requested. The catalog cannot list a plugin yet.
- The shared copies come from the installed skills. A newer working copy, if
  there is one, has not been compared.
- The first version of years-planner was based on an earlier calendar artifact.
  Confirm it can be redistributed before a release.

## 2026-12-26 — Should a public release of the calendar plugin use neutral defaults?

**No. "Keep my defaults."** A public release keeps the `home stuff` sheet, the
`Calendar makers` folder, the two always-current copies and the Sunday cleanup
as its defaults.

### Alternatives considered

Neutral defaults, such as the current folder and no cloud copies, would suit a
new user without any changes. Ken would then have to set his own locations
again.

### Consequences

- Someone else who installs the plugin and names no locations is asked for a
  source of events, because they do not have the sheet. A default folder that
  they do not have is skipped or replaced by the session's working folder.
- Google Drive's `My Drive` folder is common. A new user who has it connected
  gets a `weeks-planner.pdf` or `years-planner.pdf` there unless they say
  otherwise. The plugin's guides list this default and how to turn it off.
- This does not request a release.
