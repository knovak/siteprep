# Skills Library specification

Drafted 2026-12-09 for review. This specifies the next implementation; it does
not create the library, move a skill, publish a release or authorize spending.
It implements the [objectives](objectives.html) and the user's
[decisions](decisions.html). PR #725 merged the confidential-storage proposal:
confidential originals stay outside siteprep, and only reviewed generic copies
may enter it. The dated [design outline](notes/design-outline-20261204.md) is
background, superseded where this specification differs.

## 1. Shape and source of truth

The library has three views: editable skill source in siteprep, a released
website under `skills/`, and the small `knovak/skills` distribution repository.
An ordinary development merge changes only the first. The other two use pinned
release records, including the README and examples, never the latest working
copy of an already released skill.

### Alternatives considered

| Choice | Strengths | Weaknesses |
|---|---|---|
| Keep canonical skills in `.claude/skills/`; add a top-level release registry and generate the library from it | Obeys the current repository discovery rules, preserves existing paths, needs no duplicate instructions | The public area's source is a registry rather than another tree of editable skill folders |
| Move portable sources to `skills/<name>/` and link both runtimes to them | Source and public URL have similar paths | Changes the explicit canonical-location rule, build checks and existing commands; needs a separately reviewed migration |
| Maintain copies in both locations | Both trees look self-contained | Copies drift and make it unclear which edit ships |

**Use the first option for the pilot.** Top-level `skills/` is the new content
area, not a second runtime discovery root. Release status comes solely from its
registry, not from folder placement or an `internal` flag. An unreleased skill
remains publicly readable in siteprep. The library does not promise to hide it
from third-party installers that scan that repository.

Proposed source layout, to be created by later authorized implementation:

```text
skills/
  README.md                 # collection guide; generated released-skills table
  releases.json             # registry and immutable release receipts
.claude/skills/<name>/      # one canonical, editable skill
  SKILL.md
  README.md
  CHANGELOG.md
  LICENSE
  skill.json                # library-specific metadata; no second version field
  agents/openai.yaml        # optional runtime adapter
  scripts/ references/ assets/ vocabularies/
  examples/<case>/          # prompt.md, input files, reviewed outputs, notes.md
  evals/cases.json
  evals/results/            # small reviewed summaries only
  test/
.agents/skills/<name>       # existing convention: symlink to the canonical folder
```

Optional directories exist only when used. Repository workflow skills stay
where they are and need no new release documentation until selected for release.
The mirror contains real `skills/<name>/` folders for released skills only; it
does not contain symlinks back to siteprep or initiative implementation code.

## 2. Registry and version contract

`skills/releases.json` is a versioned JSON document:

| Field | Contract |
|---|---|
| `schema_version` | Integer `1`; unknown versions fail validation |
| `skills` | Object keyed by the canonical skill name; unknown fields fail in v1 |
| Each entry's `source_path` | Exactly `.claude/skills/<name>`; must match frontmatter name |
| `current_release` | `null` for unreleased, otherwise the version of one receipt in this entry |
| `releases` | Append-only array of immutable receipts, empty for unreleased skills |
| Each receipt's `version` | Exact string copied from `SKILL.md` `metadata.version` at its `source_commit` |
| `source_commit`, `source_tree` | Full siteprep commit and skill-directory tree object IDs, both verified |
| `published_at` | UTC timestamp of successful publication |
| `mirror_commit`, `mirror_tag` | Full mirror commit and `skill-<name>-v<version>` tag identifying that release |
| `artifacts` | ZIP and fallback Markdown records, each with immutable URL, SHA-256, byte count and media type |
| `validation` | Relative path to the reviewed validation/evaluation summary inside the pinned skill |

An absent registry entry is also unreleased. Listing an entry with an empty
history does not trigger full release checks or publication. Removing the
current pointer withdraws a skill from new-install recommendations; historical
receipts and downloads remain accessible unless the user separately requests
takedown. Such withdrawal is a user-requested release operation.

