# Keyboard corrections at high zoom, December 19, 2026

## Setup

I compared [the merged build](https://github.com/knovak/siteprep/commit/0a07490c96f3ac61c6a1fd956a0eb7c37b33e6db)
and [the revision](https://github.com/knovak/siteprep/commit/81c50e7ad17bdd2e6ad1eef50723266ce646f047)
in desktop Chrome 159.0.8154.112 on macOS 27.3 (26C62, arm64).
I used Node 23.11.0 in `work/pipeline`, ran `npm ci --ignore-scripts`,
`node build.mjs` and `npm test`, then served the builds at separate
nested loopback paths. All 86 local tests passed. The browser checks
below used synthetic values and the bundled font.

## One marker

Enter the settings, press Enter on Generate JPEG and press Enter again
on Review this setting. I used the browser's form controls to set up
the cases and keyboard input to follow the error and type corrections.

| Trigger | Previous behavior | Revised focus |
| --- | --- | --- |
| March 8, 2026 at 02:30 in America/Los_Angeles | Timezone, although the message asks for another time | Time |
| Enter `bad` for Center and switch to Star | Center disappeared on the first replacement letter, leaving focus on the page body | Center until Tab leaves the group |
| Sample, Donut, 256 pixels, outline 64 | Font, although the message asks for a shorter title or thinner outline | Outline width |
| 100 capital Ws, 256 pixels, automatic outline | Same fit message | Title |

The revised fields had a three-pixel solid focus ring, `aria-invalid`
and an error message reference. Command-A and the four letters of
`blue` left the caret in Center with both error attributes cleared.
Tab hid Center again. Returning to Donut showed the corrected value.

I verified the four targets in 1328 × 730, 430 × 932 and 932 × 430
viewports. Desktop and landscape fit checks used Changed and Star.
The fields and focus rings fit the window at all three sizes.

## Chrome page zoom

Chrome reported 400% after zooming from 100%. The viewport went from
1344 × 1136 to 336 × 284 CSS pixels. Both pages had 332 pixels of
content width after the scrollbar, with no horizontal overflow. The
four correction fields started near y = 118 and ended near y = 165.
Changing to 03:30, Sample and automatic outline let me generate the
JPEG. Focus reached Download JPEG. Tab and Return discarded it and
returned focus to Generate JPEG. I restored 100% and the original
viewport. This check preceded the separate output-budget error mapping
and the batch adjustment below.

## Empty CSV input

On the batch page, press Enter on Paste CSV instead and Tab once.
At native 400%, the caret was visible but the empty input extended
58 pixels below the bottom edge. The earlier test with text already
present had placed the caret near the other end.

With Chrome's viewport override, I recorded the space below the empty
input before and after requesting the nearest scroll position on focus.
The outline and its offset require six pixels. Negative values indicate
clipping. These measurements are in CSS pixels, rounded to one decimal.

| Viewport | Before | After |
| --- | ---: | ---: |
| 332 × 284 | −57.7 | 11.3 |
| 332 × 183 | −46.2 | 10.8 |
| 430 × 932 | 257.5 | 257.5 |
| 932 × 430 | 6.6 | 11.6 |

I repeated the native 400% check on the final build. The empty box ran
from y = 130 to 272, leaving 12 pixels below it. With the three
[season records](short-window-focus-20261219.md) pasted, returning by
Tab placed the box between y = 42 and 184. All three records passed
review and generation. Packaging put all three verified JPEGs in a
49.2 KiB part. The page remained 332 pixels wide. Discard marked the
part and all three rows discarded. I also repeated the skipped-hour
check in the final editor. Focus reached Time. I restored 100% zoom.

These checks did not save or independently decode files. The remaining
T9 work includes spoken screen-reader testing through generation, row
errors, progress, cancellation and download, and keyboard checks of
file and runtime failures.
