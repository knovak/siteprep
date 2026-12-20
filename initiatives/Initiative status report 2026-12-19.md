# Initiative status report · December 19, 2026

[Initiatives log](log.md) · [Repository snapshot at ada8509ec](https://github.com/knovak/siteprep/tree/ada8509ecd6b4b8c9c0b640d1ab8c6496c90c17f)

## Seven items waiting on user input

**Four items belong to active initiatives. Three belong to dormant initiatives.**
The [initiative digest](../scripts/initiatives.mjs) counts all seven across six
initiatives. The build reports them as warnings. They do not prevent a merge.

| # | Initiative | Input needed |
|---|---|---|
| 1 | [Body Movement Visual Twin](body-movement-visual-twin/initiative.json) | Identify anatomy reviewers and practitioners of the movement traditions, provide their roles and invitation addresses, and specify where to send reports. Their [validation findings](https://body-movement-visual-twin-validation.ken-novak.chatgpt.site/) are still needed. Ken's display feedback is already recorded. |
| 2 | [Educational Global Maps](educational-global-maps/initiative.json) | Have an independent learner or presenter [test the application](https://educational-global-maps-test.ken-novak.chatgpt.site) and report what happened when contributing data, exploring a map, presenting, restoring a session and exporting to a sphere. |
| 3 | [Knowledge Pipeline](knowledge-pipeline/initiative.json) | Ken needs to complete the [curator exercise](https://knowledge-pipeline-test.ken-novak.chatgpt.site/acceptance) independently. Record usability issues, elapsed time and review effort to inform the distribution decision. Automated recovery testing has passed. |
| 4 | [Skills Library](skills-library/initiative.json) | Choose a model or service and authorize a maximum cost per run before any paid evaluations. Other testing can continue. |
| 5 | [Experiment with WASM](experiment-with-wasm/initiative.json) | **Dormant.** On a physical iPad, open the Bookmark Sorter and Tide Here downloads from Files. Check data persistence, backup recovery, touch layout and Tide Here startup from a cold launch. |
| 6 | [SBDC Night-Sky Simulator](sbdc-night-sky/initiative.json) | **Dormant.** Another production release requires explicit approval. Testing was satisfactory and Ken requested no further releases. No action is due. |
| 7 | [SBDC Night-Sky Simulator](sbdc-night-sky/initiative.json) | **Dormant.** Ken deferred the optional work on keeping the sky visible while scrolling on mobile. Resume only at his request. |

**Recommendation for the digest.** Show four active blockers in the routine
count and list the three dormant items separately so the deferred work stays
on record.

## What GitHub Actions tests

The [December 19 run on main](https://github.com/knovak/siteprep/actions/runs/50570248832)
passed the build checks for 22 decks and verified footer placement on 322 pages.
Playwright ran 264 tests in 1.9 minutes. **263 passed and one was skipped.**

### Standard checks

The [GitHub Pages workflow](../.github/workflows/gh-pages.yml) runs on branch
pushes, except for `deploy-record/**`, and runs again when a merge updates
`main`. It runs [the build and its checks](../scripts/build_tests.sh) with
`npm run build`, then [the Playwright suite](../tests) with `npm test`.
After a successful build and test run, the deployment job publishes a branch
preview or the main site and verifies the Pages deployment when it pushes changes.

| Test group | What the checks cover |
|---|---|
| Build integrity | Clean build, output directories, generated indexes, basic HTML structure and copied assets |
| Decks | Each deck has an index, a link from the site index and the shared scripts and styles |
| Navigation | Navigation bars, sampled internal links, deep links, browser back and forward buttons, and links staying within a branch preview |
| Interactive features | Collapsible topics, keyboard focus, touch interaction and JavaScript errors on tested pages |
| Maps | Leaflet loading, markers, popups, navigation and map dimensions on sample maps |
| Progressive web app | Manifest, service worker registration and activation, caching, offline access and cache updates |
| Page infrastructure | Version footers, deployment paths, crawler directives and safeguards for launching browsers |
| Demos | Files matching their sources, metadata, index links, previews, beta versions and release labels |
| Initiatives | Data validation, document rendering, digest, sweep rules, deployment logic and generated briefs |
| Skills | Skill names and consistency between the generated README index and the skills on disk |
| Feature regressions | Eclipse, Galápagos and Machu Picchu package pages, event date filters, travel time visualizations, the RMD calculator and the SBDC beta |

The [Playwright configuration](../playwright.config.js) runs the full suite in
desktop Chromium. It repeats the navigation and interactive tests in Chromium
emulating a Pixel 5. The standard suite does not run in Safari or Firefox.

### Additional checks for specific changes

| Workflow | When it runs | What it checks |
|---|---|---|
| [Sweep write scope](../.github/workflows/sweep-scope.yml) | Pull requests from `sweep/*` branches into `main` | Changed files stay within the initiative and its permitted outputs. |
| [Photo Markers](../.github/workflows/photo-markers.yml) | Pushes changing the pipeline, excluding evidence, or the workflow, root lockfile or browser launch script. It can also run manually. | Five jobs cover browser behavior, the editor, batch processing, delivery and desktop Safari. They include file verification and tests in Chromium and WebKit. |
| [Standalone WASM](../.github/workflows/wasm-standalone.yml) | Pull requests and pushes to `main` touching the WASM initiative, demo, technical documentation or workflow | Rebuilds match committed files, integration and offline behavior work, Tide Here results agree, and the demo package works. |

### What prevents a merge

On December 19, GitHub reported **no required status checks** on `main`.
Branch protection was off and no branch rules applied. The
[SitePrep merge procedure](../.claude/skills/merge-prs/SKILL.md) normally
requires an open, non-draft PR with green CI, no merge conflicts and no
unresolved review threads. Unattended merges have additional restrictions
on stage, PR age, proposal branches and unanswered comments from people.

The standard workflow does not run every initiative's application tests.
For example, [Flings PR #793](https://github.com/knovak/siteprep/pull/793)
reported 191 application tests run separately. A green site build alone
does not establish that those tests passed on a particular commit.

**Recommendations.** Require successful builds through GitHub branch
protection. Add application tests that run when each substantial initiative
changes, following the Photo Markers example.