The authoritative version is `metadata.version` in the pinned skill source.
The receipt's version is a validated index of that value, not an independent
editable version. Use SemVer `major.minor.patch` for the initial stable release
scheme. Development keeps the last version and accumulates an `Unreleased`
changelog section. Release preparation bumps the version in a source commit
and dates the matching changelog entry. Only afterward can a second commit
record its hash; this avoids a self-referential commit hash.

Patch changes preserve the input/output contract; minor versions add optional
capability; major versions change required inputs, outputs or customization
contracts. A wording change that breaks behavior is not automatically a patch.
`experimental`, `stable`, `deprecated` and `retired` describe maturity in
`skill.json`, independently of whether a version has been released.

### Pinning alternatives

| Choice | Strengths | Weaknesses |
|---|---|---|
| Pin source commits and immutable receipts | Rebuildable history, development cannot change released bytes | Requires retaining/fetching pinned git objects and a publication reconciliation step |
| Boolean `released: true` on current source | Small schema | Every later edit silently changes released content |
| Commit generated release copies beside current sources | Easy offline lookup | Duplicates large content and obscures authorship/history |

**Use pinned commits.** Builds fail with a specific missing-object error if a
record cannot be reproduced; they never substitute HEAD. CI must fetch the
recorded commits. Old receipts, versions and tags are never overwritten. The
slash-free tag convention avoids depending on installer parsing of slash tags;
full mirror commit pins remain the fallback.

## 3. Release operation and failure recovery

`release-skill` will be a repo-wide skill, invoked only by a person's request.
Neither a sweep, a routine PR merge, a version bump nor passing CI is permission
to release. Its planned sequence is:

1. Confirm the requested skill/version from the user's instruction. Prepare a
   reviewable source commit with changelog, license, required examples and
   evaluation evidence. Uncommitted or unreviewed inputs cannot be released.
2. Build all artifacts from that commit in a clean directory. Validate paths,
   links, hashes, tests and permitted content. Display the version, source
   commit, proposed destinations and measured sizes in the release summary.
3. Under the user's release instruction, assemble a mirror commit containing
   this skill at the chosen version and every other skill at its existing
   released pin. Exclude unreleased skills. Publish immutable assets and the
   per-skill tag after local validation; verify the fetched bytes and tree.
4. Append the receipt and update `current_release` through the normal reviewed
   repository workflow. The site build renders only confirmed receipts and
   fetches each skill from its recorded source commit. It does not execute a
   cross-repository publish during an ordinary build.
5. Verify the served website, mirror, versioned download and hashes agree.
   Only then report the release complete.

Publishing across GitHub repositories and a website is not atomic. A failed
mirror/asset step leaves the existing site pointer intact. If publication
succeeds but receipt landing or website delivery fails, report the exact
partial state, keep the verified receipt, and retry reconciliation with the
same hashes. Never force-move a tag to conceal failure. An idempotent retry
accepts an existing tag/asset only if it matches; conflicting bytes stop it.
Rolling back changes the current pointer to an existing receipt through a
user-requested operation, without rewriting history.

Creating `knovak/skills`, setting its access and installing publication
credentials remain separately authorized work. Credentials are narrowly scoped
and unavailable to ordinary PR builds. A mirror commit must be reproducible
from the entire release selection, so updating one skill cannot incidentally
advance another.

## 4. Package, metadata and public pages

`skill.json` uses `schema_version: 1` and contains `status`, `audience`,
`requires`, `examples`, `customization`, `provenance` and `evaluation_summaries`.
`requires` records code runtime/version, package dependencies, network hosts,
connectors, required permissions and file writes. Example entries have stable
IDs, titles, prompt/input/output paths and a review-status field. Paths resolve
inside the skill. Public provenance records only shareable source URLs, source
commits and attribution; local private paths and account identifiers stay out.

Every released skill includes a license covering its own material and notices
for included third-party material. Missing redistribution rights stop release;
the importer cannot assign a license to someone else's work. The existing
repository license must be reviewed and bundled where it applies.

The README opens with a one-sentence purpose and a **See it work** table:
rendered sample output first, then the corresponding synthetic input and prompt.
It also states installation, example prompts, what the skill needs and writes,
customization/update instructions, limitations, version/history and license.
Generated version and example blocks use explicit markers; surrounding prose
stays editable. A release build renders those blocks from the pinned metadata.

