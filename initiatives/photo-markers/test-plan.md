# Test plan

The [December 19 decisions](decisions.html) supersede the physical iOS,
keyboard and speech requirements in earlier records. T9 defines the required
desktop checks. The keyboard exercises below remain optional regression tests.

## October 21 measured prototype receipt

[The Phase 1 receipt](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/wasm-comparison-20261021.md) maps the prototype
evidence to T1–T12 without claiming later acceptance. The independent native
reader passes 40 archived JPEGs; both desktop engines pass the precisely
recorded final comparison. Chromium context-offline exports pass. WebKit
HTTP-denial exports pass, while its separate context-offline Blob decoding
fails for both routes and remains an explicit follow-up. Physical iOS and
branded-browser results are unrun.

Drafted October 21, 2026 (Australia/Brisbane). These are required checks for the [plan](plan.html) and [specification](spec.html), not passed results. Fixtures and executable tests will be added with their implementation phases. No photo-library application testing is required.

## Evidence and coverage

Every receipt records the source commit, dependency/asset versions, commands, browser/OS/device, fixture IDs, actual outcome and limits. Preserve representative JPEGs, independent decode/tag output, ZIP manifests/hashes, timing samples and relevant screenshots without importing personal photos. Use a fixed clock for reproducible assertions, plus a separate real-clock user journey.

| Objective | Checks |
| --- | --- |
| 1. Square JPEGs and three designs | T1, T2, T4 |
| 2. Interactive appearance | T2, T5, T9 |
| 3. Intentional timing and mandatory metadata | T3, T4, T6-T8 |
| 4. One-image delivery | T5, T9-T12 |
| 5. Understandable complete CSV batches | T6-T9, T11 |
| 6. Local substantive WASM processing | T1, T8, T10-T11 |
| 7. Portable static demo | T9-T12 |

An implementation may not certify itself with the same serialization helper it uses to write EXIF. The browser's independent parser gates each downloadable result. Outside the application, decode the final JPEG and inspect IFD0 `DateTime`, Exif `DateTimeOriginal` and `DateTimeDigitized`, and the three matching offset tags. Check `Software` separately. Verify their values against fixture constants, not just agreement with one another. Writer and reader failures must fail the export visibly.

## T1 — Measured WASM comparison

Run the two viable candidates from the plan with the same font and frozen settings: a titled default donut, a blank solid marker and ten timed 2000-pixel markers. Include a star and a glyph-coverage case before selection. Confirm a WASM module participates in the actual successful export path; disable/break that module and require a visible export failure rather than a silent canvas-only substitute.

Use the minimal harness described in the plan: the comparison does not require two complete editor/CSV implementations. Exercise one cancelled or terminated job and a retry from the UI-owned snapshot before selecting a route.

For each candidate record pinned build inputs/licenses and asset hashes; cold/warm transfer bytes; three cold initialization times; five warm single-export times; three ten-row-plus-packaging times; memory observations with their limitations; independent image/tag results; offline reruns; and browser/device results. Separate network cache from runtime reuse. Keep raw samples and median/range. Mark untested platforms as unverified.

## T2 — Rendering, fonts and image bounds

Decode each design at 256, 2000 and 4096 pixels, or the explicitly revised tested maximum. Assert actual JPEG format, equal width/height and expected dimensions. Check default colors away from anti-aliased/JPEG edges using a documented tolerance; check geometric bounds on pre-encode raster output separately. Donut's outer radius is half the side and inner radius 0.78 of that. Star has five outer points with inner radius 0.45 of the outer and first vertex up. Solid has no inner shape. All three permit blank titles.

Exercise short/long titles, descenders, accents, supported non-Latin glyphs, an unsupported character, line breaks, and a title that cannot fit at the minimum font size. Verify centering from glyph bounds, the shape-specific text box and inclusion of the outline in the fit. Check auto outline and 0/64 overrides. Invalid text, corrupt/local unsupported fonts, failed font loads and missing glyphs produce an error with no success download. A system fallback font must not hide missing coverage.

Switch Donut → Star → Solid → Donut: hidden color values survive but do not affect other designs. Reject fractional/NaN sizes, 255/4097 sides, invalid hex/name colors and invalid outline widths before allocation. Exercise a valid local TTF and OTF without network upload. Inspect the exported authoritative preview, not only a draft canvas; it must use the actual verified JPEG's layout.

## T3 — Date/time resolution with explicit expected instants

Use a fixed clock of `2026-10-20T14:05:06Z` and run the same fixtures with the browser in a different zone. Assert all three local timestamp tags, all three offsets, and the manifest instant/IANA zone/occurrence. Numeric offsets do not stand in for IANA names.

