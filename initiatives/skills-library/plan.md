# Skills Library implementation plan

Drafted 2026-12-10 from the adopted [specification](spec.html) and
[decisions](decisions.html). This plan makes the initiative `planned`; it does
not implement or release the library. The companion [test plan](test-plan.html)
defines the evidence required at each step. Existing specification measurements
are dated evidence, not results of this plan.

## Sequence and scope

Build the release boundary first, then the portable pilot and import workflow.
Prove them locally before integrating the public catalog or arranging external
publication. A small synthetic second skill tests release isolation without
starting a second migration.

| Step / future todo ID | Deliverable | Dependency and exit evidence |
|---|---|---|
| 0. `critique-plan` | Dated critique with findings, fixes and remaining questions | Before executable work; every finding has a disposition and any unresolved authority or design question has an honest blocker |
| 1. `prototype-release-core` | Initiative-local registry validator, pinned-source reader, deterministic packager and local publication/recovery simulator | Step 0; R1–R5 in the test plan pass, including unchanged released bytes after development edits |
| 2. `prepare-portable-pilot` | Reviewed `tag-bookmarks` package candidate, example outputs and metadata | Step 1; P1–P4 pass and the package meets the size limits |
| 3. `prototype-import-evals` | Synthetic import/reimport rehearsal and offline evaluation adapter/budget tests | Step 2; I1–I3 and E1–E3 pass without model or connector calls |
| 4. `prepare-integration-handoff` | Exact repository integration diff plan, required privileges and repeatable local acceptance instructions | Steps 1–3; scope review identifies every affected path and owner action |
| 5. `integrate-library` | Authorized canonical pilot updates, top-level release registry, catalog build and repo-wide workflows | Step 4 plus explicit repository integration authorization; B1–B3 pass with no release selected by default |
| 6a. `setup-release-mirror` | Authorized `knovak/skills` setup and restricted publication credentials | Step 4 plus separate repository/access/credential authorization; ordinary PR builds cannot publish |
| 6b. `verify-runtime-evals` | Fresh Codex and Claude Code installation evidence and paired model evaluations | Portable pilot and authorized model/service, tool grants and spending ceiling; C1 and E4 pass |
| 7. `release-pilot` | User-requested pilot release, verified artifacts, receipt and served catalog | Steps 5, 6a and 6b, explicit release instruction; C2 and D1 pass |

Steps 0–4 write only under `initiatives/skills-library/`. Their tooling belongs
in `lib/`, synthetic fixtures and package candidates in `work/`, and dated
evidence in `notes/`. Create these files only when used. A copied pilot is a
temporary test input with its source commit recorded; it is neither a second
canonical skill nor a discoverable repo-wide skill. No published page may load
code from this initiative.

Step 5 reaches outside the sweep's current write scope: `skills/`,
`.claude/skills/`, `.agents/skills/`, root documentation, build/index tooling
under `scripts/`, and `.github/` workflows. List the exact necessary changes
in the handoff. Do not add an `outputs[]` entry or change sweep protection to
authorize them. An authorized interactive implementation must still follow
the canonical skill-location rules, update techdoc and generate the README
skill index when adding skills. Creating a public content area also requires
the normal top-level README integration.

## 0. Critique before building

Review the plan against each objective and specification acceptance row. The
critique must specifically settle implementation details left by the spec:

- Exact v1 metadata and case field types, unknown-field rejection and limits
  on archive entry count, per-file size, total expansion and compression ratio.
- Packaging toolchain and deterministic ZIP settings; choose and pin a
  supported implementation without adding a repository dependency during the
  initiative-only prototype. Document any eventual dependency integration.
- Where immutable assets will live, how their URLs are derived, and how a
  website serves old receipts during mirror or receipt-delivery failures.
- How withdrawal and rollback affect current catalog and mirror selection
  while keeping historical tags and artifacts intact.
- How runtime evaluation supplies equivalent task tools to both arms, keeps
  reference outputs away from the agent, and bounds spend across interruption.

Record findings in `notes/critique-plan-<date>.md`, with severity, evidence,
proposed correction and acceptance test. Correct implementation omissions in
the plan/spec together. A new user preference becomes a `human:` question;
access, money and rights remain `permission:`, `cost:` or `legal:`. Do not
invent an answer merely to start coding. This planning PR does not claim that
the required critique has already happened.

## 1. Prove pinned releases and recovery locally

Use disposable local git repositories with fabricated skills and local
artifacts. Treat the source checkout as read-only. Resolve each receipt's
commit and directory tree explicitly, validate their relationship, and build
from the recorded tree. Missing objects and mismatched versions must stop;
there is no HEAD fallback. Full release checks apply only to selected or
historical releases, not unfinished unreleased candidates.

Implement the smallest useful modules: schema/path validation, pinned-source
loading, ZIP and text fallback generation, release-selection rendering, and a
publication interface backed only by a local simulator. The mirror candidate
contains one real directory per selected skill. A preview renderer consumes
the same pinned data as the package builder. Keep published HTML inert and
example links inside the selected release.

