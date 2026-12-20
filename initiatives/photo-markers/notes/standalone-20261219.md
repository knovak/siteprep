# Photo markers desktop acceptance, December 19, 2026

**Ready for a graduation decision.** The standalone folder contains both
editors and everything needed to generate JPEGs. No demo or production
release has been created.

## What was tested

The five jobs in [run 50590439914](https://github.com/knovak/siteprep/actions/runs/50590439914)
used [8f93d16](https://github.com/knovak/siteprep/commit/8f93d165a094b9e7e63cc4365da7e1983932086b).
The pipeline tree at that commit and at merged main
`19aef705c863f772b77857c1eea38461923b68ed` was
`10e608e2d44fb4001ba561350202138f2aed1a6b`. All five artifacts named that
tested commit and matched the local `build-inputs.json`. The package built from
[these sources](https://github.com/knovak/siteprep/tree/2d132d7a74e0d358e2e4fdfdc4a0ae45c4902455/initiatives/photo-markers/work/pipeline)
contains those same eight runtime files byte for byte. The earlier run
tested the application before this packaging step was added.

| Job | Browser and scope | JPEGs checked |
| --- | --- | ---: |
| Core | Chromium 143.0.7499.4 and WebKit 26.0, shape, size, font and time fixtures | 52 |
| Editor | Same engines, saved files and preview pixels | 16 |
| CSV | Same engines, ten-row runs and 100-row cancellation and retry | 220 |
| Delivery | Chrome 158.0.8127.88 and WebKit 26.0, offline export, timing and ZIP parts | 374 |
| Safari | Safari 27.2, macOS 15.8.3 arm64, editor and ZIP bytes before the OS dialog | 3 |
| **Total** | **All passed** | **665** |

The hosted jobs used Pillow 13.0.0. I downloaded the artifacts, copied
the four desktop suites into a clean evidence directory and ran
`python3.11 test/verify-ci.py` for browser, editor, batch and delivery
with Pillow 10.2.0. For Safari I checked the two receipt hashes and used
`verify_jpeg` and `verify_zip` from `test/safari.py` on the single JPEG
and two archived members. All 665 checks passed again, including decoded
dimensions, three EXIF dates and three offsets. The 100-row ZIPs matched
their reports by run, part, record, name, size and SHA-256. The count
includes repeated fixtures.

## Acceptance map

| Test | Result and evidence |
| --- | --- |
| T1 | Passed in the [two-encoder comparison](wasm-comparison-20261021.md). Hiding the selected WASM file still disables export. Retry works after restoration. |
| T2 | Passed. Core fixtures cover donut, star and solid at 256, 2000 and 4096 pixels, custom fonts and representative pixel checks. |
| T3 | Passed. The time cases include midnight, a frozen current instant, explicit seconds, unusual offsets, both repeated-hour occurrences and the supported year endpoints. |
| T4 | Passed. Independent file checks above and 27 deliberate failures per core engine cover invalid inputs, damaged tags and malformed images. |
| T5 | Passed. Editor tests retained the previous verified file across edits and failures. A separate settings round trip through the review model required a local font to be supplied again. The web page imports CSV and exports settings as a JSON reference. |
| T6 | Passed. CSV correction, exclusion, restoration, escaped fields, inheritance, duplicate names and source record numbers were checked. |
| T7 | Passed. Individual JPEGs and multipart archives matched the manifests. Releasing output removed download access and retained the final report. |
| T8 | Passed. Cancellation, selected retries and seven ten-record discards per engine left no earlier JPEG or preview buffers visible on the next idle sample. The latest batch can remain visible to weak references. |
| T9 | Passed for the [agreed scope](../decisions.md). Automated checks found no axe violations or horizontal overflow at the tested sizes, including 1280 × 900, 430 × 932, 932 × 430 and 320 × 900. [Native zoom](desktop-zoom-20261219.md), [input correction](error-navigation-20261219.md) and [startup recovery](input-retry-20261219.md) cover desktop Chrome and Safari. Speech was not assessed. Keyboard navigation is optional. |
| T10 | Passed on the prepared pages. The hosted delivery run requested only eight local static assets under a nested URL. After startup, the single-image local-font and ten-row exports made no HTTP attempts. Chrome was in offline mode. WebKit blocked HTTP because its offline emulation also blocks file input. See the native check below. |
| T11 | Passed. Every timed sample met the desktop targets below. |
| T12 | The clean build, guide and notice checks passed. The repository build and scope checks run on the complete revision. Graduation and production release require separate authorization. |

## Native downloads after stopping the server

Safari 27.3 and Google Chrome 159.0.8154.112 on macOS 27.3 loaded
both editors from `/demos/photo-markers/` on loopback. After all four
pages reported Ready, the entire application directory was removed
from the server. The path returned 404 and the server then stopped.
The Mac's system network stayed on.

Both editors generated and saved a 2000-pixel JPEG from the running
clock. Chrome recorded December 19 at 22:37:20 and Safari recorded
22:38:07, both at −08:00. In each batch, record 0002 initially failed
validation at 8000 pixels. Changing it to 4096 enabled generation.
Chrome also cancelled and resumed. Both browsers paused before 0002
because reserving space for a 4096-pixel result required releasing
the first record. Both first ZIP parts contained just record 0001, a
256-pixel donut for the earlier occurrence of November 1, 2026 at
01:30 in Los Angeles (−07:00, 08:30 UTC).

After release and resume, both second ZIPs held record 0002, a
4096-pixel star for the later occurrence (−08:00, 09:30 UTC).
A fresh ten-record import in each browser kept 0001 at 256 pixels
and used 2000 for the rest. Both ZIPs preserved those two occurrences.
Records 0003–0010 were Trip 1 through Trip 8, alternating solid, star
and donut in sequence. All eight used May 22, 2027 at 12:34:56 in
America/Guayaquil (−05:00).

Pillow 10.2.0 decoded all 26 additional JPEGs from Downloads. The sizes, Software,
three EXIF dates and three offsets matched. Each ZIP member matched
the manifest's record number, file size and SHA-256. Python's
`zoneinfo` confirmed the instants independently.

| Saved file | SHA-256 |
| --- | --- |
| Safari single | `ab173b6d9f94611eaa3225a2b4baa8c87be2aede40d0bdf4c1da464cba1efb99` |
| Safari part 1 | `4cfc1feff3defd10955a188bc668b73492c36dcf1a51a07aa192ca9681ff4122` |
| Safari part 2 | `6812f700301392a09bcce229a122d663c212e1d0ee3ea7e447f0fbd9a88b0f7d` |
| Safari ten-record ZIP | `2892b36bc86a9576a85c5dde30a963d7cdc07208b7573df6d54fe49a6b8edad4` |
| Chrome single | `9e5ec46d3cbac6321f64fc7170e614afccd7baf01b95c37d8140bb24b99d010d` |
| Chrome part 1 | `29359af0c763ab0e8881d903e79e2d5cf1077b6cd0b880720e3aed1f3de45f53` |
| Chrome part 2 | `c7f58486b7edbf31931b4ff60014e1e5499e9f7f4413eaf06710fe385e752711` |
| Chrome ten-record ZIP | `3c4787510b12805c37420ff0d2e17a8566497d4dfa1bf5ab4a975ee488ab7e21` |

## Desktop measurements

The delivery host was a Linux x64 GitHub runner with kernel 7.0.0-1020-azure
and Intel Xeon 6973P-C. Times are milliseconds, rounded to the nearest
millisecond. Each cell shows the median and range. The desktop targets
for the last three rows are 500, 2000 and 30000 ms respectively.

| Operation | Chrome | WebKit |
| --- | ---: | ---: |
| Three cold browser contexts | 496 (494–1132) | 487 (476–804) |
| Five draft changes | 126 (110–138) | 130 (122–135) |
| Five verified 2000-pixel JPEGs | 650 (585–767) | 477 (446–616) |
| Seven ten-record exports with ZIP | 5412 (5358–5841) | 4185 (3967–4472) |

One 4096-pixel export took 2170 ms in Chrome and 1802 ms in WebKit.
Each 100-record run yielded five ZIPs and paused twice. Active time was
54.05 s and 40.23 s respectively, excluding 0.89 s and 0.97 s for
retrieval. Cancel took 14 and 20 ms. Peak accounted compressed bytes
were 52,261,044 and 52,173,420, below the 52,428,800-byte limit. Peak
sampled process-tree RSS was 2,560,740 and 2,094,392 KiB. RSS can count
shared pages more than once and miss short peaks. No physical iOS or
photo-library sorting claim follows from these tests.

## Reproduction

Use Node 23.11.0 and npm 10.9.2 in `work/pipeline` for the local build.
Run `npm ci --ignore-scripts`, `npm run build` and `npm test` as in
[the build notes](../work/pipeline/README.md). All three package tests
and 89 settings, batch and memory tests passed twice, including in a
fresh source copy without a prior build. Both copies of `dist/standalone`
were identical. Eight runtime files, twelve notices and the
[user guide](../work/pipeline/USING.md) totalled 2,503,601 bytes.
A stale file placed in the output and an unrelated file under
`dist/notices` were both absent from the rebuilt package.

For independent comparison, hash every file with its relative path in
lexical order. The SHA-256 of the resulting list was
`06af7af0fb393f48f4caed6abfa8b88d7298a46090eef9912be43da8cc947dad`.

```sh
cd dist/standalone
find . -type f | sed 's|^./||' | LC_ALL=C sort | xargs shasum -a 256 | shasum -a 256
```
