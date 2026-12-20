# Log

## 2026-10-20 — Draft objectives.md - what "done" would mean

Drafted objectives for interactive square JPEG markers, verified EXIF timing and photo-library placement, individual and batch delivery, substantive browser-local WASM processing, and eventual static demo graduation. Left implementation and compatibility choices for specification.

## 2026-10-20 — Objectives review on PR #609

Addressed the user's nine review comments: simplified image wording; allowed current date/time when both fields are blank and local midnight for date-only input; removed photo-library validation; set Chrome/Safari desktop and iOS coverage; fixed the first designs to donut, star, and solid color using legacy image parameters; chose CSV with optional columns; and left WASM selection to implementation. Recorded the user's decisions and the delegated browser-timezone default in decisions.md. Optional location-based timezone inference remains a convenience to assess. The lifecycle stage and next todo are unchanged.

## 2026-10-20 — Draft spec.md - define the browser experience and compare implementation options

Drafted the specification from reviewed objectives: three legacy-based designs, single/CSV workflows, explicit timezone and EXIF offset rules, verified downloads, resource/performance targets and alternative WASM approaches. Seeded draft-plan for plan.md and test-plan.md. Dated October 21, 2026 Australia/Brisbane; lifecycle log timestamp is UTC.

## 2026-10-21 — Draft plan.md and test-plan.md - compare WASM approaches, then plan the browser implementation and acceptance

Drafted plan.md and test-plan.md with a measured two-route WASM comparison first, verified JPEG/EXIF export, editor and CSV milestones, recovery/resource bounds, independent timestamp fixtures, physical iOS acceptance and explicit graduation authority. No runtime selected or implementation acceptance claimed.

## 2026-10-21 — Critique plan.md and test-plan.md before comparing WASM export paths

Critiqued the merged plan; clarified prototype scope, frozen timestamps and row IDs, packaging admission, output availability and per-part manifests. Added boundary checks; historical offset/range and physical iOS evidence remain gates. Seeded compare-wasm-exports; stage remains planned.

## 2026-10-21 — Compare measured WASM export prototypes and select a verified implementation path

Compared two pinned WASM export prototypes in Chromium and WebKit; independently verified 40 JPEGs and selected browser drawing/MozJPEG provisionally. Retained WebKit offline-emulation failure and physical-iOS acceptance gap; next serial pipeline seeded from Phase 2.

## 2026-10-21 — Build the selected serial WASM export pipeline with strict settings, time resolution and independent verification

Built the selected serial WASM export core with strict frozen time/settings, local fonts and independent read-back. 45 settings tests, both desktop engine suites and 52 native JPEG oracles pass, including offline restart. Seeded the single-image editor from Phase 3; physical-device evidence remains open.

## 2026-10-21 — Build the single-image editor with effective time, verified preview and deliberate JPEG download

Built the single-image editor with strict effective time, labeled drafts and verified JPEG previews/downloads. Two desktop engine UI suites, 16 native downloaded-file checks and the existing core regressions pass. Seeded Phase 4 CSV/batch delivery; physical-iOS and full accessibility remain open.

## 2026-10-22 — Add CSV review, frozen batch jobs, ZIP parts and manifests

Added CSV review and inheritance, immutable record IDs, frozen batch/retry, deliberate bounded JPEG/ZIP delivery and manifests/reports; 64 pure tests, both engine batch journeys and 220 independent JPEG checks pass. Phase 5 acceptance remains.

## 2026-10-22 — Desktop delivery acceptance evidence

Recorded repeated Chrome/WebKit desktop performance, actual default-size
100-row ZIP retrieval with space pauses and keyboard cancellation, native
Safari single/batch/local-font downloads, and 306 independently decoded JPEGs.
Preserved WebKit context-offline file-I/O failures separately from passing
HTTP-denial/native stopped-origin checks. Added a T1–T12 acceptance map and
reproduction techdoc. Phase 5 stays actionable; physical-iOS data and other
explicit acceptance gaps remain open. No application runtime, deployment,
graduation, stage or production release changed.

## 2026-12-19 — Retire the physical iOS prerequisite

