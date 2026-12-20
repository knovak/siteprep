# Flings gathering rehearsal

A fictional-data application with organizer/member gathering journeys,
scoped discussions, event polls and attributed payment records. Organizers can list assigned gatherings,
add member profiles, invite or withdraw members from existing activities, open
read-only previews, and close or reopen a gathering. Members accept or decline
invitations, see permitted details and correct their own profiles. Organizers can also create and rename flings, draft/publish/cancel and reorder
activities, and create or edit events with explicit timezone handling. Organizers
can rename themselves and add or remove co-organizers, with the last-organizer
protection enforced on the server regardless of the interface. Organizers can
correct member profiles, with stale drafts rejected instead of overwriting a
newer edit. The acceptance receipts below separate local journeys from the later
hosted and pilot checks.

## Run locally

Use Node 22.13 or later. From this directory:

```sh
npm ci
npm run dev:local
```

Open `http://localhost:5187/`. The launcher creates an owner-only, ignored
`.dev.vars` with a fresh random secret, applies the committed migrations to a
local D1 database, then starts the server. It does not create a cloud database or
Site. Keep the exact origin: the fictional organizer endpoints require explicit
local mode, a loopback hostname and the configured origin. `.env.example` lists
the environment keys without a usable secret. Existing local fixtures are never
reset when a rehearsal opens again.

The installed `@openai/create-sites` 0.3.0 scaffold supplies Vinext, React, D1 and
shadcn. `package-lock.json` pins the installation. `.openai/hosting.json` declares
the logical `DB` binding and this initiative’s separate test Site project ID. The placeholder
UUID in the local configuration selects local storage only. Runtime state,
secrets and generated builds are ignored. Outside explicit private-test mode, hosted organizer sign-in remains unavailable
until the live identity adapter in Phase 6 exists.

## Database and permission model

`db/schema.ts` and `drizzle/` define 23 tables. Compound foreign keys prevent
cross-fling member/code/session and activity/event/invitation relationships.
Assignments and invitations have unique composite keys. Profiles use revisions;
organizer assignments never arise from matching email addresses or membership.
Audit events contain actor, object, action, time and the affected profile
revision where applicable, without contact copies, code values or credentials.

`lib/access.ts` owns domain rules. Every protected batch checks current
assignment or session/member/code authority in the same D1 transaction as its
writes. A temporary row in `guards` has `CHECK(ok=1)`; a false precondition
attempts to insert zero, fails that constraint and rolls back the whole batch.
This also handles an ordinary rejected revision after an earlier write. Do not
replace this with a conditional update whose zero affected rows are ignored.
Successful batches remove their guard rows. Last-organizer removal counts and
deletes within that same batch.

