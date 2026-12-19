# Keyboard recovery during Photo markers exports

On December 19, 2026, I tested the single-marker editor and batch page
in Google Chrome 159.0.8154.112 on macOS 27.3 (26C62, arm64). The test
used the managed browser with a nested loopback URL and synthetic data.
The application and its bundle hashes are in commit
`f4b70da411d58a7ce2f5dad33ee785bd184745c0` under `work/pipeline/`.
I installed the locked dependencies, built the pipeline with
`node build.mjs` and ran `npm test`. All 64 settings and batch tests passed.

## Single marker

With the original editor, entering `bogus` in Outline color, pressing
Generate JPEG and activating Review this setting moved focus to Outline
width. The revised editor returned to Outline color. A width of 65 still
led to Outline width. Correcting both settings allowed a verified export.

Pressing Enter on Generate JPEG moved focus to Cancel and then Download
JPEG. Cancelling a second generation focused Retry frozen generation.
I started the retry and typed a new title while it ran. The result was
labeled as using previous settings and focus stayed in Title.

## Four-record batch

Paste the following CSV, using the Los Angeles timezone and otherwise
unchanged defaults. Press Enter on Generate batch and cancel after the
first JPEG verifies, before the second finishes.

```csv
title,size,date
A,256,2026-12-19
B,2000,2026-12-19
C,2000,2026-12-19
D,2000,2026-12-19
```

1. Press Space to clear the retry for 0002. Discard the completed JPEG for
   0001. The original page reset all three checkboxes and lost focus.
   The revised page kept 0002 unchecked and focused the status of 0001.
2. Resume. Focus moved to Cancel during work and returned to Resume.
   Only 0003 and 0004 entered part 1. The checkbox for 0002 stayed
   unchecked. Enter on Download ZIP kept focus on that button.
3. Discard the page's copies of part 1. Retained output fell to 0.00 MiB,
   focus moved to the part's status and 0002 remained unchecked.
4. Select 0002 explicitly and resume. The page reported 0002 alone in
   part 2 with the same run ID and capture time. I did not retrieve part 2.
   A new run with the same record numbers offered all three interrupted
   rows for retry.

## Independent ZIP check

I opened the downloaded first part with Python's `zipfile`. Its only
members were `manifest.json`, `c-20261219-000000-0003.jpg` and
`d-20261219-000000-0004.jpg`. Both JPEG hashes matched the manifest.
Pillow 13.0.0 decoded both 2000 × 2000 images and read Software as
`Photo markers`, all three time tags as `2026:12:19 00:00:00` and all
three offsets as `-08:00`. The observed ZIP SHA-256 was
`d30c7efd062dd1387bb303bb7b6245a46406c1c02caa476e7db7a40cda2c098c`.
New runs include a new run ID and timestamp, so their ZIP hashes will differ.

## Limits

These are targeted T5, T7, T8 and T9 checks. They used keyboard activation
and direct field entry in Chrome. They do not establish full keyboard-only
navigation or spoken screen-reader output. I syntax-checked the updated
browser suites but did not launch Playwright on macOS. I did not repeat the
October offline or speed measurements. One editor status wait expired before
the verified result appeared, so this run makes no latency claim.

Phase 5 remains open for desktop keyboard and zoom tests, a real screen
reader, disconnected operation and resource measurements. Under the
[December 19 decision](../decisions.md), desktop Safari satisfies the iOS
testing requirement. Physical iPhone testing is optional. See the
[Safari results](../notes.md) and the [earlier acceptance matrix](desktop-delivery-20261022.md).
