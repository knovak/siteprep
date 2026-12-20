# Decisions

## 2026-10-20 — What should the first release validate?

**Verify JPEG images and EXIF metadata directly; do not validate a photo-library application now.**

The user wrote, “don't do any validation of a photo library application - not needed now,” both on the proposed import/order check and on the compatibility-target question ([acceptance comment](https://github.com/knovak/siteprep/pull/609#discussion_r4323456078), [target question](https://github.com/knovak/siteprep/pull/609#discussion_r4323466256)).

This removes the photo-library import/sorting acceptance gate and the question of selecting Apple Photos, Google Photos, or Lightroom. It retains image-opening and independent EXIF read-back checks. Application-specific ordering is not claimed as verified; any future library testing is separate work.

## 2026-10-20 — Which browsers are supported first?

**Chrome and Safari, on desktop and iOS.**

The user's answer was “chrome and safari, desktop and ios” ([comment](https://github.com/knovak/siteprep/pull/609#discussion_r4323469327)).

This settles the browser/platform families for the editor and single/batch exports. Exact versions and test devices will be recorded in the test plan and results; no additional browser family is implied.

## 2026-10-20 — What do blank date/time fields mean, and which timezone applies?

**Both fields blank means current date/time. An explicit date with no time means midnight in the effective timezone.**

