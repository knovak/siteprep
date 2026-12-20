# Releasing a ZIP after saving one JPEG, December 19, 2026

## Desktop Chrome

The test used Chrome 159.0.8154.112 on an arm64 Mac with macOS 27.3
(26C62). The browser loaded the [revised batch code](https://github.com/knovak/siteprep/commit/b27e853f5298374e7fb7ee1fb18860a87fd4881e)
from `/dev/photo/batch.html` on loopback. The timezone was
`America/Los_Angeles`. The input was

```csv
title,shape,size,date
A,solid,256,2026-12-19
B,solid,256,2026-12-19
C,solid,256,2026-12-19
```

Pressing Enter on Review and Generate produced one ZIP with three JPEGs.
After downloading and checking JPEG 0001, pressing Enter on **I saved
this JPEG** moved focus to its status. Enter on **Discard part** moved
focus to the summary for part 1. The summary showed three JPEGs, 13.0 KiB
and discarded. Record 0001 still showed **user reported saving**. Records
0002 and 0003 showed **discarded**. Retained output dropped from 0.04 MiB
to 0.00 MiB. Enter on **Discard all retained output** left the statuses
unchanged and kept focus on that button.

The downloaded report confirmed zero retained bytes and the same four
outcomes for the three rows and the 13,329-byte ZIP. The saved JPEG
contained 3,405 bytes. Its SHA-256 matched the report.

```
d60158855d21e4f6f201fd97a02da503f32a64d5b3142d10a2c6667cddaf4c57
```

Both `sips` and `jpeg-js` reported 256 × 256 pixels. With `exifr`, all
three date fields read `2026:12:19 00:00:00`, all three offsets read
`-08:00` and Software read `Photo markers`.

After discard, no control extended beyond the page and the page had no
horizontal overflow. The default client width was 1669 pixels. The
640 × 320, 320 × 640 and 390 × 844 viewports had client widths of 625,
305 and 375 pixels respectively. This checks the resulting layout.
Native zoom, a spoken screen-reader journey and full keyboard traversal
remain separate tests.

## Batch updates

Using Node 23.11.0 and synthetic 1,000-byte JPEGs, the test split 100 rows
into five parts of 20. On [the original code](https://github.com/knovak/siteprep/commit/ada8509ecd6b4b8c9c0b640d1ab8c6496c90c17f),
acknowledging part three called the change handler 21 times, then discarding
the remaining output called it 84 more times. Each call makes the page
rebuild its entire output list. The revised code called the handler once
per action and preserved the earlier acknowledgement. This test counts
calls. It does not measure browser rendering time.

Run `npm ci --ignore-scripts` and `npm test` in `work/pipeline` to repeat
the local checks. All 77 tests passed. The memory observer now separates
previous batches from the most recent one, even when the byte totals are
equal.

## Earlier batches in Chrome and WebKit

**No earlier JPEG or preview buffers were visible after the next batch.**
Both browsers sometimes still had buffers from the most recent batch.
The [previous measurements](discard-memory-20261219.md) showed the same
byte count across repeated batches but could not identify which images
remained.

All five jobs in [run 50570892346](https://github.com/knovak/siteprep/actions/runs/50570892346)
passed on [f09276b0f](https://github.com/knovak/siteprep/commit/f09276b0fdf6f83aeb09be9161bce78d7bbfc4bd).
The delivery artifact matched the commit and its build inputs. It used
headless Chrome 158.0.8127.88 and Playwright WebKit 26.0 on Linux x64
7.0.0-1020-azure, Intel Xeon Platinum 8573C. All 374 downloaded JPEGs,
including ZIP members, matched the hashes in the independent Pillow
13.0.0 verification records.

### T8 repeated discard

The [observer](../DELIVERY_TECHDOC.md) counted transferred buffers by
reply order. Each browser exported seven identical ten-row batches,
downloaded the ZIP, discarded all output and idled for two seconds.
All 14 reports showed zero retained bytes and all 154 JPEG and ZIP links
were revoked. At samples two through seven, the observer checked 10, 20,
30, 40, 50 and 60 earlier exports respectively. Both earlier byte counts
were zero at every check.

| Browser | Latest JPEG bytes after two seconds | Latest preview count in run order |
| --- | --- | --- |
| Chrome | 1,869,459 each time | 10, 4, 3, 4, 3, 4, 3 |
| WebKit | 0 first, then 1,862,110 each time | 0, 1, 5, 5, 1, 1, 2 |

Each preview contained 705,600 bytes. After the following 100-row batch,
neither browser showed any buffer bytes from the preceding 70 exports.
Each report again showed zero retained bytes. Immediately after the final
release, the observer saw one preview and JPEG bytes equal to the last
22-image part, 4,123,332 in Chrome and 4,108,463 in WebKit. The observer
distinguishes batches, so the byte match alone cannot identify individual
files within that last batch.

These results satisfy the repeated-discard check for these builds.
Weak references can still see an object awaiting collection. The test
neither forces collection nor measures worker allocations or all copies
inside the browser.

### T11 desktop timings and memory

Both engines met every 2000-pixel timing target. Values are medians
with ranges in milliseconds. The test measured three cold starts, five
drafts, five verified exports and seven ten-row runs including packaging.

| Browser | Cold ready | Draft | Warm single | Ten + ZIP |
| --- | --- | --- | --- | --- |
| Chrome | 624 (607–978) | 124 (118–135) | 784 (751–949) | 6957 (6898–7788) |
| WebKit | 640 (628–1066) | 122 (122–129) | 647 (633–851) | 5652 (5556–6025) |

The 100-row runs each paused twice and produced five ZIPs. Active time
excludes retrieval and acknowledgement. Keyboard Cancel used a separate
100-row run. Both peak output reservations stayed inside 50 MiB.

| Browser | 4096 px | 100 active | Retrieval | Max timer gap | Cancel | Peak output accounting |
| --- | --- | --- | --- | --- | --- | --- |
| Chrome | 2.88 s | 69.62 s | 1.12 s | 69 ms | 14 ms | 49.84 MiB |
| WebKit | 2.24 s | 55.58 s | 1.17 s | 117 ms | 37 ms | 49.76 MiB |

The following measurements sum resident memory across browser processes
in MiB. They may double-count shared pages and miss short peaks. Neither
browser showed a sustained increase across the seven idle readings.

| Browser | Immediately after discard | Two seconds later | Sampled peak |
| --- | --- | --- | --- |
| Chrome | 2271, 2258, 1965, 1961, 1973, 1955, 1951 | 2275, 2265, 1973, 1968, 1980, 1957, 1954 | 2437 |
| WebKit | 1903, 1902, 1929, 2016, 1931, 1908, 1940 | 1847, 1876, 1882, 1877, 1772, 1778, 1782 | 2036 |

### T9 and T10 coverage

The editor traversal reached every listed control in both engines.
The batch audit detected no accessibility violations or horizontal
overflow at the four tested widths. Native keyboard and zoom coverage
and a spoken screen-reader journey remain open. Playwright WebKit
provides separate evidence from desktop Safari.

Both engines downloaded the local-font image and ten-row ZIP without
further HTTP requests. Chrome also used offline emulation. WebKit denied
HTTP only, because its offline emulation disrupts file input. Both engines
disabled generation when the WASM asset was missing and recovered on Retry.
