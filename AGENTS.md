# AGENTS Instructions

## Techdoc map

Technical documentation ("techdoc") is the markdown in the root folder and under
`shared/`. When a rule below says "see techdoc", this is where to look:

| File | Covers |
|---|---|
| `BUILD_TECHDOC.md` | The build, its tests, and the screenshot tooling |
| `DECK_ITEMS_TECHDOC.md` | Item numbers, promotion, and reject pages |
| `DEMOS_TECHDOC.md` | Demo source layout, the demos index, and validation |
| `INITIATIVES_TECHDOC.md` | Initiative schema, validation, and subcommands |
| `INITIATIVES_VISION.md` | The full initiatives design |
| `LEAFLET_IMPLEMENTATION_GUIDE.md` | Building a map by hand, when not using `StandardMap` |
| `GITHUB_PAGES_DEPLOYMENT.md` | How the site is published |
| `shared/README.md` | Index of the shared libraries, each with its own `.md` |

When you add or change executable code the repo as a whole depends on - anything
under `scripts/`, `shared/`, or `.github/workflows/` - update the techdoc, either
by adding a markdown file or expanding an existing one. Three things are
documented elsewhere and need no techdoc: code inside an initiative (`lib/`,
`work/`), which its own `spec.md` and `plan.md` cover; a skill's code, which its
`SKILL.md` or `README.md` covers; and changes only to HTML files.

## Pull requests
Create pull requests as ready for review by default. Create a draft pull request
only when the user explicitly asks for a draft.

For work the user requests in this repository, creating a PR includes standing
authorization to commit the task-scoped changes, push the working branch to
`https://github.com/knovak/siteprep.git`, and create or update the PR in
`knovak/siteprep`. Do not ask the user to approve these steps again. In particular,
**every deck-events refresh that changes repository files must finish with a
ready-for-review PR**; a local commit alone is not completion. A no-change run
reports no changes without creating an empty PR. This authorizes publishing the
requested changes to that repository, including on scheduled runs. It does not
authorize merging or production deployment. Managed security controls still
apply; report any enforced block instead of bypassing it.

When the user uses **DUM** (all caps) as an instruction, it means: deploy to
production, update the PR to record the deployment, and merge the PR if the
GitHub Actions required for merging succeed. DUM authorizes all three steps,
in that order.

### Check-in after opening a pull request

A scheduled check-in costs money every time it fires, whether or not anything
changed, and it fires while nobody is at the machine. Most pull requests need
none, no pull request gets more than one, and nothing recurs.

**Schedule no check-in** when any of these is true:

- The session receives the pull request's events, as Claude Code does after
  `subscribe_pr_activity`. CI results and reviews already wake it.
- It is a `sweep/*` pull request. The run that opened it handles its CI, and
  the next sweep run looks at it again.
- CI on the current head has passed and there is nothing left to act on.
- The pull request has already had a check-in. A later push does not add one.
  Count check-ins that have already fired, which some task lists hide by
  default.

**Otherwise schedule one**, about 30 minutes out, with the pull request URL in
the task. In ChatGPT or Codex, use the built-in **Automations** scheduler. Do
not call `codex_app.automation_update` for it, because it can prompt for
approval on every call. Other agents use their own one-time scheduler. If
scheduling is unavailable, report the missing check-in.

When it fires, look at the pull request once - CI on the current head, merge
state, open review threads - and act on whatever it turns up. Then stop:
schedule nothing further unless the user asks. If the check-in pushed a fix,
say that CI on the fix has not been checked.

Keep notifications down as well:

- If the pull request merges or closes first, delete the pending check-in.
- A check-in that finds nothing to do replies in one line. It posts no comment
  on the pull request and sends no push notification or email.

These limits are on scheduled check-ins, not on the work:

- Events that arrive on their own - CI results, review comments, merge-conflict
  and base-branch notices - are still handled when they arrive. They wake the
  session only when something actually happened, so they are not what costs
  money while the user is away.
- A check-in or event that finds a red or conflicted pull request still gets a
  fix pushed, or one comment saying what is blocking, before the turn ends.
- Do not poll with `sleep`, a timed loop, repeated status calls, or `/loop`
  unless the user asks for it in so many words. A check-in is one look, and
  then the turn ends.

## Writing style

Use direct, literal language. Remove or minimize mannered prose that substitutes
metaphor or flourish for a plain statement. These rules apply to markdown in this
repo, including this file. In particular, do not overuse:

- `honestly` when describing an action, or `honest` when describing an object
- `gate` as a verb, or `ungated`
- `trade-off`
- `a dial worth turning`
- `what makes it work`
- phrases such as `the rail ... can't drift` when a literal statement such as
  `differences can't arise` is available
- `it matters more than it looks`
- `earns its keep`
- `what to leave behind`
- the construction `not X, but Y`

## Minimize merge conflicts
When adding content, do not modify README.md unless a new deck is added, or a new
top-level content area such as `initiatives/` is introduced.

## Build and visual verification workflow

`BUILD_TECHDOC.md` is the reference for the commands below. The rules here are the
ones to follow while working; go there for what each command does and why.

- Install dependencies with `npm ci`, and use the npm scripts or the binaries
  from that installation. Do not download ad hoc package versions with commands
  such as `npx --yes package@version`.
- Run `npm run build` once, after the final source change. It runs
  `scripts/build_tests.sh` itself, so do not invoke that script or
  `npm run test:build` separately afterwards.