The user asked to “leave the date/time blank, to indicate the current date/time” ([blank-field comment](https://github.com/knovak/siteprep/pull/609#discussion_r4323436011)). They also explained: “Usually a user just wants the date, assuming midnight - but local time, which could be anywhere” ([timezone comment](https://github.com/knovak/siteprep/pull/609#discussion_r4323483321)).

These are distinct cases: leaving both fields empty requests now; entering a date with no time requests 00:00:00 on that date. The same distinction applies to omitted or blank optional CSV values.

The user delegated the visible default timezone to the agent, offering browser timezone or UTC. **Selected default: the browser's timezone, with a visibly identified UTC fallback if detection fails.** This makes the ordinary local-time workflow convenient while allowing a different timezone for photos from another place. The effective timezone and interpreted date/time must be visible and adjustable.

### Alternatives considered

| Default | Strengths | Weaknesses |
| --- | --- | --- |
| Browser timezone — selected | Matches the current local-time workflow without another input; suitable for the default “now” case. | It may differ from the location of an older or travel photo, so the displayed default must be changeable. |
| UTC | Uniform across devices and locations. | Usually requires an extra choice for a marker meant to represent midnight at a particular place. |

### What this settles, and what it does not

- Blank date/time is valid input and must not be rejected by validation.
- An explicit date with blank time preserves the intended local midnight rather than becoming “now.”
- Optional location entry to infer a timezone was suggested with “maybe”; retain it for assessment as a convenience, not as a required location field or a promised first-release feature.
- Location inference, if adopted, must preserve browser-local processing and make an ambiguous or unknown location visible.
- Time-only input, daylight-saving ambiguity handling, and EXIF offset representation remain specification/implementation details. The default timezone choice does not settle those details.

## 2026-10-20 — Which designs and image parameters belong in the first release?

**Donut, star, and solid-color square; inherit the legacy Python image parameters.**

The user requested the current donut inside the square, a star inside the square, and “nothing inside the square image - a solid block of one color.” They added: “more to be defined in future versions” and “image sizes an other parameters should be set as in the legacy python implementation” ([comment](https://github.com/knovak/siteprep/pull/609#discussion_r4323500055)).

The applicable reference defaults are a 2000 × 2000 square, JPEG quality 95, black background, red ring, light-green center (`#b6d7a8`), black bold centered auto-sized text, and a white scaled outline. The donut touches the side midpoints and its inner radius is 78% of its outer radius. Retain applicable reference options through browser controls; the reviewed date/time behavior above supersedes the old CLI defaults.

This settles the initial three shape choices and the source of the image parameters. Star geometry, browser font selection, and mapping existing color controls to each design remain specification details. A plain solid-color marker can omit its title. No additional shape family is required for the first release.

## 2026-10-20 — How are batches supplied?

**CSV, with optional columns wherever defaults are sensible.**

The user wrote, “CSV is fine. allow for optional columns where defaults are sensible” ([comment](https://github.com/knovak/siteprep/pull/609#discussion_r4323504907)).

The specification will define column names, which columns are required, precedence between row values and shared settings, and how omitted/blank optional values use the displayed defaults. It must include the date/time rules above and inherited image parameters. This does not settle download packaging.

## 2026-10-20 — Who chooses the WASM approach?

**Discover and evaluate it during implementation.**

In response to the WASM-approach question, the user said, “that will be for the implementation to discover” ([comment](https://github.com/knovak/siteprep/pull/609#discussion_r4323508279)).

The user does not need to select a library or runtime now. The browser-only WASM requirement remains; the specification can set the behavior and evaluation criteria while implementation establishes the approach through working evidence.

## 2026-10-21 — Provisional implementation path after measured comparison

This records an implementation choice under the user's instruction that the
approach is “for the implementation to discover,” not a new preference
attributed to the user. Evidence is in
[the measured receipt](https://github.com/knovak/siteprep/blob/main/initiatives/photo-markers/notes/wasm-comparison-20261021.md).

### Alternatives considered

| Option | Strengths | Weaknesses |
| --- | --- | --- |
| A: Pyodide/Pillow | Working reuse path, mandatory EXIF, fastest warm samples: medians 84/181 ms; ten-row batches below 1.1 seconds. | 15.82 MB static footprint and 1.4–1.6 second cold initialization in these desktop engines; a Python runtime and package distribution to maintain. |
| B: browser drawing + MozJPEG WASM | Working tags/recovery, 1.55 MB footprint, 44/52 ms median cold initialization; local FontFace drawing and a small encoder module. | Warm median 270/263 ms and batches about 2.5 seconds are slower than A; custom metadata insertion and browser font/decoder behavior need the planned hardening. |
| C: purpose-built renderer | Could centralize the work. | Adds an unmeasured build/font/metadata implementation despite two viable prototypes; not built. |

**Selected provisionally for the next increment: B.** Both routes meet the
desktop timing targets; B's smaller transfer and runtime surface outweigh A's
warm-speed advantage for these markers. Use only B in the application output.
The two-route development harness remains reproducible evidence.

### What this settles, and what it does not

The next serial export pipeline uses browser drawing and the pinned WASM JPEG
codec, mandatory EXIF writing and independent read-back. Physical-iOS,
branded-browser, actual-disconnection and complete acceptance remain open.
WebKit's context-offline Blob decoding failed for both candidates; HTTP-denial
export passes but does not erase that failure. Reconsider the choice if the
selected pipeline cannot meet font, offline-decoding, physical-device memory
or export targets, or if the pinned codec's build/license maintenance becomes
unsuitable. No reviewed functional requirement or supported-browser family
has been removed.

## 2026-12-19 — Do we need to wait for iPhone testing?

**Desktop Safari is sufficient to keep the initiative moving.** The user
asked for unattended tests and clarified that “testing on desktop safari
would probably be all i need in terms of ios testing, to keep the initiative
going”.

Keep desktop Chrome and desktop Safari in the acceptance matrix. Use the
Safari application for Safari results. Playwright WebKit remains useful
for regression tests. Retire the physical-device prerequisite from Phase 5
and graduation preparation. Requiring a separate iPhone run would provide
direct evidence of device behavior but would hold up work for access to
hardware.

Chrome and Safari on iOS remain intended targets. We have no results for
Files retrieval, touch, disconnection, timing or memory on a physical iPhone.
Report those limits when describing compatibility. Desktop accessibility,
performance, file checks and release authorization remain separate.

## 2026-12-19 — Does desktop acceptance require speech or keyboard testing?

**No.** The user said “Don't worry about testing for screen readers of text
to speech” and “keyboard navigation is optional. no need for special code
for that”.

A spoken walkthrough and a complete keyboard traversal would give direct
evidence for those input and output modes. The user made both optional.
Keep existing native controls and regression results. Do not add special
keyboard handling or wait for a spoken walkthrough. Speech remains unverified.

Desktop Chrome and Safari, clear labels and status, error recovery, zoom,
layout and automated accessibility checks remain in scope. Graduation and
release still require the user's approval.

## 2026-12-19 — Prepare the demo for testing before release

The user asked for a release-ready PR and will test it from All Versions.
Use the same standalone package for the branch preview and the eventual
demo. The first release to the demo collection and the merge remain
separate decisions.

## 2026-12-19 — Make the preview discoverable and reuse a marker

The user requested an entry on Demos with a description, a link to the
editor and a user-facing guide. Show those links on the branch for testing.
The user also asked to keep typed dates alongside a calendar, offer a
timezone list and preserve One marker settings across mode switches.
Use those values for a CSV example without silently applying them to
unrelated rows. File imports and downloads remain local to each editor.

## 2026-12-20 — Release Photo markers and list it in Stable

The user requested a photo picker in One marker to set the date, time
and country title, abbreviating country names longer than eight letters.
They also asked to “release the tool into demos/” in the same change,
then set the initiative to Dormant and display it in Stable after Tide Here.
This approves the first demo release. The pull request still needs a merge
before the live site changes.
