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
equal. The new browser measurements still need review.
