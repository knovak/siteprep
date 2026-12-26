# Site generator experiment

This repository holds experimental deck content and a simple static build pipeline for publishing to GitHub Pages.

## Decks

- **india1** – Dubai transit tips plus overviews for Bengaluru, Udaipur, Jodhpur, Jaipur, Delhi, Kochi, and the Art of Living Ashram.
- **india2** – Kerala-focused deck with Kumarakom excursions and nearby day trips.

- **aus2503** – Guerilla Bay hiking, WOMADelaide 2026, and Brisbane cultural highlights.
- **poland** – Current Warsaw planning notes with weather expectations, contact details, and milk bar recommendations.
- **mexico** – Mexico City and San Miguel de Allende overviews with population, history, and early-July climate notes.
- **australia-october-2026** – Minjerribah (North Stradbroke Island) planning for October 26–31, 2026.
- **british-columbia** – Option deck for Vancouver, October 1–15, 2026, with VIFF film and music planning.
- **eclipse-2027** – Future deck with Luxor eclipse planning and available land and boat packages for August 2, 2027.
- **rockies** – Current December 2026 planning for Boulder, Aspen, Carbondale, and Snowmass.
- **rockies-2026** – Past deck for Westcliffe, Santa Fe, and Taos in September 2026.
- **eclipse-2028** – Future deck for the July 22, 2028 eclipse across Australia and New Zealand, with local timings and path maps.
- **ecuador** – Future planning for Ecuador, beginning with boat-based exploration of the Galápagos Islands.
- **peru** – June 2027 planning for Lima, Cuzco, Machu Picchu and Puno on Lake Titicaca.
- **chile** – Option deck for Santiago, May 15–21, 2027. Its deck assets use the standard blue stylesheet and the same service-worker, SiteNav and CollapsibleTopics loader as Peru. Both decks use StandardMap for location maps and EventDateFilter on their dated city pages.
- **festival-calendar** – Option deck with a world map of arts festivals, a sortable calendar and CSV downloads. Filter by month, location, art form and date status.
- **tip-sheets** – Option deck of travel ideas kept by region rather than by trip: places to go, food, tips and recurring events, each item numbered and credited to its source.


