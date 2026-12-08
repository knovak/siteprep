# Objectives

Drafted 2026-12-08 from the [wish](wish.html), the dated research in
[background](background.html), the candidate design in
`notes/design-outline-20261204.md`, and the user's recorded
[decisions](decisions.html). The outline supplies options, not adopted
implementation details. The user's decisions take precedence where they differ.

## Purpose

Make Ken's reusable agent skills easy for someone else to understand, obtain,
test and adapt in their preferred LLM. Add a top-level Skills Library alongside
decks, demos and initiatives, with a repeatable way to import everyday skills,
improve them through pull requests and release chosen versions for sharing.

## What done means

| Objective | Observable acceptance evidence |
|---|---|
| **1. Show what a released skill does before asking someone to install it.** Provide a catalog and a human-readable README for each released skill, alongside its formal skill files. Put example outputs near the start of the README. | A visitor can reach a rendered sample output directly from the README's opening example table, inspect the corresponding synthetic input and prompt, and find purpose, requirements, installation, customization, limitations, version history and license. All displayed example links work. |
| **2. Offer a complete, portable download.** A released skill carries the instructions, supporting files, small examples and tests needed to use and adapt it without a siteprep checkout. | Unpack a single downloadable archive in a clean directory and run the documented example. No required file resolves through `initiatives/`, another repository-only folder or the author's machine. Record supported runtimes and versions; demonstrate the portable pilot in at least two supported agent runtimes chosen in the specification. A plain-text fallback explains any code or connector capability it cannot supply. |
| **3. Make sharing an explicit release.** Develop skills in siteprep, including unreleased skills. Use a release file to identify what is shared through `knovak/skills`. | A release-selection check includes an approved skill and excludes an unreleased one. Editing a previously released skill through a normal PR leaves its distributed version unchanged until a user-requested release. The released catalog, downloads and mirror agree on the chosen version and source commit. Unreleased skills are not required to have the full public README, examples or evals. |
| **4. Make examples useful for both learning and verification.** Ship clearly marked fake inputs, reviewed sample outputs and reproducible checks. | The pilot includes ordinary, malformed or unsupported input, and activation/nonactivation cases with stated expected behavior. A user can rerun the documented checks after customization. Deterministic script tests and qualitative output review are distinguished; a sample is not presented as a guaranteed verbatim LLM response. |
| **5. Preserve a useful history of incremental changes.** Provide a simple refinement and release workflow, with one authoritative version for each release. | Reproduce a reported problem with a synthetic case, revise the skill, rerun the applicable checks and record the change in a PR and changelog. A reader can identify the released version and source commit, retrieve an earlier version and understand compatibility changes. Ordinary development can accumulate unreleased changes without publishing them. |
| **6. Import existing skills without losing working copies or repository additions.** Support the user's locally accessible skills, exported archives and other repositories. | Import a shareable example, then reimport a changed version. Show the diff, retain the library's tests and examples, record permissible provenance and provide recovery of the original. The workflow identifies which source the user will use afterward, detects drift, and does not silently replace a personal installation. A source inaccessible to the current session is reported as inaccessible. |
| **7. Keep real private material outside public artifacts.** Review a candidate before bringing it into the public checkout, use placeholders for personal configuration and keep fixtures synthetic. | An import rehearsal using fake sensitive-looking values stops or requests review before the candidate is copied into siteprep. Inspect the staged diff, archive, examples, logs and generated metadata for those values. The documentation distinguishes publicly readable unreleased skills from genuinely confidential skills. The storage-policy recommendation is explicitly identified as a proposal in decisions.md. |
| **8. State what a skill needs and changes.** Make dependencies, code execution, network access, connectors, permissions and file writes understandable before use. | A fresh installer can tell whether the skill fits their environment and what it will touch. Scripts are inspectable, executable dependencies are pinned, and examples do not require ad hoc package downloads at run time. Attribution and a license are present for each released skill and its included third-party material. |
| **9. Prepare for distribution channels without depending on one marketplace.** Use `knovak/skills` as the release source and make each advertised installation route verifiable. | Test each documented command against an actual released version, record download size and prerequisites, and verify that archives match their published hashes. Generated manifests and catalog data agree with the release file. Marketplace listing is enabled by compatible packaging; acceptance does not depend on ranking, install counts or acceptance by an outside operator. |
| **10. Measure whether a skill still helps as models change.** Keep a dated record of evaluation conditions, results and limitations. | For the pilot, record skill version, model and version, runner, cases, repetitions, results with and without the skill, and cost. An evaluation distinguishes a regression from ordinary model variability. Paid runs require an approved model/service and cost ceiling; normal builds run deterministic checks without starting paid model evaluations. Evidence may motivate a review to deprecate or retire a skill, but does not retire it automatically. |

## Boundaries already decided

- The initial release mirror is `knovak/skills`. Creating it, configuring access
  and arranging publication credentials remain separate authorized work.
- A skill can remain publicly readable in siteprep without being released for
  sharing. A release file controls selection; folder placement and an internal
  flag are not confidentiality controls.
- The sweep may open PRs to develop both released and unreleased skills.
  Marking one released, publishing its new version to the mirror and tagging
  that release require the user's instruction.
- A custom domain and a well-known website discovery endpoint are deferred.
  Other distribution routes must work without them.
- This initiative does not create a marketplace, charge for skills, or promise
  that every LLM can execute code or use the same connectors. Supported routes
  must state their requirements and limitations.

## First proof and later scope

Use a small portable skill for the first end-to-end proof. The outline nominates
`tag-bookmarks`; confirm its current portability during specification rather
than treating the December 4 measurements as a lasting guarantee. Demonstrate
one download, documented examples, checks, a refinement and a user-requested
release before broad migration. Exercise the import path with one shareable
skill whose source is available and whose examples are synthetic.

The initial workflow must leave room for product-specific manifests, additional
evaluation runners and future discovery formats without duplicating the core
instructions. Signing, a custom domain, confidential-skill synchronization and
moving every existing repository workflow are outside the first proof.

The background contains dated research and some conflicting descriptions.
Before advertising support, verify the current skill format, installer
discovery behavior, per-skill tag handling, archive layout and manifest rules.
Do not turn its vendor counts, provisional eval formats or forecast changes
into acceptance claims.

## Decisions and work for specification

The next lifecycle step is `spec.md`, with alternatives and a mapping back to
these objectives. It must settle:

- The release file's schema, authoritative version source, pinned release
  records, and how generated pages and the mirror avoid publishing unreleased
  edits to an already released skill.
- How the proposed top-level library and runtime discovery work within the
  current `.claude/skills/` convention, including a migration plan for any rule
  changes. This objectives change does not move or redefine existing skills.
- The exact portable package and fallback formats, required README fields,
  customization/update behavior, and permitted external assets.
- Import staging, privacy review and recovery, using the confidential-storage
  proposal only if the user adopts it. No real personal skill is imported as
  part of shaping this initiative.
- Evaluation cases, grading, repetitions and supported runtimes. The user must
  authorize a model/service and spending ceiling before paid evaluations.
- The smallest pilot, its measurable install-size and workflow targets, and
  the tests that demonstrate the release boundary.

Implementation will eventually need build, discovery and workflow changes
outside this initiative, including protected `scripts/` and `.github/` paths.
The specification and plan must identify that work explicitly for a separately
authorized implementation; the unattended sweep's write scope does not expand
because it appears in this document.
