# Single-image editor

The Phase 3 editor is `work/pipeline/index.html`, `editor.mjs` and `editor.css`.
It uses the existing locked pipeline package; `npm run build` there bundles
the UI, workers and local assets into ignored `dist/`. Serve that directory
over localhost, including under a nested path. The static preview uses the verified copy in `work/site/`.

## Time and settings

Controls map to the pipeline's strict settings resolver. Color text accepts
hex and the inherited friendly names; paired pickers keep valid text in sync.
Switching shapes hides unused fields without erasing them. `date-controls.mjs` keeps a native calendar in sync with the typed ISO
date. The timezone button opens the full list of IANA identifiers even
when the field already has a value. Typing filters that list. Arrow keys
move between choices, Enter selects one and Escape closes the list.
The batch default timezone uses the same control. Detection failure explicitly selects UTC. Invalid values
remain errors rather than silently normalized settings.

The effective-time display resolves a provisional current instant. Generate
creates one immutable run and publishes its exact filename/time before work
starts. Repeated wall times expose both offsets and instants; editing date,
time or timezone clears the occurrence choice. Retry reuses the same job,
including the originally captured instant. A separate Generate creates a new
run. Filename stems normalize punctuation, path separators, control characters
and reserved device names; the timestamp and `0001` record suffix stay visible.

## Preview and download ownership

Editing increments a revision counter and queues a debounced 320-pixel draft
through the shared serial worker. Obsolete draft replies are ignored. Drafts
are labeled, never downloadable, and never claim final font-fit or metadata
acceptance. Full verification returns a preview sampled from the actual JPEG
decoder pixels. Its canvas remains available offline without loading a Blob
URL. Sampling uses the center of each output pixel; the native file oracle
compares selected pixels against independently decoded JPEGs.

Only verified bytes become a download Blob. The preview, filename, timestamp
and hash all describe the frozen job. Edits during generation leave the result
labeled Previous settings; they cannot replace the current draft. A successful
generation replaces the previous result, while failures and cancellation keep
it obtainable. Download is a deliberate link action and is never taken as
proof that a file was saved. Discard revokes the URL and removes availability.
Page exit cleans up resources except when the browser retains the page in its
back/forward cache. `marker-session.mjs` keeps only editable One marker field values in
`sessionStorage`, keyed by the app directory. This separates previews from
production and stores blank date/time values without freezing the clock.
Restore rebuilds color swatches and the options for a repeated hour before
applying the saved choice. File bytes and generated images stay in memory.
Local fonts require reselection. If storage is disabled the editor still
works and warns that settings may be lost.

The single-result admission check counts retained compressed output plus the
new bytes and Blob allocation against 50 MiB. It is not a bound on decoded
pixels, WASM memory or browser memory. The bounded preview adds at most
420 × 420 RGBA pixels; CSV/ZIP parts and their accounting belong to Phase 4.

## Failures and verification

Runtime preparation disables Generate until local assets and the bundled font
load. Preparation failure offers Retry. Local TTF/OTF loading is bounded before
reading the file and retains earlier immutable font keys. Errors are announced
and focus goes to a correction button for the affected setting, or to the
summary for runtime errors. The correction button opens hidden advanced fields
when needed. A color error targets the exact color field, including Outline
color, which has a separate Outline width control. Fields remain editable
and previous results stay available.

Validation and drawing failures identify the control in `details.field`.
The worker forwards this key so changes to the wording cannot redirect
focus. A fit failure at the minimum font size checks both dimensions
again without the outline. If the title alone fits, review opens Outline
width. Otherwise it opens Title. A failed file upload returns to the file
chooser, while a missing glyph points to Font.

The affected control has `aria-invalid` and an `aria-errormessage` link
to the message text. The next edit or generation clears both attributes.
A revealed color stays visible through edits while its text field or picker
has focus. Moving to the next group hides an unused color again.

Keyboard focus follows Generate or Retry to Cancel and, on success, to
Download JPEG. If the user moves to another field while rendering, a
successful export leaves focus there. Discarding a result removes the
download prompt and returns focus to Generate. Discarding an older result
during a new attempt keeps the progress message and focuses Cancel. After
an interrupted attempt, it keeps the frozen timestamp and focuses Retry.
Cancel terminates the worker; retry restores it from retained
assets and the frozen job. Status and controls stay available while encoding.

Run the root `npm ci`, then in `work/pipeline`: `npm ci`, `npm run build`,
`npm test`, `npm run test:browser`, `npm run test:editor`. Native Pillow checks
are `python3 test/verify-files.py` and `python3 test/verify-editor.py`.
The editor suite serves a nested path and exercises two desktop engines,
actual download events, midnight freezing, repeated/skipped times, late
results, cancellation/retry, fonts, offline work, missing assets, responsive
layout and axe checks. Native-select values use Playwright's semantic API;
Tab focus, typing and Generate activation use keyboard input. This is not a
complete native keyboard or screen-reader acceptance claim.

The dated receipt identifies exact source hashes, tools and remaining browser,
device, zoom, performance and batch coverage. The [December 19 decision](decisions.md)
makes physical iOS checks optional. See the [delivery guide](DELIVERY_TECHDOC.md)
for the automated desktop checks.

## Importing one photo

`work/pipeline/photo.mjs` uses ExifReader 4.58.0 for local files, including
HEIC images with a nonzero base offset. The export verifier still uses
exifr. Read EXIF original capture time before XMP and IPTC creation fields,
then digitization time. Keep wall-clock seconds as text. Validate calendar
values independently of the browser zone. A recorded UTC offset supplies a
fixed timezone, also accepted in CSV and rechecked by the worker. Without
one, retain the current zone and prompt the user to check it.

Look up explicit XMP and IPTC country tags first. For untagged photos,
Country Coder 6.0.0 matches signed GPS coordinates to a bundled boundary
map. Use a short English name or the ISO alpha-3 code above eight letters.
The picker clears its file selection immediately. Only editable settings
enter the draft, CSV sample and session storage. A later edit cancels
application of pending metadata. The original pixels and GPS coordinates
stay out of the export.

`test/photo.test.mjs` uses synthetic JPEGs and a 96-pixel HEIC with
Brisbane coordinates. The editor browser suite checks partial metadata,
repeat selection and a verified JPEG. It blocks HTTP(S) and asserts zero
requests during import. Chromium also emulates offline mode. As in the
delivery suite, WebKit needs that emulation off for local File reads.
The site test imports the HEIC through the released Demos link.
