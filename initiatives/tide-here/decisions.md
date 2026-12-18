# Decisions

## 2026-08-20 — Should the first version retain a local location history?

**Keep explicit local history and revise O8.**

Review chose Option B. The first version intentionally keeps the complete
normalized response for up to the 100 most recent successful or partial
forecasts in this browser. The history is user-visible, downloadable,
clearable, and never transmitted by the application.

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| **A — Remove durable history from version 1** | Matches the original O8 literally; reduces sensitive browser state and Phase 7 scope; caches can remain short-lived and disposable | Loses the readable diagnostic record and download that motivated the specification |
| **B — Keep explicit local history and revise O8** | Preserves the diagnostic and usage artifact; makes local, user-controlled retention an intentional product promise | Adds sensitive-state lifecycle, disclosure, and no-transmission work |
| **C — Export on demand without retaining** | Gives a diagnostic artifact when requested while keeping no history between sessions | Cannot show a multi-session history and requires export at the time of interest |

### What this settles, and what it does not

- O8 now makes the 100-entry local history, its visible controls, and its
  no-transmission boundary explicit first-version outcomes.
- Phase 7 may implement the history described by `spec.md` and `plan.md`; its
  privacy tests remain exit criteria, not optional polish.
- This does not permit application analytics, cloud synchronization, or hidden
  location storage.
- Automatic browser location remains a later version and still requires an
  explicit permission request with manual fallback.

## 2026-08-22 — Which host and coastal thresholds should the first live validation use?

**Use an owner-only ChatGPT Site and keep 25 km / 60% / 150 km unchanged.**