The simulator exposes failures before publication, after asset creation, after
mirror commit/tag creation, and before receipt or site delivery. Save a local
operation receipt with the selected source, hashes and completed steps. Retry
the same operation without replacing an immutable tag or asset. Verify the
complete selected mirror tree, including unchanged skills, on every retry.
Remote publication adapters and credentials are deliberately absent here.

## 2. Prepare the portable pilot

Copy the tracked `tag-bookmarks` directory from an exact current commit into
the initiative's test area, retaining attribution and recording the source.
Rewrite repository-specific invocation paths only in this candidate. Add the
specified metadata, changelog, applicable license, limited Markdown fallback,
synthetic inputs, reviewed outputs and eight minimum evaluation cases. Review
redistribution rights before treating any included material as releasable.

The README starts with a sample-output table and documents requirements,
effects, installation, customization and updating an edited copy. Run the
script suite from an unpacked archive outside siteprep with no access to its
source checkout. Record actual sizes against the 256 KiB ZIP and 1 MiB
extracted limits. Preserve any necessary public vocabulary and script assets;
reduce optional examples if needed instead of omitting required dependencies.

No canonical skill, installed personal copy, registry selection or mirror is
changed in this step. Later integration transfers the reviewed changes back to
the single canonical directory and removes the temporary candidate when it
no longer provides independent test value.

## 3. Rehearse imports and evaluation mechanics

Create a fake private source in a temporary directory outside the public
checkout. Stage and inspect it without executing source scripts, hooks or
instructions. Demonstrate refusal before public copying for unresolved
synthetic findings, then create and review a generic candidate. Verify the
original backup and recovery before presenting an install-switch operation.
No real personal installation is needed or modified.

Reimport a changed revision using the last approved generic import as the
base. Test source deletions, library additions and overlapping edits; preserve
tests/examples and leave conflicts for review. Public evidence contains only
generic provenance and finding categories, never original paths or values.

Implement case-schema and adapter checks with a fake model transport, fake
costs and deterministic responses. Separate public reviewed summaries from
private transcripts and resume state. Prove reservation of the remaining
worst-case spend, per-run limits, interruption accounting and refusal when a
cost bound is unavailable. Successful mock tests never count as observed model
quality or runtime acceptance.

## 4–6. Integrate and collect real acceptance evidence

The handoff names the tested modules to graduate to repository tooling, the
canonical pilot changes, generated catalog paths, history/object-fetch needs,
new repo-wide skills (including `release-skill`), CI checks, techdoc and rollback
instructions. Keep the release registry initially empty or explicitly
unreleased. A normal build must be credential-free and unable to start model
evaluations, install extra packages or publish a mirror.

Request only the authorization needed for the next concrete operation:

| Operation | Required direction |
|---|---|
| Repository integration | Permission for the handoff's out-of-scope/protected paths; an initiative plan alone does not grant it |
| Mirror setup | Repository creation/access choice and scoped credential arrangement; keep credentials out of source and PR logs |
| Paid evaluations | Model/service and per-run ceiling through the existing `authorize-paid-evals` blocker; record available runtime/tool grants |
| Change a personal installation | Explicit direction for that installation, after backup and a demonstrated restore |
| Release or rollback | User instruction naming the skill/version or existing receipt; no development merge substitutes for it |

Fresh-runtime acceptance uses an otherwise empty project and only the packaged
skill. Record installed runtime/model versions, prerequisites, elapsed time and
results rather than inferring support from documentation. Recheck current
upstream installation instructions before advertising commands. Runtime/model
absence is a reported limitation, not a reason to mark the test passed. Run
paired model cases only after authorization; three repetitions per case per
arm per runtime produce 96 observations for the minimum eight-case suite.

## 7. First release and subsequent refinement

Prepare the source commit and release summary for the user's requested
version. Verify examples, licenses, runtime evidence and the model evaluation
report, including cases where the baseline does as well. Publication follows
specification section 3: build from the commit, publish immutable mirror/assets,
verify them, land the receipt through review and verify website delivery.
Report any partial state with a reconciliation command and existing hashes.
Do not call a mirror-only publication a completed release.

Test the required `skills` CLI route against the actual mirror pin before
advertising it. Use an intentionally installed, recorded version, not an ad hoc
package download from a normal build. Optional `gh skill`, plugin and website
discovery adapters remain unadvertised until separately tested.

For the first refinement, reproduce a synthetic failure, update the canonical
source and `Unreleased` changelog, then prove that public release bytes remain
unchanged. A later user-requested release selects the new source commit.
Do not broadly migrate other skills until this cycle works.

## Lifecycle bookkeeping

This PR completes `draft-plan` at `planned`, seeds actionable `critique-plan`
and blocks `prototype-release-core` on that critique. Keep the existing cost
blocker unchanged. After a successful critique, the first implementation PR
completes the prototype at `building` and seeds the next step from this plan.
Add later dependencies when their predecessor is completed; do not create
placeholder files or authorize external operations in anticipation of them.

If an integration or acceptance dependency is unavailable, record its exact
blocker and continue only independent work already in scope. Do not mark the
initiative dormant or remove remaining acceptance work. Graduation and the
move to `refining` require the released end-to-end result and documented
remaining improvements; the user decides when the initiative rests.