| Artifact | Contract |
|---|---|
| `<name>-<version>.zip` | One top-level `<name>/` directory, containing the complete skill and its license, examples and deterministic tests |
| `<name>-<version>.md` | Version/provenance banner, core instructions and explicitly listed textual references, each with source boundaries; states that scripts/connectors are not supplied by pasting text |
| `skills/index.html` | Released catalog with purpose, version, prerequisites, examples, download and history links |
| `skills/<name>/index.html` | README and examples from the selected release, with source commit and immutable artifact links |
| `skills/<name>/versions/<version>/` | Historical release page with matching examples and downloads |

The ZIP includes only tracked, reviewed files under the pinned skill directory;
reject symlinks, absolute paths, traversal, executable hooks and unexpected
archive entries. Normalize entry order, timestamps and permissions and pin the
packaging toolchain. Rebuilding twice must produce identical hashes. This
library's ZIP hash is distinct from an installer's normalized content hash.
Required assets must be bundled; optional large demonstrations may be linked
with their size, provenance and archived hash, but cannot be required to run the
included example. HTML examples are escaped or served in a sandbox without
scripts or same-origin privileges. Imported HTML does not execute in the catalog.

Plain text is a limited fallback: for `tag-bookmarks`, it can explain the
tagging rules but cannot promise to generate or validate the full import file
without the supplied script. It points to the full download for that workflow.

## 5. Installation and compatibility

The initial agent-runtime acceptance targets are **Codex and Claude Code**
using local skill folders. Each must discover the same downloaded skill and
perform the synthetic example from an otherwise empty project. Record exact
runtime/model versions at verification time; documentation support alone is
not a passing installation test.

| Route | Initial disposition |
|---|---|
| ZIP and manual folder install for both runtimes | Required before first release; no siteprep checkout or installer package required |
| `skills` CLI from `knovak/skills` | Required distribution rehearsal after repository setup; record installed CLI version and test name selection and an immutable commit pin |
| `gh skill` from the mirror | Candidate additional route; advertise only after the installed version successfully pins and installs the actual release |
| Claude plugin marketplace | Later adapter from the same release records; test manifests and version behavior before adding installation instructions |
| ChatGPT plugin distribution or claude.ai ZIP upload | Separate product acceptance; not implied by local Codex/Claude Code success |
| Well-known website discovery | Deferred by the user's custom-domain decision |

The basic archive route must work while an optional installer is unavailable.
Installer benchmarks include its own runtime/bootstrap bytes separately from
the skill/repository payload. A mirror avoids cloning siteprep; it does not
guarantee that every installer downloads only one skill. No installer is
downloaded ad hoc as part of normal build or skill execution.

Customization uses a copied install or fork. Record the upstream version and
commit and preserve user configuration separately from tracked templates.
Updates compare the old upstream version, the modified local version and the
new release. Conflicts stop for review instead of overwriting local changes.
Do not suggest automatic updating of an edited symlink target.

## 6. Import and reimport

The import workflow accepts an accessible local folder, an exported archive or
a permitted repository source. It begins in a temporary location **outside the
public checkout**, with no source-supplied scripts or instructions executed.
For archives, inspect entries and size limits before extraction: no traversal,
absolute paths, links out of the staging directory, or decompression bombs.

1. Confirm source access and provenance; preserve a recovery copy outside
   siteprep before any modification. An inaccessible cloud/local source is a
   reported limitation, not permission to reconstruct it from memory.
2. Review staged files for credentials, identifying content, private URLs,
   embedded metadata, licensing and required dependencies. Automated findings
   assist review and never certify that a candidate is safe to publish.
3. Produce a generic copy with configuration placeholders and synthetic
   examples. Obtain review of unresolved findings before copying that candidate
   into the public checkout. Do not put finding values in public logs or PRs.
4. Make paths package-relative, declare requirements, and add documentation and
   cases proportionate to the intended release. Open the ordinary scoped PR;
   importing a skill does not release it.
