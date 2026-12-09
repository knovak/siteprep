# Phase 11: global coverage Stage 3

Stage 3 implements the Australian annual-tide preparation, storage, catalogue,
and forecast path. It extends the Stage 2 provider gateway. The Phase 6 page
uses this path on the test Site while NOAA and CHS remain direct browser
providers.

## Active Australian data

The active artifact is derived from the Bureau of Meteorology's 2026 annual
tide-table PDFs. It contains 103,597 real daily high and low predictions for all
76 Standard Ports listed by the Bureau across Queensland, New South Wales,
Victoria, Tasmania, South Australia, Western Australia, and the Northern
Territory. Norfolk Island, Christmas Island, and the Cocos Islands use their own
IANA zones, bringing the catalogue to 10 zones. Each station retains its source
PDF, coordinates, datum, IANA time zone, and the exact local clock time and UTC
offset printed or implied by the table. The source metadata carries the
Bureau's required modified-product attribution and disclaimer. Preparation
emits both the embedded stored artifact and the browser catalogue so the two
runtime paths cannot drift.

The catalogue includes the complete 2026 Standard Port section from each state
and territory index. It deliberately excludes Secondary Ports and tidal-stream
tables, whose correction and modelling contracts are different. The source PDFs
and their SHA-256 checksums are recorded in
`data/bom-annual-2026.manifest.json`; the compressed normalized source is
`data/bom-annual-2026.source.json.gz`. The stored dataset identity is
`australia-bom-annual-tides/2026-bom-v2`.

## Preparation and renewal

Acquisition is an offline annual preparation job. It runs once when a new
calendar year's tables are published, not when a visitor asks for a forecast
and not from `/init`:

```sh
node initiatives/tide-here/work/phase-11/scripts/fetch-bom-annual.mjs \
  initiatives/tide-here/work/phase-11/data/bom-port-selection-2026.json \
  initiatives/tide-here/work/phase-11/data/bom-annual-2026.source.json.gz \
  initiatives/tide-here/work/phase-11/data/bom-annual-2026.manifest.json \
  /path/to/official-bureau-pdfs

node initiatives/tide-here/work/phase-11/scripts/prepare-australia.mjs \
  initiatives/tide-here/work/phase-11/data/bom-annual-2026.source.json.gz \
  --module

node initiatives/tide-here/work/phase-11/scripts/prepare-australia.mjs \
  initiatives/tide-here/work/phase-11/data/bom-annual-2026.source.json.gz \
  --catalogue
```

The preparation script reads only the selected official PDFs from a local folder, records the immutable
dataset version plus byte size and SHA-256 for each one in the manifest, uses
Poppler's positioned-text output to reconstruct all
months, validates coordinates and datum, and converts each local source time
with the station's IANA zone. The selection must name an explicit immutable
dataset version. Type inference handles adjacent extrema whose published heights
round to the same value by using the first unequal pair, while still rejecting
a sequence that does not alternate cleanly. Datum normalization also ignores a
source-layout caution that follows the named datum on the same extracted line.
Preparation rejects missing days,
duplicate events, invalid extrema, invalid zones, licence gaps, and explicit
offsets that do not agree with the station zone. The generated module is
reproduced exactly from the compressed source in the test suite. Renewal uses a
new selection, source, manifest, artifact version, and registry version; it
never overwrites an active immutable object.

## Representative coverage matrix

`data/australia-coverage-gap-matrix-2026.json` keeps the reviewed 25 km / 60% /
150 km matcher thresholds fixed and replays 16 representative searches against
both the former 23-port catalogue and the expanded catalogue. Fourteen baseline
searches were `coverage-unavailable`; all 16 are now within coverage. Fifteen
select a nearby Standard Port automatically. Cooktown is within 113.55 km of
Port Douglas but correctly remains `coast-choice-required` rather than being
silently treated as a local port.

If a later national source arrives by SFTP, the same boundary applies: a
credentialed preparation job downloads it once, converts it into a validated
versioned artifact, and records integrity metadata. Neither a page request nor
`/init` contacts SFTP or parses publisher files.

## Runtime and initialization

- `POST /init` loads the prepared Australian artifact as an immutable,
  checksum-verified R2 object, activates its exact version, verifies the Stage 1
  harmonic fixture, and activates provider registry `stage-3-v5` last.
  Repeating the request performs no writes.
- `GET /stations?provider=australia-standard-ports` returns the stored 76-port
  catalogue.
- `POST /forecast` returns the existing normalized five-day response shape,
  marks the Bureau source official and non-approximate, and fails explicitly
  for dates outside 2026 or the artifact coverage.

