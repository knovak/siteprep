# Log

## 2026-08-19 — Draft objectives.md - what "done" would mean

Drafted eight outcome-focused objectives for place resolution, coastal relevance, five local days of tides and astronomy, transparent coverage failures, a shareable first version, and the later browser-location path.

## 2026-08-19 — Draft spec.md, including the coverage, coastal relevance, provider, and deployment alternatives

Specified a NOAA-first, U.S.-coverage demo with conservative coast matching, explicit ambiguity and coverage states, SunCalc astronomy in the station time zone, a switchable geocoder, and a single serverless boundary. Compared the tide, geocoder, astronomy, and deployment alternatives.

## 2026-08-19 — Revise the spec after review

Expanded the official-source audit across Canada, Australia, the United Kingdom, New Zealand, Norway, France, Japan, and other OECD coasts. Added Canadian Hydrographic Service coverage to the first version and placed Australia first in the next-provider queue pending a supported machine feed and confirmed terms. Replaced the serverless boundary with a direct static-page architecture for the intended infrequent single user, specified a complete normalized response history stored only in the browser, and detailed the later explicit browser-geolocation path.

## 2026-08-19 — Draft plan.md and test-plan.md from the NOAA-first specification

Drafted plan.md and test-plan.md. Eight phases ordered by what could invalidate an architectural decision (phase 0 proves the three providers still allow browser reads, on which the static-page choice rests), then by what a silent wrong answer flows through (the day model), then by what another phase would be rewritten without (the normalized response, fixed with two providers at once). The test plan is organised around the two confidently-wrong answers the objectives name - a distant station presented as the user's coast, and a device time zone moving an event into the wrong day - with the coastal thresholds challenged by real awkward coastlines rather than invented numbers.

## 2026-08-20 — Critique plan.md and test-plan.md before building starts

Critiqued the plan and test plan before building; cleared Phase 0 to proceed with a stricter evidence-bundle contract and identified unresolved local-history and coastal-topology design gaps for their affected phases.

## 2026-08-20 — Phase 0 - prove NOAA CO-OPS, CHS IWLS and Nominatim reach a real HTTPS page, and record the responses as fixtures

Verified NOAA CO-OPS, CHS IWLS, and Nominatim as readable CORS responses from a real HTTPS Chromium page; recorded dated sanitized evidence, source terms, and exact response fixtures, with a failing non-CORS negative control.

## 2026-08-20 — Revise the critique after review

Recorded the reviewer's choice of Option B for explicit local history, revised O8 to make the 100-entry local-only history and its controls an explicit outcome, and aligned the critique, plan, and test plan with that privacy boundary.

## 2026-08-21 — Phase 1 - the day model: zone resolution, the five coast-local dates, and placing a UTC instant into a row

Implemented the pinned offline zone lookup and pure five-day coast-local model; seven phase-1 tests cover device-zone independence, DST bounds, row placement, and per-instant offsets.

## 2026-08-21 — Phase 2 - build the station catalogue and coastal match

Added normalized NOAA and CHS prediction-station catalogues, a seven-day cache, configuration-owned coastal thresholds, and a three-outcome great-circle matcher with Puget Sound, border, subordinate, inland, and cache-expiry tests.

## 2026-08-21 — Phase 3 - build the NOAA and CHS tide adapters

Built and verified a provider-neutral TideProvider seam with NOAA and CHS request builders, five-local-day UTC ranges, datum and station provenance, normalized high/low events and offsets, and tides-unavailable handling for empty, malformed, HTTP-error, and timeout cases.

## 2026-08-21 — Phase 4 - add sun and moon calculations

Added the pinned SunCalc astronomy adapter with coast-local event windowing, zero/two-event arrays, polar states, local-noon moon phases, and isolated astronomy-unavailable handling.

## 2026-08-21 — Phase 5 - build resolve, forecast and the failure vocabulary

Added a policy-aware, switchable Geocoder plus two-step resolve and forecast composition with eight distinct failure states, chooser reuse, and partial tide or astronomy results.

## 2026-08-21 — Phase 6 - build the page

Built the five-day page with explicit coast identity and time zone, ambiguous-coast chooser and map, eight distinct states, partial results, and desktop and phone browser coverage.

