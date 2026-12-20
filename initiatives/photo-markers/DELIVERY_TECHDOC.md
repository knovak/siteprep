# Desktop delivery validation

`work/pipeline/test/delivery-browser.mjs` serves the built app under
`/nested/photo-markers/` with no-store responses. It launches the installed
Google Chrome binary with an isolated headless profile and the repository's
Playwright WebKit. Desktop Safari runs separately. The [December 19
decision](decisions.md) allows work to proceed without physical iOS results.

## Static package

Run `npm ci --ignore-scripts`, `npm run build` and `npm test` in
`work/pipeline/`. The build recreates `dist/standalone/` with the eight
runtime assets, user instructions and notices. It copies only current build
inputs, leaving out the test runner, fixtures and any stale files. The
delivery server and Safari test serve the package directly. The core
verification harness still needs the separate probe under `dist/`.

See the [build instructions](work/pipeline/README.md) and
[user guide](work/pipeline/USING.md). The three package checks verify the
links and bytes, the library notices and the guide's CSV example. In
addition to the license files, the build keeps the decoder and wrapper
headers and the MIT license of the copy of tiny-inflate inside OpenType.

## Preview and release

The deployment source is `work/site/`. From `work/pipeline/`, compare
`dist/standalone/` with it using `diff -qr dist/standalone ../site`.
When the build changes, replace the whole snapshot with the new standalone
directory and review the diff before committing. Keep the test harness,
fixtures, developer modules and evidence out of the snapshot. All five
Photo markers jobs check that the committed files match the build.

From All Versions, choose the branch, then **Browse all initiatives**,
**Photo markers**, and **Test** under Deployments. Try both editors before
release. The branch build copies the snapshot to
`preview/initiatives/photo-markers/`. The site adds its robots tag to HTML.

For an approved first release, use `release-initiative` with the committed
snapshot. The Demo TOC title is **Photo markers**. Use the description
“Make a timestamped JPEG to separate groups of photos. Create one marker
or import a CSV batch. Your data stays in the browser.” Link **CSV batch**
to `batch.html`. The title opens `index.html`. Set the manifest's
`initiative` to `photo-markers` and check both links in the built Demo TOC.
Record the release and output only when the demo is added.

## Unattended checks

The Photo markers workflow runs after pipeline changes. Each job builds its
own copy and moves archived files out of the test directory. The artifact
contains the commit, build input hashes and fresh results. Inspect failed
jobs individually. Missing browsers, failed checks and missing or duplicate
files fail the job. Timing misses and missing WebKit keyboard stops produce
warnings for review because performance and keyboard policy vary by host.

| Job | Browser | Independent checks |
| --- | --- | --- |
| browser | Chromium and WebKit | 52 JPEGs, including shapes, sizes, fonts and time fixtures |
| editor | Chromium and WebKit | 16 downloaded JPEGs and preview pixels |
| batch | Chromium and WebKit | 220 JPEGs including cancellation and retry |
| delivery | Google Chrome and WebKit | 374 JPEGs including 100-row runs, offline tests and ZIP retrieval |
| safari | Safari on a hosted Mac | One star and two CSV markers in a ZIP, before the OS save dialog |

`test/verify-ci.py` checks the browser pair and runs the corresponding
Pillow verifier. For 100-row runs it compares the downloaded ZIP members
with the final report by run, part, row ID, filename, size and SHA-256.
The ordinary delivery verifier excludes October's Safari files by default.
Use `--include-archived-safari` only to reproduce that historical total.

## Keyboard and memory evidence

The batch job saves a screenshot of the correction panel for each engine
under `batch/<engine>-row-correction.png`. With a 430-pixel viewport,
Enter on an invalid date must move focus to the visible field selector.
The editor and batch jobs also check the status after releasing output.

