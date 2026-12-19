# Desktop Safari delivery — December 19, 2026

Safari 27.3 on macOS 27.3 (26C62) produced 14 verified JPEGs. These tests
used the application from `0399cc57a16b17ccfabeca99119a9eb6d76040b3`.
The locked build reproduced `build-inputs.json`. All 64 settings and batch
tests passed. The [delivery guide](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/DELIVERY_TECHDOC.md) describes the
automated tests. The [decision](decisions.html) makes iPhone testing
optional. No physical iOS tests ran.

## Two local Safari checks

1. Opened the loopback test in desktop Safari. It generated a 2000-pixel
   star at Brisbane midnight and a ZIP containing a 512-pixel donut at
   12:34:56 UTC and a 512-pixel solid marker at Kathmandu midnight. Pillow
   13.0.0 verified the bytes before the OS save dialog.
2. Loaded the editor and batch pages in separate Safari tabs and imported
   ten mixed-design records. Stopped the server and confirmed that the
   origin refused connections. Entered a title and time in the editor,
   pressed Return and saved a JPEG. Generated and downloaded the batch ZIP.
   The system network stayed on. After verifying the files, acknowledging
   the saved part reduced retained output from 6.95 MiB to zero and disabled
   all eleven batch download controls.

The 11 files from Downloads were 2000 × 2000 JPEGs. The single marker used
December 19 at 15:45:12 in Los Angeles (−08:00). The batch cycled through
donut, star and solid at 15:00:00 through 15:00:09 in Brisbane (+10:00).
The first check of the downloaded JPEG used the October fixture date and
correctly rejected the mismatch. The verifier now accepts each fixture's
full expected timestamp. All saved images passed independent decoding,
Software, three date and three offset tags, dimensions and SHA-256 checks.
The ten named ZIP members also matched their manifest IDs and byte counts.

The samples and results are under `work/pipeline/evidence/safari-20261219/`.
`receipt.json` records the automated check and `downloads.json` records
the downloaded files. The workflow keeps future runs in separate artifacts.

## Unattended browser tests

The [first Actions run](https://github.com/knovak/siteprep/actions/runs/50553562498)
tested `545d1ed72587499bca7e7c60d945d84f7db59296`. Safari 27.2 on the
hosted Mac (macOS 15.8.3, arm64) passed the three-image check. Chromium
143.0.7499.4 and WebKit 26.0 on Ubuntu produced 52 images in the core tests,
16 in the editor and 220 in the CSV tests. The retrieved samples passed a
second independent verification with Pillow 13.0.0. All four jobs built the
same application bytes as the local test. The separate delivery job records
Google Chrome and WebKit timings and the full-size 100-row downloads.

## Acceptance status

| Tests | Evidence |
| --- | --- |
| T1–T3 | Earlier comparison and rendering tests stand. This run checks all three designs and three offset examples plus UTC. |
| T4–T7 | Both Safari paths passed the tested single, CSV, ZIP and metadata cases. |
| T8 | Releasing saved output worked. Process memory still needs measurement. |
| T9 | Native Safari and keyboard submission passed. Full keyboard, zoom and real screen-reader journeys remain open. |
| T10 | The prepared app worked after the origin stopped. OS networking stayed enabled. |
| T11–T12 | No new performance or graduation claim. Phase 5 remains active. |
