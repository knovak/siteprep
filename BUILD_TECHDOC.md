# Build techdoc

How the site is built, how the build is validated, and how a generated page is
provisioned for and captured in a browser. This is the reference for the npm
scripts in `package.json` and for the `build` job in
`.github/workflows/gh-pages.yml`.

`GITHUB_PAGES_DEPLOYMENT.md` covers what happens after the build - publishing
the output to `gh-pages` and recovering a failed Pages deployment.
`DEMOS_TECHDOC.md` and `INITIATIVES_TECHDOC.md` cover what the build generates
for those two content areas.

## Commands

| Command | What it does |
| :---- | :---- |
| `npm ci` | Installs the exact dependency tree in `package-lock.json`. |
| `npm run build` | Builds the site into `gh-pages/`, then validates it. |
| `npm run test:build` | Runs the build-time test suite against an existing `gh-pages/`. |
| `npm test` | Runs the Playwright suite against a server on the build output. |
| `npm run test:all` | `test:build` followed by `test`. |
| `npm run setup:browsers` | Installs Chromium for Playwright on a developer machine. |
| `npm run setup:browsers:ci` | Installs Chromium *and its system libraries*; needs root. |
| `npm run screenshot` | Captures a page to an image file. |

Use these rather than ad hoc downloads. `npx --yes some-package@version` fetches
a version nobody recorded and that CI will never install, so a result obtained
that way does not predict what the workflow does.

## Building

```sh
npm ci
npm run build
```

Run the build once, after the last source change - not after each edit.

`npm run build` is the canonical entry point; it runs `scripts/build.sh`, which
assembles `gh-pages/` and then, before reporting success:

1. runs `scripts/build_tests.sh`, the build-time test suite, which fails the
   build if the output is wrong;
2. runs `scripts/audit_shared_usage.sh`, an advisory report on shared-library
   adoption that never fails the build.

So **there is no need to run `scripts/build_tests.sh` or `npm run test:build`
separately after a build** - a build that succeeded has already passed them.
`npm run test:build` remains useful on its own for re-checking an existing
`gh-pages/` without rebuilding it.

CI relies on this: the workflow's `Build and validate deck outputs` step is just
`npm run build`, with no separate build-test step. That makes CI's build-test
coverage depend on one line inside `scripts/build.sh`, so `BUILD-20` in
`tests/build-pipeline.spec.js` asserts that the line is still there. It lives in
the Playwright suite because a guard inside `build_tests.sh` could not catch its
own suite no longer being called. If the invocation is ever removed on purpose,
restore an explicit build-test step in the workflow and update this document.

The TravelTimeViz pointer tests locate an exposed point on each SVG route,
then subtract the visual viewport's offsets before sending browser input.
Mobile scrolling can shift that viewport independently of DOM hit-test
coordinates; using the unadjusted point taps below the route. The tests still
use real mouse/touch input and assert selection, deselection, highlight and
the cumulative travel time.

The Pages build uses Ubuntu 24.04. The locked Playwright 1.57 installer
cannot provision Chromium on Ubuntu 26.04 after a browser cache miss.
Revisit the runner when upgrading Playwright. This only affects the build job.

## Festival Calendar

After copying decks, the build validates the Festival Calendar CSV, joins
the map coordinates and writes the published calendar JSON with Python 3.9+
and the standard library. It copies the locked Leaflet files and license from
`node_modules` to the deck. See [Festival Calendar](FESTIVAL_CALENDAR_TECHDOC.md)
for the source fields, monthly planner and tests.

## Skills catalog

Use a full Git checkout, including all recorded source commits. The Pages
workflow already sets `fetch-depth: 0`. The build needs Git 2.28+, Python
3.9+ and the normal Node.js dependencies. None of these steps needs a
model, an assistant account, a mirror checkout or publication credentials.

- `scripts/skills_index.mjs` maintains the contributor index in README.
  BUILD-15 checks every discoverable skill, including unreleased work.
- `scripts/toc_page.sh` supplies the shared page shell and a temporary
  Skills template. `scripts/build.sh` links the home page to
  `skills/index.html`, runs `scripts/skills_catalog.mjs` with that template
  and then adds the normal footer and robots metadata.