The batch job also records `reviewFocus` in `batch/browser.json`.
At 1280 × 900, 430 × 932, 932 × 430 and 320 × 640 it moves between
two records with Tab in Chromium and Option-Tab in WebKit, selects the
second and reverses direction with Shift. The selected row has an inset
border so the outer focus ring can follow the keyboard. The test compares
the computed outlines and saves the review panel after selection in
`batch/<engine>-review-focus-<width>.png`. These viewport tests supplement
the [desktop keyboard check](notes/review-focus-20261219.md).

On Linux, `test/process-memory.mjs` samples resident memory during the
delivery job. Each engine in `delivery/browser.json` records
`memory.samples` and `memory.peak`. Samples include elapsed milliseconds,
process count and the sum of resident memory in KiB. The sampler uses
`ps` every 250 ms and at labeled checkpoints for the 4096-pixel export,
seven ten-row batches, the 100-row batch and cancellation. The initial
sample follows the warm-up exports. Pair each `discarded-ten-N` reading
with `idle-ten-N`, taken after two seconds with no further batch commands.
These waits and the report downloads fall outside the generation timings.
The idle interval gives the browser time to release resources. It does
not force garbage collection.

On the batch page, the test wraps the native object URL functions before
the app loads. The observer keeps each JPEG and ZIP URL, type and size
until revocation. It holds no Blob references. Auxiliary CSV and JSON
downloads are outside this count. Each entry in `discards` records the
run ID, live URL counts and bytes before and after discard, and retained
bytes from the matching downloaded run report. Each ten-row ZIP and its
members must match the size of the eleven live outputs before discard.
Any remaining output URL or nonzero retained byte count fails the test.
The URL check also runs after saving all 100 rows and discarding a
cancelled batch. These checks cannot detect arbitrary references to
arrays or internal decoder buffers.

On Linux, `watchExportBuffers` observes replies from the batch worker.
It keeps weak references to the JPEG and preview buffers transferred to
the page. Each `buffersAfterIdle` reading gives the cumulative number of
received exports and the accessible byte counts for both types of buffer.
The `earlier` counts within the reading cover only replies from previous
batches. Compare them with the cumulative totals to tell whether any of
the observed JPEGs and previews predate the last ten exports. The delivery
job checks again at `worst100.buffersAfterRelease`, after acknowledging
all 100 rows. There, `earlier` covers the preceding 70 exports. All these
fixtures run serially without errors or retries, so the reply count gives
the batch boundary. Missing replies fail the test.

A positive byte count alone cannot establish
that the page still owns a reference. A browser may defer collection.
ZIPs, Blob storage and the worker's own allocations lie outside this sample.

The core browser probe separately checks that the serial queue no longer
holds a completed result. See [the discard measurements](notes/discard-memory-20261219.md)
for the earlier runs and the local reproduction.

Playwright starts one browser process group at a time. The sampler counts
that child and its descendants, excluding Node and the process listing.
Missing or ambiguous roots fail the Linux run. Other platforms record a
skip. Shared pages may count more than once, short peaks can fall between
samples and processes with a new parent may drop out. Compare the samples
after each discard separately from the application's 50 MiB limit on
retained compressed output. An RSS reading alone cannot prove a leak.

## Desktop Safari

After the pipeline build, `python3 test/safari.py --serve` prints a one-time
loopback URL. Open it with the managed Safari controls within three minutes.
This mode starts only the test server. The hosted macOS job uses `--ci` to
open Safari on its temporary runner. Both modes check the Safari user agent
and write to `evidence/safari/`. A timeout or an unexpected browser fails.

`test/safari.mjs` drives the built pages in an iframe. It reads the editor
download and captures the batch link before saving. Only the test wrapper
posts those synthetic bytes to the loopback verifier. It checks JPEG
dimensions, Software, all six EXIF date and offset fields, filenames, ZIP
contents and hashes. It does not exercise native Downloads or prove offline
behavior. The [December receipt](notes.md) covers
a separate test of both with the asset server stopped.

## Reproduce the Playwright delivery run

