# Log

## 2026-12-08 — Decide where skills whose content cannot be public are kept

Proposed keeping confidential originals outside siteprep and importing only reviewed generic copies. Alternatives and reversal criteria are in decisions.md; the recommendation takes effect only if the user merges this proposal.

## 2026-12-08 — Draft objectives.md - what "done" would mean, drawing on background.md and notes/design-outline-20261204.md

Drafted objectives.md with observable acceptance evidence for portable downloads, examples, imports, refinement, explicit releases and model evaluation. Preserved the user decisions; seeded specification work and the cost authorization needed before paid evaluations. Confidential storage remains a proposal for user review.

## 2026-12-09 — Draft spec.md with alternatives for the Skills Library objectives and recorded decisions

Drafted the Skills Library specification: canonical discovery paths, pinned release registry and recovery, complete packages, import and reimport review, runtime and evaluation acceptance, and explicit integration boundaries. Rechecked primary format and installer documentation; the standalone tag-bookmarks script suite passed 26 tests. Seeded draft-plan and retained the paid-evaluation cost blocker.

## 2026-12-10 — Draft plan.md and test-plan.md for the Skills Library specification, separating initiative prototypes from repository integration and publication authorization

Drafted plan.md and test-plan.md with an offline release-core prototype, portable pilot, synthetic import and evaluation rehearsals, repository integration handoff, runtime acceptance and user-requested publication. Added critique-plan and dependent prototype-release-core; preserved paid-evaluation authorization and all integration, mirror and release boundaries.

## 2026-12-16 — Revise PR #739 around a working example

Simplified the objectives, specification and plans. The first implementation
after critique now packages tag-bookmarks. The background records an isolated
script trial and distinguishes personal imports, plugin uploads and managed
distribution. Deferred shared code, optional installers and comparative model
runs. Kept the release decisions, planned stage and paid evaluation blocker.

## 2026-12-19 — Sequence the web tests in PR #739

Recorded Ken's decision and added ordered tasks after the offline pilot.
Documented the upload controls observed in three web apps, Google's file
requirements, temporary skill cleanup and the conditions for skipping Gemini.
No assistant installation, model trial or release took place.

## 2026-12-19 — Critique the portable bookmark example and resolve licensing, packaging and test questions before implementation

Reviewed the seven tracked files, MIT notice and standalone commands. Verified 26 existing tests, the default and replacement vocabularies, and rejection of unknown tags and stale assignments. Updated packaging and web checks. The ZIP and assistant trials remain untested.

## 2026-12-19 — Prepare a standalone tag-bookmarks ZIP in the initiative and verify the offline example with checks P1–P3

Packaged the unreleased tag-bookmarks 0.1.0 example and verified P1–P3. All 26 tests passed before and after a custom vocabulary. Unknown tags and stale assignments failed without writing output. See notes/portable-pilot-20261219.md for the ZIP hash and replay steps. ChatGPT web is next. No account or release changed.

## 2026-12-19 — Prepare and attempt the ChatGPT web trial

Repeated P1–P3 and tested disposable ZIP preparation and download
verification. The browser declined the upload before installation.
The visible inventory was unchanged. All six web cases remain open.
See [the trial record](notes/chatgpt-trial-20261219.md).

## 2026-12-20 — Test the temporary skill in ChatGPT web and verify cleanup (P4a)

All six ChatGPT web cases passed on the renamed pilot. Four downloads matched local replays. Automatic selection was inferred from the only installed bookmark skill and its activity. After removal both skill lists matched their original state. See [the second attempt](notes/chatgpt-trial-20261219.md). Claude web is next.

## 2026-12-20 — After ChatGPT passes, test Claude web and verify cleanup (P4b)