| Fixture | Input / effective zone | Expected result |
| --- | --- | --- |
| NOW-BNE | Date/time blank; Australia/Brisbane | `2026:10:21 00:05:06`, `+10:00`, fixed clock instant. |
| DATE-BNE | 2026-10-21, blank time; Australia/Brisbane | `2026:10:21 00:00:00`, `+10:00`, `2026-10-20T14:00:00Z`. |
| UTC-SECONDS | 2026-10-21, 12:34:56; UTC | `2026:10:21 12:34:56`, `+00:00`, `2026-10-21T12:34:56Z`; `12:34` yields second 00. |
| HALF-HOUR | 2026-10-21, 00:00; Asia/Kolkata | `+05:30`, `2026-10-20T18:30:00Z`. |
| QUARTER-HOUR | 2026-10-21, 00:00; Asia/Kathmandu | `+05:45`, `2026-10-20T18:15:00Z`. |
| FALL-EARLIER | 2026-11-01, 01:30; America/Los_Angeles, earlier | `2026:11:01 01:30:00`, `-07:00`, `2026-11-01T08:30:00Z`. |
| FALL-LATER | Same wall time, later | Same local tags, `-08:00`, `2026-11-01T09:30:00Z`; blank occurrence requires a choice. |
| SPRING-GAP | 2026-03-08, 02:30; America/Los_Angeles | Reject nonexistent time; do not shift it to 03:30. |
| SKIPPED-DATE | 2011-12-30, date only; Pacific/Apia | Reject nonexistent midnight; do not normalize to the next day. |

Also cover valid leap day 2000-02-29, invalid 1900-02-29 and 2026-02-30, invalid time/zone, time without date, accepted year endpoints 1900/2099 and rejected 1899/2100. For historical offsets that cannot be represented exactly as EXIF `HH:MM`, fail with a specific explanation rather than silently round the instant; record the discovered case and reconcile the supported range with the specification before claiming that range. Pin the timezone-data/library version where available and distinguish that from browser-provided timezone data.

Both missing date/time fields use now; date-only uses midnight. Test browser-zone detection failure with a visible UTC fallback. A batch captures now once even when rows cross midnight or retry after worker restart. A second Generate changes now; downloading the original result again does not. Cross a second/day boundary between the provisional pre-Generate display and Generate: only the frozen post-Generate timestamp and filename may label the resulting bytes. Repeated-time selection shows both offsets/instants and is invalidated when edited date/time/zone makes it inapplicable.

## T4 — Metadata integrity and independent failure checks

Read the final JPEG's six required fields and `Software` outside the producer. Decode both single and batch files. Corrupt or omit each timestamp/offset in turn, mismatch one field, supply a truncated JPEG, and simulate writer/parser exceptions. Each must identify the affected item and prevent it from entering the verified/downloadable set. Check date-only, current-time and both repeated-time occurrences from T3; equality of tags alone does not establish correct time.

An unavailable metadata writer must never reproduce the reference's successful-JPEG-without-EXIF fallback. Preview generation cannot bypass verification to expose a result labeled successful. Duplicate or conflicting EXIF blocks are rejected or normalized before independent verification under a documented policy. Keep the ordinary browser reader separate from the toolchain oracle.

## T5 — Single editor and preview lifecycle

Complete the workflow: select a shape, change its colors/title/font, set a different timezone, inspect resolved time, Generate, and deliberately download. Independently inspect the retrieved file and its visible filename. Change controls while generation is running; the result remains tied to its frozen settings, stale responses never replace the current preview, and previous verified bytes are clearly labeled and obtainable until discarded or successfully replaced.

Delay font loading, fail initialization, Retry, and simulate a validation error. Focus reaches the first actionable error and returns sensibly. A draft is labeled; authoritative preview comes from the verified file. Reload honestly loses session-only state as documented. Batch settings export/reimport explains missing local font files rather than fetching font keys. Check the settings round trip in the review model. In the editor, import the original CSV and reload the local fonts.

Phase 3 evidence is in [the October 22 editor receipt](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/marker-editor-20261022.md).
It records local T5 journeys, two-engine automated T9 checks and independently
decoded downloads, including the WebKit offline-preview correction. Full native
keyboard, screen-reader, zoom and physical-device coverage remain unrun.

## T6 — CSV parsing, defaults and ten-row fixture