5. For reimport, use the last reviewed generic import as the common base.
   Preserve library-authored examples, tests, documentation and local edits;
   present overlapping changes and deletions for review. Hash the base and
   record shareable provenance. Private originals and recovery receipts remain
   outside siteprep.
6. Show which copy the user will run afterward. Changing a personal installation
   is a separate explicit operation, with a verified backup and a restore
   command. Without that direction, retain the current installation and report
   any divergence rather than silently replacing it.

Rehearsal uses a fabricated private source and changed second revision. It must
prove both refusal before public staging for unresolved findings and successful
generic import/reimport without lost library additions. No real personal skill
is required to prove this workflow.

## 7. Checks and model evaluations

### Alternatives considered

| Case storage | Strengths | Weaknesses |
|---|---|---|
| Library-owned, versioned JSON cases with adapters | Shared cases across runtimes, precise stable semantics | We maintain a small schema and adapter tests |
| Adopt one vendor's runner files as canonical | Fast first integration | Couples inputs, graders and availability to that runner |
| Keep separate suites for each runtime | Uses each runner directly | Cases and baseline conditions drift |

**Use `evals/cases.json` with `schema_version: 1`.** This is the library's
contract, not a claim of an industry-standard eval format. Each case has a
stable `id`, `kind` (`task`, `invalid-input`, `activation`, `nonactivation`),
`prompt`, package-relative `inputs`, expected behavior, deterministic assertions
and a qualitative rubric where needed. Adapters must prove they preserve these
semantics before use. Expected outputs are not placed in the agent workspace;
only the grader reads them. Run directories and transcripts stay outside the
skill and public checkout; only reviewed synthetic summaries are included.

Normal builds validate schema, name/paths, links, version agreement for pinned
releases, reproducible packaging and deterministic script tests. They start no
model calls, install no new dependencies, perform no authenticated connector
actions and publish nothing to the mirror. New executable tooling requires
technical documentation and meaningful failure tests during implementation.

The first model evaluation uses three independent repetitions per case, both
with and without the skill, on each of the two target runtimes. Record model
identifier/version, date, runner/version, skill tree, case revision, tool grants,
sampling settings where exposed, outcomes, duration and measured cost. Both
arms have identical task inputs and tool availability; only skill instructions
and declared helpers differ. Report per-case counts and rubric scores, not just
an aggregate. Three repetitions describe a small rehearsal, not statistical
proof of improvement. Missing costs or unavailable model versions are explicit.

Every mandatory script/data-integrity assertion must pass. Trigger cases must
show the correct use or non-use in each observed run, and qualitative failures
need review before release. Do not fabricate an improvement when the baseline
does equally well: record it, revise the rationale or ask the user whether the
skill remains useful. Deprecation/retirement is a review decision.

The existing `authorize-paid-evals` cost blocker remains. Before any billable
run, the user supplies model/service and a per-run ceiling. The runner estimates
cost, limits concurrency and tokens/calls, reserves worst-case remaining spend
before each invocation, and stops rather than exceeding the ceiling. A runner
that cannot enforce that bound is unsuitable. Interrupted runs retain partial
results, charge information and a resume checkpoint; they do not restart the
entire budget. Subscription access is not assumed to authorize paid evaluation.

## 8. Pilot evidence and acceptance targets

Checked against siteprep commit `d9766ee5f8185b0c582e962b6762e3d6a3145a08`
on 2026-12-09:

- `tag-bookmarks` contains seven files totaling 66,697 bytes. A trial ZIP was
  21,413 bytes; this is a size probe, not a released or reproducible archive.
- Copying only its directory outside the repository and running its existing
  test suite on Node v23.11.0 passed all 26 tests. The executable imports Node
  built-ins and resolves its vocabulary relative to itself.
- Its README and instructions still show `.claude/skills/tag-bookmarks/...`
  commands. These must become package-relative before claiming portable use.
  It also needs release metadata, a bundled license, reviewed example outputs
  and the defined eval suite. Script tests do not establish agent-runtime or
  installer compatibility.

