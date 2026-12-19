# Desktop keyboard and zoom checks, December 19, 2026

I used the installed Safari 27.3 and Chrome 159.0.8154.112 on an arm64 Mac
running macOS 27.3 (26C62). I built the application with `npm ci --ignore-scripts`
and `node build.mjs` in `work/pipeline` and served the output under
`/nested/photo-markers/` on loopback. The revised source and bundle hashes
are in [0a777cdbd](https://github.com/knovak/siteprep/tree/0a777cdbde71eb86123881a776936d20811bfbda/initiatives/photo-markers/work/pipeline).
All 69 tests passed with `npm test`.

## Correcting a CSV record

I pasted these records with the detected Los Angeles timezone.

```csv
title,date,shape,size
Winter,2026-11-01,star,2000
Autumn,2026-11-31,donut,2000
Spring,2026-05-01,solid,2000
```

On the [initial build](https://github.com/knovak/siteprep/tree/fe128877e6f447c6dc7db09841a67d223b263997/initiatives/photo-markers/work/pipeline)
at Safari 200% zoom, pressing Return on record 0002 removed the draft.
The focused row scrolled out of view. The viewport showed Generate batch
disabled. Field to change was seven reverse keyboard stops away.

On the revised build, Safari at 200% and Chrome at 400% both showed the
source-line error once in the review panel. Pressing Return on the invalid
record moved the visible focus ring directly to Field to change. I selected
`date`, changed the value to `2026-11-30` and pressed Apply row edit.
All three records passed review. Generate batch moved focus to Cancel,
then to Resume. Each browser produced one available part with three JPEGs.

Using Option-Tab in Safari and Tab in Chrome, I reached Discard all retained
output after the ZIP, JPEG and report controls. Both pages now reported
0.00 MiB retained and offered the final report. The original Safari page
still instructed me to download the discarded part.

## Single image

On the original build, Safari took me from an unresolved repeated hour to
the occurrence menu using Review this setting. At 200% zoom, I chose the
later Los Angeles occurrence of November 1 at 01:30, cancelled generation
and retried. The verified JPEG showed −08:00 and 09:30 UTC. After I
discarded it the page still said it was ready to download.

On the revised build, I generated a marker, cancelled a second attempt and
discarded the first result in Safari at 200%. Focus returned to Retry.
The new result used the cancelled attempt's frozen time of 15:57:48,
even as the draft advanced to 15:57:53. Discarding this result returned
focus to Generate and removed the download prompt. Chrome at 400% kept
focus in Title after Return generated the JPEG. I could see Download JPEG
and Discard result, and discarding it cleared the prompt.

## Limits

These T8 and T9 journeys used native page zoom, keyboard input and the
accessibility tree. I restored both sites to 100%. Safari's menu offered
up to 300%. I did not run a spoken screen-reader session, test every
control at every width, or independently decode new downloads in this run.
The [earlier Safari receipt](../notes.md) covers saved files.

The [delivery suite](../DELIVERY_TECHDOC.md) now samples browser process
memory on Linux. The local tests used simulated readings. Assess actual
samples alongside T11 timing results in the Actions artifact. Physical
iOS remains optional. Phase 5 stays open.