All six Claude web cases passed in fresh chats. Four downloads matched local replays, including the upload name observed in both custom vocabulary commands. Removed the temporary copy and verified the original list. See [Claude results](https://github.com/knovak/siteprep/blob/0eea043d2f6d6b71d5fc99ed8b985d0904f83ed6/initiatives/skills-library/notes/claude-trial-20261219.md).

## 2026-12-20 — Only after Claude passes, try Gemini web and record a pass or reason for omission (P4c)

Omit Gemini for this pilot. Gemini web rejected the bundled .mjs helper before installation. No prompts ran and the original inventory matched after cancellation. See [Gemini results](https://github.com/knovak/siteprep/blob/0eea043d2f6d6b71d5fc99ed8b985d0904f83ed6/initiatives/skills-library/notes/gemini-trial-20261219.md). The next task identifies the changes for a separate integration PR.

## 2026-12-20 — Identify the canonical skill, catalog, build and CI changes for the separate integration PR in plan section 3, within the initiative only

Verified that the staged transfer reproduced all 12 pilot files and kept the contributor index current. The [integration checklist](https://github.com/knovak/siteprep/blob/8b63c05673fec1c03a5f9d221f1ff78ba0485331/initiatives/skills-library/notes/integration-20261219.md) identifies the canonical changes, pilot cleanup, catalog, build and CI checks for a separate PR. The Pages workflow already fetches full history. Next, prepare local R1 and R2 fixtures. No release or account changed.

## 2026-12-20 — Prepare synthetic R1 archive and R2 recovery fixtures inside the initiative for the integration PR

Both pilot rebuilds matched the original ZIP. Ten damaged copies failed before extraction. The [test plan](test-plan.html) documents four synthetic catalog states, three invalid selections and the local source and mirror histories. All five fixture tests passed. The next rehearsal covers interruption and retry without touching a real mirror.

## 2026-12-20 — Rehearse R2 interruptions before and after the local mirror update, retry matching downloads and reject conflicts using synthetic fixtures

All five [local recovery tests](test-plan.html) passed. The catalog kept the earlier selection through four interruptions. Retries reused verified files, rejected five conflicts and preserved a rollback after the second skill advanced. All four ZIPs matched the pinned files. No publication occurred.

## 2026-12-20 — Prepare local R1 examples for displaying HTML as text and checking catalog links on desktop and phone in the integration PR

Prepared empty and populated catalogs and link expectations for two selected versions. Three [offline checks](test-plan.html) verified the ZIPs, escaped HTML and eight pilot README destinations. Desktop and Pixel 5 checks await the separate integration PR.

## 2026-12-20 — Rehearse the original bookmark README’s batch, import and undo steps with synthetic data before the separate integration PR

The [README rehearsal](test-plan.html) combined two batches, imported the result twice with zero new bookmarks and restored all six original records. Undo reverses an untag action. It does not reverse an import. The pilot and the original skill files stayed unchanged.

## 2026-12-25 — Exclude paid skills and paid evaluations

Ken excluded paid skills and paid evaluations. The entire initiative has a $0 budget. Use only free skills and no-charge checks. Skip uncertain costs. The budget question is closed.

## 2026-12-25 — Transfer the bookmark skill and add the empty Skills catalog in a separate integration PR

Transferred the 12-file bookmark example to the canonical skill and retired the temporary sources and archive. Added the empty Skills catalog, navigation and offline and browser tests. Two local ZIP builds matched. P1–P3, the import rehearsal and local recovery checks passed. The unchanged ZIP still needs no-charge web checks from the merged revision. No skill was released.

## 2026-12-26 — Prepare the calendar-makers plugin from weeks-planner and years-planner

Imported generic copies of both skills at Ken's request, with every input and output location open to the user and the current defaults kept. Added tests, made-up examples and a packager that builds the plugin from committed files. Two builds matched, both skills passed alone and inside the plugin, and rendered output matched the installed versions. No assistant trial or release took place. See [decisions](decisions.html).

## 2026-12-26 — Retest the two calendar skills in Gemini

Gemini rejected the combined plugin. Both separate ZIPs built from
`21c3960` installed, survived a refresh and ran in fresh Gemini web Tasks
with Helium. Regular Chat had failed in the first trial. The weekly input
was pasted CSV, including a two-field one-day event. The yearly input was
an attached five-row CSV. See the [examples and download instructions](https://github.com/knovak/siteprep/tree/main/initiatives/skills-library/work/gemini-planners).

Compared the four downloads with local runs. Both PDFs matched the local
text, including the previously missing one-day label and the seasonal bar.
The weekly HTML matched exactly. Annual HTML lost a final newline on export.
Removed both test copies, verified removal and restored the original chat
settings. No paid evaluation, real calendar data or release was involved.

The 26 local planner tests passed both alone and in the plugin. They cover
95 overlapping events in both orientations, HTML file names and Sunday
cleanup in disposable folders. Cleanup now accepts only dated planner file
names, regardless of folder name. Live cloud copies, scheduled cleanup and
the combined plugin in Claude remain untested.

## 2026-12-26 — Verify the merged bookmark candidate and record the upload blocker

Rebuilt the unchanged ZIP twice from merged commit `d8e8ab44f20b28b584db403f0c4d230b75acedb1` and verified matching bytes, P1–P3, all five download-verifier tests and the README transfer rehearsal. The original name was absent from the live ChatGPT inventory. Automatic approval review rejected the ZIP upload before installation because payload-and-destination authorization was missing. The inventory remained unchanged; no prompt ran. Kept the task open with a permission blocker and deferred Claude until ChatGPT passes. See [the dated results](notes/merged-candidate-20261226.md).

## 2026-12-27 — Reconcile verification PR #838 with the calendar work

Resolved the brief, metadata and log conflicts with main while preserving the merged calendar-makers and Gemini records, the bookmark verification evidence, and both installation-permission blockers. No account trial, release or production deployment took place.
