# Keyboard focus in CSV review, December 19, 2026

Chrome 159.0.8154.112 on an arm64 Mac with macOS 27.3 (26C62) ran the
[original](https://github.com/knovak/siteprep/commit/927372b8743469ea63f5936988248c6964265e50)
and [revised](https://github.com/knovak/siteprep/commit/c4d81efbd97307cabed8c9c5ab8893d64f311801)
builds under separate nested paths on loopback. The viewport measured
1344 × 1080 CSS pixels, with 1329 pixels of usable width. The browser
detected Los Angeles time. Each build used Node 23.11.0,
`npm ci --ignore-scripts` and `node build.mjs` in `work/pipeline`.
Only `editor.css` changed in the [bundle hashes](../work/pipeline/build-inputs.json).

## Steps and observations

Paste the following fixture and press Enter on **Review pasted CSV**.

```csv
title,shape,date
Winter,donut,2026-12-01
Spring,star,2027-03-01
Summer,solid,2027-06-01
```

1. Tab through the shared defaults and row editor. On the revised page
   the nineteenth stop was Winter, already selected. The twentieth was
   Spring. Both records and all intervening controls had a solid outline
   and a bounding box inside the viewport vertically.
2. Press Enter on Spring. The selected record and draft change to Spring.
   Press Shift+Tab to return to Winter without changing the selection.

| State of Spring | Original outer outline | Revised outer outline |
| --- | --- | --- |
| Tab to Spring | 3 px brown | 3 px brown |
| Enter selects Spring | 2 px green | 3 px brown |
| Shift+Tab leaves Spring | 2 px green | None |

On the original page the selection style overrode the keyboard outline.
The revised page keeps selection inside the button. The outer ring follows
keyboard focus and has a contrast ratio of 6.14 to 1 against the card.
Field borders against the card improved from a contrast ratio of
2.50∶1 to 3.78∶1. These ratios use relative sRGB luminance for the
card (`#fffefa`), focus ring (`#9a4b11`), original border (`#9ba69c`)
and revised border (`#798679`).

## Generation and release on the revised page

From Winter, four more Tabs reached **Generate batch**. Enter moved focus
to **Cancel** while the three records ran, then **Resume** after completion.
The page offered one 536.7 KiB ZIP and three verified JPEGs.

All 15 further Tab stops had visible focus and fit vertically. They
covered packaging, three ZIP actions, three actions for each JPEG,
the final report and **Discard all retained output**. Enter on that
last button left focus there and reduced retained output from 2.09 to
0.00 MiB. The report remained available.

These are T9 keyboard and contrast checks. No files were downloaded in
this run. All 77 local tests passed. [The earlier five jobs on main](https://github.com/knovak/siteprep/actions/runs/50575917547)
passed before the change. The new Chromium and WebKit test uses four
viewport sizes. Native zoom and spoken screen-reader output require
separate checks.
