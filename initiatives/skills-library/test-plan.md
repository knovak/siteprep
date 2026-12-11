# Skills Library test plan

Drafted 2026-12-10 for the [implementation plan](plan.html). The tests below
are implementation requirements, not completed results or existing commands.
They turn the [specification](spec.html) into observable acceptance evidence.
The planning PR itself is checked by initiative validation, the repository
build, a scope review and `git diff --check`.

## Test arrangement and commands

Use local git fixtures and temporary directories outside the public checkout
for archives, fake private originals, runtime workspaces and operation state.
Commit only synthetic inputs and reviewed evidence summaries. Fixtures include
two releasable skills, an unfinished unreleased skill, two versions of the
pilot, a modified working tree and an unavailable recorded commit. Pin a clock
and archive metadata for reproducible comparisons. Network and publication
transports default to disabled; tests fail if an offline case tries to use them.

The prototype should expose these documented command contracts once built:

```bash
# Deterministic modules and failure fixtures; no model or remote calls.
node --test initiatives/skills-library/lib/test/*.test.mjs

# Offline end-to-end rehearsal, operating only in the supplied temporary root.
node initiatives/skills-library/lib/rehearse.mjs --offline --root <temporary-root>
```

The test runner creates and cleans its own fixtures, asserts writes stay in the
temporary root, and returns nonzero on a failed assertion. No shell interpolation
of imported names or paths is permitted. Document actual prerequisite versions
and any pinned installation step in the prototype's README. These commands do
not exist yet; do not present their planned exit criteria as passing tests.

After final source changes, use `npm ci` and one `npm run build` (which includes
the build-time tests). Use `TMPDIR=/private/tmp` where needed for macOS path
aliasing. During implementation, run focused unit/rehearsal checks before that
last build. For rendered page changes, capture and inspect the required
`npm run screenshot` output under `screenshots/`; documentation-only planning
needs no screenshot.

## R — Registry, release isolation and recovery

| ID | Fixture/action | Required observation |
|---|---|---|
| R1 | Validate valid/unreleased registries and malformed variants | Unknown versions/fields, duplicate receipts, invalid names, missing fields, version/tree mismatch, invalid artifact hashes and a current pointer without a receipt fail with the exact field identified; an unfinished unreleased skill needs no full release bundle |
| R2 | Publish fixture A v1 locally; edit its current README/script/examples, add an unreleased skill and dirty the checkout | Catalog, history, ZIP, fallback and mirror manifest built from the v1 receipt stay byte-identical; required missing git objects fail explicitly without HEAD substitution |
| R3 | Build twice from the same commit in different directories and clock/timezone environments | ZIP and fallback hashes and counts match; normalized entry order/permissions/timestamps match; every packaged byte belongs to the reviewed pinned tree and fits the fixed layout |
| R4 | Release A v2 with B v1 selected; withdraw or roll back A | Only the selected current version changes; B stays identical, old version URLs/tags/hashes remain retrievable, and registry/catalog/mirror selection agrees with the requested operation |
| R5 | Inject failures before/after assets, mirror/tag, receipt and website delivery; retry | Old site pointer stays valid until confirmed receipt delivery; partial state identifies completed steps; identical retries reuse matching immutable outputs; same-name/different-byte collisions stop without force-moving tags or replacing assets |

R1/R3 also reject absolute paths, `..` traversal, all symlinks, unexpected
entries, prohibited executable hooks, duplicate/colliding normalized paths and
archives above the critique's explicit expansion limits. Test both package
creation and import extraction boundaries. A useful script file is not a hook:
the package may contain declared scripts, but packaging must never run them.
Test shell metacharacters and instruction-like strings as inert input data.

R5 checks rollback/recovery by fetching the simulator's resulting tree and
bytes, rather than trusting a successful write return code. Local simulator
success must remain visibly distinct from remote release verification.

## P — Portable pilot, examples and catalog

| ID | Fixture/action | Required observation |
|---|---|---|
| P1 | Extract the pilot archive into a clean temporary directory; make siteprep source unavailable; run its documented script examples/tests | All required assets resolve inside the package; no absolute author paths, repository-only commands or `initiatives/` imports; deterministically valid bookmark output and all mandatory script checks pass |
| P2 | Validate metadata and follow every README example link | Version agrees with the pinned frontmatter; purpose and sample outputs appear first; each sample reaches its matching input/prompt, requirements/effects/customization/history/license are present, and missing rights or required files fail release validation |
| P3 | Render ordinary examples and a synthetic HTML/script injection fixture | Generated catalog and history use pinned content; example HTML cannot execute scripts or gain same-origin privileges; text/attributes are escaped and link/path validation prevents reaching outside the package |
| P4 | Measure the full archive and extracted tree; inspect fallback | ZIP is at most 256 KiB, extracted files at most 1 MiB, required dependencies are included, and the fallback explicitly identifies unavailable scripts/connectors instead of promising full file generation |

When public pages are implemented, check desktop and phone layouts, keyboard
access to example/download/history links, readable requirements, and no broken
relative links or overflow. Inspect screenshots after the final build. A
prototype preview is not evidence that the published website works.

## I — Import, reimport and recovery