The US West, Rockies 2026, and Eclipse 2028 decks use the existing deck asset
bootstrap copied from Rockies: service-worker registration, shared SiteNav, and
CollapsibleTopics. Their maps use shared StandardMap. Eclipse 2028 adds inline
Leaflet overlays from NASA/GSFC Fred Espenak
[path coordinates](https://eclipse.gsfc.nasa.gov/SEpath/SEpath2001/SE2028Jul22Tpath.html),
retrieved October 10, 2026: northern limit, southern limit, and centerline samples
at two-minute intervals plus endpoints. The polygon joins the northern sequence
to the reversed southern sequence; longitudes are unwrapped eastward through
180 degrees. This is a planning display, not a precise boundary or terrain model.

## Initiatives

`initiatives/` is a third top-level content area alongside `decks/` and `demos/`. An
**initiative** is a durable unit of intent - the wish behind a piece of work, the
documents that elaborate it (objectives, spec, plan, test plan), the capability it
develops, and pointers to whatever it produced. Unlike a project it does not end; it
goes dormant and can be revisited to produce a later version using the tooling it built
the first time.

An initiative can produce a deck, a demo, code that runs somewhere else entirely, or
nothing published at all - an initiative whose only output is a reusable script or
skill is still an initiative.

Each initiative moves through a lifecycle - `wish` → `shaped` → `specified` → `planned`
→ `building` → `refining` → `dormant` - and carries a todo list of what is actionable
and what is blocked.

A scheduled **sweep** reads the initiatives, reports what needs a decision, answers
review comments on its own pull requests, proposes answers to open questions, and works
the todo lists - opening a pull request for everything and merging nothing. What it is
allowed to do is set by `phases` in `initiatives/sweep.json`.

An initiative with something to publish declares it in `deployments[]`, and every
deployment has **two environments**. The test environment is disposable: `deploy-test`
overwrites it whenever someone wants to look at the work, as often as a session needs.
The production environment moves only when a person asks for a release, and
`release-initiative` is the only thing that writes it - from committed files, recording
the commit, the version, and an entry in the initiative's `releases.md`. A deployment is
either a ChatGPT Site or a demo under `demos/`, and the kind decides which engine
(`deploy-to-chatgpt-sites` or `deploy-demo`) does the work.

See `INITIATIVES_VISION.md` for the full design, `INITIATIVES_TECHDOC.md` for what the
build actually does - including the deployment schema, the release gate, and the release
history - `initiatives/sweep-setup.md` for how the sweep is scheduled and switched on,
and the Initiatives section of `AGENTS.md` for the working conventions.

### Deck asset convention

Each deck owns an independent `assets/styles.css` and `assets/scripts.js`, seeded from a starting template, that a deck is free to customize or diverge from for its own formatting, rendering, and navigation experiments - decks are not required to stay in sync with each other. Common widgets that are easy to get wrong when reimplemented by hand - standard maps, photo galleries, distance visualizations - live in `shared/` as opt-in libraries instead; see `shared/README.md`.

### Deck Configuration

Each deck can optionally include a `deck.json` file to customize its appearance on the homepage. The `group` field accepts `Current`, `Future`, `Option`, or `Past`; homepage groups appear in that order.

#### deck.json Format

Create a `deck.json` file in your deck's root directory (e.g., `/decks/india1/deck.json`):

```json
{
  "title": "India Travel Guide 2024",
  "sort_order": "01",
  "description": "Dubai transit tips plus overviews for Indian cities."
}
```

**Fields:**
- `title` (optional): Display name for the deck on the homepage. Defaults to the folder name if not specified.
- `sort_order` (optional): String used to sort decks on the homepage (lexicographic sort). Defaults to the folder name if not specified.
- `description` (optional): Description shown on the homepage card. Defaults to the folder name if not specified.

**Sorting behavior:**
- Decks are sorted lexicographically by `sort_order`
- Use numeric prefixes for simple ordering: `"01"`, `"02"`, `"03"`
- Or use descriptive strings: `"main"`, `"secondary"`, `"archive"`
- Without `deck.json`, decks default to alphabetical order by folder name

## Skills

The [Skills catalog](https://knovak.github.io/siteprep/skills/index.html)
shows free skills released for readers. Each release includes a guide,
sample output, change history, license and ZIP. The contributor index
below also includes unreleased workflows.

A skill is a reusable workflow, invoked by name while working anywhere in this
repository. Every skill lives in one immediate subdirectory of `.claude/skills/`,
which is where both Claude Code and Codex discover them. See `AGENTS.md` for the
conventions they follow.

<!-- BEGIN GENERATED SKILLS INDEX -->
<!-- Generated by scripts/skills_index.mjs. Do not edit by hand. -->

- [`answer-decision`](.claude/skills/answer-decision/SKILL.md) — Answer a question an initiative is blocked on, recording it in decisions.md and unblocking the item.
- [`compare-tide-sources`](.claude/skills/compare-tide-sources/SKILL.md) — Run an end-to-end check of both Tide Here editions against official hydrographic services.
- [`deploy-demo`](.claude/skills/deploy-demo/SKILL.md) — Copy a complete folder from elsewhere in the SitePrep repository into one immediate subdirectory of demos/, replacing an existing demo atomically when necessary, and register its title, description, root HTML file, and optional local or web links for the generated Demo TOC.
- [`deploy-test`](.claude/skills/deploy-test/SKILL.md) — Refresh an initiative's test deployment from the source directory recorded in its initiative.json, then report both the test and the production URL.
- [`deploy-to-chatgpt-sites`](.claude/skills/deploy-to-chatgpt-sites/SKILL.md) — Deploy an already-built static website directory containing index.html and optional CSS, JavaScript, images, or data files to ChatGPT Sites.
- [`generate-guide`](.claude/skills/generate-guide/SKILL.md) — Generate and verify the repository guide description, slide deck, and lifecycle simulator.
- [`harvest-newsletter-stories`](.claude/skills/harvest-newsletter-stories/SKILL.md) — Harvest newsletter stories from configured Gmail sources over a bounded date range into the existing Newsletter Story Harvester store, preserving identities and judgments.
- [`merge-prs`](.claude/skills/merge-prs/SKILL.md) — Merge one or more pull requests after checking CI, mergeability, and review threads.
- [`new-initiative`](.claude/skills/new-initiative/SKILL.md) — Create a new initiative under initiatives/ - a durable unit of intent with a wish, a lifecycle stage, and a todo list.
- [`release-initiative`](.claude/skills/release-initiative/SKILL.md) — Release an initiative's committed source to its production deployment - a ChatGPT Site or a demo under demos/ - and report both the test and the production URL.
- [`research-package-options`](.claude/skills/research-package-options/SKILL.md) — Research and maintain travel package options with a comparison table, provider and accommodation reviews, exact dates and costs, party-specific availability checks, rejected options, and research notes.
- [`respond-to-review`](.claude/skills/respond-to-review/SKILL.md) — Answer review comments on a pull request - revising the branch, replying, or escalating a decision.
- [`tag-bookmarks`](.claude/skills/tag-bookmarks/SKILL.md) — Read a Bookmark Sorter export and write an importable file that adds vocabulary tags to those bookmarks, judging each item from its title, URL, note, and existing tags.
- [`tag-newsletter-stories`](.claude/skills/tag-newsletter-stories/SKILL.md) — Add theme tags, event clusters, and cluster paraphrases to a Newsletter Story Harvester JSON store.
- [`update-deck-events`](.claude/skills/update-deck-events/SKILL.md) — Refresh the Events topic of every current or future deck page that has a date range, by searching for festivals, fairs, religious celebrations, concerts, and theater happening in that place during that window and reconciling them against the events already on the page and on its reject page.
- [`update-festival-calendar`](.claude/skills/update-festival-calendar/SKILL.md) — Refresh the Festival Calendar Option deck with worldwide arts festivals for the current month and the next 12 months.
- [`weeks-planner`](.claude/skills/weeks-planner/SKILL.md) — Produce a traditional 7-days-wide calendar where each event is a horizontal colored bar across the days it spans, its description inside the bar.
- [`write-brief`](.claude/skills/write-brief/SKILL.md) — Write or refresh an initiative's brief - the short "where this stands" summary shown at the top of its overview page, covering what is done, what others owe, what work remains, and what is deferred.
- [`years-planner`](.claude/skills/years-planner/SKILL.md) — Produce a vertical week-by-week planner spanning up to one year — the "years-planner" (sibling of `weeks-planner`).

<!-- END GENERATED SKILLS INDEX -->

## Build and preview

```bash
npm ci
npm run build
```

The build assembles the static site into the `/gh-pages` directory for local preview or GitHub Pages deployment, and validates the output before reporting success. `npm run build` runs `scripts/build.sh`, which can also be invoked directly. See BUILD_TECHDOC.md for the full build, browser setup, and screenshot workflow.

## GitHub Pages URL

After pushing to `main`, GitHub Actions builds and publishes the site. View it at:

```
https://<your-github-username>.github.io/siteprep/
```

Open the India1 deck directly at:

```
https://<your-github-username>.github.io/siteprep/decks/india1/
```
