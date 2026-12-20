# Keyboard focus in short windows, December 19, 2026

In desktop Chrome the bottom edge of the focus ring disappeared at
19 of 150 editor stops. Reserving 12 CSS pixels at each vertical
edge kept all 150 outlines visible. With a second adjustment for the
CSV text area, all 252 batch stops also showed complete outlines.

## Setup

I tested [the merged editor](https://github.com/knovak/siteprep/commit/b33fd5527caf9ad46898eeb4e3d7d6fd9bad49bf)
and [the revision](https://github.com/knovak/siteprep/commit/1d74f71fff12a5e9f8c18d0f095c6bc9f491c46e)
on an arm64 Mac running macOS 27.3 (26C62), Chrome 159.0.8154.112
and Safari 27.3. In `work/pipeline` I used Node 23.11.0,
`npm ci --ignore-scripts`, `node build.mjs` and `npm test`. All 77
tests passed. The [bundle hashes](../work/pipeline/build-inputs.json)
changed only for the stylesheet. I served each build under a separate
nested loopback URL. No personal photos or accounts were involved.

## Chrome editor

Open **Size, font & outline**. Enter Snowday, 2026-11-01 and 01:30 with
the Los Angeles timezone. Leave the occurrence unset. Enter on Generate
focuses **Review this setting**. Enter again reaches the occurrence
menu. Type L to select Later, Tab to Generate, then press Enter three
times to generate, cancel and retry. Both runs kept the later occurrence,
−08:00 and 09:30 UTC. Focus went to **Download JPEG** after verification.

With the verified details expanded, Tab from the CSV batch link through
the title, shape, five color pickers and their five fields, advanced
summary and four controls, date, time, timezone, occurrence, Generate,
Download, Discard and the file details summary. At each of these 25 stops
I checked keyboard focus, a solid outline and room above and below the
control for the outline and offset. Both measure three CSS pixels.

| Chrome viewport | Editor outlines clipped before | Clipped after | Batch outlines clipped after |
| --- | ---: | ---: | ---: |
| 1328 × 730 | 1 | 0 | 0 |
| 430 × 932 | 0 | 0 | 0 |
| 932 × 430 | 3 | 0 | 0 |
| 320 × 640 | 2 | 0 | 0 |
| 664 × 365 | 6 | 0 | 0 |
| 332 × 183 | 7 | 0 | 0 |

All six page widths fit horizontally. These are viewport measurements.
The last two approximate the space at 200% and 400% of the first size.
I restored the original viewport. The editor measurements preceded the
additional CSS rule for the batch-only text area.

## Chrome batch

Paste the following records and generate a ZIP. Leave Paste CSV open.

```csv
title,shape,date,size
Winter,donut,2026-12-01,256
Spring,star,2027-03-01,256
Summer,solid,2027-06-01,256
```

Start on the CSV batch link. Tab through all 42 stops ending at
**Discard all retained output**. While the three JPEGs and ZIP remain
available, the file chooser and import button are disabled. At 332 × 183
Chrome scrolled to the caret with the top of the text area 33 pixels
above the viewport. Limiting its height to half the window with an
80-pixel minimum moved its top edge to 25 pixels inside the viewport.
The text still scrolls within the field. I repeated the six traversals
with this change.

## Native Safari zoom

I selected 200% in Safari's page menu. Option-Tab reached Shape, then
passed five color stops before Size, font & outline. The pickers and
text fields did not each receive a separate stop as in Chrome. Space
opened the advanced controls. Option-Tab passed Font and the upload
control and reached Date. With the same repeated-hour example, keyboard
activation moved from Generate to the correction button, then to the
occurrence menu. Typing L and generating led to Cancel and then Download
JPEG. The verified result showed 2000 × 2000 and the same offset and
instant as in Chrome.

At 300%, the largest setting offered, Option-Tab reached Discard and
the file details summary. Return exposed the six-field verification
result. Shift-Option-Tab and Return discarded the result and returned
focus to Generate. I restored 100% and closed the test tab.

These T9 checks cover keyboard and focus behavior. Native 400% zoom
on this revision, full keyboard coverage of other error states and a
spoken screen-reader journey remain open. I did not save or independently
decode new files in this run.