| ID | Fixture/action | Required observation |
|---|---|---|
| I1 | Stage fabricated private inputs with synthetic credentials, identifying text, private URLs, metadata, a hook and a malicious archive | No source code/instruction executes; unsafe archive refuses before extraction; unresolved review findings prevent any public copy; reports show categories without leaking finding values or original paths |
| I2 | Review a generic copy, import it, add library tests/docs, then reimport a revised source with edits/deletions | The last approved generic import is the merge base; independent library additions survive; overlapping changes and deletions require review; reviewed shareable provenance and base hash remain reproducible |
| I3 | Simulate interrupted import and an explicitly requested install switch in disposable directories, then restore | Original backup verifies byte-for-byte, rollback restores it, partial operations are recoverable, and the default import path never changes a personal installation |

Scan staged diff, package, generated metadata, logs and reviewed summaries for
the seeded synthetic values. A passed synthetic scan demonstrates this fixture,
not a guarantee that arbitrary private material has been removed. Unknown
source access or redistribution rights remain blockers.

## E — Evaluation data, fairness and spending

| ID | Fixture/action | Required observation |
|---|---|---|
| E1 | Validate eight minimum cases and malformed schema/paths | At least two ordinary tasks, two invalid/unsupported inputs, two activation cases and two nonactivation cases; stable unique IDs, input paths, expected behavior, assertions and applicable rubrics; unknown formats fail |
| E2 | Use a fake model adapter to record both arms' workspace/tool setup | Task inputs, runtime/model settings and ordinary tool availability match; only installed skill instructions/declared helpers differ; grader-only reference outputs are not supplied to either agent workspace |
| E3 | Simulate estimated/actual cost, exhausted budget, missing prices, timeout, retry and interruption/resume | Refuse without authorization or an enforceable bound; reserve worst-case outstanding spend before each call, limit calls/tokens/concurrency, retain billed/uncertain amounts on interruption and resume against the remaining original ceiling; mock responses never count as quality evidence |
| E4 | After explicit authorization, run three independent repetitions per case, with and without the skill, in each target runtime | Report every observation: eight cases × three repetitions × two arms × two runtimes = 96; all mandatory integrity assertions and observed trigger decisions pass, qualitative failures are reviewed, and a baseline tie is reported without invented improvement |

An observed false activation/nonactivation is a failure requiring correction
and an appropriate rerun before release. Report all attempted runs, including
failures and interrupted attempts; never select only favorable examples. E4's
small sample supports a pilot rehearsal, not a statistical superiority claim.

Record date, exact model identifier/version (or explicit unavailability),
runner/runtime versions, source commit/tree, case revision, tool grants,
exposed sampling settings, repetition, arm, assertions, rubric scores,
duration and measured cost. Keep transcripts and resume data outside the
public checkout; review synthetic summaries before inclusion. Unknown actual
cost is marked unknown and cannot be used to reset a spend reservation.

## B, C and D — Integration, real installs and publication

| ID | Fixture/action | Required observation |
|---|---|---|
| B1 | Run authorized integrated build/CI with empty registry, mixed release states and missing pinned history | Empty/unreleased candidates publish nothing; selected receipts render correctly; missing objects fail usefully; no model calls, dependency downloads, mirror writes or publication credentials in ordinary builds |
| B2 | Invoke installed canonical skills and check generated indexes/symlinks | One source under `.claude/skills/<name>` with matching frontmatter; `.agents/skills` links only as required; generated README index agrees; public output has no dependency on `initiatives/` |
| B3 | Run normal development PR after a fixture release and inspect generated diff | Released pages/download hashes and simulated mirror remain unchanged, while source and `Unreleased` history record the refinement |
| C1 | Fresh Codex and Claude Code installs from the ZIP in empty projects, using authorized sessions/models | Both discover and execute the documented synthetic workflow; each download/install/example completes within ten minutes excluding separately reported prerequisites; exact versions, bytes, timing and limitations are recorded |
| C2 | After authorized mirror publication, test the recorded `skills` CLI version with skill selection and immutable mirror commit | Installed content matches the actual release; bootstrap/runtime downloads are measured separately; only tested commands are advertised; optional channels have their own evidence before being listed |
| D1 | Fetch actual served catalog, historic page, mirror commit/tag, ZIP and Markdown after requested publication | Selected source/version/tree, downloaded bytes/hashes and receipt agree; other skills and past artifacts are unchanged; broken delivery leaves the release explicitly partial until reconciliation succeeds |

C1 and E4 can share one authorized evaluation session, but installation
acceptance and model-quality results are recorded separately. Do not mark
Claude/other-product compatibility from a Codex result, or installer success
from a README alone. Repository setup, credential installation and publication
are separate external actions, not side effects of these tests.

## Evidence and completion

Each implementation PR includes commands actually run, versions, a concise
pass/fail/blocked table by test ID, fixture/source revisions and material
limitations. Store small reviewed evidence under `notes/`; release-ready
summaries ultimately live inside the pinned skill as required by the registry.
Never commit credentials, real personal inputs, private paths or transcripts.

Steps 1–3 may finish with local deterministic evidence. Repository integration
requires B1–B3; the first public release additionally needs C1, C2, E4 and D1.
Unavailable authority, runtime or evidence is reported as blocked, not skipped
into a pass. Review the plan against objectives 1–10 before declaring the full
pilot complete: R covers release/history, P covers understanding/portability,
I covers imports/privacy, E covers examples/model changes, and B/C/D cover
requirements, distribution and actual delivery.