- **In Codex on macOS, never start a browser from the shell**, even headless
  or as a probe. This applies to scheduled updates and separate checkouts.
  This includes Playwright tests and screenshots, one-off research scripts,
  initiative tools, and retries with Chrome, Firefox, Chromium or WebKit.
  Avoid browser version probes and direct launches from a bundled runtime
  or a temporary script. When adding a browser test, include the startup
  check from the Codex on macOS section of `BUILD_TECHDOC.md`.
  Run the build and browser-free checks locally. Use GitHub Actions for the
  site Playwright suite. For research and visual checks use the managed
  browser tool, serving the built site on loopback if needed. Capture and
  show screenshots there when possible. If a test cannot run, use the
  closest available alternative. In the final reply, say what ran, which
  tests or screenshots were unavailable and what remains unverified. A
  queued CI job or a list of discovered tests is not a passing test.
  This rule takes precedence over local browser instructions below and in
  individual workflows.
- Elsewhere, use `npm run setup:browsers` only if Chromium is missing.
- When a visible web page changes, take a screenshot after the final build.
  Use `npm run screenshot` where local launches are supported. Save it under
  `screenshots/`, display the image in the conversation, and give its path in
  the final response. Skip the screenshot for changes only to configuration,
  documentation, or scripts.

## Content organization

You will often be asked by the user to add content. There are four top-level
content areas, each with its own vocabulary and its own section below:

- **`decks/`** - decks and sections, the main content. See Decks and sections.
- **`demos/`** - standalone examples. See Demos.
- **`initiatives/`** - work in progress and the documents describing it. See
  Initiatives.
- **`skills/`** - the release list for the reader catalog. See Skills.

Content is generally organized as a web page that contains a series of "topics".
Each topic has a title followed by a body. The body can combine any of the
following elements:
- a block of text or a bulleted list
- an embedded display, such as a Google Maps embed
- a map, generated by the Leaflet package (`shared/standard_map/standard_map.md`)
- a distance visualization (`shared/distance_viz/distance_visualizer.md`)
- a photo gallery (`shared/photo_gallery/photo_gallery.md`)

### HTML lists

Start every `<li>` on a new line in the HTML source so each item is easy to
review in a diff. When adding or editing a list, apply this to all its items,
including the first item and any nested items. This applies to every topic.
Keep `<ul>` and `<ol>` opening and closing tags on separate lines from the
items. Use source newlines only and preserve the rendered layout.

## Decks and sections

### New decks and sections
When adding a deck or section, it will usually refer to an area, such as a country, region, or city. Make sure the new page has:
- a Basic Info topic with:
  - the population of the area; if the area is a city, include both central city and metro area population
  - the altitude and a brief summary of the climate
  - a very brief history, including the founding date, with a link to the Wikipedia page for more information
  - one short item stating whether crime poses a danger in the location and, if so, how severe that danger is
  - if air or water quality poses an issue in the location, note it telling how severe the danger is, and what is commonly done to deal with it
  - for a city or town, check current local tipping practices and link the source in one short, unnumbered **Tipping** item. Say where tips are rare, customary or required. Give typical percentages or amounts in local currency, with units such as per bag or per person per day. Cover dining and relevant services such as taxis, hotels and guides. Explain any automatic service charge and whether an extra tip is expected.
- an Attractions topic with a few popular tourist attractions, including a modern art museum or national park if nearby; provide location info for each attraction
- if the area is a city, a Neighborhoods topic listing the neighborhoods that are walkable or important for visitors

When a deck or section is given a specific date range:
- add the following to the Basic Info topic:
  - the dates, including the day of the week
  - the expected weather for that time of year
  - any regular holidays for that area (national, regional, or religious) during those dates or during the previous or following one week
- add an Events topic with a few events such as major festivals, street fairs, free concerts, etc.; provide location info for each event

Every new deck or section should have a map with all the locations on the page included.

Before writing a new deck or section page, check the Tip Sheets deck (`decks/tip-sheets/`) for the same place: the page for its region and any subregion or destination page under it (for a Kyoto section, `sections/japan/` and anything below it). Import every tip sheet item that applies to the new page's location. For a dated trip, include recurring events within a week of the stay, extending that to 10 days on either side for festivals.
- Copy the item's text, links, address and hours, and keep its source exactly as written, such as `<span class="item-source">(from Bea, 3/2024)</span>`. Keep any *Possibly:* qualifier.
- Put it in the matching topic: places to go under Attractions, recurring events under Events, food under the page's restaurant topic if it has one, and tips under Basic Info or a Tips topic.
- Give it a new item number on the new page. The tip sheet keeps its own copy and its own number.
- Add its location to the new page's map.
- If the deck's `assets/styles.css` has no `.item-source` rule, copy the rule from `decks/tip-sheets/assets/styles.css`.
- Before copying hours, prices or dates, check that they are still current.
- In the reply, list the imported items by their numbers on the tip sheet and on the new page.

### Destination festivals

When creating a destination deck or section page, check
[`decks/festival-calendar/data/festivals.csv`](decks/festival-calendar/data/festivals.csv)
and add every applicable festival to **Events**. Check local spellings
(Cuzco/Cusco), the area and towns the page visits (Carthage and Hammamet
on the Tunis page). For an undated destination, include local listings
with their published dates or usual season.

