# Skills Library integration checklist · December 19, 2026

**Open a separate integration PR after authorization.** Its first public
catalog should say “No skills released yet.” Keep the bookmark pilot
unreleased. The sweep can prepare tests here. Changes to the canonical
skill, build, shared navigation and workflows fall outside its scope.

## Transfer the reviewed folder

At [SitePrep 927372b87](https://github.com/knovak/siteprep/tree/927372b8743469ea63f5936988248c6964265e50)
the seven tracked files in `.claude/skills/tag-bookmarks/` and the root
`LICENSE` still matched the [reviewed baseline](pilot-review-20261219.md).
Check for changes again before copying. Review any differences first.

| Action inside the canonical folder | Files |
| --- | --- |
| Retain five files | `agents/openai.yaml`, `scripts/tag-bookmarks.mjs`, `test/tag-bookmarks.test.mjs`, `test/fixtures/export-sample.json`, `vocabularies/default.json` |
| Replace two files | Use `work/source/SKILL.md.in` as `SKILL.md` and `work/source/README.md` as `README.md`. Keep the name, description and quoted pilot version. |
| Add five files | Copy `CHANGELOG.md` and `examples/{prompt.md,assignments.json,tagged.json}` from `work/source/`. Copy the root MIT `LICENSE` unchanged. |

I staged this transfer outside the checkout. All 12 paths and file contents
matched the [pilot ZIP](portable-pilot-20261219.md). The generated README
index still matched all 16 skills. P1–P3 passed with Python 3.9.6 and Node
23.11.0, including 26 tests before and after customization. All four local
web trial verifier tests passed.

Preserve the original guide's batch, import and undo instructions when
editing the result-first README. Record changes under `Unreleased`.
Any edits require a fresh build and retest. The Codex discovery link
`.agents/skills/tag-bookmarks` is absent. For Codex discovery, link it
to `../../.claude/skills/tag-bookmarks` and keep links out of the ZIP.

Retire `work/source/` and `work/tag-bookmarks-0.1.0.zip` together. First
replace the two-source assembly in `lib/pilot.py` with a check of the
committed skill. Update `lib/web_trial.py`, `lib/test_web_trial.py` and
[the test instructions](../test-plan.md) together. They currently depend
on a fixed ZIP path and the verifier pins the pilot hash. Require the
candidate and its independently recorded hash before extraction. Keep the
historical pilot reproducible at the revision above.

## Build two distinct indexes

- **Contributor index.** Keep `scripts/skills_index.mjs` and BUILD-15
  checking every discoverable skill against the generated README block.
  Add a catalog link outside that block. Update `AGENTS.md` and
  `BUILD_TECHDOC.md` with the new content area and release procedure.
- **Reader catalog.** Start `skills/releases.json` with an empty object.
  Key entries by skill name. A non-null `current` must name an immutable
  `history` entry with full SitePrep and mirror commit IDs, ZIP URL, byte
  count and SHA-256. Omit absent and null selections. Check the name and
  `metadata.version` at the selected SitePrep commit. Fail on missing
  objects or broken references. Never substitute the working tree.
- **Protected build files.** Add a catalog generator under `scripts/`.
  Have `scripts/build.sh` link the home page to `skills/index.html`
  and use its TOC shell before the footer and robots passes. Render each
  selected README, history, sample and license from the pinned skill.
  Resolve its eight local README links within that version. Show HTML
  examples as inert text. Link the verified ZIP directly. Exclude the
  pilot and all paths under `initiatives/` from catalog inputs and links.
- **Protected navigation files.** In `shared/nav_bar/nav_bar.js` add a
  Skills link relative to the deployment root and support the `skills`
  current-page marker. Document it in `shared/nav_bar/nav_bar.md`.
  Preserve the Back and Forward controls at the end.

## Prove the integration before release

1. Extend `scripts/build_tests.sh` with catalog tests, including the empty
   state, invalid pins, unsafe archive entries, broken links and the
   [R2 recovery sequence](../test-plan.md). Prepare synthetic A, B and C
   fixtures locally. Advancing B and rolling back A must leave B current,
   C absent and both earlier downloads unchanged.
2. Extend `tests/e2e/nav-branch-preview.spec.js` for the new route and
   expected labels. Put the mobile link check in `tests/e2e/navigation.spec.js`,
   which already runs on desktop and Pixel 5. Update its assertion about
   which link precedes Back. Check the empty catalog and a populated
   fixture without adding a real release.
3. Keep `.github/workflows/gh-pages.yml` at `fetch-depth: 0`. It already
   runs `npm run build` and `npm test`, so the above checks need no new
   workflow or credentials. Document full history for local builds.
   Leave `.github/workflows/sweep-scope.yml` unchanged.
4. For R1, build the exact candidate twice from the final commit. Compare
   hashes, repeat P1–P3, then test the unchanged ZIP in ChatGPT and Claude
   in order. The temporary names passed. A name collision leaves the
   exact install unverified. Omit [Gemini](gemini-trial-20261219.md).
5. Keep mirror setup and credentials separate. Only on a release request,
   verify the mirror tag, files and download before recording the version
   in a follow-up catalog PR. Check the served result with R3. The
   [release procedure](../spec.md) covers interruption and rollback.