Create a ten-record valid fixture spanning all three shapes, blank title, repeated titles/stems, quoted comma/escaped quote, explicit seconds, date-only midnight, now, different zone, both fall-back occurrences and per-row style overrides. Retain a record of all blank optional cells as a real marker. Store exact expected record IDs, resolved settings, filenames and times alongside it. A separate invalid variant inserts a nonblank invalid color/date and must stop generation until corrected or explicitly excluded.

Test BOM/no BOM, CRLF/LF, trailing empty cells and empty physical lines; count ignored lines without losing blank-cell records. Check malformed quotes, duplicate/unknown headers, header-only/empty input and exact lower-case header policy. Quoted newline parsing must work, while a newline in a title is rejected by title validation. Each failure reports source record/column correctly, even with quoted multiline fields.

Assert precedence: explicit row edit > nonblank CSV cell > displayed batch default. Clearing an override restores inheritance. Title/date/time blanks do not inherit unrelated single-editor values. Revalidate after shared-style changes. Validate supplied unused colors and mark unused occurrence/color values accurately. Treat HTML/script-looking titles as text and font URLs/paths as invalid keys; no request is made for them. All valid retained rows remain in original order with distinct filenames. Assign IDs before exclusion: a three-record fixture with a blank physical line and a quoted multiline field retains IDs 0001/0002/0003; exclude record 0002, then correct and restore it, and verify 0001/0003 never change. Source line locations and logical record IDs are reported separately.

## T7 — Filenames, ZIP parts and retrievable output

Exercise duplicate titles/timestamps/stems, slash/backslash, control characters, reserved names and stems over 80 characters. Confirm stable four-digit record suffixes and names shown before generation. Extract every ZIP and compare each JPEG's SHA-256 with its pre-packaging verified bytes; recheck metadata independently. Manifest rows, filenames, statuses, settings, time/zone/occurrence and errors must reconcile with the run, including exclusions and cancelled/failed entries.

Reach the 25 MiB JPEG-payload part target, a single file above it, and the 50 MiB retained-output budget. Instrument retained JPEG and ZIP copies plus packaging allocations: no ignored duplicate Blob bypasses the budget. Pause/split before exceeding it, require deliberate downloads and explicit save acknowledgment/discard to release output, then resume without losing row state. A download click is not proof of a saved file. Force packaging failure and verify individual completed JPEGs remain obtainable. Verify no automatic download burst and that later packaging does not revoke earlier retained URLs. At exactly 25 MiB of JPEG payload, include manifest/ZIP overhead and temporary packaging copies in admission; split early if necessary. Inject a result above the total 50 MiB budget with zero other retained output and require a row failure with a correction path, not an endless pause. After explicit save acknowledgment releases a part, its individual-download and repackage controls are unavailable; retained row status says only that the user reported saving it.

Generate at least two ZIP parts, release the first, fail/cancel a later row and retry it. Every part manifest lists only its actual files and matching hashes with a stable run/part identity; extract and reconcile them against a final run report covering every original record and current availability. A previously downloaded manifest stays a truthful snapshot even after later retries. Force manifest/ZIP failure and ensure no verified JPEG is lost.

## T8 — Failure, cancellation, retry and resource bounds

Inject failure during runtime initialization, drawing, encoding, EXIF writing, independent parsing and ZIP construction. Terminate the active worker and deliver an intentionally late reply from an old generation. Preserve the UI snapshot, completed files and errors; no failed/cancelled/stale result becomes successful. Cancel stops pending rows and releases active work safely. Retry selected failed rows with the original timestamp/settings while successful rows stay unchanged.

Exercise 1 and 100 rows, reject 101, and accept/reject CSV byte sizes at and above 1 MiB. Test maximum supported image size separately from the default batch. Verify preflight precedes large buffer allocation. Repeat batches after explicit discard to detect retained references; do not depend solely on JS heap readings to claim total memory safety. Fail visibly on allocation loss, unsupported WASM/worker behavior or missing assets. No fallback sends data to a server.

## T9 — Browser and accessibility matrix

Run current stable Chrome and Safari on desktop. Record the OS, browser version, device and engine where known. Desktop Safari satisfies the iOS testing requirement. Playwright Chromium and WebKit provide additional evidence. A WebKit run alone cannot establish a Safari pass.

At desktop and narrow portrait and landscape widths, inspect labels, visible
focus, contrast and status messages. Verify that controls remain usable at
200% and 400% zoom where the browser offers these settings. Run an automated
accessibility audit. Exercise generation, row errors, progress, cancellation
and download. Keyboard navigation and spoken screen-reader testing are
optional. An automated audit gives no evidence about speech.