| Acceptance target | Evidence required |
|---|---|
| Small complete pilot | ZIP at most 256 KiB; extracted files at most 1 MiB; report actual sizes including docs and examples |
| Quick first use | Each prepared runtime completes download, installation and the sample workflow within ten minutes; exclude prerequisite installation and report that separately |
| Predictable examples | At least two ordinary task cases, two invalid/unsupported inputs, two activation and two nonactivation cases; fixed run timestamp for deterministic file comparisons |
| No release on development merge | Change a released README/script and add an unreleased dummy skill; released pages, ZIP hashes and mirror tree remain unchanged |
| Complete release selection | Releasing one skill changes only its selected version; previous versions and other skills still match their receipts |
| Recoverable release | Rehearse failure before mirror publication and after it but before receipt landing; retry without duplicate versions or changed hashes |
| Useful import | Synthetic sensitive-looking input stops before public staging; approved generic copy imports and reimports while preserving added tests; original restores from backup |
| Runtime and channel evidence | Fresh Codex and Claude Code sessions succeed; every advertised installer command succeeds against the actual mirror pin; record versions and payload/timing |

The detailed `test-plan.md` will turn this matrix into fixtures and commands.
The portable tests above support the pilot choice; the remaining rows are
requirements, not results already obtained.

## 9. Objective coverage, implementation boundary and next step

| Objectives | Specification coverage |
|---|---|
| 1, 2: understand and obtain | Package/README contract, sample links, standalone archive and limited fallback |
| 3, 5: explicit release and history | Pinned registry, immutable receipts, development isolation and recovery |
| 4, 10: examples and evolving models | Shared synthetic cases, deterministic checks, paired evaluations and cost gate |
| 6, 7: imports and private originals | Outside-checkout staging, reviewed generic copy, three-way reimport and backups |
| 8, 9: requirements and distribution | Declared effects, licensing, mirror-only release channels and verification gates |

The next lifecycle step is `plan.md` plus `test-plan.md`, including a critique
before building. Within sweep scope, it may design and later prototype under
`initiatives/skills-library/`; it may not change protected paths or create
repo-wide skills simply because this specification names them.

The plan must separate initiative-local prototypes from the authorized
integration needed for top-level `skills/`, `.claude/skills/`, `.agents/skills/`,
`README.md`, build/index scripts, CI, mirror credentials and technical docs.
No new `outputs[]` kind or expanded sweep scope is implied. Current canonical
skill rules stay in force. Mirror setup/publication, paid evaluation and any
personal-install replacement must retain their respective authorization gates.
These dependencies do not prevent drafting the plan and test plan.

Deferred: a custom domain/well-known endpoint, signing infrastructure,
confidential-source synchronization, marketplace guarantees, broad skill
migration and mandatory vendor plugin wrappers. Add an adapter when an actual
consumer requires it and its format has been verified.

## 10. Sources rechecked on 2026-12-09

These are documentation observations, not installed-product test results.

- [Agent Skills specification](https://agentskills.io/specification): folder
  plus YAML-frontmatter `SKILL.md`; optional string metadata allows the library's
  version convention. This does not make SemVer or our eval schema universal.
- [OpenAI skill documentation](https://learn.chatgpt.com/docs/build-skills):
  Codex repository discovery uses `.agents/skills` and supports symlinked
  folders; plugins are a separate distribution mechanism.
- [Claude Code skill documentation](https://code.claude.com/docs/en/skills):
  project discovery uses `.claude/skills`; symlinked skill folders are supported.
- [skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md):
  documents skill selection, copying and repository-ref inputs. Exact selected
  release commands still need a pinned installed-CLI rehearsal. The
  [current README](https://github.com/vercel-labs/skills) requires Node 22.20 or
  later, a separate prerequisite from the pilot script's tested runtime.
- [GitHub CLI skill install](https://cli.github.com/manual/gh_skill_install):
  documents `--pin` for a git ref; the candidate channel remains unverified here.
- [Claude plugin eval documentation](https://code.claude.com/docs/en/plugin-evals):
  defines its own runner files and access constraints. Adapter availability
  cannot be assumed from the generic skill-folder format.