In Codex on macOS use GitHub Actions. Elsewhere use a clean checkout,
install locked root dependencies with `npm ci`, then in `work/pipeline` run

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run test:delivery
python3 test/verify-delivery.py
```

Chrome and the locked WebKit browser must be present; the harness does not
install another browser or alter a user profile. The final verifier needs
native Pillow. Exact source hashes and the actual local oracle interpreter
are in `evidence/delivery/tested-source.json`.

Each engine records three context-cold ready-to-draft starts, five warm
2000-pixel single exports and draft changes, seven ten-row packages, a 4096
export and a default-size 100-record run. Input-response sampling and keyboard
Cancel run separately. Deliberate download/acknowledgement time is excluded
from the approximate active 100-row time and reported separately. Browser
metadata/image read-back is included in generation; native Pillow is a later
external oracle. These are observations on a shared desktop, not process-
isolated or physical-device performance guarantees. OS/WASM caches are not
reset between fresh browser contexts.

HTTP requests are inspected for local static assets and absent posted data.
After preparation, Chrome uses context-offline emulation plus denied HTTP;
WebKit uses denied HTTP. WebKit context-offline emulation independently fails
file-input reads in this environment, including in-memory payloads supplied
through the input. Its failed receipt and focused probe remain visible.
Native Safari separately loads a local font and produces one-marker and batch
files with the local origin server stopped. OS networking is not disabled by
that check, so it is not physical-disconnection acceptance.

Tab/Option-Tab focus lists are recorded. Option-Tab is the Safari alternative
for clickable items described by [Apple's keyboard guide](https://support.apple.com/en-ie/guide/safari/cpsh003/mac).
The test changes no global keyboard setting. The [December 19
decisions](decisions.md) make keyboard navigation and spoken screen-reader
testing optional. Automated axe and zoom results do not establish what a
screen reader says.

## Evidence ownership

`browser.json` retains timings, requests, target outcomes and failures.
Downloaded ZIPs contain original JPEG bytes and manifests; the native verifier
reads members directly through Python's independent ZIP reader and Pillow.
Hashes are checked against both file-byte evidence and fixed expected EXIF
values. Redundant extracted JPEG copies are not retained. Individual downloads
remain separate files. `safari-native.json` records native-window observations
and real Downloads files; no entered personal photos or account data are used.

The [dated acceptance receipt](notes/desktop-delivery-20261022.md) maps
T1–T12 to passed, partial and unrun evidence. It preserves physical iOS/Files,
400-percent/native text zoom, real screen-reader, total process memory and
remaining acceptance gaps. It does not complete the parent delivery milestone,
create a deployment, graduate an output or authorize production release.

## Keyboard focus at short viewport heights

The [short-window checks](notes/short-window-focus-20261219.md) measure
the three-pixel focus ring plus its three-pixel offset. The shared editor
stylesheet sets vertical scroll padding on the root and caps the height
of the batch text area so the browser can scroll to the caret while
showing the field. In Chromium, the batch job tabs into populated CSV at
332 × 183 and compares both vertical gaps with the computed outline.
See `pasteFocus` in the engine results and `batch/chromium-paste-focus.png`.

## Retry and file input errors

Both pages call `prepareTools` in `work/pipeline/preparation.mjs` with the
worker pipeline, status, retry button and a callback to enable the editor.
The button stays in the tab sequence until preparation succeeds. A busy
flag rejects repeated activations. On success the status takes focus only
if the button still has it. The next Tab reaches the first control.

The batch page keeps separate alerts for pasted text, the CSV picker and
the font picker. Replacing a list parses the entire new input before
changing the current list. Both pickers clear the file value after use so
the same file can be selected again. Re-enable the font picker before
returning focus to it. A failed load preserves the selected font.

The [keyboard checks](notes/input-retry-20261219.md) cover both startup
and imports. The settings tests also exercise a second activation while
busy and moving to a field before the worker answers.