**Optional physical iOS follow-up.** Touch, disconnected operation, timing, memory and Files retrieval remain unverified. If testing Safari or Chrome on an iPhone, repeat the offline workflow, retrieve a JPEG and at least two ZIP parts, open the JPEG and extract each ZIP in Files, then independently verify the bytes. Do not import into a photo-library application.

## T10 — Local processing, offline operation and deployment paths

Record browser network activity during initial load and then while editing, importing, previewing, generating and packaging. Only the initial required static assets may be fetched. No entered text/CSV/images leave the page. Disable network after the ready state and repeat single, ten-row and local-font workflows. Block a missing startup asset separately and require visible loading failure/Retry; do not claim a first offline visit or service-worker install works.

Serve the built output under its intended nested path with ordinary static headers and no SharedArrayBuffer/cross-origin-isolation dependency. Verify relative worker, WASM, font, timezone and parser URLs. Inspect runtime requests and output files for references into `initiatives/`, development paths or external package/font fetches. Break the WASM module and show that export cannot silently succeed through a non-WASM substitute.

## T11 — Responsiveness and measured limits

At 2000 pixels measure cold starts, warm exports and draft-preview latency. Desktop targets are ≤500 ms for draft updates after initialization, ≤2 seconds for a verified warm export and ≤30 seconds for ten markers including packaging. For optional physical iOS tests, compare against 5 seconds for a single export and 60 seconds for ten markers including packaging. Include independent verification and packaging in timings. Report the median, range and every failure. Record cold startup before warmup.

During the worst supported batch, interact with progress/Cancel and record input response. Measure max-size exports and output-budget pauses separately. Distinguish time waiting for user download acknowledgment from active generation. Resource caps and performance targets are provisional until measured; publish lower tested limits or a documented follow-up when evidence requires it, preserving the reviewed functional requirements.

## T12 — Acceptance and graduation record

From a clean locked install, run implementation tests, the repository build once after final changes, scope and whitespace checks, and relevant browser checks. For visible UI changes take and display a screenshot after that final build under `screenshots/`. Retain a receipt mapping T1-T12 to pass/fail/unrun and the exact tested source; development tests do not establish production deployment.

Check instructions for one marker, CSV schema/defaults, timezone/occurrence meaning, local fonts, session-only state, limits, deliberate ZIP-part retrieval and failure recovery. Verify build reproduction and font/runtime license notices. Confirm standalone output has no backend/account requirement and no runtime dependency into the initiative. Complete the required desktop checks and independent exported-file verification before claiming release readiness. Physical iOS tests are optional for graduation. Leave graduation and release for explicit user authorization. Keep the initiative active.

## October 21 verified pipeline receipt

[The Phase 2 receipt](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/verified-export-20261021.md) adds 45 settings/time
tests, a Chromium/WebKit pipeline suite and 52 exported JPEGs independently
decoded with exact metadata, dimensions, sampling and representative pixels.
Local T2–T4 cases include valid TTF/OTF, glyph/fit/outline errors, six-tag and
Software corruption/omission, invalid TIFF, truncated/duplicate-EXIF JPEGs,
worker cancellation, stale messages, timeout and missing WASM. Both engines
also pass default-size offline restart and local-font generation with no HTTP.

The raw receipts retain the failed 256 MiB decoder ceiling and WebKit Blob
worker cases separately from the final success. Browser/OS timezone-data and
memory limits remain explicit. UI previews/downloads, CSV/parts/budgets,
branded browser/device and full accessibility acceptance belong to later phases;
these local checks left physical iOS and T5–T12 open in October.

## October 22 CSV batch receipt

[The Phase 4 receipt](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/csv-batches-20261022.md) links 64 pure tests, nine
scenario groups per desktop engine, 220 independently decoded JPEGs and the
exact tested source. Local T6–T8 checks include parser bounds, stable identity,
inheritance, frozen retry/cancellation, multi-part byte preservation, injected
packaging/resource faults and explicit release. T9 has supplementary automated
layout/axe results at three widths; the branded-browser, physical-iOS/Files,
screen-reader/keyboard/zoom and complete T11 performance/memory matrix remain
unrun. No deployment or graduation is claimed.

## October 22 desktop delivery receipt

[The Phase 5 receipt](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/desktop-delivery-20261022.md) maps T1–T12 to
October evidence, including exact timing samples, native Safari retrieval and
306 independent JPEG checks. Desktop targets pass; automated axe/reflow covers
1280×900, 430×932, 932×430 and 320×900. Failed focus/offline-emulation probes
remain visible and qualified. Physical-iOS/Files, real screen-reader, full
native keyboard/text/400% zoom and total process-memory acceptance remain
unrun. This partial receipt does not close the parent milestone.