The first live version is deployed privately at
[Tide Here — five coast-local days](https://tide-here-five-coast-local-days.ken-novak.chatgpt.site).
It is a temporary validation host, not a final public address or a decision about
the later custom domain.

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| **A — Keep 25 km / 60% / 150 km** *(chosen)* | Accepts clear Seattle and Halifax matches, asks at the Bainbridge and U.S.–Canada boundary ambiguities, and refuses Denver rather than naming a distant coast | The small validation catalogue cannot establish that the values generalize to every coastline |
| **B — Loosen automatic acceptance** | Fewer chooser interactions near a coast | Would turn the deliberately ambiguous island and border cases into more confident claims without evidence that the nearest station is relevant |
| **C — Tighten automatic or maximum distance** | More conservative about station relevance | Would add friction to clear matches or refuse useful coverage without a failing real-coast case to justify it |

### Evidence

- Seattle resolved 0.706 km from NOAA station 9447130, at 5.2% of the next
  candidate's distance, and was accepted.
- Halifax resolved 1.187 km from CHS station 00490, at 0.2% of the next
  candidate's distance, and was accepted.
- Bainbridge's first two subordinate stations were both 1.309 km away, so the
  chooser remained mandatory.
- The border input kept NOAA and CHS choices at 1.855 km and 1.964 km rather
  than selecting across the boundary.
- Denver's nearest prediction station was 1,641 km away and correctly returned
  `coverage-unavailable`.

The live browser check returned readable HTTP 200 responses from Nominatim,
NOAA CO-OPS, and CHS, then rendered five days for Seattle and Halifax. The
current [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)
still fits this private single-user page: requests are directly triggered by a
submit, serialized to at most one per second, cached for 24 hours, attributed,
and switchable by configuration; the page has no autocomplete, periodic
request, or bulk lookup.

### What this settles, and what it does not

- The configured thresholds remain the reviewed first-version values.
- ChatGPT Sites is the private host for this validation round.
- A larger station catalogue or a real coastline that produces a wrong
  accept/ask/refuse outcome is evidence to reopen the thresholds.
- This does not authorize public access, choose the final domain, or add a
  third-country provider.

## 2026-08-26 — What should happen when several coasts are plausible?

**Show the closest forecast immediately and offer the other candidates below
it in a collapsed Alternative coasts section.**

The person should always see the closest results. When the coastal matcher
finds several plausible candidates, the page should not stop and require a
choice before showing predictions. It should select the nearest candidate,
display that forecast, and let the person expand **Alternative coasts** below
the results to choose a different one.

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| **A — Require a coast choice before forecasting** | Avoids making a silent judgement when distance cannot capture islands, inlets, or watersheds | Blocks the most likely result and adds friction before any useful information appears |
| **B — Loosen the ambiguity thresholds** | Makes more matches look unambiguous | Hides useful uncertainty and changes the reviewed matcher without better geographic evidence |
| **C — Show the closest forecast, with alternatives below** *(chosen)* | Gives an immediate useful result while preserving a clear manual override | The closest station is only a distance-based default and may not represent the best local water body |

### What this settles, and what it does not

- The 25 km, 60%, and 150 km matcher thresholds remain unchanged.
- `coast-choice-required` remains an internal resolution state with ranked
  candidates, but it no longer renders as a blocking page state.
- The nearest candidate is used only as the initial forecast. Choosing an
  alternative still reuses the existing resolution without another geocoder or
  catalogue request.
- This does not establish that straight-line distance identifies the most
  relevant side of an island, inlet, estuary, or international boundary.

## 2026-08-27 — May licensed Australian annual tide data be activated?

**Yes. Licensed annual data and its reuse terms are approved for Australian
activation; replace the synthetic fixture with real functionality.**

### What this settles, and what it does not

- The licensing and reuse-authorization blocker is settled for the Australian
  annual tide data.
- The Australian provider may be marked active once the real annual artifact,
  required attribution and disclaimer, source checks, and live initialization
  all pass.
- Synthetic Australian values must not be presented as the activated result.
- The exact official source files, their integrity records, and the attribution
  shown by the product still have to be recorded and verified by the
  implementation.
- This does not authorize a Tide Here production release; the current work
  remains on the public test Site until separately promoted.

## 2026-08-28 — What should follow the nationwide Australian test?

**Expand the licensed Bureau Standard Port catalogue before a production
release or further FES2022 work.**

The 23-port dataset proves the annual-table pipeline and gives every Australian
coastal state and the Northern Territory at least one tested reference port. It
does not yet justify calling the coverage nationwide: the existing 150 km
relevance guard correctly refuses several populated or strategically distinct
coasts between those ports.

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| **A — Release the current 23-port catalogue** | The active test dataset is official, attributed, checksum-verified, and healthy across all configured ports | It would turn a deliberately bounded major-port test into the production coverage promise while known coastal gaps remain |
| **B — Add the remaining useful Bureau Standard Ports and a national gap matrix** *(chosen)* | Uses the same approved annual-table terms, importer, storage contract, and exact-source checks; closes known gaps with official predictions instead of guessing | Requires a larger annual acquisition and verification set, and does not remove the need for a separate yearly renewal process |
| **C — Increase the 150 km maximum match distance** | Makes more place searches appear covered without adding data | Can attach a distant port across islands, headlands, bays, or different tide regimes; it weakens the reviewed coast-relevance safeguard |
| **D — Prioritize the FES2022 fallback** | Would eventually cover coasts that have no national table | Licensed atlas files and held-out official-port comparisons are still unavailable, and approximate model output is a worse next step where exact Bureau tables already exist |

### Evidence

- On public test Site version 8, registry `stage-4-v4` served all 23 configured
  Australian ports from `2026-bom-v1`: a fresh live pass returned 447 events
  across five days with no failed port, warning, approximate result, or missing
  official source.
- The recorded browser matrix passed Brisbane, Cairns, Sydney, Melbourne,
  Hobart, Adelaide, Perth, Broome, and Darwin, covering every coastal state and
  the Northern Territory at a representative-city level.
- Fresh browser searches for Eden, Devonport, Cooktown, and Thursday Island
  returned `coverage-unavailable`; the guard refused them rather than silently
  naming a distant configured port.
- The Bureau's current 2026 tables include [Eden and other additional New South
  Wales Standard Ports](https://www.bom.gov.au/oceanography/projects/ntc/nsw_tide_tables.shtml),
  [Devonport and other Tasmanian Standard Ports](https://www.bom.gov.au/oceanography/projects/ntc/tas_tide_tables.shtml),
  [Thursday Island and other Queensland Standard Ports](https://www.bom.gov.au/oceanography/projects/ntc/qld_tide_tables.shtml),
  and [six Victorian Standard Ports beyond Melbourne](https://www.bom.gov.au/oceanography/projects/ntc/vic_tide_tables.shtml).

### What this settles, and what it does not

- The 25 km / 60% / 150 km matcher thresholds remain unchanged. Coverage grows
  by adding official stations, not by relabelling distant predictions as local.
- The next increment expands Standard Ports first and records a repeatable
  representative-place gap matrix before and after the catalogue change.
- Secondary Port corrections remain a later parser and modelling decision; they
  are not assumed to have the same independent daily-table contract.
- This does not authorize a production release, supply licensed FES2022 files,
  or settle the 2027 annual-data renewal procedure.

## 2026-08-29 — Where may expanded Australian coverage be deployed?

**Deploy expanded Australian coverage to Tide Here's existing public test and
production Sites, now and in the future.**

### What this settles, and what it does not

- The 76-port 2026 Bureau Standard Port catalogue may replace the current
  Australian dataset on `https://tide-here-test.ken-novak.chatgpt.site` for
  live verification and on
  `https://tide-here-five-coast-local-days.ken-novak.chatgpt.site` for
  production use.
- This is standing deployment permission: future Australian coverage
  expansions and refreshes may be deployed to both recorded Sites without
  asking for deployment permission again.
- Every deployment must still use committed source, preserve the Sites' public
  access settings, pass the applicable build and deployment checks, initialize
  stored data safely, and complete live verification. Permission is not a
  waiver of release gates.
- The current actionable todo remains the test deployment and its
  representative-place checks. A production deployment is authorized when a
  separately scoped release task is run; this decision alone does not mark
  either deployment complete.
- This permission does not authorize a new Site, an audience or access change,
  unapproved data or reuse terms, FES2022 activation, or matcher-threshold
  changes. Those remain separate decisions even when a later deployment is
  already authorized.

## 2026-09-01 — May the merged validated global FES2022 fallback be deployed?

**Yes. Deploy the merged FES2022-capable source and its verified global coastal
package to Tide Here's existing public test and production Sites.**

### What this settles, and what it does not

- Test version 15 and production version 7 may run the same merged source,
  preserving both existing URLs and public access settings.
- Each Site receives its own checksum-verified copy of dataset
  `fes2022b-global-coast/2026-08-29-global-coast-r1` in its private R2 store;
  neither depends on a database, a public static data file, or a runtime atlas
  download.
- Official configured NOAA, CHS, and Bureau sources continue to outrank FES.
  The fallback may be used only through its 40 km sampled-point selection
  guard when official coverage declines or is too distant or ambiguous.
- Every FES result remains an approximate harmonic estimate relative to the
  model mean-sea-level datum, excludes weather and storm surge, and is not for
  navigation or safety decisions.
- This does not authorize a new Site, an access change, a different FES source
  or licence, a wider selection limit, or removal of the official-source
  priority and interpretation disclosures.

## 2026-09-02 — What should follow the global FES2022 release?

The review directed this proposal to **retain the possible future refinements
in `notes.md` and make the initiative dormant**. The global FES2022 fallback is
deployed to test and production, the official-source priority and model
limitations are documented, and the remaining ideas are optional refinements
rather than unfinished release work.

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| **Select a refinement now** | Continues learning through a map, device-local pins, targeted help, or another official provider | Each option spends effort before recorded use identifies the important friction; the detailed candidates and reopening evidence remain in `notes.md` |
| **Declare the initiative dormant and retain the menu** *(chosen in review)* | Stops speculative work after a complete release while preserving concrete restart points | Adds no new convenience or provider precision until evidence justifies reopening the initiative |

### Recommendation

**Recommendation after review: declare Tide Here dormant.** The original
proposal recommended device-local pins as the smallest ordinary-use increment.
The review instead chose to stop now and retain that idea with the map, help,
and official-provider options in `notes.md`. Merging this pull request enacts
that direction; it is not an autonomous dormancy decision by the sweep.

### What would change the recommendation

Any concrete new goal or evidence listed with the retained refinements can
reopen the initiative. Dormancy does not rank those future options or prevent a
new proposal round.

### What this settles, and what it does not

- Merging this proposal leaves Tide Here with no actionable todo items and sets
  its lifecycle stage to `dormant`.
- The possible map, pins, help, and official-provider refinements remain in
  `notes.md`; none is selected.
- It does not deploy either Site, change public access, or authorize a
  production release.


## 2026-10-20 — Should the page use location immediately on load?

**Yes.** The user requested: “I would like the page upon load to immediately try
to use the user location to display output. This would be equivalent to what
happens now when the user presses the tide here button.”

This supersedes the earlier click-only location behavior. Browser permission
still controls access; denial or unavailable coordinates retain the manual
form. The request covers one fix on load, not continuous location tracking.

The same request asks for visible moving progress while waiting, a partly
filled rising/falling arrow beside today's tide times, a moon-phase icon before
“Sun and moon”, investigation of slow Australian output, a Test deployment,
and a ready-for-review PR. Production release and merging remain outside this
request. There is no blocked todo to complete for this decision.

## 2026-11-24 — How should particularly high and low tides be shown?

**Option B, two levels, at 20% and 5%, in blue and amber.** The user answered
the four questions in `work/phase-15/README.md` §8:

1. Presentation: “Option B. I presume the explanation is displayed when the
   relevant tide number is clicked?” Yes: a marked height opens its
   explanation when clicked or tapped, and also on hover with a mouse and with
   Enter or Space from the keyboard.
2. Levels: two.
3. Thresholds: “I prefer 20% and 5%.” A high tide among the highest 20% of the
   station's predicted high tides for the year (or a low tide among the lowest
   20% of its low tides) gets a thin underline; the highest or lowest 5% get a
   thick underline and a bold number.
4. Colours: “As shown” — blue for high, amber for low.

### Alternatives considered

| Option | Strengths | Weaknesses |
|---|---|---|
| A, one solid underline | Simplest | No difference between a large spring tide and a king tide |
| **B, two underline weights** *(chosen)* | Keeps the underline the request described; shows two levels; moves no text when marks arrive late | Two levels to explain in the legend |
| C, wavy underline | Reads as water | Needs space reserved under every height |
| D, underline plus a word | Explains itself | Busier; moves text when marks arrive after the first render |
| E, year-range bar | Most informative | Most visual weight; a bar under every height |
| F, highlighter tint | Very visible | Not an underline |

The proposal had been 10% and 2%. At 20% and 5% about one tide in five is
marked over a year, concentrated around spring tides: in the 24–28 November
2026 Seattle example, 7 of 10 high tides and all 4 nighttime low tides are
marked, 8 of them at the 5% level. Neap weeks still show no marks.

### What this settles, and what it does not

- Settles the presentation, the two levels, the thresholds and the colours. The
  specification and the Option B mockups are updated to 20% and 5%.
- Unblocks `extremity-indicators`; the indicator still has to be built.
- Does not authorize building it in this pull request, a test deployment, or a
  production release.
- The provider work in the specification is unchanged: NOAA and CHS in the
  browser, Bureau records at import, FES records on demand or precomputed. The
  on-demand-versus-sidecar choice for FES is an implementation detail recorded in
  the specification, not a question for the user.

## 2026-12-18 — Do the NOAA and CHS extremity marks work for visitors?

**Yes.** After searching on the deployed Site in an ordinary browser, the user
reported: “Seattle and Halifax Canada work well.”

This was the one acceptance check automated tests could not make: CHS rejects
requests from headless browsers (HTTP 500, no CORS header), so the 2026-11-25
hosted verification could not reach the CHS station from its test browser. The
Bureau (Brisbane Bar) and FES (Galway) paths had already passed on the test
Site. With this report, all four sources have been checked on a deployed Site.

### What this settles, and what it does not

- Settles hosted acceptance of the particularly high and low tide marks for
  NOAA, CHS, the Bureau and FES, and completes
  `verify-extremity-on-test-site`.
- The check was made on the Site as deployed before #754. That change (NOAA and
  CHS catalogues loading independently) is on `main` and reaches the Sites with
  the next test deployment and production release; it changes behaviour only
  when one provider's catalogue fails.
- Automated browser checks of CHS remain impossible while CHS rejects headless
  browsers. Nothing here changes that.
