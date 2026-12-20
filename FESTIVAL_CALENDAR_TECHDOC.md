# Festival Calendar

[Festival Calendar](decks/festival-calendar/index.html) is an Option deck.
The build discovers it from `deck.json`. It has one global catalog instead of
a page of attractions for each city. Use
[update-festival-calendar](.claude/skills/update-festival-calendar/SKILL.md)
for monthly research. The trip Events sweep only looks under `sections/`.

## Source files

Edit the three files in [data](decks/festival-calendar/data/). No page edits
are necessary when a month rolls over.

- [festivals.csv](decks/festival-calendar/data/festivals.csv) holds one row
  per listing. Save UTF-8, quote all fields, double embedded quotes and keep
  each record on one line. Leave existing rows in place and append additions
  so small corrections produce small diffs. The page applies its own ordering.
- [places.json](decks/festival-calendar/data/places.json) keys coordinates
  by the exact `city` and `country` labels in the CSV. Use decimal latitude
  and longitude, positive north and east. For a region or several cities,
  record one representative city in `anchor` and retain the full area label.
  This is a city map. A point does not imply a specific venue.
- [calendar.json](decks/festival-calendar/data/calendar.json) stores the
  research date `updated`, original survey provenance and the next unused
  numeric ID. The 13 month buttons start with the month of `updated`.
  Rebuilding a branch later reproduces the reviewed window. The browser
  never silently discards older data or claims research for another month.

The December 20, 2026 import preserves the 940 listings, original date
classifications, notes and links in World-Arts-Festivals-2027.csv.
December 2026 coverage is limited to Woodford and two estimated New Year
seasons. Chennai and Manila originally identified both January and December
2027. Their month keys also include December 2026. Split these recurring
estimates into separate editions when dates become available. The imported
Checked value records the survey date. No second verification is implied.

## CSV fields

| Field | Maintenance rule |
| --- | --- |
| Festival, City or area, Country or territory | Retain accents and local spellings. Check names and aliases before adding an edition. |
| Region, Art form | Reuse the existing vocabulary and assign one primary art form. Lists come from the data. |
| Timing | Short display text such as `8–18 Jul` or `Oct–Nov`. The page supplies the year. Include the start year only if a dated range spans New Year. |
| Date status | Published for a sourced range, Provisional for tentative or conflicting dates, YYYY window for a sourced month or season in that year, Usual timing for estimates. |
| Start, End, Days | Local inclusive YYYY-MM-DD dates and total days for published or provisional ranges. Leave all three empty for estimates. For split runs use the outer dates, count the actual days and spell out the runs with `&` in Timing and an explanation in Note. |
| Months | Comma-separated YYYY-MM keys in chronological order, including every month touched. Keep complete ranges that overlap a boundary even when one end lies outside the window. |
| Note, Source URL | Plain text caveat or context if useful, then one public HTTPS evidence link. |
| ID | Stable catalog key such as F0001. Over 900 entries share this table, so it uses catalog IDs instead of three-digit trip list numbers. Format nextId with at least four digits, prefix F, increment nextId and never reuse retired IDs. |
| Checked | ISO date the evidence was reviewed. Keep this unchanged on untouched rows. |

## Destination lookups

Use `python3 scripts/festival_calendar.py --trip Peru 2027-06-03 2027-06-14`
for each stay when writing or refreshing a destination page. Use the CSV
country or territory spelling and local arrival and departure dates.
The lookup reads the calendar without modifying it. It includes the 10 days
before and after the stay, inclusive. It returns country-wide candidates
so alternate spellings and stops beyond the main city are visible.

- `dated` contains published continuous runs overlapping the extended dates.
- `verifyTiming` contains provisional ranges, split runs whose outer dates
  overlap, and estimates sharing a month with the extended dates. Check the
  source for gaps, the correct edition and any confirmed performance dates.
- `outsideCalendar` lists months beyond the current calendar. Search local
  sources for these months. If `countryListed` is false, check spelling and
  continue with local research for places with no catalog coverage.

Use [Destination festivals](AGENTS.md#destination-festivals) to select the
local entries and write them into Events. Calendar updates do not rewrite
destination pages. Reconcile the listings at the next Events refresh.

## Monthly maintenance

Run `python3 scripts/festival_calendar.py --plan` against the existing data
before changing `updated`. The optional date argument allows a dry run, for
example `--plan 2027-01-01`. The command only reads local files. It identifies
incoming months, last year's leads, carryovers, expired editions and priority
groups for research. Prioritize near-term uncertainty. Other published dates
rotate by ID modulo 12. The linked skill describes discovery and verification.
Use a review PR for each change. Scheduling is external to GitHub Actions.

## Build and browser behavior

Run `npm ci` then `npm run build`. Python 3.9+ with the standard library and
time zone data is required for the planner. [The compiler](scripts/festival_calendar.py)
validates dates, duplicate entries, URLs, IDs, durations and location coverage.
The build joins the CSV and place data in the published deck's
`calendar.json`, next to `index.html`. This generated file is distinct from
the small metadata file under `data/`. It also copies Leaflet and its license
from the locked npm package. Serve `gh-pages/` over HTTP for review.

- `assets/scripts.js` loads the standard navigation and collapsible topics
  and registers the service worker. The build injects the footer.
- `assets/calendar.js` binds search, quick views, sorting, map selection,
  the table and exports. The complete CSV is a direct link to the source.
  Filtered CSV follows the visible ordering and includes a UTF-8 BOM.
- `assets/model.mjs` contains the shared filtering, sorting, CSV quoting and
  spatial grouping. Calendar sorting places unknown days after known dates
  in the same month. Duration sorting keeps unknown lengths last.
- `assets/map.js` renders a single Leaflet world map in EPSG:4326, with
  a local vector layer. A group is anchored to an actual festival location.
  Zoom separates nearby cities. A shared marker lists every matching
  festival at the same point. Show in table restricts the results by ID.
  Panning alone never changes the export. Selecting a city in the table
  opens that festival on the map. A failed map load leaves the list usable.

Run the browser-free tests with
`python3 -m unittest discover -s tests -p 'test_festival_calendar.py'` and
`node --test tests/festival-calendar.test.mjs`. GitHub Actions runs
[the desktop and phone-width interactions](tests/e2e/festival-calendar.spec.js)
and saves two images in the Playwright report artifact.

## Map sources

- Coordinates adapted and rounded from the [GeoNames cities and country
  files](https://download.geonames.org/export/dump/) under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The Gulkula
  marker represents the [Gove Peninsula](https://yyf.com.au/garma-festival/about-garma-festival/).
  [Kisama Heritage Village](https://en.wikipedia.org/wiki/Kisama_Heritage_Village)
  supplies the Kisama point.
- `assets/world.json` is a compact public-domain [Natural Earth 1:50m
  country layer](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_50m_admin_0_countries.geojson).
  Coordinates are rounded to three decimal degrees with simplified
  coastlines. Properties retain short English names, label latitudes,
  longitudes and minimum label ranks. No third-party tile service is needed.