The gateway remains provider-neutral. A future Korean, Irish, or other national
source supplies a registry descriptor, preparation adapter, data artifact,
forecast adapter, and optional station catalogue; no provider-specific branch
is added to the gateway.

## Synthetic boundary

The 23-port synthetic artifact remains committed only as a deterministic
import, time-zone, and disclosure fixture. It is not referenced by the active
registry and cannot be returned by the initialized Site. Tests require the
synthetic response to say `fixture-data` and the licensed Bureau response not to
say it.

## Verification

```sh
node --test initiatives/tide-here/work/phase-11/test/*.test.mjs
```

The suite verifies exact source-to-artifact reproduction, PDF layout parsing,
all-month completeness, IANA/DST conversion, checksum and licence gates,
rounded-height type inference, idempotent activation, all 76 five-day forecasts,
the before/after coverage matrix, and held-out 2026-08-27 table values in every
coastal jurisdiction. The hosted R2 binding and deployment checks are
documented in `../phase-13/README.md`.

## Indexed runtime storage

The current Stage 4 initializer derives immutable storage version
`2026-bom-v2-ports-r2` from the same validated source. Its v3 catalogue contains
all 76 stations and source metadata; 76 separate `predictions-<station-id>`
objects contain each port's annual events plus its station and full source
metadata. Forecasts therefore read only one selected record after checking
the manifest; they do not read the catalogue first. No additional publisher
requests are needed. The original `2026-bom-v2` remains the public source
version. Its monolithic v1 object and the earlier `ports-r1` v2 catalogue/port
format remain readable for compatibility, with exact forecast equality across
all three formats.

Registry activation verifies all Australian shards before switching the active
registry. Ordinary requests pin that manifest's checksum to the activated
registry, then checksum only the selected port for a forecast, or the catalogue for a
catalogue request. A catalogue request reads no prediction events. Nothing persists across requests, so a
changed manifest or damaged selected object is detected on the next request.
`australia-shards.test.mjs` compares every port's complete normalized forecast
with the v1 reader, including the October daylight-saving transition, and
checks exact preservation of every annual event.

## New Year rollover (Stage 4 and later)

Keep the existing annual archive active while adding the next year. Starting on
December 28 local time, a five-day window can require two files. The registry
keeps the original catalogue reference and an optional `annualDataRefs` map of
year to immutable archive. Initialization verifies every shard before changing
the registry; subsequent FES imports retain any installed Bureau years.
A mixed forecast returns separate source records for each year, never mixes
datums, and fails explicitly if any required year is absent. The annual arrow
uses the first displayed local year; the yearly calculation includes local
January 1 tides whose UTC timestamps are December 31. When available, the last
December tide supplies the January 1 pre-first-event arrow cycle.

For the 2027 release:

1. Reconcile the [Bureau's annual indexes][bureau-index] with the existing
   station IDs and IANA zones; do not assume that a URL's year is its only
   change. Prepare a new selection and verify the required attribution as
   printed in the 2027 tables. Do not substitute AHO files or an approximate
   prediction for the Bureau archive.
2. When automated acquisition is not permitted, use official PDFs obtained
   through a permitted channel. Place them in a local folder with their
   official filenames. Pass that folder as the fourth argument to
   `fetch-bom-annual.mjs`, which performs no network requests in that mode and
   still records the source URL, downloaded PDF's checksum, and event count.
3. Verify the generated selection, manifest and compressed source. Generate
   `fixtures/australia-prepared-2027.mjs` with `prepare-australia.mjs --module`,
   then add its loader to `fixtures/australia-annual-releases.mjs`. Keep the
   original catalogue intact. The supplemental year must cover the same
   station IDs as the base catalogue. If the Bureau inventory changes, review
   the catalogue migration separately rather than dropping a port silently.
4. Initialize only the test site first and check `GET /health` for the new
   `annualDatasets` entry. For Brisbane Bar and Sydney (Fort Denison), check
   the five-day windows starting December 27, December 28 and January 1 in
   each port's local time. Compare the displayed January 1 events with the
   Bureau PDFs, confirm both years are official on a mixed response, and
   check that the arrow uses 2026 until January 1, then 2027. Sydney should
   show UTC+11 in January and Brisbane UTC+10. Do not activate production
   merely because the synthetic regression passes.

The December 9, 2026 production check found that both ports returned five
official days starting December 27, but `dataset-year-unavailable` for windows
starting December 28 and January 1. The regression covers both station zones
and both years, using a synthetic 2027 archive until the official files can be
prepared. No 2027 archive is registered by this code alone.

[bureau-index]: https://www.bom.gov.au/oceanography/projects/ntc/tide_tables.shtml