D1 documents transactional rollback for failed statements in
[`batch()`](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch).
Tests run the actual [Miniflare D1 implementation](https://developers.cloudflare.com/workers/testing/miniflare/storage/d1/),
apply all committed migrations and compare persisted records after failures and races.
No database mock establishes this proof. An operation committed before removal
can remain in history; removal prevents later authorized writes and does not
recall completed work.

## Member links and sessions

Codes contain 256 random bits. Store a SHA-256 digest and an AES-GCM sending
copy, protected by a runtime key outside the database. Reuse the newest eligible
code for 14 elapsed UTC days; concurrent renewal produces one current code.
Older unrevoked codes still exchange until their own 35-day boundary. Authorized
reads and issuance purge sending copies at the 14-day boundary; revocation
purges immediately. Only issuance can decrypt an eligible copy. Keep the digest
and revocation metadata for originating sessions.

Exchange starts a separate fixed 35-day session. A day-34 exchange can therefore
remain usable to day 69 even though its originating code stops exchanging on
day 35. Single-code revocation invalidates that code's sessions; emergency
replacement/removal changes the membership generation and invalidates every old
code/session. Emergency replacement and removals require explicit confirmation
in the organizer API.

The page removes the fragment with `history.replaceState` before its first
request. The API uses per-fling HttpOnly, SameSite=Strict cookies, adding Secure
over HTTPS. Plain HTTP works only at the explicitly configured local origin.
All mutation requests need a matching Origin; authenticated writes also need a
session-bound HMAC anti-forgery value. Exchange requires a custom header and is
limited to 20 attempts per client/fling/minute. Hosted exchange requires the
Worker-provided client address. Do not expose this behind an untrusted proxy
that accepts caller-supplied `cf-connecting-ip`.

Every page retains its expected member and passes it in API paths. Opening a
different member in the same fling cannot change a stale page's actor. Focus and
back/forward restoration clear the rendered profile before rechecking. Private
API responses use `Cache-Control: no-store, private` and vary on credentials;
the document uses a no-referrer policy. There are no third-party member-page
assets. Never log request bodies, cookies, fragments or returned issuance codes.

## Profiles, projection and preview

Profiles accept email, text or both, with optional missing delivery details
visibly marked incomplete. A closed fling still permits profile corrections.
The same contact in another fling remains independent. Stale revisions fail
instead of overwriting another save.

`projection()` is shared by actual member and organizer preview contexts.
Uninvited/withdrawn and draft activities are absent; invited/declined members
receive summaries; accepted members receive participant detail; cancelled
activities retain a cancellation notice. Other members' contacts and code
records are absent. Preview uses a separate short-lived, read-only ticket and
cannot acquire member credentials or mutate even if an organizer cookie is
also present. The organizer interface now supplies the preview entry action. Preview
navigation acquires a separate ticket and never exchanges it for a member
session.

The member page registers the optional `update_member_profile` WebMCP tool. It
validates the four form fields, uses the same save function and revision checks,
and updates visible state before returning. It cannot change the member or
fling. Unsupported browsers keep the form; registration grants no authority.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
# with dev:local running and the pinned Playwright browsers installed:
npm run test:browser
```

The evidence record is `test/evidence/phase-1.md`. Browser receipts contain no
links, cookies or profile contacts. Lint covers the authored application, domain,
HTTP, scripts and tests. The stock shadcn component catalog and its stock mobile
hook are excluded from lint: the pinned scaffold reports existing component
accessibility/compiler-rule diagnostics there. They remain in TypeScript and
application-build checks; the actual form's labels, keyboard operation and
read-only preview are exercised in the browser.

The scaffold's dependency audit has unresolved advisories, including high
severity findings (`test/evidence/dependency-audit.json`). This is a local
fictional rehearsal, not a clean production-security attestation. Before Phase
6 hosting, refresh the framework/toolchain pins, reassess reachability and repeat
all checks. Do not use force-fix suggestions that downgrade Drizzle or switch
Miniflare to an alpha without verifying compatibility. Provider identity,
backups/retention, recovery, outside-member access and real recipients remain
the plan's later prerequisites.

## First Phase 2 increment

Open `/organizer` and select fictional Casey, Rowan or Sam. The server returns
only assigned flings; ordinary membership does not confer organizer access.
Every organizer page keeps its expected organizer identity in memory and sends
it with requests. A changed organizer cookie is rejected instead of silently
changing the actor of a stale page. Initial actions wait until hydration and
the first workspace check finish. No hosted identity has been enabled.

`lib/journeys.ts` extends the existing authorization batches. Invitations,
member responses and closure/reopening check the fling's current revision in
the same transaction as their writes, then increment it. This deliberately
serializes coordination across a fling: an intervening change requires reload,
even on another activity. Profile corrections retain their own independent
member revision. Child/fling relationships, current member activity and
published activity state are checked inside the invitation transaction.

Reinviting an accepted/declined member preserves their answer. Withdrawal
removes the activity from actual member responses immediately; reinviting a
withdrawn member returns to invited without revealing participant details.
Accept, decline and reaccept use the same protected projection as preview.
Closed flings reject invitation/response writes even from stale tabs; permitted
history and profile correction remain usable. Reopening preserves responses.
No coordination operation issues a member code, sends a message or changes a
payment. Events display the stored instant in the event's IANA zone even when
the browser is in another zone; authoring ambiguous local times is not yet built.

Run `node test/journeys-browser.mjs` against the local server in addition to
`npm run test:browser`. It records 18 organizer/member journeys across the
three fixtures, three browser engines and desktop/phone sizes. Its profiles use
fictional contacts only. Tests for polls, messages and payments on closure
remain with those later implementations; this increment does not claim full
T4/T5 or Phase 2 acceptance. See `test/evidence/phase-2.md`.

## Phase 2 authoring increment — September 11, 2026

The organizer workspace creates a new independent fling and its initial
assignment in one guarded transaction. `JourneyStore.author()` handles title,
activity, order and event mutations using the same current-authority, open-fling
and revision checks as invitations. Rejected cross-fling children, stale
revisions and closed-fling writes leave no partial record or audit event.
Activity ordering validates the complete unique ID set inside the transaction.
The generated third migration adds a constant-default `position` column;
existing activities retain their prior ID order until explicitly reordered.

Event forms store a UTC instant and IANA zone. `lib/event-time.ts` resolves
minute-precision local input independently of the viewer's zone and checks each
candidate by round-trip. Gaps are rejected; repeated times require choosing an
explicit UTC offset. Editing retains that chosen occurrence. Dates from 1900
onward are supported. Shared use in the form is convenience only; the server
revalidates the input. All event places/private details use the existing accepted
member projection; invitations show only summaries. Drafts remain organizer-only,
and cancellation preserves a notice while hiding participant details.

Run `node test/authoring-browser.mjs` after the existing browser suites. It creates
fresh fictional flings and exercises movie/meal grouping, a three-activity
weekend and concerts months apart, including real form saves, order, DST gap and
repeat handling, acceptance and cancellation redaction. It writes
`test/evidence/authoring-20260911.json`. This historical receipt constructs the
three gathering shapes inside one fling. The separate independent-gathering
matrix below checks three different flings and the subsequent profile controls. No action here sends, creates a hosted resource or changes identity
configuration.

Organizer focus rechecks preserve an open authoring draft while verifying the
same expected organizer with the server. Only the newest refresh may replace
the snapshot. Every draft keeps the revision captured when editing began;
refreshing never gives that draft a newer revision. A competing save therefore
causes a conflict and requires reopening the editor. Authorization failures
still clear the workspace. This avoids losing a click or draft to a transient
focus refresh and prevents stale-form overwrites.

## Event details and fling settings — September 11, 2026

**Edit fling details** saves the title, member-visible description and default
IANA time zone. The default pre-fills new events; it never converts an existing
event. Existing and new flings initially retain the earlier form default,
`America/Los_Angeles`, until an organizer changes it.

Events have an optional end date/time in the event's zone, invitation-visible
location text, and separate participant-only location name, address and link.
Both endpoints use the same gap/repeated-time resolver. An end must resolve to
an instant strictly after the start; omitting it leaves the duration unknown.
The server validates these fields before the guarded transaction. Links accept
only absolute HTTP/HTTPS URLs without embedded credentials and open with no
referrer. Member and preview responses return participant location fields only
for accepted invitations to published activities. Decline, cancellation and
withdrawal apply the same redaction as participant details.

Migration `0003` adds fields without rewriting legacy event instants, zones or
free text. Existing ends and update times remain unknown (`NULL`); new saves
record the injected server clock in `changed_at`. Member pages display both
endpoints and the latest save time in the event's zone. Saving updates the
fling revision and audit atomically and creates no code or outbound message.

Run `node test/event-details-browser.mjs` for six additional desktop/phone
journeys across Chromium, Firefox and WebKit, with a Tokyo viewer. The receipt
is `test/evidence/event-details-20260911.json`. These event-specific checks
complement the independent-gathering matrix below. Hosting and later
coordination capabilities remain separate plan steps.

## Organizer profile and assignment controls — September 11, 2026

Any organizer can rename themselves from the workspace page (`Your organizer
profile`); the name is not fling-scoped and appears next to them wherever a
fling lists its organizers. An organizer's own overview now also lists every
organizer assigned to that fling, so a co-organizer's name is visible without
guessing.

**Assignment controls** let an organizer add a co-organizer by their existing
organizer ID and remove one, both behind a confirmation. Adding checks the
target ID actually exists and is not already assigned, in the same guarded
transaction as the insert; removing keeps the existing last-organizer
protection (`removeOrganizer` in `lib/access.ts`, unchanged by this increment)
so the interface disables that button for a sole organizer and the server
refuses the same removal if it is attempted directly. Like every other guarded
precondition in this app, a rejected assignment change returns the same
generic 409 and resets the workspace view rather than a specific inline error

- reloading shows the unchanged list, never a half-applied assignment.

Run `node test/assignments-browser.mjs` for six desktop/phone journeys across
Chromium, Firefox and WebKit. The current receipt is
`test/evidence/assignments-20260912.json`; the September 11 receipt remains the
historical Chromium-only result. The suite cancels an addition, confirms that
no assignment appeared, then adds by keyboard confirmation. Removing the last
organizer remains rejected by the server.

## Independent gatherings and member corrections — September 12, 2026 (UTC)

**Edit profile for …** opens a membership's name, email, phone and delivery
preference. Cancelling leaves the record unchanged. Saving uses the existing
organizer-authorized profile endpoint and the revision captured when editing
began, including when the fling is closed. Focus refresh preserves that draft's
revision; an intervening member edit rejects the stale save and clears the
editor. Reload shows the current record. All corrections apply only to the
selected membership and send nothing.

Adding a co-organizer first opens an explicit confirmation identifying the
entered organizer ID and the access it grants. Cancelling issues no assignment
request. The selected ID is held in the confirmation until the organizer
confirms or cancels; the existing server checks still validate the assignment.

Run `node test/independent-gatherings-browser.mjs` against the local server.
It creates three independent flings per browser/viewport pair: a movie and meal,
a wedding weekend with separately invited activities, and concerts months apart.
It authors their activities, times, end times and locations through forms, then
exercises member responses, profiles, preview parity, closure and role isolation.
The same browser keeps three membership sessions open with matching initial
contacts. Cross-fling child substitution, preview writes, and writes from a
removed organizer are refused. Its receipt records 18 gathering journeys in
`test/evidence/independent-gatherings-20260912.json`; raw member/preview links
and session credentials never enter that receipt.

Use the pinned Playwright installation and all three browser binaries. Existing
`browser.mjs`, `journeys-browser.mjs`, `authoring-browser.mjs`, and
`event-details-browser.mjs` remain the access, seeded invitation/closure,
daylight-saving entry, and event-detail regression suites. Run browser suites
sequentially against one fictional local database; the assignment suite restores
the fixture organizer's display name after each journey. No part of this harness
activates hosting or sends to recipients. Later T5 poll/payment/message closure
checks stay with their Phase 3/4 capabilities, and human acceptance stays in
Phases 6/7.

## Phase 3 coordination — September 12, 2026 (UTC)

The coordination panel is available on organizer, member and read-only preview
pages. It contains discussions for the whole fling, an activity, or an event;
event polls; and individual event payment allocations. The same existing
session, expected-member, organizer-assignment and request-forgery checks protect
its API. `lib/coordination.ts` adds domain operations to the gathering store.

Every coordination mutation checks current authority, open-fling state, the
form's opening fling revision, parent relationships and the operation's
preconditions within one D1 batch. It increments the fling revision and records
its audit event in that batch. A newer invitation, vote, post, ledger change or
closure invalidates a stale draft; reloading does not update that draft's
opening revision. Forms cannot be started while the preceding save is pending.
Read projections take one authority-checked database snapshot. A read-only
preview receives its selected member's projection, never organizer history.

### Discussions

Whole-fling posts are readable by every active member. Activity/event posts
require an accepted invitation to the published activity. An assigned organizer
can use every scope in their fling, including drafts. Posts retain the author's
name at posting and creation time. The author may edit while open; the old body
and editor remain in organizer-only history, and members see an edited marker.
An organizer can hide a post only with a reason. Members then receive an empty
body and a hidden notice; organizers retain the body and audit history.

Text is rendered as text, with only absolute HTTP/HTTPS links made clickable.
Links reject embedded credentials and use no-referrer/no-opener behavior.
Personal member/preview URLs and code fragments, including percent-encoded
forms, are rejected in shared text and payment links/notes. This is not a
promise to recognize arbitrary secrets pasted without a recognizable URL.

### Polls

An organizer chooses an event, a single- or multiple-choice question, 2–20
unique options, an optional future deadline and an explicit subset of accepted
members. The server rechecks that subset when saving. The deadline is entered
in the organizer browser's local time and stored as a UTC timestamp.

Members see their own current choices; aggregate totals appear only after
explicit closure or the deadline. Organizers see named current and historical
responses. Votes append immutable submissions, with the fling revision and
invitation generation. Decline/withdrawal changes that generation; reacceptance
never reactivates an old vote. Reinviting an already accepted member preserves
their answer and vote. Removing a member also excludes their current tally.

Option changes use **Replace poll**, preserving and closing the predecessor and
starting a new poll without responses. This preservation rule also applies
before the first vote. Closed polls reject writes and stay closed when the
fling reopens. The page refreshes deadline status on refresh; the server checks
the current clock for every attempted vote.

### Payment records

Each allocation names one accepted member, event, amount and supported currency
code. Amounts are explicit integer minor units, such as USD cents or JPY yen;
there is no automatic split or conversion. Each amount and resulting balance
is bounded to 1,000,000,000 units. To allocate different amounts to several
members, create one request for each member. Optional outside payment links
open the external service and never record success.

A member sees only their own requests and can append a report. An organizer
confirms all or part of a particular report, with a reason/reference. Confirmed
amounts cannot exceed that report or make the balance negative. Reports show
their confirmed and still-unconfirmed portions. Corrections (signed balance
adjustments), waivers and refunds are separate attributed records. Refunds
cannot exceed confirmed money less previously recorded refunds. Corrections
repair the obligation; they do not rewrite or erase a prior claim.

Decline, withdrawal and cancellation retain the member's payment history and
balance. They do not confirm, refund or delete anything. A closed fling rejects
all ledger mutations, including reports; reopening restores the ability to act
without changing history. The application does not collect funds or store
bank/card credentials.

### Schema and verification

Migration `0004` adds seven coordination tables and an invitation generation.
Compound foreign keys enforce each event's fling/activity, each poll's members,
and each payment allocation's fling. Older invitations start at generation zero;
there are no old votes to reinterpret. Historical post revisions, poll responses
and ledger entries are append-only through the application API. Future authorized
whole-fling deletion and recovery remain Phase 5 work.

Run `npm test` and `node test/coordination-browser.mjs` with the local server
running, in addition to the existing regression suites. The new suite uses
fresh fictional flings and three engines at desktop/phone sizes. Its receipt is
`test/evidence/coordination-20260912.json`. It keeps temporary screenshot
credentials only in the ignored `.wrangler/qa/` directory with owner-only files;
no member code, contact, cookie or preview URL is written to the receipt.

Phase 4's reviewed-message handoff is next. Hosted identity, dependency
remediation, outside-member access and human pilot evidence retain the later
plan gates. This increment creates no Site and has no sending integration.

## Phase 4 first increment: message audience review — September 12, 2026

The organizer page's **Message audience** form resolves the current recipients
before any message is prepared. Choose all active members, current activity
invitees (including accepted and declined responses), or accepted activity
members. Further restrict the group to individuals, unanswered invitations,
unanswered members of an open poll, or outstanding payments. Individual
selection intersects the chosen group; it never expands it. Activity groups
consider payment obligations in that activity, while the all-active group can
include outstanding obligations anywhere in the fling.

Delivery channels either follow each profile's preference or restrict the
result to email or text. A restriction never substitutes another channel.
An incomplete notification profile is omitted as a whole, with a visible reason;
this includes a both-channel profile missing one required contact. Each complete
membership/channel stays separate. Duplicate email destinations compare without
case; phone numbers use their stored international form. The interface names
shared destinations for review and never merges memberships.

`AudienceStore.audience()` in `lib/audience.ts` uses one authority-checked D1
snapshot for profiles, invitations, poll eligibility/votes and ledger balances.
An unanswered-poll filter intersects the poll's reviewed subset with current
accepted invitations; an empty, absent or retired vote counts as unanswered.
Closed/expired polls are unavailable for this filter. Payment reports do not
reduce outstanding balances until confirmed. Declined members may still appear
in an all-active payment audience, because their debt remains in history.

The organizer-only `POST /api/flings/<fling>/organizer/audience` uses the existing
origin, CSRF and expected-organizer checks. Its inputs are `revision`, `group`
(`all`, `invitees`, `accepted`), `filter` (`none`, `individuals`,
`unanswered-invitation`, `unanswered-poll`, `outstanding-payment`), `channel`
(`preference`, `email`, `text`), and the applicable `activity`, `poll` or
`individuals` IDs. Current assignment, open state and the supplied fling revision
are checked in the snapshot. Unsupported choices, foreign IDs, repeated IDs and
missing required selections are refused.

The result contains selected-membership counts, individual membership/channel
rows with current profile revisions and destinations, explicit omissions, shared
contact groups, and the permitted form choices. It contains no member code,
preview token or member link. Display keys identify the membership/channel in
this preview; they are not approved delivery IDs. A fling revision or member
profile revision change clears the previous result when the workspace refreshes.

This increment creates no message batch, approval, prompt, code or send outcome.
The existing access-store cleanup may still purge expired code ciphertext during
an authorized read. The result is transient and cannot authorize later export:
Phase 4 still needs immutable approved text/revisions, protected link material,
exact prompt export, the optional discussion post and reconciled result reporting.
No new account, secret, schema migration or deployment target is introduced.

Run `npm test` and `node test/audience-browser.mjs`. The new browser receipt is
`test/evidence/audience-20260912.json`; a separate coordination regression receipt
preserves the six existing coordination journeys without replacing their earlier
record. Screenshot-only context state stays in ignored owner-only files under
`.wrangler/qa/`. The former 60 gathering/access regression journeys remain the
Phase 3 receipt; this increment does not claim to have rerun all of them.

## Exact message review and prompt export — September 12, 2026

After reviewing recipients, enter a single-line email subject, exact shared
text and optional personal notes. **Review exact messages** prepares a batch
with one to five individual deliveries and shows each destination, message and
personal link. Email and text for the same membership use one current code.
Review omissions and explicitly acknowledge shared destinations before
**Approve these exact messages**. **Copy sending prompt** then rechecks the batch
and exports escaped JSON with fixed instructions. It never starts another app
or reports a message sent. If clipboard access fails, select the returned text
manually. Clipboard/LLM exposure, the sending boundary, wrong-account checks and
unknown-outcome precautions appear beside the action.

Message history survives reloads; it retains redacted content, approval/export
times and unknown outcomes. Only the preparing organizer may copy that batch.
Another organizer may read its redacted history but cannot acquire a competing
handoff for it. An approved batch can be recopied while current. Changed
recipients/permissions, closure, code expiry/revocation or a poll deadline require
new review. Preparing again creates another batch; it is never an automatic
retry. An exported copy cannot be recalled by Flings.

Implementation and API details are in [the message technical document](../../MESSAGES_TECHDOC.md).
Run `npm test` and `node test/messages-browser.mjs` with the local server, plus
the existing audience and coordination browser suites. Screenshot-only state
stays in ignored owner-only `.wrangler/qa/` files. The new browser test stubs
clipboard access and saves no contact or bearer-link values in its receipt.
The schema now has 21 tables. Optional linked discussion posts, imported result
preview/reporting and explicit selected retries remain the next Phase 4 work.


## Reported delivery outcomes — September 13, 2026

Open **Message review history**, then **Report delivery results** for an exported
batch. Paste the external result JSON or use the template, inspect the preview,
and confirm the reported outcomes and claimed evidence. Missing rows keep their
previous outcome, initially unknown. A correction appends a new attributed report;
older reports stay in history. These are reports, not verified recipient receipts.

The server rejects duplicate imports, invalid IDs/statuses, changed previews and
competing confirmations without partial writes. History survives personal-link
expiry/revocation, and recording clears a displayed prompt. Full-batch recopy stops
after any report; selected retries and the optional linked discussion post are
still pending Phase 4 work. Check account history before preparing further sending.

See `../../MESSAGES_TECHDOC.md` for the result JSON contract, migration `0006`,
preview-token lifetime, attribution and history rules. Run `npm test` and
`node test/message-results-browser.mjs` with the local server. No result or test
starts Gmail, Messages, an external LLM or a real send.


## Private test deployment — September 13, 2026

**Test:** https://flings-test.ken-novak.chatgpt.site (owner-only). Sign in with
ChatGPT, then choose an example member or open the organizer rehearsal and
choose Casey, Rowan or Sam. The three original gatherings contain fictional
people and contacts. Edits persist in this test Site’s separate D1 database;
opening the rehearsal again never resets them. Use fictional data here.
**Production:** not released yet.

The requested deployment uses `build: sites-app` from this directory. The
`.openai/hosting.json` test project ID and logical `DB` binding identify the
separate host/database; they are not secret or a production target. All seven
committed Drizzle migrations travel in the Sites archive. Sites manages
`FLINGS_MODE=private-test`, the exact `FLINGS_ORIGIN`, and a generated secret
`FLINGS_SECRET` outside source control. Local development still uses explicit
loopback-only `local` mode and its own secret/database.

Private Sites require ChatGPT sign-in before the Worker. In `private-test` mode,
every API request also requires the dispatch-provided stable Site user ID and
the configured HTTPS origin. Test organizer/preview tickets bind to that user ID;
changing the visitor invalidates them. Existing assignment, member capability,
CSRF, current-state and preview read-only guards still apply. Never expose this
Worker through an alternative proxy that accepts caller-supplied identity
headers. Keep this Site owner-only; sharing/publication or real-user onboarding
requires the later plan’s explicit access and identity work.

Choosing a fictional organizer is a rehearsal feature, not an implementation of
independent real-organizer sign-in. Member links on this private test Site still
encounter the platform sign-in gate, so this does not prove login-free outside
member access. It does not complete Phase 6, recovery, the authorized pilot,
selected message retries or the optional linked discussion post. No messages
are sent by opening, editing or reviewing the test app.

The hosting update pins React/React DOM/React Server DOM to 19.2.8, Vinext to
1.0.0-beta.9, its RSC plugin to 0.5.34, and Vite to 8.0.16. The dotenvx tool’s
compatible Undici dependency is constrained to 7.29.1. The hosting update
cleared the production dependency findings at that time. On December 19,
2026, `npm audit --omit=dev` reported 52 findings, including 11 critical
and 10 high. Review compatible upgrades and deployment exposure before
using real data. The earlier React update addresses
[the server-function denial-of-service advisory](https://github.com/advisories/GHSA-wx67-qw84-cm4g).

Use the repo’s `deploy-test` skill for future refreshes, preserving this private
test target. Build and package from an isolated copy rooted at the Sites source
repository, then record the actual successful test deployment with the initiative
CLI. Never point this manifest at another initiative’s Site or database.

## Optional discussion with a reviewed message — September 14, 2026

After reviewing recipients, select **Also post to one discussion**, choose the
scope and enter shared discussion text. **Use core message in discussion**
copies only the core text. Review current member readers, organizers and exact
shared text separately from the direct messages, then confirm both reviews.
Approval creates one attributed discussion post. Use **Refresh coordination**
to see it; copying and reporting never create another post.

The post starts with **Notification prepared** and unknown outcomes. Reported
counts follow the latest delivery reports without revealing contacts, private
notes, personal links or app evidence to members. Organizers can open the linked
batch history. Post edits do not alter approved message history. Selected
retries remain pending; no real sending is performed by these controls.
See `../../MESSAGES_TECHDOC.md` and `test/evidence/message-discussions-20260914.md`.

## Retry selected deliveries — September 14, 2026

In an exported batch's **Message review history**, use **Retry selected
 deliveries** after stopping the external run. Select only deliveries you have
confirmed were not sent by inspecting the correct Sent or conversation history.
Write what you checked for each delivery, confirm both checks, then choose
**Review selected retry**. Review the exact selected messages and destinations
before **Confirm and copy selected retry**. Leave uncertain outcomes alone.

The retry keeps the original messages and delivery IDs, adds an attempt number,
and leaves the existing discussion post in place. Copying changes selected
outcomes to unknown; it sends nothing. The result template carries the current
attempt for each delivery. Old reports cannot overwrite newer attempts. Retry
history records who exported it, when, and their inspection observations; these
are claims, not independent verification. Recopy is available only while that
attempt has no later report/retry and the original review and links remain valid.

The database now has 26 tables and nine additive migrations. See
`../../MESSAGES_TECHDOC.md` for the JSON contract and compatibility rules, and
`test/evidence/message-retries-20260914.md` for local checks. Editable recovery
and the later hosted/pilot acceptance remain separate work.

## Save a gathering copy — September 14, 2026

In an assigned gathering, open **Save a copy of this gathering**, acknowledge
that the file contains unencrypted personal data, and choose **Prepare JSON
export**. Review its count/redactions, then **Save JSON file**; browser download
settings or Save Link As choose the folder. Preserve the original before editing
a migration copy. The panel links a field guide, strict version-1 schema and
complete fictional example. Closed gatherings may be exported.

The snapshot includes 22 business-record collections, with credentials and
personal links excluded. Preparing again or changing organizer clears the
in-memory link. A saved file cannot be recalled. Restore and deletion remain pending, so this is not yet a proven restore path.
The edited-file checker described below is available. See
`../../RECOVERY_TECHDOC.md`. Run `node test/recovery-export-browser.mjs` with the
local server to verify downloads on desktop/phone in Chromium, Firefox and WebKit.


## Check an edited backup — September 14, 2026

Open **Check an edited backup** in an assigned gathering, choose an edited copy
of a version-1 JSON export, and press **Check backup file**. The original should
remain saved separately. The upload is checked in memory and not stored. A valid
file returns counts; invalid files return up to 100 field paths and explanations
without echoing uploaded text. Paths count array positions from zero. Clear the
file/result before leaving a shared screen. Replacing the file, clearing it,
leaving the page or changing organizer invalidates a pending result.

Checks cover declared fields/types, record identities and relationships,
gathering boundaries, times/zones, historical roles, polls/votes, payment history,
message manifests/retries, redaction paths and personal links. Unsupported
versions, more than 10,000 records and files over 8 MiB fail. This is not an
importer or proof that an edited file is trustworthy. It creates no records,
grants no organizer authority, revives no access links and sends nothing.
The separate mapping and confirmation flow below performs an atomic restore.
Provider backup retention and the remaining hosted T11/T12 evidence stay in Phase 6. See `../../RECOVERY_TECHDOC.md` for the
contract and limitations. Run `node test/recovery-check-browser.mjs` against the
local server for six desktop/phone journeys in Chromium, Firefox and WebKit.

## Preview organizer access for a restore — September 14, 2026

After checking a backup, choose **Load organizer choices**. For each historical
organizer, explicitly choose **History only** or one of the existing organizer
accounts assigned to the gathering you opened. Matching names never grant
access. Historical names without assignments in the backup stay as history;
your current organizer account remains included so the proposed copy would be
manageable. Choose **Review restore preview** to see the imported inventory,
proposed access and exclusions. No gathering or access grant is created yet.

Changing a choice clears the old preview; replacing/clearing the file or changing
organizer also clears choices and ignores late responses. Nothing is saved to
the server or browser storage. Confirmed restore and deletion are described below. See `../../RECOVERY_TECHDOC.md` and run
`node test/recovery-preview-browser.mjs` for the new interface checks.


## Confirm restore and delete a gathering — September 14, 2026

After reviewing the proposed inventory and accounts, check the acknowledgement
and choose **Confirm and create restored gathering**. Reviews expire after ten
minutes and are invalidated by changing the file or organizer choices. The
server rechecks the file and current accounts and creates all records or none.
Open the resulting link to manage the separate gathering. No old member access
is revived; issue a new member link only when deliberately needed. Imported
message outcomes are read-only history and cannot be sent, retried or reported.

**Delete this gathering…** requires its exact title and explicit confirmation.
Deletion removes active records and access for that gathering together; it keeps
other gatherings and real organizer accounts. Save a backup beforehand if needed.
This does not remove downloaded copies, external messages or provider backups.
Uploads are never persisted on the server. The provider-specific backup retention
and recovery/deletion procedure remains a prerequisite to real personal data.

See `../../RECOVERY_TECHDOC.md` for the signed review, identity mapping, migration,
transaction and replay controls. `test/recovery-restore.test.ts` checks actual D1
rollback, access races, isolated records, no credentials, replay and deletion;
`node test/recovery-restore-browser.mjs` covers the complete desktop/phone flow.

## Native ChatGPT organizers — September 15, 2026

In native mode, open the organizer workspace and use **Open my organizer
workspace** with the approved ChatGPT account. The first visit registers that
account; later visits reuse its pinned platform identity. Each account initially
has no assigned gatherings. Create a fictional fling to test it; the fictional
Casey/Rowan/Sam accounts are separate and cannot be selected in native mode.
Sign-out uses ChatGPT's own top-level route. A private Site's audience still
controls who may reach the app.

`FLINGS_MODE=chatgpt` and the server-side `FLINGS_ORGANIZERS` enrollment list
activate this path. Keep the exact HTTPS origin and existing secret. The legacy
`private-test` mode retains the fictional selector for local regressions; it is
not the native identity proof. See `../../NATIVE_AUTH_TECHDOC.md` for enrollment,
pinning, authorization and test commands, and
`../../notes/host-backup-review-20260915.md` for the documented recovery limits.

## Gathering editor keyboard focus

Opening the gathering, activity or event editor focuses its title input, including
forms inserted before their trigger in document order. Typing and background
updates do not repeatedly refocus the title. Save and Cancel return focus to the
opening button once saving finishes; a removed or disabled trigger falls back
to the Activities & events heading. Authorization failures still clear stale
workspace data through the existing organizer-page behavior.

`node test/authoring-focus-browser.mjs` runs six local D1-backed journeys in
Chromium, Firefox and WebKit at desktop/phone widths. It checks title entry,
Tab order, focus while typing, save/cancel return, renamed event triggers and
switching between editors. It does not establish screen-reader or full hosted
accessibility acceptance.

## Member recovery after a denied coordination request

A coordination request can fail after closure, a stale revision or revoked access.
The member page clears its stale projection and retains the error outside the
unmounted coordination panel. Reload member page rechecks the original member
identity using the current session; it never adopts a different member from a
new cookie. A successful refresh clears the old error, while revoked or mismatched
sessions stay denied. This allows permitted contact corrections in a closed fling
without allowing coordination writes.

`node test/member-recovery-browser.mjs` is a local-only fictional test using the
actual HTTP layer and local D1. Six desktop/phone journeys across three engines
cover rejected stale votes, unchanged poll records, reload, closed profile edits,
reopening, revoked credentials and a different membership cookie. Credentials
remain in memory and are excluded from the recorded receipt.

## Coordination editor keyboard focus

Opening a discussion, poll or payment form focuses its first enabled field.
Cancel and a successful save return focus to the action that opened it. If the
action has disappeared, as after hiding a post, focus moves to Discussions,
polls & payments. Changing fields does not repeatedly move focus.

The existing `node test/coordination-browser.mjs` journeys verify organizer and
member focus together with coordination behavior. Set `FLINGS_EVIDENCE` to a
new receipt path when preserving earlier evidence. The implementation and
coverage are described in `../../COORDINATION_TECHDOC.md`.

## Native validation scroll spacing

Organizer and member workspaces capture native invalid-field events through
`lib/validation-focus.ts`. After the browser focuses the first invalid control,
the helper centers its field container, keeping the preceding label and focus
outline inside the viewport. Later invalid controls cannot steal the scroll;
removed or no-longer-focused controls are ignored. Native validation messages,
focus and server validation remain in place. CSS scroll margins alone were
insufficient when the control already intersected the viewport but its label
was clipped.

`test/native-validation.mjs` submits an empty form through its real Save button
and checks the invalid field's focus, native validation message, label position
and control bounds. The authoring-focus and coordination browser suites use it
for Event title and Payment description at desktop/phone widths in all three
engines. Both suites accept `FLINGS_EVIDENCE` for a new dated receipt. These
geometry checks are separate from a screen-reader walkthrough and full T12
acceptance.


## Reopening a member link in the same tab

A new code or preview fragment on an already open member page triggers a full
reload, so the normal entry path removes the fragment and exchanges/checks it.
Previous profile drafts and child-panel state are discarded. Ordinary anchors
are unchanged. This fixes fragment-only navigation retaining the previous member
and displaying the new code in the URL. See `../../MEMBER_PROFILE_TECHDOC.md`.
The local browser matrix now covers deliberate member switching, a fresh session
when reopening the same link, and an invalid replacement hiding the prior profile.
Use `FLINGS_EVIDENCE` to preserve a dated receipt and `FLINGS_BROWSER` to select
one engine; the default still runs all three engines at desktop and phone widths.

## Member page error heading

When an error clears the member projection, the error screen includes an h1
named **Unable to open member page** before its existing alert text and recovery
links. Errors alongside a loaded projection retain the gathering heading instead
of adding another h1. The signed-out public entry/denial accessibility receipt is
`../../notes/hosted-public-accessibility-20261021.md`; it is limited to those
screens and does not establish authenticated or screen-reader acceptance.

HTTP access and coordination tests issue codes/sessions using the current time,
matching the HTTP store's clock; fixed historical domain-test clocks remain for
expiry-boundary tests. This prevents old fixtures expiring as calendar time moves.

## Hosted landing link — October 21, 2026

The native ChatGPT-mode landing page gives its organizer entry link a persistent
underline through `.organizer-entry-link`. The cue remains visible before hover
or focus; the existing keyboard focus outline and full navigation stay intact.
This is scoped to the landing link, with no identity or authorization change.
The dated hosted receipt in the initiative notes records the two-width visual
and keyboard checks separately from the automated link/contrast rules.

## Interrupted sign-in status — October 21, 2026

A malformed JSON response from the native status endpoint now reports
**Sign-in status is unavailable.** across browser engines. WebKit can reject
JSON parsing with a DOMException; the parser stage now converts that failure
explicitly instead of displaying the engine's technical message. Existing
identity/data clearing and Reload workspace behavior remain in effect.

The native resilience browser matrix asserts the error text alongside stale
state clearing and recovery. Set `FLINGS_EVIDENCE` to a dated receipt path to
preserve the historical default record. The anonymous hosted probe and its
read-only limitations are described in `../../notes/hosted-public-retry-20261021.md`.

## Participation limits and cascading invitations — November 12, 2026

Use **Manage participation** on any activity to keep it unlimited or set a
member limit, select invitees, order a cascading invitation queue and configure
an optional response timeout and late acceptance. Full activities show a closed
notice to unconfirmed invitees; the server prevents overbooking. Declines,
withdrawals and elapsed timeouts advance the ordered queue. Timeouts settle on
requests, with visible pages refreshing every 15 seconds; new invitations are
available on the next visit even after everyone has closed the app. External
messages still use the existing reviewed messaging workflow.

[Participation techdoc](PARTICIPATION_TECHDOC.md) explains storage, transaction
boundaries, preserved existing invitations and recovery-file compatibility.
Run `node test/participation-browser.mjs` for the new desktop/phone journeys.
## Page order, section bar and button variants — November 11, 2026

`../../notes/critique-20261111.md` lists the review this change came from.

The organizer page for one fling now runs: state, activities and events,
members and organizers, discussions/polls/payments, messages, then a
"Backup & deletion" section holding the three recovery panels. A
`nav.section-nav` under the state row links to `#plan`, `#members`,
`#coordination`, `#messages` and `#backup` and stays at the top of the window.
On the member page the invitations come first and the coordination panel sits
under them in the same column.

While the organizer workspace re-checks sign-in on window focus, its records
are still hidden with the `hidden` attribute, as before. The wrapper
`div.fling-body` now holds the height the records had (`min-height`, measured
when the re-check starts), so the document does not shrink and the scroll
position survives. Do not hide the records with `visibility: hidden` instead:
the stock Button has `transition-all`, which animates the inherited
`visibility`, and a button that is still mid-transition refuses focus. That
broke the return of keyboard focus after a coordination save in
`test/coordination-browser.mjs`. Organizer confirmations render in
`output.page-notice`, fixed to the bottom of the window; an organizer error
scrolls its alert into view. `html` carries scroll padding for the section bar
and the confirmation message.

`app/globals.css` no longer sets `background` or `color` on `button`. That
rule sits outside any cascade layer and overrode every Button variant, so
`outline` and `destructive` rendered the same as the default. Keep colour out
of that rule. `--input` and `--destructive` are mapped to the application
palette: control borders are at least 3.4:1 against the page, panel and card
backgrounds, and destructive text at least 5.9:1 against its tint. State
badges take a `state-<value>` class; the stylesheet capitalises and colours
them, and the stored lower-case text stays in the document.

The organizer page also refreshes itself every 15 seconds, added with the
participation controls. That timed refresh calls `refresh(true)`: it re-checks
sign-in and reloads the records without hiding them, and it skips a tick while
another refresh is running. Hiding the records on a timer took keyboard focus
out of the field being typed in and dropped keystrokes. A failed check still
clears the page. Use the plain `refresh()` for anything a person triggers.

`test/organizer-place-browser.mjs` covers this section: the order of the
sections, the section bar, three distinct button backgrounds, the scroll
position across a focus re-check, a confirmation shown inside the window, and
typing across a timed refresh. Like `browser.mjs` it accepts `FLINGS_BROWSER`
to run one engine, and it writes a receipt only when `FLINGS_EVIDENCE` names a
file.

Verified locally on Chromium at 1280 px and 390 px after merging the
participation change: `npm run typecheck`, `npm test` (191 pass),
`npm run build`, and twenty browser scripts run in order on a new local
database, with a pause before `browser.mjs` for the member-link rate limit.
Firefox and WebKit were not available for this change, so the three-engine
matrix was not repeated and no receipt under `test/evidence/` was replaced.
The earlier lint findings are listed in item C8 of the critique. On December
19, 2026, `npm run lint` passed with a documented exception for the existing
focus behavior when an organizer opens the participation form.