## 2026-08-21 — Refine the page for fluid windows and iPhone Pro Max

Removed the equal-row sizing that made sparse days inherit the busiest day's
height on a one-column phone layout. Added compact two-column event groups at
Pro Max widths, a narrower-phone fallback, safe-area padding, and a 320–1600 px
browser regression matrix with the phone project pinned to an iPhone 15 Pro
Max viewport.

## 2026-08-22 — Phase 7 - add local history, caching, and the privacy statement

Added 100-entry device-local history with view, download, and history-only clear; wired hashed hourly forecast, 24-hour geocoder, and seven-day station caches; and verified the privacy disclosure and no-transmission boundary.

## 2026-08-22 — Phase 8 - deploy, run live smoke tests, and review thresholds

Deployed the owner-only Tide Here validation Site, passed live NOAA, CHS, Nominatim, desktop, and iPhone Pro Max checks, and recorded unchanged thresholds and provider policy review.

## 2026-08-22 — General place lookup and quieter entry

Moved local history and the data-disclosure copy below the forecast display,
removed the requested entry-page slogans, and replaced the production fixture
catalogue with cached complete NOAA/CHS catalogues plus chosen-station metadata.

## 2026-08-22 — Compact coast and astronomy disclosures

Collapsed the detailed entered-place block under the coast name, kept every
day's high and low tides visible, and folded sun and moon details under a label
that includes the day's moonrise time. Tightened the phone layout so the first
two tide days are immediately visible at an iPhone Pro Max viewport.

## 2026-08-23 — Write a user-facing README covering how to use it and how to deploy it

Added a user-facing README covering the public Site, NOAA/CHS coverage, coast-local interpretation, device-local history and privacy, local verification, and the path-preserving static deployment workflow.

## 2026-08-23 — Propose optional improvements as a pull request, from better documentation to suggested features

Proposed five optional refinements with expected value, likely size, safety boundaries, and evidence: browser location, a geographic coast chooser, local pins, inline help, and another official provider adapter.

## 2026-08-26 — Revise documentation and forecast disclosures

Updated the user guide for the current Show selection and opt-in Show here workflow, separated the current test and production Site addresses, and replaced the completed browser-location proposal with still-open options. Moved Prediction source details below the safety notice and added a collapsed Debug record containing the local-history control and the What leaves this device explanation.

## 2026-08-26 — Release

Released to production — ChatGPT Site, version 4, `4ec23b4`. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-08-26 — Choose an optional improvement, request another proposal round, or declare the initiative dormant

Chose closest-first ambiguous results with a collapsed Alternative coasts override; implementation is in this pull request.

## 2026-08-26 — Plan global tide coverage and complete its Stage 1 feasibility spike

Added the U.S./Canada, Australian Standard Ports, and FES2022 refinement plan,
with a protected idempotent `/init` and version health check at every
data-bearing stage. Implemented the first R2-shaped storage boundary, immutable
versioned dataset manifests, activate-last initialization, nearest harmonic
point lookup, and five-day high/low calculation. The committed data is plainly
identified as a non-FES TICON-3 Brest fixture. Twelve focused tests pass, and
the first five highs and lows remain within six minutes and five centimetres of
the results published in the official PyFES example. Nothing was deployed.

## 2026-08-26 — Complete global coverage Stage 2 and the Stage 3 implementation path

Added a versioned provider registry and shared stored-provider gateway. NOAA and
CHS remain active direct-browser providers; Australian Standard Ports and the
global fallback are registry descriptors rather than gateway branches, so a
future Korean, Irish, or other national source can be added through the same
contract. Registry initialization verifies every referenced dataset and writes
its active pointer last.

Added the offline Australian annual-source importer, immutable artifact
storage, stored station catalogue, and normalized five-day adapter. Sydney,
Darwin, and Fremantle fixtures exercise three IANA zones and explicit year/date
coverage errors. The fixture is synthetic, cannot be selected in production,
and contains no Bureau or Australian Hydrographic Office prediction values.
Official activation remains blocked on licensed machine-readable annual data,
confirmed reuse terms, and source comparisons. Nothing was deployed.