Retired the physical iOS prerequisite by the December 19 decision. No iPhone tests ran. Use desktop Safari alongside desktop Chrome for the remaining browser checks.

Added unattended browser checks and independent verification in GitHub
Actions. Verified three generated images in desktop Safari 27.3 and 11 more
from native downloads after stopping the local server. The
[December receipt](notes.html) records coverage and limits.

## 2026-12-19 — Keyboard recovery and selective retry

[Chrome verification](https://github.com/knovak/siteprep/blob/31aed7e15b2533ed755b7405c5a329187f60631e/initiatives/photo-markers/notes/keyboard-recovery-20261219.md) confirmed that the editor now directs
outline color errors to the correct field. The batch page kept keyboard
focus and preserved skipped retries after a discard. The downloaded ZIP
contained only the two selected records. Both passed independent JPEG and
EXIF checks. Phase 5 remains open for the remaining desktop checks.

## 2026-12-19 — Desktop zoom and output availability

[Keyboard checks](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/desktop-zoom-20261219.md)
passed for the revised correction and discard paths in Safari at 200% and
Chrome at 400%. The editor preserves a pending retry when an older result
is discarded. The batch report preserves prior save acknowledgements.
All 69 local tests passed. Added process memory sampling to the Linux
delivery job. Phase 5 remains open for a real screen reader, the remaining
desktop coverage and review of memory measurements.

## 2026-12-19 — Linux delivery timing and memory

[Both Linux runs](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/linux-delivery-20261219.md)
met every desktop timing target. All 588 downloaded images matched their
independent verification records. After three successive discards, WebKit
resident memory rose by 22.8 MiB on the pull request and 73.4 MiB on main.
These immediate readings cannot establish a leak.

Added checks for unreleased JPEG and ZIP object URLs, exact retained bytes
and memory after two idle seconds. All 71 local tests passed, including
three repeated discards with real object URLs and synthetic JPEG data.
Review the new browser results in Actions. Phase 5 remains open for that
review and for native keyboard, zoom and screen-reader coverage.

## 2026-12-19 — Release the last export from the serial queue

[All 12 ten-row discards](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/discard-memory-20261219.md)
released their download links. In a separate local test the idle queue
still held the last JPEG and preview. The fix released both buffers.
All 74 local tests passed. Extended the Linux check to seven discards
per browser with separate measurements for transferred buffers.

Phase 5 stays open. Check the revised browser results and finish the
native keyboard, zoom and screen-reader journeys.

## 2026-12-19 — Verify the queue change in Chrome and WebKit

All 374 JPEGs matched the independent records. Seven discards per
browser left no download links and showed no steady increase in observed
buffer bytes. The browser measurements still showed one batch of JPEG
bytes after two idle seconds. See the [results](https://github.com/knovak/siteprep/actions/runs/50568129707).

## 2026-12-19 — Update the list once when releasing batch files

With 100 synthetic JPEGs in five equal ZIPs, acknowledging part three
triggered 21 changes and discarding the rest triggered 84. The revised
code reported one change for each action. Earlier saves survived and
no output bytes remained. All 76 local tests passed on Node 23.11.0.
These counts measure calls to the page's change handler, not elapsed
browser time.

Extended the delivery test to distinguish old buffers from new copies of
the same images. Phase 5 remains open for the new browser results and
the remaining keyboard, zoom and screen-reader checks.

## 2026-12-19 — Verify a saved JPEG after discarding its ZIP

[Chrome retained the first save acknowledgement](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/batch-release-20261219.md)
and moved focus to the updated part status. The downloaded report showed
zero retained bytes. The saved JPEG matched its recorded hash and all
six EXIF time fields. The page fit four tested widths. A new test using
identical buffer sizes brought the local total to 77 passing tests.

## 2026-12-19 — Check which batch still had visible buffers

[All five hosted jobs](https://github.com/knovak/siteprep/actions/runs/50570892346)
passed on f09276b0f. All 374 JPEG hashes matched independent records.
In Chrome and WebKit, each two-second sample showed zero JPEG and
preview bytes from earlier batches. The following 100-row run confirmed
this for all 70 preceding exports per browser. The latest batch could
still have visible buffers. Both engines met the desktop timing targets.
Phase 5 remains open for native keyboard, zoom and screen-reader checks.

## 2026-12-19 — Keep keyboard focus visible on a selected CSV record

[Desktop Chrome](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/review-focus-20261219.md)
showed the same green outline on a selected record with and without
keyboard focus. Selection now appears inside the button. The outer
focus ring followed the keyboard through review and all 15 output
controls for a three-record batch. Field borders now have 3.78 to 1
contrast against the card. All 77 local tests passed. Phase 5 remains
open for native keyboard, zoom and spoken screen-reader checks.

## 2026-12-19 — Keep full focus rings visible in short windows

[Chrome measurements](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/short-window-focus-20261219.md)
found 19 clipped editor outlines in 150 stops across six layouts.
After reserving scrolling space, all 150 fit. With the CSV field height
adjusted, all 252 batch stops fit too. Safari verified a repeated-hour
marker at 200% zoom and returned to Generate after discard at 300%.
All 77 local tests passed. Phase 5 stays open for native 400% testing
of the revision, remaining error paths and spoken screen-reader checks.

## 2026-12-19 — Return to the field that can fix a failed marker

[Keyboard and zoom checks](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/error-navigation-20261219.md)
found a skipped time pointing to Timezone, fit errors pointing to Font
and a hidden color losing focus on the first keystroke. The editor now
uses the failing field and keeps a revealed color editable. At native
400% Chrome zoom, the empty CSV field went from 58 pixels cut off to
12 pixels clear of the window edge. Three JPEGs passed verification
and packaging at that zoom. All 86 local tests passed. Phase 5 remains
open for spoken screen-reader testing and other keyboard error paths.

## 2026-12-19 — Recover from missing tools and failed imports

[Chrome keyboard checks](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/input-retry-20261219.md)
confirmed that Retry retained focus in both editors. After recovery,
Tab reached the first control. CSV and font errors returned focus to
their own fields. A corrected batch produced two verified JPEGs in one
part. All 88 browser-free tests passed. Phase 5 stays open for spoken
screen-reader testing and remaining browser checks.

## 2026-12-20 — Verify browser delivery, offline operation, performance and accessibility

The [desktop acceptance record](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/standalone-20261219.md) covers all five hosted jobs and 665 independent JPEG checks. Chrome and WebKit met the timing targets. Each 100-row delivery run produced five ZIP parts and finished below the compressed-output limit. Desktop Safari covered the iOS requirement. Keyboard navigation and speech checks are optional under the [December 19 decisions](decisions.html).

## 2026-12-20 — Prepare the static application, usage guide, notices and acceptance evidence

Two clean installs produced the same 21-file package. All three package tests and 89 browser-free tests passed. The [guide](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/work/pipeline/USING.md) includes a tested CSV example, time defaults, font handling and recovery. No production release or demo was created.

## 2026-12-20 — Prepare the Photo markers preview

Registered the standalone editors as a demo source for branch testing.
The 21 files match the December 19 desktop acceptance package byte for byte.
The preview includes both editors, the font and encoder, the guide and all
twelve notices. The first release to the demo collection awaits approval.

## 2026-12-20 — Link the preview from Demos and keep marker settings

The branch Demos card links both editors and a new HTML guide. The
calendar and typed date stay in sync. Both timezone fields offer a full
list and filter as you type. The tab remembers One marker values and
shows a copyable CSV row on the batch page. The package now contains
23 files including the guide and demo manifest.

## 2026-12-20 — Compare the main branch preview with the tested release package after merge

Compared merged PR #812 with a clean npm ci and standalone build. All 23 shipped files matched byte for byte; four standalone tests passed. Production release still requires user approval.

## 2026-12-20 — Release

Released to production — Demo, `3e8c284`. <https://knovak.github.io/siteprep/demos/photo-markers/> See releases.md.

## 2026-12-20 — Graduate the verified application to the demo collection

The first release includes local photo import, the single and batch editors and the user guide. All 100 browser-free tests and four package checks passed. All 31 demo files match the committed standalone build.