For each dated stay, include a festival if **any festival day falls from
10 calendar days before arrival through 10 calendar days after departure**,
inclusive. For June 3–14, this includes May 24 and June 24. Use local dates
and check each stay separately. Apply this rule to festivals from all sources.
Keep the visit dates unchanged and flag events before or after the stay.

Run `python3 scripts/festival_calendar.py --trip Peru 2027-06-03 2027-06-14`
with the relevant country and dates. Review both groups for the destination.
Search local sources even if the calendar has no matching entries.
Check sources for actual performances, especially for split runs. If only
the usual season is known and it plausibly overlaps, label it as tentative
and say what remains unannounced. Never invent performance dates.
Follow [the Events workflow](.claude/skills/update-deck-events/SKILL.md)
for source links, deduplication, rejects, trip item numbers and venue markers.

### Item numbers
Attractions and events are numbered items: each one carries a three-digit number that the user quotes back when asking for a later edit ("promote 121, 980", "reject 475"). Give every attraction and every event a number as you add it. See `DECK_ITEMS_TECHDOC.md`.

- **Number every item you add** to an Attractions or Events topic, and to any other topic whose entries the user is likely to reorder or discard - excursions, restaurants, performances, day trips. Basic Info, Neighborhoods, and narrative topics are not numbered.
- **Three digits, 100-999, picked at random** rather than in sequence. A number identifies an item, it does not rank it.
- **Unique within the page, and never reused.** Check the page and its reject page before assigning, including numbers on items that have since been removed - a retired number stays retired.
- **A number belongs to its item for life.** It survives rewording, added detail, promotion, rejection, and restoration from the reject page. Never renumber items to tidy a list up. Tip sheets have one exception, for an item that moves to another page; see Tip sheets below.
- **Show it at the end of the item's bold label**, before the colon, wrapped in `<span class="item-id">`:

```html
<li><strong>Railyard Artisan Market, September 27 <span class="item-id">{361}</span>:</strong> A Sunday indoor market of juried local art and crafts. <strong>Address:</strong> ...</li>
```

`.item-id` is in every deck's `assets/styles.css` and renders the number in the muted palette color at normal weight. Do not hand-write a color or a `<span style>`; a deck that wants a different treatment changes its own stylesheet rule.

### Editing by number: promote and reject
The user edits a page by quoting item numbers. Both commands act on the page being edited. When the command names a topic ("promote events 121, 980") it acts only within that topic; when it does not, act on whichever topics hold those numbers.

**"promote 121, 980"** - those items become the first items of the list, in the order given: 121 first, 980 second, then everything else in its existing relative order. A promotion is an edit like any other and lasts until the user says otherwise, so nothing may quietly re-sort the list back into date order afterwards.

If a promoted number is on the reject page, restore that item to the page verbatim, keeping its number, and place it in the promoted position - asking for something to be promoted is asking for it back. Say so in the reply. If a number is on neither page, do not guess at the nearest item: report it as not found and leave the list alone.

**"reject 475, 592"** - those items leave the page and are kept on its reject page, a sibling file named for the page with a `-reject` suffix: `overview.html` becomes `overview-reject.html`, `thaipooyam-festival.html` becomes `thaipooyam-festival-reject.html`.

- Create the reject page if it does not exist by copying the edited page's shell - the same `<head>`, deck assets, and header card - with the heading "Rejected items" and a link back to the page it belongs to. Give it no map, no TOC entry, and no nav link: it is a holding page, not a destination.
- Move the item's markup unchanged, number included, under an `<h2>` naming the topic it came from, so it can be restored verbatim later.
- Remove the item from the edited page, and remove its marker from that page's map. Leave the address, hours, and links in the item text on the reject page so restoring it does not mean looking them all up again.
- Rejected items accumulate. Never delete one, never renumber one, and never re-add one to the page on your own initiative - the reject page is the record of what the user has already turned down, and `update-deck-events` reads it to avoid offering the same event twice.

### Tip sheets
The Tip Sheets deck (`decks/tip-sheets/`) keeps ideas for future travel, organized by region. Its pages have no dates. When an idea becomes a trip, the trip gets its own dated deck, which imports the matching tip sheet items as described under New decks and sections. `update-deck-events` skips the deck: it is an Option deck, and its pages have no date range.

**Layout**
- The deck index (`decks/tip-sheets/index.html`) has one card per region, such as US and Canada, Latin America and Asia, with Across regions last. Each card lists its region's pages. A map below the cards has one marker per page about a place, in one color per region. Regions exist only as these cards, so regrouping or renaming a region means editing the index and moving no files.
- Each subregion is a folder under `sections/` with a permanent slug, such as `sections/california/`, and its `overview.html` is the subregion's page. A destination with enough items gets its own page in that folder, such as `sections/california/bay-area.html`. A slug never changes when the title or region does.
- Each region has a general page named for the region, such as `sections/latin-america/overview.html`, for region-wide items and for places that have no page of their own yet.
- Across regions holds pages about no single place, such as `sections/travel-tools/overview.html`. They have no Basic Info, and a map only when their items have locations. Travel tools has a **People to look up** topic for notes about contacting someone that are not tied to one place.
- To start a page, copy an existing one, such as `sections/panama/overview.html`, and replace its content. Keep the header card's `← Tip Sheets` link and the `Tip sheet · <region>` meta line. Then add the page's card and map marker to the index, and add it to the "Nearby tip sheets" line of the pages next to it.