## 2026-08-27 — Release

Released to production — ChatGPT Site, version 5, `60fdfcc`. 2 commit(s) since the previous release. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-08-27 — Complete global coverage Stages 4 and 5

Implemented the production-shaped global fallback preparation, tile inventory,
indexed lookup, stored adapter, approximate-result warnings, and explicit
land/missing-data failures. The complete code path is exercised by a plainly
identified three-tile non-FES fixture; licensed FES2022 activation and held-out
official-port comparisons remain required.

Packaged the Stage 4 gateway as a Sites app with one R2 binding, a protected
`/init`, privacy-safe operational logs, and an explicit static publication
allowlist. All 101 Tide Node tests passed in the repository and in an isolated
copy of the exact deployable source. Published public test Site version 4,
initialized registry `stage-4-v1`, confirmed a repeat initialization wrote zero
objects, and passed live checks for NOAA, CHS, Australian fixture, fallback
fixture, and the browser page. The post-check Worker error log was empty.
Production was not changed.

## 2026-08-27 — Enable Australian test-port forecasts in the browser

Connected the Phase 6 page to the stored Australian provider without changing
the direct NOAA and CHS paths. Sydney, Darwin, and Fremantle now participate in
the normal nearest-coast match on the test Site and render five coast-local days
through the existing normalized forecast view. Extended the plainly synthetic
Australian fixture across all of 2026, including Sydney daylight-saving
offsets, so current test requests do not expire after a five-day sample window.

All 105 Tide Node tests and the 19 applicable browser checks passed. Published
public test Site version 6, initialized registry `stage-4-v2`, and confirmed a
second initialization wrote zero objects. Live checks returned 20 Australian
events for five days and kept the synthetic, non-official warning visible. The
post-check log contained no Worker execution errors. Production was not changed.

## 2026-08-28 — Activate the Stage 3 adapter with licensed annual Australian Standard Ports data

Activated licensed Bureau of Meteorology 2026 annual tide data for 23 major reference ports across every Australian coastal state and the Northern Territory. Public test version 8 initializes the stored dataset idempotently, exposes source attribution and disclaimers, and passed representative-coast live checks; production remains unchanged.

## 2026-08-28 — Review nationwide Australian coastal test coverage and choose the next refinement

Verified all 23 official ports live, documented known coastal gaps, kept the 150 km guard, and selected Standard Port expansion as the next refinement.

## 2026-08-29 — Expand licensed Australian Standard Port coverage and add a representative gap matrix

Expanded the licensed 2026 Bureau catalogue from 23 to all 76 listed Standard Ports, regenerated the immutable 2026-bom-v2 artifact with 103,597 extrema across 10 IANA zones, and added a repeatable 16-place before/after gap matrix while preserving the 25 km / 60% / 150 km matcher thresholds.

## 2026-08-29 — Reconcile coverage and deployment documentation

Replaced the superseded inline-help proposal with current user guidance: distinguished the production and test provider reach, documented the 23-port live versus 76-port pending Australian catalogues, and described the Sites gateway and privacy boundary. Updated the optional improvement menu without changing the permission-blocked test deployment item.

## 2026-08-29 — Release

Released to production — ChatGPT Site, version 6, `31abfbb`. 3 commit(s) since the previous release. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-08-29 — Authorize Australian coverage deployments to test and production

Recorded the user's standing permission to deploy expanded Australian coverage to Tide Here's existing public test and production Sites now and in the future. The test deployment-and-verification item remains actionable; committed-source checks, live verification, public access preservation, data and reuse approval, and separate authorization for new Sites, FES2022, or matcher changes still apply.

## 2026-08-29 — Activate the validated FES2022 fallback in source

Extracted five sparse 34-constituent water points from the licensed FES2022b
native grid with pinned PyFES, source-file checksum provenance, and sub-0.01 cm
constituent round trips. Recorded PyFES's bounded native-mesh extrapolation
method and 30–39-node quality flags explicitly. The pre-declared
Maroochydore/Mooloolaba and Bundaberg official-port comparison gates both
passed across 20 paired extrema, so
registry `stage-4-v6` now activates the approximate fallback after official
coverage declines. Added body-only model-point resolution, source and licence
disclosure, privacy-safe logging, and browser coverage. Nothing was deployed.

