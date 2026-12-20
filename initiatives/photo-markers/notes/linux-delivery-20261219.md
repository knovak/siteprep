# Linux delivery measurements, December 19, 2026

All timed samples met the desktop targets in both runs. In WebKit,
resident memory rose after successive ten-row discards on both hosts.
The runs measured memory immediately after discard. They cannot tell
whether the browser freed that memory later.

## Sources

I checked the `photo-markers-delivery-1` artifacts from [PR #785](https://github.com/knovak/siteprep/pull/785)
and its merge. Both used headless Google Chrome 158.0.8127.88 and
Playwright WebKit 26.0 on Linux x64. WebKit provides supplementary
coverage. These measurements do not establish Safari performance.

| Run | Source | Hosted runner |
| --- | --- | --- |
| [PR](https://github.com/knovak/siteprep/actions/runs/50556760413) | [4caea7519](https://github.com/knovak/siteprep/commit/4caea7519748d6a486b893668b267376c77470c2) | AMD EPYC 9V74, kernel 7.0.0-1020-azure |
| [Main](https://github.com/knovak/siteprep/actions/runs/50557866550) | [aa393fb11](https://github.com/knovak/siteprep/commit/aa393fb1101e8a1ae1db5d6cbc3b1ac24c52db5d) | Intel Xeon 6975P-C, kernel 7.0.0-1018-aws |

Both artifacts matched the [pinned build inputs](https://github.com/knovak/siteprep/blob/aa393fb1101e8a1ae1db5d6cbc3b1ac24c52db5d/initiatives/photo-markers/work/pipeline/build-inputs.json).
The [workflow](https://github.com/knovak/siteprep/blob/aa393fb1101e8a1ae1db5d6cbc3b1ac24c52db5d/.github/workflows/photo-markers.yml)
ran `npm run test:delivery` and `python3 test/verify-ci.py delivery`
in the pipeline directory. The ten- and 100-row fixtures repeated
donut, star and solid markers for October 22, 2026 in Australia/Brisbane.
Each run independently checked
147 JPEGs per engine with Pillow 13.0.0, including dimensions and all six
EXIF date and offset fields. I rechecked the SHA-256 hashes of all 588
downloaded images against the two receipts. Neither run reported a failed
sample or page error.

## T11 timings

Each cell gives the median and range in milliseconds. At 2000 pixels,
the targets are 500 ms for drafts, 2000 ms for verified warm exports
and 30,000 ms for ten verified images including ZIP packaging.
Each cold start used a fresh context with no-store responses. System
and WASM caches could persist. Timings include the driver and the
application's independent verification. Retrieval and Pillow checks
happened afterwards.

| Run | Cold ready (3) | Draft (5) | Warm single (5) | Ten + ZIP (3) |
| --- | --- | --- | --- | --- |
| PR Chrome | 495 (490–642) | 124 (110–129) | 634 (617–783) | 6064 (5828–6169) |
| PR WebKit | 534 (530–882) | 127 (123–140) | 531 (525–700) | 4644 (4636–4799) |
| Main Chrome | 462 (458–815) | 126 (117–127) | 616 (584–750) | 5588 (5499–6010) |
| Main WebKit | 505 (491–659) | 129 (125–133) | 481 (447–622) | 4135 (4099–4322) |

Each 100-row batch at 2000 pixels paused twice and produced five ZIP
parts. Active time approximates elapsed time less automated retrieval
and acknowledgement. The event-loop interval was 25 ms. The 4096-pixel
single export and keyboard cancellation of a new 100-row run each have
one observation per engine per host.

| Run | 4096 px (s) | 100 active (s) | Retrieval (s) | Max timer gap (ms) | Cancel (ms) |
| --- | --- | --- | --- | --- | --- |
| PR Chrome | 2.32 | 58.39 | 1.06 | 64.7 | 17.0 |
| PR WebKit | 1.91 | 45.53 | 1.02 | 90.0 | 24.7 |
| Main Chrome | 2.19 | 54.71 | 0.81 | 61.7 | 10.0 |
| Main WebKit | 1.71 | 40.48 | 0.96 | 71.0 | 19.4 |

## T8 and T11 memory

Each completed 100-row run reported zero retained output bytes after
save acknowledgements. The application's peak accounting for compressed
output and reservations reached 49.84 MiB in Chrome and 49.76 MiB in
WebKit on both hosts, within the 50 MiB budget.

The table below shows resident memory in MiB across the browser process
tree. Sampling started after warm exports and continued every 250 ms
and at named checkpoints. Both editor and batch pages were open for the
ten-row runs. Shared pages may count more than once, and short peaks can
fall between samples.

| Run | Samples | Peak | Before batches | After discards 1 → 2 → 3 | 100 released | Cancel discarded |
| --- | --- | --- | --- | --- | --- | --- |
| PR Chrome | 339 | 2623.3 | 1999.7 | 2472.0 → 2269.8 → 2279.8 | 1959.2 | 1964.0 |
| PR WebKit | 271 | 2049.0 | 1601.1 | 1894.5 → 1906.0 → 1917.2 | 1939.5 | 1950.9 |
| Main Chrome | 316 | 2581.5 | 1964.3 | 2366.6 → 2237.0 → 2236.9 | 1932.9 | 1960.2 |
| Main WebKit | 241 | 1971.5 | 1568.8 | 1853.4 → 1872.1 → 1926.8 | 1929.8 | 1927.7 |

Between the first and third discard, Chrome fell by 192.2 MiB on the
PR and 129.7 MiB on main. WebKit rose by 22.8 MiB and 73.4 MiB. Only
three immediate readings per host are available. They do not isolate
which pages, allocations or live objects contributed to the increase.

The [next delivery test](../DELIVERY_TECHDOC.md) compares object URL
counts with the downloaded bytes, checks the report after each discard
and samples again after two idle seconds. Neither historical run included
those checks. A persistent increase with zero live output URLs would
still warrant longer runs and allocation profiling. Native desktop
keyboard, zoom and screen-reader coverage also remains incomplete.

## Ordered samples

These measurements retain the run order, rounded to 0.1 ms.

| Run | Cold ready | Draft | Warm single | Ten + ZIP |
| --- | --- | --- | --- | --- |
| PR Chrome | 642.0, 494.8, 490.2 | 128.6, 115.7, 124.1, 110.2, 124.3 | 685.6, 633.7, 783.0, 619.5, 616.8 | 6168.6, 6064.2, 5827.6 |
| PR WebKit | 881.8, 530.3, 533.6 | 122.5, 122.9, 140.1, 131.3, 127.1 | 699.6, 568.4, 531.4, 524.6, 528.1 | 4799.0, 4635.9, 4643.6 |
| Main Chrome | 815.2, 462.4, 458.1 | 116.9, 120.5, 125.9, 127.2, 126.2 | 650.3, 584.3, 750.5, 616.4, 616.5 | 6010.0, 5588.4, 5498.7 |
| Main WebKit | 659.2, 505.1, 490.7 | 133.3, 124.6, 129.8, 127.6, 128.6 | 621.8, 483.1, 447.2, 480.8, 448.4 | 4321.8, 4098.9, 4134.5 |