**Topics on a place page**, in this order, leaving out any that would be empty:
1. **Basic Info**, not numbered: what the page covers; nearby tip sheets; links to every trip deck page that covers the same area, near the top, linking the section pages themselves and not only the deck index; the population in one sentence; altitude and climate; a brief history with a Wikipedia link; safety; air and water. For a city or town, include the [tipping guidance](#new-decks-and-sections). Leave out the date-range parts of the usual Basic Info list.
2. **Places to go**: towns, parks, sights, day trips. A page with lodging items adds **Places to stay** after it.
3. **Food and drink**.
4. **Tips**: advice not tied to one location, such as booking lead times, routes, passes, apps, guides and drivers.
5. **Recurring events**, by their usual time of year ("usually late October"), with the next known dates if there are any.
6. **Map**: a `StandardMap` with every item that has a location. Marker colors: places `#2471a3`, places to stay `#a04000`, food `#b9770e`, recurring events `#7d3c98`, tips `#1e8449`. When a marker's position is an estimate, end its name with "(approximate)", which shows in the legend.

**Items**
- Number every item in every topic except Basic Info, following Item numbers above, with one exception: an item that moves to another tip sheet page gets a new number there. Its old number stays retired on the old page, and the old page's reject page records the move under a `Moved to other pages` heading. See `DECK_ITEMS_TECHDOC.md`.
- One location's details run together in one paragraph, in the order the trip decks use: summary, details, Address with its Google Maps link, Hours, Phone, other links, then the source. A list of several places, or a day-by-day itinerary, is a nested bulleted list inside the item.
- An item lives on one tip sheet page. Another page that should mention it links to it by page and number, such as "item 708 on Expeditions and cruises", and does not copy it.
- End each item with its source and the month and year it was noted, inside `<span class="item-source">`: `(from Bea, 3/2024)`, `(own notes, 2024)`, `(New York Times, 3/2025)`, `(coworkers, 10/2023)`. When a note is text copied from an article, a newsletter or someone else's message, credit that source rather than the user's notes: `(travel article, 2023)`, `(from a friend, 2024)`. When you looked up or wrote some of the details, add `AI` and the month you checked them: `(own notes, 2023; AI, 12/2026)`. A note that is itself an AI answer gets the same checking as any other note. An undated note is `(own notes, 2024)`, unless something in the note or its section gives the year, such as a dated link or a heading like "Workflowy from 2022". In the user's notes, a date alone on a line dates every note below it up to the next date; a date in front of one note dates only that note.
- Keep a detail you could not confirm against a current source, after an italic `<em>Possibly:</em>` prefix. Keep a link that no longer loads, and say so in the item, such as "(page gone, 12/2026)".
- School holiday dates look forward at least 12 months from the day the page is edited: list every holiday from the current one through the first that ends 12 months or more ahead, each with its year. Each revision of the page drops the holidays that have ended and adds the ones newly in range, from the official school calendar where one is published. Do not copy a note's past dates; the note only says that the holidays matter there.
- When a note mentions a business or public service, such as a dentist, a travel agent, a guide or a driver, find its website and link it, and give its name, phone number in international form, and other reference details such as a business email address, checked against the business's own site or listing. A guide's or driver's own name is fine when the phone number and link are their business's. A personal email address is not.
- When about 30 items on a page are about one area within it, propose a page for that area in your reply. Do not split a page without asking, because the items that move get new numbers.

**The site is public.** The repository and the published site can be read by anyone, and anything committed stays in git history after it is deleted. Tip sheets are usually built from the user's private notes, so check every note before it goes on a page:
- Never publish access codes, Wi-Fi passwords, account, booking or ticket numbers, loyalty balances, card details, home addresses (also as a map marker), private people's phone numbers or email addresses, notes about the user's properties, finances or health, or personal schedules and visiting plans.
- Restate a distance or driving time measured from the user's home from the nearest city or region ("from the Bay Area"), since a few of them together show where the user lives.
- Name a private person by first name, or first name and last initial ("Bea", "Barbara S"), and never next to private details such as where they live or how to reach them. With that, carry over notes that name a friend in a personal context or are about contacting someone: "Ask Barbara S, a friend in Inverness, for local advice." Such a note goes under Tips on the page for its place, or under People to look up on Travel tools when it has no place.
- Clean links before publishing them. Replace a tracking redirect with its destination, and drop `gclid`, `utm_*`, `fbclid` and similar parameters. Replace a search link that carries dates, guest counts or session IDs with the plain listing or site. Do not link to other people's private documents.
- Keep HomeExchange and Airbnb links from the notes, cleaned as above, but not the home's address, the host's phone number, door codes or Wi-Fi details. Tripadvisor links are fine, including links to reviews the user wrote.
- Summarize other people's writing in your own words, with credit, instead of copying it at length. Rewrite a contested or possibly offensive claim neutrally from a reliable source, or leave it out.
- Keep images that are generally available, such as a published map. Image links break, so copy the image into the deck when that is easy, with a credit line and a link to its source. Do not copy an image whose source says it may not be reused; link to it instead. Never publish screenshots of accounts or private documents.
- **Hold back a note when you are unsure it is fine to publish**, for example a plan with dates, a property, or a detail about someone's home or health. Leave it off the page. In the reply, quote the note in full, say what concerns you, and suggest a public version. Nothing from that note goes on a page until the user writes or approves the public text.

**Working from the user's notes.** Tip sheet items usually come from a notes document the user names, such as a Google Doc read through the Docs connector. Images embedded in a doc can be downloaded through the links the Docs API returns.
- Read all of the source the user points to, and take only the travel notes; a general notes document may be mostly about other things.
- Look up every place under Locations above before writing it up. When a current source contradicts the note, give the current fact and say what changed, such as "Lone Pine stopped koala holding on July 1, 2024". When current sources disagree, give both.
- Leave out a business that has closed for good, unless something at the same place keeps the item useful; then the item says what closed and what replaced it. Leave out a dated plan or a one-off event that has passed, and keep any recurring part of it, such as the festival or the trail. Leave out a note you cannot identify after searching; a best guess may go in after *Possibly:*.
- Work is finished when every note is on a page, held back, or left out. In the reply, list for each page the items added, by number; the details you could not confirm; the corrections to the notes; every held-back note, quoted in full; and every note left out, with the reason.

**Images** go in `decks/tip-sheets/assets/images/`, with the item number as the start of the file name (`218-big-sur-1.jpg`). Resize each to at most 1600 px on the long edge, remove EXIF, GPS and color-profile data, give it alt text, and add a credit line and source link when the image is not the user's. Place it inside its item as `<figure class="item-image"><img ...><figcaption>credit</figcaption></figure>`; the rule is in the deck's `assets/styles.css`.

### Refreshing events
`update-deck-events` (`.claude/skills/update-deck-events/SKILL.md`) refreshes the Events topic of every current or future deck page that has a date range: it applies the Destination festivals rule above, searches for other events during the stay, checks the calendar of every venue listed for that place in the skill's `venues.json`, then reconciles what it finds against the events already on the page and on its reject page. Use it rather than sweeping the decks by hand, and follow it as the pattern when refreshing a single page.

### Researching package options

Use [research-package-options](.claude/skills/research-package-options/SKILL.md)
when the user says **"research package options"** or asks to create or refresh
a travel package comparison. It generalizes the Eclipse 2027 process: broad
discovery, exact dates and full costs, provider and accommodation reviews,
separate general and requested-party availability checks, a Package options
page with a comparison table, rejected/research-holding records, and research
notes with a readable HTML page. Preserve IDs, user choices and dated evidence
so later updates can continue the same research.

### Page footer
Do not write a `<footer class="site-footer">` into a deck or section page. `scripts/build.sh` injects one into every published page, filled by the shared `SiteFooter` library (`shared/site_footer/site_footer.md`) with the version, deck, section, Google Drive, GitHub, and version-browser links. A hand-written copy renders as a second footer row and freezes at whatever the row said the day it was copied.

A page has exactly one footer. Put page navigation in the header, not in a second footer: the back-links are already in the injected row - `Version:` goes to the site index and `Deck` to the deck index - and in the header nav bar.

### Collapsible topics
Every topic on a deck or section page is collapsible: the shared `CollapsibleTopics` library (`shared/collapsible_topics/collapsible_topics.md`) turns each topic heading into a collapse/expand toggle, and it is loaded for every page by each deck's `assets/scripts.js`. Ordinary topic markup - a heading followed by its content - is all that is needed; do not add per-page tags or wrapper divs for this.

Two things follow when adding content:
- Keep topic content inside the page's `.card-content` (or a `.map-section` for a standalone map). A topic left outside the container gets no toggle.
- Topics start expanded. If a request asks for a topic to start collapsed, add `data-collapsed="true"` to its heading; use `window.collapsibleTopicsOptions = { defaultCollapsed: true }` when a whole page should start collapsed.

A map inside a topic that starts collapsed must be rendered lazily, when its container first becomes visible - see `decks/poland/sections/warsaw/overview.html`.

### Highlights
Content may be requested to be "highlighted" or "placed in a highlight". Use the `.highlight` class from the deck's `assets/styles.css` to make a highlight box.

### URLs
Content may be supplied as text with URLs. Always include every URL in the resulting content, generally as a link from some text in the content.

### Merged list items
A content request may ask for items to be merged in a list. Always examine the combined list and combine the information from duplicate entries into a single entry.

### Locations
Requested content may request a location to be provided. For a location, look it up online. In the content, always supply the name of the location, a brief summary of it if available, a street address, and a link to a Google Map of the location. If the location is in a country that uses a non-Roman script like Kanji or Tamil, provide the street address in both English and the non-Roman script. If the location has operating hours (like a store or restaurant), provide the hours in a concise format like "M-F 10-5, Sa 12-4".

### Photo galleries
A photo gallery may be requested with a list of URLs, each of which has an image file, or with a file prefix. A prefix indicates that you should find the photos in the deck's `assets/images` folder and add any files in that folder where the file name begins with the prefix, and add the URLs for those files to the gallery. Use the shared `PhotoGallery` library (`shared/photo_gallery/photo_gallery.md`) to render it, rather than writing new gallery/lightbox JS. A deck may still implement its own gallery if it's deliberately experimenting with different gallery behavior.

### Distance visualizations
A distance visualization may be requested with a list of location pairs, each pair with a time, such as "Fort Kochi to Alleppey houseboat 1h50m". You should find the locations' latitude and longitude to supply to the distance visualizer (`shared/distance_viz/distance_visualizer.md`).

### Map generation
A request for making a "standard map" or simply a "map" should use the `StandardMap` library (`shared/standard_map/standard_map.md`), which implements the recommendations in `LEAFLET_IMPLEMENTATION_GUIDE.md`:
* creating two displays, one OpenStreetMap followed by OpenTopoMap
* use Custom Colored Markers
* provide a clickable legend at the bottom of each display

`LEAFLET_IMPLEMENTATION_GUIDE.md` remains the reference for this pattern and for building a custom map instead, when a deck is deliberately experimenting with different map behavior.

## Demos

When adding or updating content under `demos/`, use these names for demo elements:
- Demo collection: the full `demos/` directory and its generated demos index.
- Demo: one immediate subdirectory of `demos/`, published as its own standalone example.
- Demo page: a web page within a demo, usually `index.html`.
- Demo asset: any supporting file within a demo, such as JavaScript, CSS, data, or images.
- Demo prompt history: a top-level `prompts.txt` file inside a demo.
- Demo TOC: the generated list of demo links in `demos/index.html`.

`scripts/build.sh` creates `demos/index.html` in the published output from the immediate subdirectories of `demos/`. The Demo TOC should include one `.toc-link` entry for each demo directory. Each Demo TOC entry should include a short description and any links the user specifically asks to include for that demo. See `DEMOS_TECHDOC.md`.

Use `deploy-demo` when copying or replacing a complete folder from elsewhere in this repository as a demo. It records the Demo TOC title, description, root HTML file, and optional links in the destination's `demo.json`.

Do not call demo content a "deck" or "section" unless a user explicitly asks for a comparison with deck/section content.

## Initiatives

`initiatives/` is a third top-level content area alongside `decks/` and `demos/`. An initiative is a durable unit of intent: the wish behind a piece of work, the documents that elaborate it, the capability it develops, and pointers to whatever it produced. Unlike a project it does not end - it goes dormant and can be revisited to produce a later version using the tooling it built the first time.

`INITIATIVES_VISION.md` is the full design; `INITIATIVES_TECHDOC.md` has the schema, the validation rules, and the subcommands. This section is the working vocabulary. Do not create an initiative unless the user asks for one.

`scripts/initiatives.mjs` generates the Initiative TOC and overview pages, validates the data, produces the digest, and computes what each phase may do. A scheduled sweep runs the phases listed in `initiatives/sweep.json` and opens pull requests for its work; it merges only its own pull requests, and only those its `auto_merge` policy covers - never a proposal, and never outside the initiative it is working on. See `initiatives/sweep-prompt.md` and `initiatives/sweep-setup.md`.

Seven skills do this work, by hand or in the sweep: `new-initiative`, `respond-to-review`, `answer-decision` and `merge-prs` cover starting work, settling what it is blocked on, iterating under review, and finishing it; `deploy-test` and `release-initiative` publish what an initiative builds, under the rules in Deployments below; `write-brief` keeps its status summary current.

### Terminology

Use these names, mirroring the Demos vocabulary above:

- **Initiative collection**: the `initiatives/` directory and its generated index.
- **Initiative**: one immediate subdirectory of `initiatives/`.
- **Initiative index page**: an initiative's own `index.html` overview.
- **Initiative document**: a markdown file in an initiative - `wish.md`, `objectives.md`, `decisions.md`, `spec.md`, `plan.md`, `test-plan.md`, `overview.md`, `log.md`, `releases.md`.
- **Initiative brief**: `brief.md`, the short "where this stands" summary at the top of the overview page. Written by an agent from the initiative's own documents, never by hand.
- **Initiative capability**: a script or library an initiative develops, under its `lib/` or `prompts/`.
- **Initiative output**: a deck, demo, or external deployment an initiative produced.
- **Initiative deployment**: one publishing target declared in `deployments[]`, with a test environment and a production environment.
- **Deployment kind**: what a deployment publishes to - a ChatGPT Site, or a demo under `demos/`. The kind decides which environments exist and which engine deploys it.
- **Test environment**: the disposable copy any agent may overwrite. **Production environment**: the copy only a release writes.
- **Beta**: a second copy of a demo, with its own code in its own folder, that the build publishes beside the release at `demos/<destination>/beta/`. It is neither environment.

Do not call an initiative a "deck" or a "demo", and do not apply deck or section conventions to content under an initiative's `work/` directory until it graduates.

### Layout

```
initiatives/<initiative-name>/
  initiative.json    # required - stage, value, outputs, deployments, todo list
  wish.md            # required - the original goal, in the user's own words
  objectives.md      # what "done" would mean
  decisions.md       # questions that were open, and how they were settled
  spec.md            # what it is, including alternatives considered
  plan.md            # how it gets built, in phases
  test-plan.md       # how we know it works
  brief.md           # generated - where this stands, in four short sections
  overview.md        # optional long narrative
  log.md             # append-only record of what happened
  releases.md        # written by a production release, never by hand
  prompts/ notes/ work/ lib/
  skills/            # only for a skill deliberately scoped to this initiative
```

Only `initiative.json` and `wish.md` exist when an initiative is created. The overview page is generated by the build, never committed. **Every other document appears only when the lifecycle reaches it** - the absence of a document is the signal for the next step, so never create empty placeholder files or empty directories.

### Lifecycle

`wish` → `shaped` → `specified` → `planned` → `building` → `refining` → `dormant`, plus a terminal `archived`. The stage is declared in `initiative.json`.

| Stage | What exists | Next step |
|---|---|---|
| `wish` | `wish.md` | Draft `objectives.md` |
| `shaped` | + `objectives.md` | Draft `spec.md`, including alternatives considered |
| `specified` | + `spec.md` | Draft `plan.md` and `test-plan.md` |
| `planned` | + `plan.md`, `test-plan.md` | Critique the plan, then build the first increment in `work/` |
| `building` | `work/` has content, + `brief.md` | Next plan step, or graduate the output |
| `refining` | output has graduated, + `brief.md` | Work the todo list |
| `dormant` | nothing actionable, by choice | Nothing - this is a resting state |

Stages may regress; `archived` may not.

**Stable** is a display group on the Initiative TOC. Only at the user's
request, add `"display_group": "stable"` to a dormant initiative's
`initiative.json` when its production release is ready for users. Keep
`"stage": "dormant"`. Remove the display group when work resumes or the
initiative is archived. In any group, optional `display_order` numbers
sort lowest first. Unnumbered entries follow, most recently updated first,
using the latest Git commit in each initiative's folder. Entries without
history come last. Equal numbers or timestamps keep folder-name order.

`brief.md` appears from `building` on, once there is a body of work nobody
should have to read to find out where it stands. The sweep's `brief` phase
writes it, so a missing one is a warning addressed to the sweep rather than a
chore for the user.

**The stage gates only part of the record.** `wish.md` is required at every
stage, and `decisions.md`, `log.md`, `releases.md` and `notes.md` are tied to
nothing: they appear when there is a question to settle, something to record, a
release to note, or a maybe worth keeping. Only the stage-gated documents above
produce a "missing at this stage" warning; the rest are checked by their own
rules or not at all.

### Rules that matter when editing an initiative

- **`wish.md` is the user's words, not yours.** It can be edited freely while the initiative is still in the pull request that creates it - tidying a rough first draft there is expected. Once that PR has merged the wish is the record: never rewrite it to be clearer, and when it genuinely changes, put the new dated version at the top and keep the previous text below it, visible.
- **Every non-dormant initiative needs at least one actionable todo item.** An initiative with nothing actionable and no `dormant` stage is a defect.
- **An answered question goes in `decisions.md`**, dated and appended, with the reasoning and what is still open. A decision recorded only in a commit message or a chat gets re-argued months later, which is the drift initiatives exist to prevent. Use the `answer-decision` skill rather than editing by hand.
- **A blocked todo item must say what blocks it**, using a namespaced prefix: `todo:`, `initiative:`, `review:`, `schedule:`, `human:`, `permission:`, `cost:`, `legal:`, `data:`, `external:`, `upstream:`. The prefix decides what may happen next, so pick it honestly: `human:` is a judgement call the sweep may propose an answer to, while `data:` is a fact only the user has and `permission:`, `cost:` and `legal:` need their authority - none of those may ever be proposed.
- **There is no `updated` field.** Last activity comes from git.
- **The brief is agent-owned, and is the mirror image of the wish.** `wish.md` is the user's words and may never be rewritten; `brief.md` is rewritten in full whenever the initiative moves, so a hand-edit there is discarded by the next refresh without a word. A correction goes to the document the brief summarised - `spec.md`, `plan.md`, `decisions.md` - and reaches the brief when it is next written. Use the `write-brief` skill rather than editing it by hand, and never hand-write its `generated_at`, `commit` or `digest` stamp.
- **A brief never states what the initiative needs from you.** That row is computed from the blocked todo items and rendered above the brief on the page. A summary that paraphrased a blocker could soften or misstate what is owed, which is the one thing on the page that has to be exact.
- **A published output may never reference code under `initiatives/`.** Anything under an initiative is mutable and private to it, so a deck or demo that loaded it would change without any PR appearing to touch it. Either graduate the library to `shared/`, or vendor a copy into the output and record the source path and commit.

### Work in progress and graduation

Output under development lives in the initiative's `work/`. It is not published and is not subject to deck or demo conventions while it is there. When it is good enough it **graduates** - moves to `decks/<name>/` or `demos/<name>/` and follows the normal conventions from then on, with the initiative keeping a pointer in `outputs[]` rather than a copy.

Most capability does not graduate with it. `lib/` and `prompts/` stay in the initiative, so revisiting it later is cheap. A library that becomes useful to other initiatives or decks graduates a second time, into `shared/`. Skills are the exception - they belong in `.claude/skills/` from the start, under the rules in the Skills section.

### Deployments

An initiative that has something to publish declares it in `deployments[]` in
`initiative.json`. Most initiatives never do, and one may develop for months
before it does, so the block is absent by default and added when there is
something to show.

**Every deployment has two environments.** `test` is the disposable copy, and
`prod` is the released one:

- **`deploy-test` writes `test`, and any agent may run it** whenever the user
  wants to look at the work - "deploy the test site", "let me see it" - as often
  as a session needs. It is not a milestone and it records no history. The
  initiatives sweep also runs it unattended, in its `deploy` phase, for work it
  has just pushed.
- **`release-initiative` writes `prod`, and only a person asks for it**, in their
  own words. A todo item, a schedule, a sweep, or a document saying a release is
  due is a reason to *tell the user*, never a reason to release. When you are
  unsure which was asked for, ask, and default to the test deployment.

Both skills read the plan first - `node scripts/initiatives.mjs deployments
<slug> plan --env test|prod` - and deploy with the engine the plan names.
`deploy-to-chatgpt-sites` and `deploy-demo` are those engines: each writes
exactly the target it is handed and has no opinion about environments. Do not
call an engine directly to reach production; copying a folder into `demos/` *is*
a production release.

Rules that hold whatever the kind:

- **A release comes from committed files.** `plan --env prod` exits non-zero when
  the source directory has uncommitted changes or was never committed. Report the
  blockers and stop - do not deploy around a non-zero exit.
- **A Site is private unless the user says otherwise.** Either environment may be
  public, but that is the user's decision in so many words, and a replacement
  keeps whatever access the Site already has.
- **`test` and `prod` may never resolve to the same target.** Site slugs follow
  `<slug>-test` and `<slug>` so the URL itself says which one you are looking at.
- **`deployed_at`, `version` and `commit` are written by the skills**, through
  `deployments <slug> record`, never by hand. A production release also appends
  to `releases.md` and adds one line to `log.md`.
- **A deploy record is a commit, never a pull request of its own.** It goes on
  the branch that already carries work, so it merges with the change it belongs
  to. A session that deployed and changed nothing else pushes the record to
  `deploy-record/<slug>` and opens nothing; the next pull request touching that
  initiative folds that branch in first. See "Where a record lands" in
  `INITIATIVES_TECHDOC.md`.
- **A demo may have a beta, and the build publishes it.** A demo deployment's
  `beta` block names a build script in a folder of its own. `scripts/build.sh`
  runs it on every build and publishes the result at
  `demos/<destination>/beta/`, so merging to `main` is what updates a beta.
  `deploy-test` and `release-initiative` do not write it, and nothing is
  committed under `demos/` for it.
- **Beta work stays in the beta's folder.** A request to change a beta never
  touches the deployment's `source`, the code that produced it, or
  `demos/<destination>/`. Those are the released line, and they change only in
  a release the user asked for - which is also how a beta is promoted. See
  "Beta: a second published line" in `INITIATIVES_TECHDOC.md`.
- **The build labels the copies; the code does not.** The entry pages of a demo
  that has a beta read "Released" or "Beta" with the date each last changed.
  The build adds that at publish time from the path and from git. Do not write
  channel wording or a date into a demo's own code.
- **A demo has no test deployment for a skill to write.** `scripts/build.sh`
  publishes it, copying the deployment's `source` to
  `preview/initiatives/<slug>/` on every build, so pushing the branch is the
  deploy. Both its URLs are derived rather than recorded, and its test URL is
  the preview path - never `demos/<destination>/`, which holds the last release
  and changes only when someone releases.

## Skills

For the Skills Library, support and use only free skills. All evaluations
and retries must cost $0. Skip any paid or uncertain route. Do not add
payment options or ask a sweep to authorize a budget.

The reader catalog at `skills/index.html` is generated from
`skills/releases.json`. It starts empty. List a version only after an
explicit release request and verification of the mirror and download.
A normal PR or sweep cannot publish a skill. Keep the release list and
canonical skill outside sweep scope. See [the build and release
procedure](BUILD_TECHDOC.md#skills-catalog).

A skill is a reusable workflow invoked by name by a user working interactively.
It has to be discoverable to be invoked at all, and that is what the rules below
are for.

**Every skill lives in one immediate subdirectory of `.claude/skills/`**, as
`.claude/skills/<name>/SKILL.md`. That is the one place both Claude Code and
Codex look, and it is where a skill goes by default. Putting one inside an
initiative's `skills/` is a deliberate choice, made by the user or stated by the
agent, and means the skill is meant for that initiative alone. A skill already
sitting in an initiative's `skills/` that turns out to be generally useful moves
to `.claude/skills/`; keeping its scripts with it and repointing their relative
imports is the whole of that move.

- **The directory is flat.** Do not group skills into category subdirectories.
  Discovery matches on the frontmatter `description`, so a hierarchy buys
  nothing and nesting risks not being scanned at all.
- **The frontmatter `name` must equal the directory name.** `build_tests.sh`
  fails the build when they disagree.
- **Name a skill verb-first** - `deploy-demo`, `merge-prs`, `update-deck-events` -
  so that a flat list stays readable at thirty skills.
- **Keep what a skill needs inside its own directory** - `scripts/`, `assets/`,
  `agents/openai.yaml`, a `README.md` for anything longer than the SKILL.md
  should carry.
- **The README index is generated.** `node scripts/skills_index.mjs` rewrites the
  marked block in `README.md` from the frontmatter of every SKILL.md. Run it
  after adding, renaming, or removing a skill; never edit that block by hand.

`.agents/skills/<name>` is a symlink to the real directory under
`.claude/skills/`, so Codex finds the same skill at the path it expects. Add one
only when a skill genuinely needs to be reachable from Codex, and never a second
copy - one skill has one source of truth. A skill is not "a Claude skill" or "an
OpenAI skill" because of where it sits: the runtimes it supports are the
manifests it carries, and most skills carry both.

A repo-wide skill may still read an initiative's code - `generate-guide` runs the
Repo Guide's generator, `tag-newsletter-stories` imports the harvester's store
modules. That is allowed, and differs from the rule forbidding a *published
output* from referencing `initiatives/`: a skill is invoked deliberately by
someone who can see it fail, and is not served silently to a reader.