## 2026-08-29 — Deploy and verify the FES2022 fallback on the test Site

Published version 9 to the existing public test Site without changing its
access. Initialized registry `stage-4-v6`, all 76 Australian Standard Ports,
and the licensed FES2022b extract; a repeat initialization wrote zero objects.
The live sweep returned 1,470 Australian extrema, passed NOAA and CHS discovery,
and produced 20 approximate licensed-source fallback extrema apiece for
Maroochydore and Bundaberg. Production was not changed.

## 2026-08-29 — Extend FES2022 coverage to Cooktown and Gibraltar

Added validated 34-constituent FES2022 points for Cooktown and Gibraltar,
expanded the active sparse extract to seven points, and taught text geocoding to
prefer a settlement over a broad administrative boundary. A nearby FES point
now takes precedence when official ports are distant or ambiguous, while those
official choices remain available as alternatives. Removed the duplicate
standalone FES fallback banner; provider, approximation, and safety words remain
inside the result and source details.

Published version 10 to the existing public test Site without changing its
access. Initialized registry `stage-4-v7`; a repeat initialization wrote zero
objects. The live sweep returned all 76 Australian Standard Ports and 20 FES
extrema apiece for Cooktown and Gibraltar. Production was not changed.

## 2026-08-29 — Isolate recorded validation pages from normal searches

Fixed the shared Cooktown validation URL so it cannot trap later manual entries
in fixture mode or reuse recorded Seattle station data. Validation catalogues,
forecasts, and history now use tab-scoped storage; opening a validation page
also removes legacy fixture cache entries from the normal disposable cache.
Unknown fixture names fail explicitly. A manual search from a recorded-place
URL returns to the clean normal page, carries the entry without putting it in
the URL, and clears the old result before resolving.

Published public test Site version 11 without changing access. A live
`nice,france` search from the former Cooktown fixture URL returned to the normal
page and showed `coverage-unavailable`, never Cooktown or Seattle. The 124 Node
tests, 29 browser checks with one intentional skip, 76-port live sweep, NOAA,
CHS, Cooktown, Gibraltar, and Worker error check all passed. Reserved
`../siteprep-data/tide-here/fes2022/` as the durable local location for any
future full-atlas download. Production was not changed.

## 2026-08-30 — Deploy and verify the expanded Standard Port catalogue on the existing public test Site

Published existing public test Site version 13 with registry stage-4-v5 and all 76 licensed 2026 Standard Ports; protected initialization was idempotent, 1,470 catalogue events and both Port Douglas and Cocos Islands browser forecasts passed, and production was unchanged.

## 2026-08-30 — Reconcile FES2022 source with the newer test deployment

Merged the independent direct/stored catalogue loading from the version 13 Australian coverage release with the FES2022 provider, body-only resolver, and validation-fixture isolation. Kept version 13 as the current public test deployment because it superseded the recorded version 11 FES2022 deployment at the same URL; version 11 remains historical validation evidence, and no Site was deployed by this conflict resolution.

## 2026-09-01 — Review the sparse FES2022 source and version 11 evidence

Reviewed the preserved seven-point FES2022 source, AVISO product and licence
boundary, fixed official-port comparisons, version 11 historical live evidence,
and reconciled runtime. The review passed the sparse source for a new test
deployment at that time; the later global deployment and production release
superseded its remaining gates while retaining it as historical evidence.

## 2026-09-01 — Deploy and verify global coastal FES2022 coverage on the test Site

Retained the verified 3.95-GB FES2022b atlas outside Git and extracted a
resumable 146,330,220-byte package with 376 non-empty tiles and 65,203 coastal
points. Every retained point carries 34 constituents and passed a PyFES
round-trip with a maximum observed error of 0.000013 cm; 1,512 undefined planned
samples were omitted and recorded.