- `skills/releases.json` selects free releases for readers. An empty object
  produces “No skills released yet.” Omit an entry or leave its `current`
  absent or null to keep it out of the catalog. Preserve any existing
  history. Neither the release list nor source folders are copied into
  the output.
- Each entry uses a skill name as its key. Its `current` string selects a
  `major.minor.patch` key in `history`. Each version records exactly
  `siteprep` and `mirror` (full commit IDs), `url` (the mirror release ZIP),
  `bytes` (a positive integer) and `sha256` (64 lowercase hex digits).
  The build compares earlier records on the first-parent Git history.
  Changing an existing version or deleting it fails validation.
- The generator reads the selected `.claude/skills/<name>/` tree directly
  from Git. The release format expects `SKILL.md` frontmatter in this
  order, with no other fields. Put `name` and `description` on one line
  each, followed by `metadata` with a double-quoted `version` indented two
  spaces. The name and version must match the selection. Use local README
  links to files in the same folder, with the
  sample output as the first link into `examples/`. The guide renders as
  Markdown. The sample, license, changelog and other linked files display
  as text, even for HTML. Missing objects and broken links fail the build.
  Uncommitted edits cannot change a selected version.

### Plugin bundles

A plugin puts related skills in one ZIP. Each bundle is a folder in
`initiatives/skills-library/work/` with two files. `bundle.json` gives the
plugin's name, version, description and the exact version of each member.
`README.md` is the guide at the top of the ZIP.

`initiatives/skills-library/lib/plugin_bundle.py` copies the complete member
folders from `.claude/skills/` at `HEAD`, adds the root license and generates
`.claude-plugin/plugin.json`. Commit the files first, because working edits are
ignored. It refuses a member whose version, license or frontmatter does not
match, as well as links, hooks, unsafe paths, broken README links, home folder
paths and email addresses.

```bash
lib=initiatives/skills-library/lib
scratch="$(mktemp -d)"
digest="$(python3 -B "$lib/plugin_bundle.py" calendar-makers --build "$scratch/calendar-makers.zip")"
python3 -B "$lib/plugin_bundle.py" calendar-makers --archive "$scratch/calendar-makers.zip" --sha256 "$digest"
```

The second command compares every entry with the commit, then runs each
skill's own tests inside the plugin and in a separate copy. PDF tests are
skipped when `reportlab` is not installed, as on the build runner. Run the
command where it is installed before a release. The catalog lists single
skills only. Publishing a plugin there needs a new record type.

#### Gemini review packages

To rebuild the two Gemini downloads from the same validated commit, run
`python3 -B "$lib/plugin_bundle.py" calendar-makers --gemini-dir "$scratch/gemini"`
with the variables above. The destination must be new. The packager prints
the SHA-256 of each ZIP, verifies its contents and checks that README links
work without the plugin. Each ZIP contains one complete skill with `SKILL.md`
at its root. Keep the Claude ZIP separate.

For a review update, copy the two verified archives into
`initiatives/skills-library/work/gemini-planners/` and commit them together.
BUILD-25 checks each download against the committed member, including file
names, contents and permissions. These review copies do not change the
catalog or create a release.

### Release procedure

Use only free skills and zero-cost evaluations. Skip any check whose cost
cannot be confirmed. A development PR, ordinary build or sweep does not
release a skill.

1. On an explicit release request, review a source commit with a version,
   dated changelog, redistribution rights, guide and synthetic examples.
   Build its archive twice and verify the files, checksums and offline
   replay. Complete the unchanged ZIP tests in ChatGPT and then Claude
   at no cost. A renamed copy proves only the trial under that name.
2. Mirror setup and credentials require separate authorization. For a
   requested release copy only the reviewed folder to `knovak/skills`,
   tag `skill-<name>-v<version>` and attach `<name>-<version>.zip`.
   Fetch the mirror tree and download to verify their contents, size and
   SHA-256 against the tested package. The offline site build validates
   the record format and source, without contacting the mirror.
3. Only after that verification add the history entry and select it in a
   follow-up PR. Check the served guide and download. If interrupted, keep
   the previous selection until verification succeeds. Reuse only matching
   files on retry. For rollback restore just that folder in a new mirror
   commit and select its earlier record. Never overwrite a tag or download.