## December 19 desktop Safari checks

The [Safari receipt](notes.html) covers the three
automated exports and an independent download test. The [delivery guide](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/DELIVERY_TECHDOC.md)
describes how to run the desktop matrix without user input. Keep desktop
keyboard, zoom, screen-reader and process memory evidence separate from
successful file checks.

## December 19 keyboard and retry regression checks

For T8 and T9, repeat the [four-row Chrome test](https://github.com/knovak/siteprep/blob/31aed7e15b2533ed755b7405c5a329187f60631e/initiatives/photo-markers/notes/keyboard-recovery-20261219.md). Interrupt
the batch, deselect one retry and discard the completed JPEG. Check that
the skipped row stays unchecked and the ZIP contains only the two selected
records. Verify that **Review this setting** distinguishes **Outline color**
from **Outline width** and that a late result leaves focus in the field
being edited. These checks cover part of the desktop keyboard workflow.

## December 19 release checks for T8 and T11

The [first two Linux runs](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/linux-delivery-20261219.md)
showed increasing WebKit resident memory immediately after three successive
ten-row discards. For each repeat, compare live JPEG and ZIP object URLs
with the downloaded ZIP and its members. Require zero live output URLs
and zero retained bytes in the matching report after discard. Check for
unreleased URLs after acknowledging all 100 records and discarding a
cancelled run too.

Compare the immediate and two-second idle RSS samples on the same host.
If the increase persists despite complete output release, extend the run
and profile allocations before attributing the rise to retained references.

## Checking the idle export queue

The [discard measurements](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/discard-memory-20261219.md)
found one worker result outside the batch accounting. Check that the idle
queue retains no result after a real export and that the next task still
runs after a rejection. Compare seven ten-row discards per browser. Pair
the idle memory readings with weak references to the transferred JPEG
and preview buffers. Record any surviving bytes separately from live
download URLs and the batch report. Collection timing varies by browser.

## December 19 batch release and earlier buffers

At 100 rows, check that acknowledging a ZIP part updates its members
together. Discard the rest and require a single final update, no retained
bytes and the original acknowledgement for the saved part. Repeat with
individual saves and a failed ZIP.

The seven ten-row batches repeat the same images. Compare earlier JPEG
and preview bytes separately from the latest batch at each idle sample,
then check all 70 again after the 100-row run. A constant total alone
cannot tell which batch the browser still has in memory.

[The hosted results](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/batch-release-20261219.md)
satisfy the T8 repeated-discard check and the T11 desktop timing and
memory measurements for the tested Chrome and WebKit builds. No earlier
batch contributed observable JPEG or preview bytes by the next idle
sample. The full native T9 accessibility checks remain open.

## December 19 selection and keyboard focus

Repeat the [CSV review test](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/review-focus-20261219.md)
at desktop and narrow widths. Tab to a second record and press Enter.
Its selection must remain visible when Shift+Tab moves the focus ring
back to the first record. Confirm that tabbing through the output
controls still reaches Discard all retained output after generation.

## December 19 short-window keyboard check

Repeat the [editor and CSV traversals](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/short-window-focus-20261219.md)
at desktop, portrait and landscape widths. Check both edges of the focus
outline, including when the caret is at the end of several wrapped CSV
lines. Keep native zoom and viewport-size observations separate.

## December 19 error navigation

Repeat the [four keyboard corrections](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/error-navigation-20261219.md)
at desktop, portrait and landscape widths. Verify the focused field,
the link to its error message and continued typing in a hidden color.
Test focus on the first Tab into an empty CSV box as well as on return
to pasted text. Record native zoom separately from viewport overrides.

## December 19 preparation and file recovery

Repeat the [startup and import checks](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/input-retry-20261219.md).
Press Enter on Retry with the encoder still missing and again after
restoring it. Check the next Tab stop in both editors. Load a valid
list before each failed replacement and check that its records survive.
Verify that correcting a file clears only the relevant error.

## T12 package checks, December 19

Build a fresh copy from the locked dependencies. Compare the resulting
`dist/standalone` folder with a rebuild that starts with a stale file in
that folder. Check all eight runtime hashes, the page links, bundled
notices and the guide's CSV example. The delivery and Safari jobs must
serve this folder without access to the internal probe. The
[acceptance record](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/standalone-20261219.md)
identifies the exact source and which browser observations used the same
runtime before it was packaged.