Published version 14 to the existing public test Site without changing its
access or the production Site. Uploaded and checksum-verified all 377 derived
objects in private R2 storage before activating registry
`stage-4-global-2026-08-29-global-coast-r1`. A repeated protected initialization
wrote zero objects. The live sweep returned all 76 Australian Standard Ports
and 1,470 official events, plus successful FES forecasts for Galway, Cooktown,
Gibraltar, Nice, and Amsterdam. Browser checks kept Maroochydore/Mooloolaba and
Bundaberg on official Bureau data, showed no Seattle/Cooktown fixture leakage,
and showed no duplicate FES fallback banner. The post-check Worker log had no
execution failures; the only non-2xx entries were expected favicon requests and
the smoke test's direct-provider boundary checks.

## 2026-09-01 — Release

Released to production — ChatGPT Site, version 7, `424926d`. 3 commit(s) since the previous release. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-09-01 — Reconcile FES2022 documentation after the production release

Reviewed every Markdown file under the Tide Here initiative. Updated the
current guide, objectives, specification, plan, test plan, browser/privacy
notes, FES preparation contract, and Sites deployment record to distinguish
historical sparse validation from the active 65,203-point global package.
Documented official-source priority, 15 km coastal sampling, the 40 km runtime
selection limit, separate private test/production R2 stores, model-point and
time-zone identity, mean-sea-level height interpretation, absent weather and
storm-surge effects, and the approximate/not-for-navigation boundary. Dated
phase and release evidence remains unchanged where it records a historical
state.

## 2026-09-02 — Review the global FES2022 fallback source and recorded version 14 validation before any production release

Closed the lingering review item after merged PRs #382-#384 preserved the dated source and licence review, documented test versions 14/15 and production version 7, and recorded matching global-package verification in both environments.

## 2026-09-02 — Choose the next Tide Here refinement or declare the initiative dormant

Proposed device-local pinned places as the smallest ordinary-use refinement after the global FES2022 release.

## 2026-09-02 — Add device-local pinned places without provider requests until a pin is opened

Review redirected the proposal: retained the refinement menu in notes.md and set Tide Here dormant.


## 2026-10-20 — Show current conditions immediately and speed up Australian results

Implemented the requested single location attempt on normal startup, animated
waiting status, today's rising/falling tide arrow with time-based fill, and
current/daily moon-phase icons. Manual input wins over pending automatic
location; indicators update while visible without another location fix.
Providers supply the preceding extremum for early-day fill, and older forecast
caches refresh without altering saved history.

Australian searches avoid unrelated NOAA/CHS catalogue calls. Request-local
object reuse reduces the annual prediction body from three reads to one while
retaining checksum validation and fresh reads on subsequent requests.

Validation: 143 unit tests and 47 browser checks passed (one intentional
duplicate phone viewport-matrix skip), including accessibility, 430×932 layout,
midnight/DST, source priority, cache upgrades, and stale-request protection.
The Sites app build and independent correctness review passed.


## 2026-10-20 — Deploy current-condition refinement to Test

Published version 16 to the existing public Test Site at 14:57 AEST
(04:57 UTC), preserving access and active provider datasets. The deployment
archive contains 78 files, 2,467,840 bytes, from Site source `56e2962a688c1a82b147a5cd6e9428a07863e92b`.
Production remains version 7; this request does not release or merge.

## 2026-10-20 — Release

Released to production — ChatGPT Site, version 8, `7bc4ee8`. 3 commit(s) since the previous release. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-11-09 — Compare and improve response time

Compared annual-object verification, raw-body caching, two per-port layouts,
browser fixture downloads, bundling, overlapping requests and a five-minute
public station cache. The first live split showed storage round trips still
dominating, so the selected layout embeds each port's station/source metadata
and overlaps independent provider manifest reads. Predicted values and displayed
source versions remain unchanged; all 76 legacy/split/embedded-port forecasts
match, including daylight-saving and previous-tide context.

Published public Test versions 17 and 18, with version 18 carrying the selected
layout. Protected initialization activated `2026-bom-v2-ports-r2`, preserved
global FES coverage, and repeated with zero writes. Live checks passed NOAA/CHS,
all 76 Bureau ports / 1,470 events, five FES locations and the page. Local checks
passed 152 unit tests, 49 browser checks with one intentional skip, the
repository build and Sites app build. Corrected the local browser test server's
connection queue after identifying connection-reset failures. Independent
review found no remaining actionable correctness issues.