BUILD-25 checks the built catalog, synthetic selections and rollbacks,
unsafe archives, local trial verifier, interrupted updates and the plugin
bundle. The browser
tests in `tests/e2e/navigation.spec.js` serve temporary selections and ZIPs
through request interception on desktop and Pixel 5. They also exercise a
branch prefix. The synthetic repositories and downloads stay outside the
site. The [Skills Library test plan](initiatives/skills-library/test-plan.md)
has separate instructions for the offline bookmark example and client trials.

## Crawler directives

Every build copies `robots.txt` to the output and runs `scripts/robots.mjs`
after assembling the pages. It adds `<meta name="robots" content="noindex, nofollow">`
inside the head of every HTML page, including standalone demos, betas and
previews. The tag asks search engines that read the page to exclude it from
their index and skip its links.

`BUILD-23` checks the output file, every HTML page and both workflows that
regenerate the versions index. See [GitHub Pages deployment](GITHUB_PAGES_DEPLOYMENT.md#crawler-access)
for the separate host-level rule required to discourage fetching.

## What the build publishes beyond `decks/` and `demos/`

The build also generates these directories in `gh-pages/`:

- `skills/` - the [Skills catalog](#skills-catalog), generated only from recorded releases.

- `initiatives/` - the Initiative TOC, one overview page per initiative, and a
  rendered page per initiative document, all from `scripts/initiatives.mjs`.
- `preview/initiatives/<slug>/` - the source of each demo-kind deployment,
  copied into that initiative's **test** environment. The list
  comes from `initiatives.mjs previews`, so the path is defined in one place;
  the build fails if a deployment's entry page is missing from the copy.
  `INITIATIVES_TECHDOC.md` has the reasoning, and `BUILD-21` checks it.

- `demos/<destination>/beta/` - the beta of a demo deployment that declares
  one, built by running the deployment's `beta.build` script with that
  directory as its argument. The list comes from `initiatives.mjs channels`.
  A script that exits non-zero, or builds no entry page, fails the build.
  `INITIATIVES_TECHDOC.md` has the reasoning, and `BUILD-22` checks it.

Standalone demos, betas and previews skip footer injection and `BUILD-17`'s
version-root check. The release and beta entry pages of a demo with a beta
also get a channel stamp showing "Released" or "Beta" and the change date.

`BUILD-13`, `BUILD-21` and `BUILD-22` compare copied files with their sources
byte for byte after removing the robots tag from HTML and the channel stamp
from labeled releases. Non-HTML files are compared directly.

## Codex on macOS

Starting a browser from a Codex shell on macOS can trigger a crash report
before the page loads. A headless launch can also fail. Avoid launch probes,
alternate browsers, and scripts that start a browser directly.

Run `npm ci`, `npm run build` and browser-free checks locally. The GitHub
Actions build runs the site Playwright suite on Ubuntu after a branch push.
For research and visual checks, use the managed browser tool. To inspect a
local build, serve just the output directory on loopback with
`python3 -m http.server 8000 --bind 127.0.0.1 --directory gh-pages` and open
the page at `http://127.0.0.1:8000/`. Capture the changed pages there and
stop the server after inspection. CI does not automatically capture every
changed page or run every initiative test.

If a test cannot run, verify as much of the behavior as possible another
way. For example, test file parsing with a fixture, then check the file
picker in a managed browser. Report the alternatives used and identify any
remaining gaps, such as a download that was never saved to disk. Distinguish
pending CI results from completed checks.

The root and initiative Playwright configurations call
`scripts/check_browser_launch.cjs` before starting workers. The screenshot
command checks before invoking the CLI. A blocked command exits nonzero.
Use `npm test -- --list` at the root to list tests without starting a browser.
Ordinary Mac terminals and Linux runners keep their existing behavior.

Standalone test scripts bypass Playwright configuration. Import
`scripts/guard_browser_script.cjs` first using a relative path from the
script, or call `checkBrowserLaunch()` before any setup. Keep these
test helpers in the checkout when running the scripts. The tide comparison
checks when it loads Playwright so it can still compare existing data.
The Atlas Python tests use `initiatives/migration-atlas/lib/browser_guard.py`
before importing Playwright.

BUILD-24 simulates the platform and shell conditions and checks source files
for missing guards. It never launches a browser. The checks cover repository
entry points only. A one-off Node or Python command, a browser version probe
or a direct Playwright CLI invocation can still bypass them. In Codex on
macOS, use the managed browser or a separate test runner for these tasks.

## Photo markers checks

`.github/workflows/photo-markers.yml` runs on pushes that change the export
pipeline, committed preview in `initiatives/photo-markers/work/site/`, workflow,
launch guard or root dependency lock. Each job compares the freshly built
standalone package with the preview before testing. A missing, different or
extra file fails the comparison. Archived evidence alone does not trigger it.
Run it on demand from Actions after it reaches main.
It has read-only repository access and publishes no site.

Four Ubuntu jobs test the export core, editor, CSV batches and delivery
with Playwright. A hosted Mac runs the actual Safari application. Each job
builds from the pipeline lock, starts with an empty evidence directory and
retains its results for 14 days. The [delivery guide](initiatives/photo-markers/DELIVERY_TECHDOC.md)
explains which results demonstrate a saved file and how to repeat the
Safari check with a managed browser on a local Mac.

## Browser provisioning

Playwright's browsers are not part of `npm ci`; they are downloaded separately
and cached. Install Chromium once per machine or image:

```sh
npm run setup:browsers
```

Only do this when the environment has not already provisioned a browser - many
execution images ship Chromium preinstalled, and reinstalling costs minutes for
no benefit.

There are two scripts because there are two audiences:

- `setup:browsers` (`playwright install chromium`) downloads the browser into
  Playwright's own cache. It needs no special privileges and works on any
  supported platform.
- `setup:browsers:ci` (`playwright install --with-deps chromium`) additionally
  installs Chromium's shared-library dependencies through the platform package
  manager. That requires root and only supports certain Linux distributions, so
  it is meant for the GitHub Actions runner, not a laptop.

The workflow runs `setup:browsers:ci`, and only on a cache miss - the
`Install Playwright Browsers` step is skipped whenever the
`~/.cache/ms-playwright` cache restores. A green CI run is therefore *not*
evidence that this step works; changes to it need the cache key bumped, or a
local `--with-deps` run, to be exercised.

`npm ci` installs the `@playwright/test` version resolved in
`package-lock.json` (currently 1.57.0), not the newest release satisfying the
`^1.41.0` range in `package.json`. The `playwright` CLI these scripts invoke is
the project-local one from that install, so the browser, the test runner, and
the screenshot tool are always the same version. Plain `npm install` may move
within the range and update the lockfile; use `npm ci` when reproducibility
matters.

## Screenshots

Screenshots are for visual verification of a page that actually changed. Take
one **after** the final `npm run build`, so the image shows the built output
rather than a stale one.

```sh
npm run screenshot -- \
  --device="Desktop Chrome" \
  --full-page \
  "file://$PWD/gh-pages/demos/RMD%20calculator/instructions.html" \
  screenshots/rmd-instructions.png
```

Replace the input URL and output filename as appropriate. Notes on that command:

- Everything after `--` is passed through to the Playwright CLI by npm.
- The URL is built from `$PWD` rather than a fixed workspace path, so the
  command is portable across machines and checkouts.
- Spaces in the path must be percent-encoded (`RMD%20calculator`); a `file://`
  URL is a URL, not a shell path.
- `screenshots/` is git-ignored and is the place for these images. Writing to
  `/tmp` also works, but the file will not survive an environment recycle -
  which matters when the path is going to be quoted in a summary someone reads
  later.

The build output is static, so `file://` is enough for most pages. A page whose
behavior depends on an origin - service worker registration, `fetch` of a
sibling file - needs a server instead:

```sh
cd gh-pages && python3 -m http.server 8000
```

and then screenshot `http://localhost:8000/...`. That is the same server the
Playwright suite uses, configured in `playwright.config.js`.

`npm run screenshot` can fail with "Executable doesn't exist at
.../chromium_headless_shell-NNNN/...". The machine has a Chromium build that
differs from the one the project's Playwright expects, because the image
installed its own browser for a different Playwright version. Where local
browser launches and downloads are supported, install the matching build
with `npm run setup:browsers`. For [Codex on macOS](#codex-on-macos), use the
managed browser instead.
