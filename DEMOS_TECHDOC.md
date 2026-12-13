# Demos publishing techdoc

The build now treats `demos/` as a second static web-content source alongside `decks/`.

## Source layout

Each immediate subdirectory of `demos/` is published as a standalone demo directory. The build does not transform those demo files; it copies the directory tree into `gh-pages/demos/` so a source path like:

```text
demos/world_migration_atlas/index.html
```

is published as:

```text
gh-pages/demos/world_migration_atlas/index.html
```

and is available on GitHub Pages under `/siteprep/demos/world_migration_atlas/`.

There are two additions the build makes for a demo whose initiative declares a
beta (see "Beta: a second published line" in `INITIATIVES_TECHDOC.md`):

- `gh-pages/demos/<demo>/beta/` is built from the beta's own folder under
  `initiatives/`. It has no counterpart under `demos/` in the repository, and
  a demo directory may not contain an entry named `beta`.
- The entry page of each copy gets a channel stamp, a short label reading
  "Released" or "Beta" with the date that copy last changed. The file under
  `demos/` is not edited; the label is added to the published copy, and
  removing it gives back the source bytes.

Use `.claude/skills/deploy-demo/` to create or replace a demo from a complete
folder elsewhere in the repository. Its helper copies the source tree and adds
`demo.json` to the destination:

```json
{
  "title": "Example Demo",
  "description": "Explore the example interactively.",
  "root": "index.html",
  "links": [
    { "label": "Project website", "href": "https://example.com/" },
    { "label": "Source notes", "href": "notes.html" }
  ]
}
```

`root` may identify a nested or differently named HTML file when the copied
folder has no top-level `index.html`, or an HTTP or HTTPS URL when the demo is
hosted outside SitePrep. Local link targets are relative to the demo directory;
external targets use HTTP or HTTPS. The build validates the manifest and fails
when a local root or linked file is missing. When a link label occurs in the
description, the build links that phrase in place; labels that do not occur
there are listed beneath the description.

An initiative-backed demo may declare its initiative slug with `initiative`.
The demos index orders those entries by the initiative's most recent Git
activity; demos without an initiative use the demo directory's own most recent
activity. A manifest may set `featured` to `true` to place an entry before the
reverse-chronological list. This keeps the Guide to Initiatives first while the
remaining entries respond automatically to later initiative or demo work.

Neither field has a flag on the deploy helper, and a replacement rewrites
`demo.json` wholly - so the helper reads both out of the demo it is replacing
and carries them into the new manifest, naming each one it carried in its
output. Without that, every redeploy would quietly demote a featured demo and
cut its link to the initiative that produced it. Set either field by editing
`demo.json` once; redeploys keep it from then on.

## Demos index

`scripts/build.sh` generates `gh-pages/demos/index.html`. The index lists every immediate subdirectory of `demos/` with:

- a link to the `demo.json` root when metadata is present, otherwise to the demo's `index.html` directory URL or a readable file such as `README.md`
- a display title from `demo.json` when present, otherwise from the demo's `index.html` `<title>`, falling back to a titleized directory name
- a description from `demo.json` when present, otherwise from the first non-heading, non-empty line of the demo's `README.md`, falling back to a generic demo description
- optional local or web links from `demo.json` when metadata is present
- featured entries first, then reverse-chronological activity (using the
  associated initiative when `initiative` is present)
- a "Beta version" link, with the date each copy last changed, for a demo that
  has a beta; the entry's title still opens the released copy
- curated descriptions for `world_migration_atlas` and `SBDC Night Sky`. The SBDC description links to the released simulator’s slideshow tutorial and documentation folder. Its Beta version paragraph ends with “Beta slideshow tutorial” and “Beta documentation folder”.
- an additional "Prompt history" link when the demo directory contains a top-level `prompts.txt` file; when a formatted `prompts.html` is also present, the main link opens that page and a parenthetical "text" link opens the original text file


## Validation

`scripts/build_tests.sh` includes build-time checks that verify:

- `gh-pages/demos/` exists when source demos are present
- `gh-pages/demos/index.html` is generated
- every immediate source demo directory is copied
- every source demo directory is linked from the demos index
- copied demo source files are byte-for-byte unchanged in the output; the
  released entry page of a demo that has a beta is compared with its channel
  stamp removed
- a demo's beta is published, each copy is labeled with the channel its path
  implies, and the demos index links the beta (`BUILD-22`)

These run as part of `npm run build`; see BUILD_TECHDOC.md for the build,
browser setup, and screenshot workflow.

## RMD calculator versions

The RMD demo's main page is the basic calculator. Its README supplies the
extended-version link in the generated demos index. The extended page runs
`extended.js` and uses a local copy of Chart.js 4.4.1 under `vendor/` so the
graph also works offline. The included license accompanies the upstream UMD
distribution.

In the extended model the two gross withdrawal targets add up to the basic
model's target. Both accounts grow before year-end withdrawals. Expenses take
priority, and the gross conversion is capped by the Roth target, the amount
left after expenses, and the withdrawal above the RMD. The flat tax rate applies
only to non-Roth withdrawals. The conversion after withholding enters the Roth
balance, and the rest of the after-tax distribution is cash.

When the non-Roth withdrawal falls short of the gross expense target, the
conversion is zero. The model draws only the missing after-tax cash from
the Roth, capped at its balance after growth. With a tax rate of 25%, a
$10,000 gross shortfall requires $7,500 from the Roth. The expense slider
still sets a gross amount, with its after-tax equivalent shown below the
inputs. The Roth draw adds to both total withdrawals and after-tax
cash without further withholding. The gross conversion is already part of
the additional non-Roth withdrawal and is counted only once. The summary, graph,
table and TSV export use the same annual records. The RMD browser tests compare
the extended non-Roth projection with the basic calculator and check withholding,
shortfalls, RMD limits, compounding and exported values.