The implementation, reproducible comparisons, limitations and deployment
evidence are in `work/phase-14/README.md`. Production remains version 8; this
work prepares a ready-for-review pull request and does not release or merge.

## 2026-11-24 — Specify particularly high and low tide indicators

Wrote a specification, without code, for marking particularly high high tides
and particularly low low tides under the height number. Measured one-year
high/low requests for NOAA Seattle and CHS Halifax and one-year FES extremes for
the seven validation points, and rendered six presentation mockups from real
Seattle predictions for 24–28 November 2026. Details are in
`work/phase-15/README.md`; the presentation and threshold choices are open.

## 2026-11-24 — Choose the extremity-indicator presentation

The user chose Option B (two underline weights), two levels at 20% and 5%, and
blue and amber. Recorded in `decisions.md`, updated `work/phase-15/README.md`
and re-rendered the mockups at the chosen levels. `extremity-indicators` is now
actionable.

## 2026-11-25 — Build the particularly high and low tide indicators specified in work/phase-15/README.md

Built in work/phase-15 and phase-6: Option B underlines at 20% and 5%, the click-or-tap explanation, the legend, NOAA/CHS year records in the browser and Bureau/FES records from a background /extremity gateway route. Not yet deployed.

## 2026-11-09 — Release

Released to production — ChatGPT Site, version 9, `77ed306`. 1 commit(s) since the previous release. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-11-25 — Verify hosted extremity indicators; retain CHS blocker

Folded in the waiting deployment receipts and verified existing public Test
version 19 against the built source. Bureau Brisbane Bar and FES Galway marks,
explanations and narrow layout passed; three full-year FES requests completed
on the worker without a CPU-limit failure. NOAA's annual record passed a direct
browser request. CHS catalogue and annual responses lack the required CORS
header, and the combined direct catalogue load consequently also masks NOAA.
Kept hosted acceptance open with an external blocker. Details and sample limits
are in `notes/extremity-hosted-verification-2026-11-25.md`. All 172 initiative
tests and six focused browser checks passed. No deployment, access change,
storage initialization or production action was performed by this sweep.

## 2026-12-08 — Release

Released to production — ChatGPT Site, version 11, `736591b`. 3 commit(s) since the previous release. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-12-12 — Release

Released to production — ChatGPT Site, version 12, `1843f14`. 3 commit(s) since the previous release. <https://tide-here-five-coast-local-days.ken-novak.chatgpt.site> See releases.md.

## 2026-12-17 — Follow up on hosted extremity verification

Found that CHS rejects requests from browsers identifying as `HeadlessChrome`
(HTTP 500, no CORS header) and serves ordinary browser and `curl` requests with
`Access-Control-Allow-Origin: *`, so the CHS blocker recorded on 2026-11-25 is
probably specific to automated checks. Made the NOAA and CHS station catalogues
load independently, so one failing provider no longer sends searches for the
other to FES, and a partial catalogue is not cached. Updated the Phase 15 status
and the verification note, and changed `verify-extremity-on-test-site` to a
`data:` blocker: one Seattle and Halifax check in an ordinary browser.

## 2026-12-18 — Check the extremity marks for NOAA and CHS in an ordinary browser on the deployed Site

The user checked Seattle (NOAA) and Halifax (CHS) on the deployed Site in an ordinary browser and reported that both work well. With the Bureau and FES checks of 2026-11-25, all four sources have passed on a deployed Site. Recorded in decisions.md.

## 2026-12-26 — Publish the Tide Here Arrow widget for iPhone and iPad

The user made this widget with the Claude app and asked for the repository to
distribute and document it. Added the source, previews and an install page at
`demos/Tide here/widget/`, a link on the Tide here card of the Demos index, and an
entry in `outputs[]`. Claude widgets cannot be shared by link, so the page gives
readers the two source files and a prompt. Replaced helper code that came from
Claude's widget-builder skill, whose licence does not allow redistribution.
Installing from the published files on a device has not been tested. No Site was
deployed. See section 11 of `spec.md`.
