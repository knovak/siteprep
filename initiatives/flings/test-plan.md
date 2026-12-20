# Flings test plan

September 10, 2026. This is planned verification, not test results. Each group
maps to the [implementation plan](plan.html), [specification](spec.html) and
numbered [objectives](objectives.html). Passing simulated sending does not
complete the live receipt objective.

## September 20 organizer member-profile focus receipt (UTC)

`notes/member-profile-focus-20260920.md` records a hosted T12 cancellation
focus defect and the correction for profile entry and save/cancel return.
The independent-gathering browser matrix now checks the renamed-member return
target alongside existing profile-conflict and independent-role checks. Local
and hosted evidence are recorded separately; full T12 remains open.

## Fixtures and evidence

Use three fictional flings: a movie followed by a meal in one activity, a
wedding weekend with separately invited activities, and concerts across months.
Organizers A and B share the wedding; A also organizes the outing and is an
ordinary member of C's concert fling. Give a member separate memberships in
two flings with matching contacts, and another member different contacts.
Include invited, accepted, declined, withdrawn, removed and incomplete profiles,
email/text/both preferences, duplicate destinations, private addresses and
multiple time zones. No fixture addresses or numbers may reach a real sender.

Inject time for exact code/session boundaries. Test pure domain rules, actual
database transactions, HTTP authorization and complete browser journeys.
Failure tests compare database state before/after, not only a displayed error.
Keep fixture seeds, commands, source commit, runtime/browser/OS versions,
pass/fail counts and redacted findings under `work/` or `notes/`. Never commit
member capabilities, contacts from the live pilot, credentials or copied prompts.
Record manual observations separately from automation and provider reports.

## Evidence by implementation stage

Phase 1 proves T1/T3 domain and HTTP rules with seeded invitations and a minimal
browser harness for T2 exchange/session behavior. Full organizer/member/preview
screens and the associated T1/T3 browser journeys remain Phase 2 work. Every
receipt names the layer exercised and lists deferred journeys. Test groups are
not marked wholly passed when only the domain or HTTP portion exists.

## T1 — Independent flings and roles

**Objectives 2, 4, 5, 10; Phase 1.** For every read and write, exercise assigned
organizer, member, preview, unrelated organizer/member and unauthenticated
requests. Substitute a child ID, membership ID and fling ID from another fling,
including guessed URLs, list pagination and nested requests. Responses contain
no other fling's private values and denied requests change nothing.

Organizer A's member role never permits concert administration. Removing A
from the wedding immediately revokes that assignment while the outing and
concert membership continue to work. Removing the final organizer is rejected
until another is appointed. Test stale signed-in tabs and direct API calls.
Production/test hosting cannot accidentally enable the development identity.

Race two removals of the last two organizers: exactly one organizer remains.
Race a protected write or session creation with revocation/removal. An operation
that commits after revocation must fail its current-authority check and leave no
partial records. Exercise both orderings against the actual database. Inject
both an SQL failure and a normal failed revision/generation precondition midway
through a compound change; both must roll back earlier effects.

## T2 — Member codes, sessions and revocation

**Objectives 4, 5; Phase 1.** Use a clock-controlled sequence at just before,
exactly at and just after each boundary:

| Journey | Required result |
|---|---|
| First issue and first exchange | At least 128 random bits; only a digest plus protected sending copy is stored. First-use time records the first successful exchange once; invalid requests do not set it. |
| Concurrent sends on days 0 and 14 | Same eligible code reused before day 14; one new current code issued atomically at day 14; both channels use it; rotation sends nothing. |
| Codes issued on days 0, 14, 28 | All three may exchange on day 28. Day-0 code stops exchanging exactly on day 35; later codes retain their own expiries. |
| First use on day 34 | New session works until day 69; day-0 code still expires on day 35. Ordinary visits do not extend either fixed expiry. |
| Reopen an unexpired link | Starts a new fixed 35-day session without login; opening another fling does not switch the first page's action context. |
| Revoke one code | All its sessions fail immediately; another unrevoked code's sessions remain usable. |
| Emergency replacement/removal | Every earlier code and session for that membership fails, including concurrent requests; other memberships are unaffected. |
| Sending-copy expiry | Raw code/handoff values cannot be read at the sending boundary or after revocation, even before a cleanup job runs. Necessary session revocation metadata remains. |

Inspect browser history, request/application logs, error reports, exports and
outbound referrers for raw codes. Check HTTPS exchange, HttpOnly/secure session
cookies, request-forgery protection and invalid-code rate limiting. Unknown,
expired, removed and revoked links give the same non-disclosing page. A
forwarded valid link behaves as that member, with the stated limitation visible.

Open member links for two flings in one browser, keep both tabs open, and submit
from each after exchanging the other link. Each acts only in its original fling.
Replace the session context with another member link in the same fling: a stale
page must reload or fail, never act as the new member silently. Test back/forward
navigation and cached responses without exposing the earlier profile.

## T3 — Profiles and preview

**Objectives 2-5, 10; Phases 1-2.** An organizer creates a profile; its member
edits name, email, number and notification preference without separate login.
Another membership with the same contact is unchanged. Validate incomplete
profiles and each channel preference without silently substituting an address.
Profile corrections still work in a closed fling, while coordination fails.
Concurrent edits require explicit conflict handling rather than lost updates.

For every invitation state, compare the actual member response and organizer
preview projection. Preview shows the selected name and notice, never a member
code or organizer-only controls. Direct preview attempts to edit a profile,
accept, vote, report payment, post, export a message or change roles all fail.

## T4 — Invitations, events and local times

**Objectives 1, 3, 5; Phase 2.** Build all three gatherings through the interface.
Verify independent event times/places, activity order and concert dates months
apart. A member invited to two activities accepts one and sees only its private
detail. Decline hides that detail; reaccept restores it while open. Withdrawal
removes access immediately. Drafts stay organizer-only; cancellation leaves
previous invitees a visible notice. Check response bodies as well as the page.

For daylight-saving gaps and repeated local times, require a corrected time or
explicit offset; round-trip the selected instant and IANA zone. The event's
zone stays visible when the viewer is elsewhere. Saving an event change updates
its changed time without creating an outbound message.

## T5 — Closure and reopening

**Objectives 1-5; Phases 2-4.** Close with pending invitations, votes, outstanding
amounts and an approved/exported message batch. Stale member and organizer tabs
cannot mutate coordination or generate a sending handoff. Allowed history and
profile correction remain usable. In-app handoffs become invalid and the UI
instructs the organizer to stop any external run; it never claims recall of a
copied prompt. Reopen and confirm existing responses/history survive, closed
polls remain closed and no messages or payment changes occur automatically.

## T6 — Discussions and polls

**Objectives 5-7; Phase 3.** Post and read at all three scopes with each role and
invitation state. Check attribution, editing markers, organizer hiding/audit
reason, safe rendering of HTML-like text and links without capability leakage.
Uninvited/declined members cannot retrieve participant discussion bodies.

Exercise single/multiple choice, subset eligibility, editable responses,
deadlines, closed polls and stale-tab votes. Members see their own selections
and aggregates only after closure; organizers see named responses and totals.
Changing voted-on options creates a replacement. Decline/withdrawal removes
active tallies without losing audit history; reacceptance requires a fresh vote.

## T7 — Payment coordination

**Objectives 5, 7; Phase 3.** Request explicit amounts from selected accepted
members in one currency. Only the member's own amounts are visible to them.
Check integer arithmetic, a partial report/confirmation, an erroneous claim,
correction, waiver and refund. Reports remain unconfirmed until the organizer
acts. Competing confirmations cannot double-count or create a negative balance.
History remains attributed and append-only. Click an outside payment link,
decline, withdraw and cancel an event: none silently confirms, deletes or refunds
an amount. No payment credentials enter application storage.

## T8 — Audience resolution and approved text

**Objectives 5, 8; Phase 4.** Cover all active fling members, current activity
invitees and accepted members, plus individuals and unanswered-invitation,
unanswered-poll and outstanding-payment refinements. Compare the exact manifest
against the fixture oracle, including removal, missing contacts, channel opt-outs
and email/text/both. Shared destinations require review, preserving distinct
membership URLs. Messages are individual, never a CC/group disclosure.

Use quotes, commas, Unicode, newlines and text saying to ignore instructions.
Round-trip JSON and compare subject/core/suffix/destination byte-for-byte with
approved content. Data cannot inject instructions or add recipients. Both
channels carry the same eligible member code. Contacts, invitation responses,
closure and code windows changed after approval require renewed review; no
silent replacement or new recipient is allowed. Two organizers racing approval
and export produce only one active handoff claim.

## T9 — Copying and reported outcomes

**Objective 8; Phase 4.** Copy and recopy: state becomes exported for sending,
never sent. Verify timestamp, earliest sending boundary, selected sender-account
instructions and the clipboard/LLM exposure notice. Delay past the boundary
or change eligibility: generating a new prompt requires a new review.
Explicitly demonstrate that already copied text remains outside Flings' control.

Use a simulated external run with success, failure, interruption and unknown
outcomes. Import valid results only after preview; reject wrong batch/revision,
unknown/duplicate delivery IDs and malformed statuses atomically. Preserve
reported evidence and actor; missing results stay unknown. Retrying needs
explicit delivery selection after the organizer checks account history.
No simulated result counts as recipient receipt or as proven duplicate safety.

Expire or revoke a code after approval and inspect every stored representation:
encrypted handoff bodies, raw-link fields, revision snapshots, audit events and
staging. Secret material is unavailable even if cleanup has not run, while the
redacted approval and imported outcome history remain readable. An eligible
reconstruction matches the approved payload fingerprint byte-for-byte; a purged
payload cannot be recopied or reconstructed from history without renewed review.

## T10 — Direct message plus discussion

**Objective 9; Phase 4.** Review differing direct and discussion audiences and
content. Private amounts, contacts and personal suffixes never enter the shared
post. Interrupt the approval transaction: either message revision, deliveries
and one post all exist, or none do. Its initial state is Notification prepared.
Report failed and unknown sends while the post remains readable; display each
outcome accurately. Recopying, importing twice and retrying never create a
second discussion post. Editing a post does not alter approved send history.

## T11 — Export, edited restore and deletion

**Objectives 2, 4, 5, 7-9; Phase 5.** Export while an organizer edits the fling;
validate consistent counts and relationships. Open the plain JSON, edit a
fictional event and profile, preserve the original and restore into staging.
Preview changes, map organizer authority explicitly and confirm a new fling.
Old flings remain byte-equivalent; all new IDs/relationships are mapped correctly.
Imported organizer names do not grant sign-in access; the importer retains one
working organizer. Imported results are history, not live sending evidence.

Reject unknown schema versions, excessive size, duplicate IDs, broken parents,
cross-fling references, invalid types/times/roles/polls/currencies and impossible
ledger arithmetic with record-level errors. Inject failure during final import:
there is no partially usable fling. Treat imported text as data, never SQL/code.

Search exports, staging and restored data for code values/digests, sessions,
secrets and live member links, including links embedded in free text. Restore
starts no sessions, revives no old codes, resumes no handoffs and sends nothing.
Explicit new link issuance remains separate. Exercise deletion, interrupted
staging cleanup and the documented provider backup recovery/deletion procedure;
distinguish active storage from downloaded files and external messages.

## T12 — Hosted operation, accessibility and recovery

**All objectives; Phase 6.** Repeat authorization, concurrent mutation, code
expiry, approval rollback and restore against the actual test Worker/database.
Verify native ChatGPT Sites sign-in for each of the two organizer accounts in
the September 15 decisions. Reject missing or untrusted platform identity and
signed-in visitors without organizer authority; confirm missing configuration
fails closed. Verify that each account retains its own identity and only its
assigned gatherings. Verify the host's access setting
separately from app roles. An owner-only test Site cannot prove an outside
member's login-free journey.

Walk the organizer and member flows at desktop and narrow-phone widths
in Chromium, Firefox and WebKit. Check visible labels, dialogs, loading,
empty, denied, failed and retry states, zoomed text and horizontal fit of
essential controls. Run automated accessibility checks. Under the
[December 19 decision](decisions.html), keyboard navigation checks are
optional and spoken screen-reader and text-to-speech testing is out of
scope. Earlier receipts describe the criteria in effect when recorded.

Rehearse network interruption, server restart, migration failure and backup
restore. Record measured pilot fixture sizes and latency. Make no production
capacity claim from fictional fixtures.

## T13 — Authorized real-world acceptance

**All objectives, especially 8-9; Phase 7.** First record the plan's host,
identity, data/retention, sender account, actual LLM/computer, text setup,
recipient, exact-batch and cost approvals. Stop at any missing prerequisite,
with the appropriate blocker. Approval of this test plan authorizes no sends.

An independent organizer and member exercise the three gathering fixtures,
profile/invitation changes, preview, discussions, poll, partial payment and edited
restore. On the approved setup, send small reviewed email and text batches to
authorized test recipients, including a both-channel member and one optional
discussion post. Verify recipient-confirmed receipt, exact content, correct
personal link and sender account separately from clicking Send or an LLM report.

Record time per batch, exact destinations/content matched, attempts, failures,
duplicate messages and unknown outcomes. Exercise a controlled interruption,
history inspection and manual fallback without resending an uncertain delivery.
No unintended recipient, mixed-up personal link or hidden duplicate is acceptable.
Unexplained outcomes or missing receipt leave the journey incomplete. Report
observed usability/reliability and any reasons to reconsider API delivery; do
not change the delivery design or call production ready without that review.

## September 11 Phase 2 first-increment receipt

The 21 domain/HTTP tests pass on real local D1, including assignment-only
workspace reads, invitation projections, stale/concurrent response rollback,
closure and reopening, preview/member denial and cross-fling child substitution.
Eighteen new browser journeys pass across Chromium/Firefox/WebKit at 1280×900
and 390×844, exercising the three seeded gathering fixtures from organizer
member creation through invite, accept, decline, preview, closure, closed
profile correction, reopening and withdrawal. A Tokyo viewer still sees each
event's America/Los_Angeles zone. Startup and long-name phone-layout defects
were corrected and retested. The receipt is `work/app/test/evidence/phase-2-journeys.json`.

These are seeded-activity journeys, not proof of constructing all three
fixtures through event-authoring screens. Those screens, ordering, draft and
cancellation controls, DST-gap/repeated-time entry and later poll/payment/message
closure checks remain unimplemented acceptance work. Hosted/pilot verification
and the recorded dependency advisories remain separate from these local results.

## September 11 event details receipt

The event-details increment adds database-backed checks for settings validation,
unchanged existing event instants, end-time gaps/repeats and ordering, unsafe
location links, atomic rejection, and location projection across invitation
states and read-only previews. Browser evidence exercises actual forms at
desktop/phone sizes in Chromium, Firefox and WebKit with a Tokyo viewer; it
checks default-zone prefill, unchanged existing events, end-time round-trip,
participant-only location access, preview parity, decline redaction and layout.
See `work/app/test/evidence/event-details-20260911.md` for the final run counts
and remaining acceptance work. This is local fictional-data evidence.

## September 12 independent-gathering receipt (UTC)

The final local Phase 2 matrix has 18 gathering journeys across Chromium,
Firefox and WebKit at desktop/phone widths. It creates three separate flings
through forms per engine/size pair, tests invitation-state and preview parity,
organizer/member profile corrections, cancellation, closure/reopening and
independent roles and matching-contact profiles. The assignment suite adds
six journeys including the previously missing Firefox/WebKit results.

Acceptance found two interface gaps: adding an organizer lacked a separate
confirmation, and organizers could not correct existing member profiles. Both
now have browser coverage, including cancellation without writes and stale
profile-revision rejection. The unchanged backend suite passes 33 local D1,
HTTP and time tests. See `work/app/test/evidence/independent-gatherings-20260912.md`
and its JSON receipts for commands, evidence and limits. These results do not
complete T5's future poll/payment/message cases or hosted and human acceptance.

## September 12 exact-review/export receipt (UTC)

The [message receipt](work/app/test/evidence/messages-20260912.html) covers
70 real-database/domain/HTTP/time tests and six new browser journeys, plus six
audience and six coordination regressions. It adds T8 exact-payload, review,
expiry/revocation and race evidence, and T5 message-export rejection after
closure/reopening. Browser copy is stubbed and all profiles are fictional.
T9's optional post, T10's result import/preview and selected retries, and actual
external-account/pilot observations remain pending. No sent/received state is
inferred from an exported prompt.


## September 13 result-reporting receipt (UTC)

The local reporting increment adds T9 evidence for strict batch/revision/delivery
validation, preview and explicit confirmation, attribution, mixed/unknown outcomes,
immutable corrections and duplicate-report rejection. D1 tests also cover competing
confirmations, injected rollback and late closure/assignment changes, T1 access
boundaries, T5 closed-state behavior and retained redacted history after expiry.
The dated receipt is `work/app/test/evidence/message-results-20260913.md`.

These checks use fictional records and simulated observations. They do not prove
recipient receipt, external-account inspection, selected retry/attempt behavior
or T10's optional linked discussion post. Those remain pending with the later
hosted and human pilot acceptance.

## September 14 selected-retry receipt (UTC)

`work/app/test/evidence/message-retries-20260914.md` records simulated T9
selection, account-history acknowledgements, exact subset export, stable IDs,
attempt-specific reports, stale/concurrent rejection, rollback and redacted
history. T10 checks confirm retries preserve one post and privacy-filtered counts.
The desktop/phone interface matrix covers Chromium, Firefox and WebKit, including
keyboard review and stale prompt removal. Account-history text and sender results
are fictional claims; T13's authorized human pilot remains pending.

## September 14 recovery export receipt (UTC)

`work/app/test/evidence/recovery-export-20260914.md` records the first T11 export
checks: consistent concurrent snapshots, 22 scoped business collections, stable
IDs/history, credential exclusion, encoded-link redaction, record/byte limits,
late assignment loss, closed gathering access and actual browser downloads.
The local suite passes 118 database/API/time tests and 18 browser journeys across
three engines at desktop/phone sizes. Edited-file semantic validation, staged
identity mapping, atomic restore, rollback and deletion remain pending; T11 is
not complete. No real data, sends or production release were exercised.

## September 14 confirmed recovery receipt

`work/app/test/evidence/recovery-restore-20260914.md` records the local T11
completion boundary: edited-file restore, fresh relationships and historical
identity separation, unchanged source records, atomic failures, duplicate
confirmation prevention, no restored access credentials, explicit new-link
issuance and confirmed deletion. The populated D1 upgrade preserves existing
message reports. Six complete desktop/phone restore/delete journeys plus the
existing six preview and six export journeys pass across Chromium, Firefox and
WebKit. Imported discussion notifications and organizer outcomes remain labelled
history rather than live evidence.

This completes Phase 5's local implementation. T11 provider-backup recovery and
deletion evidence and the independent managed identity/full hosted T12 matrix
remain part of `verify-hosted-test`. No live receipt, real-data retention,
external access, pilot or production acceptance is claimed.

## September 16 hosted populated-recovery receipt (UTC)

`notes/hosted-populated-recovery-20260916.md` adds actual version-10 hosted
T11 evidence for a backup with all 22 business collections populated, including
poll/vote, payment ledger, message report/result and selected retry history.
The restored export passed fresh-identity, 36-relationship and preserved-history
checks; imported outcomes stayed separate from live totals and no credentials
were created. Accepted/invited read-only previews exercised T1/T3/T6/T7 visibility
and narrow layouts. This is one native organizer in the in-app browser, not full
T1–T12, a member-code journey, hosted concurrency/rollback, screen-reader or
managed-provider recovery acceptance. Phase 6 remains open.

## September 17 hosted conflict-recovery receipt

`notes/hosted-conflict-recovery-20260917.md` adds actual T12 evidence for two
owner-session forms opened before a save: the second stale edit was rejected,
Reload workspace preserved the committed description, a fresh keyboard-activated
save succeeded and a separate tab reload displayed the final value. This is an
ordered stale-form test on an empty fictional gathering, not simultaneous
transactions, two independent identities, database rollback inspection or full
accessibility coverage. Phase 6 and `verify-hosted-test` remain open.

## September 17 authoring keyboard-focus receipt

The hosted keyboard check exposed event-form entry and save-return focus gaps.
`notes/authoring-focus-20260917.md` records the correction and six local
Chromium/Firefox/WebKit desktop/phone journeys covering settings, activity and
event entry, typing, save/cancel return and renamed triggers. This is targeted
T12 regression evidence, not full screen-reader or independent native-account
acceptance. `verify-hosted-test` remains open.

## September 17 member denial-recovery receipt

`notes/member-recovery-20260917.md` records an actual hosted member-code journey
and a T6/T12 stale-vote failure corrected in test version 12. Six local browser
journeys cover closure, same-member retry, preserved votes, profile correction,
revocation and session switching. Hosted retry preserved the saved Tea vote and
restored the closed view; the fictional gathering was reopened afterwards.
Independent native-account and full hosted acceptance remain open.

## September 17 hosted missing-identity receipt

`notes/hosted-access-boundary-20260917.md` records eight real Worker requests
without application identity. Organizer and member reads were denied, hosted
rehearsal sign-in was disabled, and native-open required ChatGPT identity.
The existing owner-only host policy was inspected separately. This covers
missing identity only; independent organizer and unassigned-visitor acceptance
remain open. No business records or access settings changed.

## September 18 hosted reflow receipt (UTC)

`notes/hosted-reflow-20260918.md` records twelve T12 layout observations across
320, 390 and 1280 pixels: organizer, expanded message history, accepted preview
and invited preview. No horizontal overflow or missing label candidates were
found by the documented structural probe. Targeted keyboard activation and
read-only preview boundaries also passed. This is one hosted owner session in
the in-app browser; text zoom, axe, screen-reader and full hosted browser-matrix
acceptance remain open. No business records or deployment changed.

## September 18 coordination keyboard-focus receipt (UTC)

`notes/coordination-focus-20260918.md` records a hosted T12 focus gap when
opening and cancelling coordination forms, and its correction. Six expanded
local organizer/member journeys verify first-field focus, save/cancel return
and heading fallback after hiding a post, alongside existing T6/T7 behavior.
All 176 application tests pass. The receipt separately records hosted
verification, the observed test-audience mismatch and remaining acceptance;
full Phase 6 remains open.

## September 22 hosted sequential-keyboard receipt (UTC)

`notes/hosted-keyboard-20260922.md` records six completed T12 Tab passes on the
organizer page and accepted/invited read-only previews at 1280 and 390 pixels.
All 114 recorded content stops intersected the viewport and matched
`:focus-visible`; order matched between widths. Targeted deletion-dialog
containment/cancellation and notification-history navigation also passed.
The receipt records the excluded resize/focus-refresh attempt and the limits
of the geometry/style probes. Full hosted browser, screen-reader, text-zoom
and accessibility acceptance remain open; no business records changed.

## September 25 hosted native-validation receipt (UTC)

`notes/hosted-validation-focus-20260925.md` records twenty T12 native browser
validation checks across five organizer forms at 1280 and 390 pixels. Missing
required fields and a malformed optional payment URL focused the invalid field,
exposed a native validation message and retained visible focus within the
viewport. Ten cancellation checks returned to the opening buttons. No valid
draft was submitted. The receipt records excluded browser-control attempts and
separates this evidence from server errors, full Tab order, screen-reader
announcements, text zoom and the remaining hosted acceptance matrix.

## September 25 hosted semantic receipt (UTC)

`notes/hosted-semantics-20260925.md` records thirteen T12 DOM snapshots across
the organizer index, populated gathering, eight editor/dialog states, expanded
message history and accepted/invited previews. Each had an English language
declaration, a main element and one rendered H1. The targeted probe found no
unnamed selected controls, duplicate IDs, broken ARIA references or skipped
heading levels. The receipt records the name and visibility heuristic limits,
the dialog's absent `aria-modal`, and browser-control interruptions. This is
not axe or screen-reader acceptance; full T12 remains open. No forms were
submitted and no business records changed.

## September 25 native validation scrolling correction (UTC)

`notes/validation-scroll-20260925.md` records phone-width native validation
that focused the right control but clipped its label and focus outline. The
organizer/member workspaces now center the first invalid field container after
the browser applies native focus. A regression that failed before correction
passes in twelve local authoring/coordination journeys across all three engines
and desktop/phone widths. It checks the label and whole control, beyond simple
viewport intersection. Four deployed checks on test version 15 confirm both
labels and controls remain visible at 390/1280 pixels. Full hosted T12 and
Phase 6 remain open.

## October 6 hosted event end-time receipt (UTC)

`notes/hosted-end-times-20261006.md` records ten T4/T12 interface checks at
desktop and phone widths. End-before-start, equal-end, nonexistent end and
unselected repeated-end cases were rejected; an end with a later wall time but
an earlier selected UTC instant was also rejected. Cancelling returned focus
to the opening button, and a reload showed only the original event. These are
client/native validation observations, not Worker or database-rollback proof.
Successful end-time round trips and full Phase 6 acceptance remain open.

## October 7 event summary offsets (UTC)

`notes/hosted-dst-display-20261007.md` closes the summary-display gap identified
by the October 6 persistence receipt. Organizer, member and preview event times
now include independently calculated numeric UTC offsets. Six local
desktop/phone journeys across three engines and all 177 application tests
passed. Test version 16 shows the existing repeated-hour fixture's two offsets
at desktop/phone widths without horizontal overflow. Hosted member-view,
text-zoom, screen-reader and full Phase 6 acceptance remain open. The receipt
also records a corrected clock mismatch in the HTTP retry test and a recovered
post-deployment loading observation.

## October 8 hosted member offset receipt (UTC)

`notes/hosted-member-offsets-20261008.md` and its structured receipt add eight
T4/T12 DOM/layout observations: invited and accepted member pages and read-only
previews at 1280 and 390 pixels. Both endpoint offsets remain visible in the
rendered text; member acceptance survives reload and preview profile controls
remain disabled. Browser captures were unavailable, so these are not screenshot
or comprehensive accessibility passes. The one fictional member was invited
and accepted; its message review remains unapproved and nothing was sent.
The remaining Phase 6 matrix is still open.


## October 8 hosted DST backup recovery receipt (UTC)

`notes/hosted-dst-recovery-20261008.md` and its structured receipt add targeted
T4/T11/T12 evidence: one invalid end-time rejection, a 21-record edited backup
restored as 23 records, exact repeated-hour UTC preservation, accepted invitation
references, fresh business IDs, unchanged source records and canceled imported
message history. Complete hosted database pages contain no restored-gathering
codes or sessions. Organizer and read-only member preview offsets were observed,
with native screenshots. Concurrent mutation, failure injection, broader browser
and accessibility checks, and managed-provider recovery remain unverified.


## October 9 hosted public access receipt (UTC)

`notes/hosted-public-access-20261009.md` and its structured receipt record 26
T1/T2/T12 public HTTPS checks: three public document reads, missing-identity
and local-rehearsal denials, native/exchange origin and marker enforcement,
generic invalid-member responses, client-supplied native headers, and forged
member/preview credentials. Every request matched its status/body expectation;
none redirected or issued an application cookie. All 23 API responses retained
private/no-store, no-referrer and nosniff headers. The three exchange attempts
may change rate-limit counters. No valid member exchange, independent account,
expiry/revocation, concurrency, rollback, rate-limit-threshold or browser
acceptance is claimed; full Phase 6 remains open.


## October 9 hosted browser zoom receipt (UTC)

`notes/hosted-zoom-20261009.md` and its structured receipt add six targeted
T4/T12 layout observations at native Chrome 200% and 400% page zoom.
Organizer, event editor and accepted preview have no horizontal document
overflow; only two intentionally clipped checkbox backing inputs extend to
x=-1. Editor entry and cancel return focus at both zoom levels, and the
preview retains exact UTC endpoints and a disabled profile fieldset. A partial
Tab walk stopped at a native date-time input and is not counted as a pass.
This is page zoom, not text-only or complete accessibility acceptance.

## October 10 hosted public member-session receipt (UTC)

`notes/hosted-public-member-session-20261010.md` and its structured receipt
add 23 T1/T2/T4 public HTTP checks with a valid fictional member credential and
no ChatGPT identity. Successful exchanges and reads cover protected cookies,
distinct repeated-link sessions, accepted state and exact event instants.
Organizer and cross-scope requests fail, as do five writes with invalid CSRF
or Origin. Complete D1 pages preserve all rows in six tables plus existing
sessions; three new sessions include the excluded harness preflight and each
has a fixed 35-day interval. The preparation created one unapproved fictional
message review. This is HTTP evidence, not browser cookie enforcement,
expiry/revocation, concurrency/rollback or full Phase 6 acceptance.


## October 10 member-link reentry correction (UTC)

`notes/hosted-member-reentry-20261010.md` records a hosted fragment-navigation
failure and its correction: a new code on an already open member page now
reloads through the normal exchange/cleanup path. Six local three-engine
journeys cover deliberate member switching, fresh sessions and invalid-link
state clearing; all 177 application tests pass. Three hosted version 17 checks
cover valid reentry, invalid replacement and recovery. The Mac was locked, so
hosted observations retain native owner identity and do not establish signed-out
browser acceptance. One fictional review remains unapproved; nothing was sent.
The existing Phase 6 item remains actionable.

## October 11 signed-out Chrome receipt (UTC)

`notes/hosted-incognito-member-20261011.md` and its structured receipt record
ten passing T1/T2/T4 checks in native Chrome Incognito on public test version 17.
Before entry, organizer access requires sign-in and the clean member URL denies
access. A valid fictional link opens the accepted member without login, cleans
the fragment, survives reload and a second tab, and supports same-tab reentry.
An invalid replacement clears private content; a valid link recovers it.
Organizer routes remain denied afterward. Four transitional observations and
one supplementary recovery observation are excluded from the ten-check count.
No successful business write, cookie-attribute enforcement, expiry/revocation,
history/cache, different-member/two-fling or complete Phase 6 claim is made.

## October 12 signed-out write receipt (UTC)

`notes/hosted-incognito-writes-20261012.md` and its structured receipt record
ten passing T1/T3/T4/T12 checks on test version 17 in native Chrome Incognito.
Profile-name and invitation-response writes succeeded without ChatGPT login,
survived reload and appeared to the organizer. Complete D1 reads confirmed
profile revisions 0→1→2 and invitation generations 1→2→3 while restoring the
original name and accepted response; 11 other member rows and 15 other
invitation rows stayed unchanged. Organizer access remained denied after the
writes. One additional fictional review remains unapproved; no sending occurred.
This is one member/gathering and two write types, with no all-table preservation,
cookie enforcement, other coordination writes, expiry/revocation, multi-member,
concurrency/rollback, other-browser or full Phase 6 claim.


## October 21 hosted event-editor keyboard receipt (Australia/Brisbane)

`notes/hosted-event-keyboard-20261021.md` and its structured JSON record 171
observations in the Codex in-app browser at 1280 × 800 and 430 × 932. Forward
and reverse traversal cover all 26 event-editor stops, including both native
date/time inputs; both repeated-hour selectors change and restore by keyboard.
Cancel returns focus correctly, with no horizontal document overflow and
original event times/offsets after reload. Native picker focus is corroborated
by accessibility snapshots and screenshots rather than the parent input's
`:focus-visible` value. No saved mutation, physical-phone, other-engine,
calendar-popup, full accessibility or independent-organizer acceptance is
claimed. T12 and Phase 6 remain incomplete.

## October 21 hosted native date-picker receipt (Australia/Brisbane)

`notes/hosted-native-pickers-20261021.md` and its structured receipt extend the
prior event-editor check with native calendar entry and unsaved one-day date
movement at desktop/phone widths. Phone entry and cancellation use sequential
keyboard input; both widths support keyboard reopen/Escape on the end picker.
Returning to the repeated date resets the affected occurrence selection; the
phone popup closes at that transition. Cancellation/reload preserves the saved
summary. Nineteen DOM observations cover horizontal document width, not popup
visuals. This is one desktop in-app browser with no captured version or physical
phone; no business form was submitted or database comparison performed. Time
editing, saved/error states, other engines and full hosted acceptance remain open.

## October 21 managed-host recovery evidence review (Australia/Brisbane)

The October 21 addendum in `notes/host-backup-review-20260915.md` is a T11/T12
prerequisite review, not a passed recovery test. Current official documents and
available connector operations do not establish this managed Site's recovery
window, supported restore procedure or backup-erasure timing. Live metadata
confirms the existing Site and a complete 28-table schema listing; no business
rows were read or written. The note identifies the missing provider evidence
for an isolated rehearsal. No database rewind, deletion or restore acceptance
is claimed, and the existing Phase 6 item remains actionable.


## October 21 public accessibility receipt (Australia/Brisbane)

`notes/hosted-public-accessibility-20261021.md` records eight fresh anonymous
entry/denial scans before and after a member-error h1 correction. All eight
post-deployment scans have no detected violations; one desktop landing-link
rule remains incomplete and needs manual review. Local typecheck, 177 tests
and six three-engine member journeys pass after correcting expired HTTP test
fixture clocks. The test Site was refreshed with access preserved. This is not
full accessibility or screen-reader acceptance; Phase 6 remains open.

## Landing-link follow-up — October 21, 2026

The [focused landing-link receipt](notes/hosted-landing-link-20261021.html)
closes the earlier desktop link-distinction manual-review item. A persistent
underline preserves the existing focus outline. Visual/Tab checks and targeted
link/contrast rules pass at 1280 × 800 and 430 × 932 on Test version 19, with
no incomplete result. No sign-in, business mutation or message was attempted.
This does not complete authenticated accessibility, screen-reader or the wider
hosted matrix; Phase 6 and `verify-hosted-test` remain open.

## Anonymous interruption and retry — October 21, 2026

The [dated receipt](notes/hosted-public-retry-20261021.html) adds four injected
status failures across two widths and two hosted browser engines. Initial
version-19 outcomes are 14 passes and two failed WebKit error-text checks;
all hosted mutations and background challenge POSTs were blocked. A focused
parser correction passes 177 application tests, typecheck and six strengthened
local Chromium/Firefox/WebKit journeys. Saved version 20 has not been deployed
because automatic approval review rejected publication. No after-deployment
pass, authenticated hosted recovery, real outage, restart or full T12
acceptance is claimed.

## Approved version-20 hosted recheck — October 21, 2026

After explicit user approval, saved version 20 was published to the existing
public Test site. `notes/hosted-public-retry-after-20261021.json` passes all
16 anonymous interruption/retry cases at desktop and phone widths in Chromium
and WebKit, including the corrected malformed-JSON message and keyboard retry.
No Flings mutation or sign-in occurred. This closes the narrow public-startup
finding, without changing the wider T12/Phase 6 limits above.

## Limited participation acceptance — November 12, 2026

Verify unlimited defaults and selected audiences; atomic final-place claims;
full-state notices and private-detail redaction; ordered replacement on decline,
withdrawal, removal and exact timeout boundaries; strict expiry that cannot be
bypassed by a decline; both late-acceptance outcomes; stale and unauthorized
policy saves; confirmed-member protection; draft/published and closed/reopened
behavior; and exports/restores with ordered IDs remapped and legacy defaults.
Use actual local D1, then Chromium/Firefox/WebKit at desktop and phone widths.
See `work/app/test/participation.test.ts` and
`work/app/test/participation-browser.mjs` and its dated receipt. Hosted deployment
is an additional test surface and does not settle the remaining Phase 6 work.

## December 19 local recovery and hosted backup checks

[The T11 and T12 checks](https://github.com/knovak/siteprep/blob/ec52f3314524879d55c891c18d99cf5168540b17/initiatives/flings/notes/restart-20261219.md) cover a local browser
restore with participation limits, rejection of three invalid edits, two
Miniflare restarts with persistent D1 storage, and a failed migration 0011
followed by a clean retry. Repeat the database checks with
`node --experimental-strip-types initiatives/flings/notes/verify-restart-20261219.mjs`
from the repository root after installing the app's locked dependencies.
On Flings Test, sign in as an organizer and repeat the five validation
cases. Verify that the preview requires both organizer choices, then clear
it without confirming. Cancel a participation edit and reload at the
original settings. These checks passed for one organizer in Chrome.
Hosted restart, managed recovery and independent organizer access remain open.

## December 19 hosted restore and participation focus

[The T11 and T12 results](https://github.com/knovak/siteprep/blob/4d96c4f55f125a54a1f9dd6891a5bcea59ee07c4/initiatives/flings/notes/hosted-participation-20261219.md) cover
a fictional version-21 restore, member previews and deletion, including
comparisons across 25 hosted tables. On version 22, repeat entry, moving
an invitee to each end and cancellation with the keyboard at desktop and
phone widths. Check that the current member keeps focus on an enabled
button and cancellation returns focus to the opener. Save only on the
local fixture. The receipt distinguishes those checks from the remaining
hosted and independent-account work.

## December 19 member coordination across D1 restarts

[The T1, T2, T6, T7, T11 and T12 checks](https://github.com/knovak/siteprep/blob/6effe6299a532a28d73d9d385afcb782e71f6a43/initiatives/flings/notes/member-restart-20261219.md)
use the same fictional member in two gatherings. Run
`node --experimental-strip-types initiatives/flings/notes/verify-member-restart-20261219.mjs`
after installing the app dependencies. Check each post's author and scope,
the vote, concurrent partial payment reports, the saved backup and both
memberships after restart. Revoke one link and test the other at its
separate link and session expiry boundaries. These local checks passed.
The four public GETs verified signed-out behavior only. Repeat the two
membership journeys on Test before counting them as hosted acceptance.

## December 19 backup keyboard checks

[The version 22 check](https://github.com/knovak/siteprep/blob/67fed57b3c0465d4573014144aa7f45dcde60f0a/initiatives/flings/notes/backup-keyboard-20261219.md)
found that pressing Enter on Check or Clear dropped keyboard focus.
Repeat the three broken references and the original backup by keyboard.
Verify that Check retains focus on success and failure. Press Tab and
activate Clear. The empty file picker should now have focus.

The local browser test also holds the response open. While waiting,
verify that Check cannot submit again and Tab reaches Clear. Leave
focus there for one response and activate Clear before another response
arrives. The late response should leave focus on the chosen control
and a cleared file should stay empty.

## December 19 interrupted backup restore

Run the [local D1 checks](https://github.com/knovak/siteprep/blob/b9d6e3cbade6d5ea24f22e82a457d4b8c4cde343/initiatives/flings/RECOVERY_TECHDOC.md#local-restart-and-migration-checks).
The [interrupted restore](https://github.com/knovak/siteprep/blob/b9d6e3cbade6d5ea24f22e82a457d4b8c4cde343/initiatives/flings/notes/interrupted-restore-20261219.md) covers
T1, T11 and T12. Force a late import failure, reopen the database and
retry with each of two simulated organizers. After a successful retry,
find the copy from the workspace alone. Check that a repeated confirmation
cannot duplicate the copy before or after deletion. At the ten-minute
deadline verify expiration, then review again and check cleanup.

## December 19 keyboard checks for restore preview

[The keyboard check](https://github.com/knovak/siteprep/blob/11c0a6da0e71514f7848e275ba81092b53d87afc/initiatives/flings/notes/preview-keyboard-20261219.md)
found two focus losses on Flings Test version 23. From a checked file,
press Enter on **Load organizer choices**. Check focus during and after
loading, then press Tab to reach the first account selector. Choose
**History only** for both names. Press Enter on **Review restore
preview** and check focus again. Tab should reach **Proposed record
additions**. Change one mapping to discard the preview, then clear the
file without confirming a restore.

On the browser test runner, hold each response and press Enter again.
Check that only one request went out. During a later preview, press
Shift+Tab to return to the last selector and check that it keeps focus
when the response arrives.

## December 19 organizer access across two restores

[The T1, T11 and T12 results](https://github.com/knovak/siteprep/blob/7eafd34722dd8542431ef676f086d56ee8eeb434/initiatives/flings/notes/restore-mappings-20261219.md)
cover a hosted preview and a separate local restore. On Test, map both
names in the example backup to your own account. Check for just one
account with access. Acknowledge the preview and change one name to
**History only**. Check that reviewing again requires a fresh
acknowledgement. Clear the file without confirming.

Run the local restart script to change the original's organizer list
between review and restore. The old approval must fail. Review again,
restore, export the copy and restore from that export with a second
organizer. Verify that deleting the first copy leaves the second copy's
records and access intact after restart.

## December 19 two signed-out memberships on Test

[The hosted results](https://github.com/knovak/siteprep/blob/39f95d677761f8d0fe55c3fbac19ac3680d5734d/initiatives/flings/notes/hosted-pair-20261219.md)
cover T1, T2, T6, T7, T11 and T12. Follow the
[paired gathering walkthrough](https://github.com/knovak/siteprep/blob/39f95d677761f8d0fe55c3fbac19ac3680d5734d/initiatives/flings/COORDINATION_TECHDOC.md#verify-two-hosted-memberships-from-local-files).
Check that the same contact can post separately in both gatherings,
change one vote and save just one of two competing reports. After deleting
one gathering, check its stale draft and original link. The other gathering
must still accept a post. Compare all three exports before discarding them.

## December 19 member links within one gathering

Follow the [member link walkthrough](https://github.com/knovak/siteprep/blob/efa30c6e5d3d43661f2dbc5d566abd45a7bc1c0e/initiatives/flings/notes/member-links-20261219.md).
Check both the cleaned session URL and a fresh exchange after revocation
and replacement. Keep the gathering intact during the checks. Confirm
that canceling preserves the session and that a newly issued link works.
These checks passed on Test. Timed expiry on the host remains open.

## December 19 Firefox text zoom and stale-tab retry

Follow the [two-member walkthrough](https://github.com/knovak/siteprep/blob/29d4fbcebb4c38affdf8887f2dcd7ff446cbe5cb/initiatives/flings/notes/firefox-retry-20261219.md)
at 200% text-only zoom. Confirm that a stale draft disappears when another
member opens the same gathering. Check Back and Forward for stale content.
On both the member denial and the signed-out organizer page, press Enter
twice on Reload. Each failure must leave the button focused and enabled.
Check the next control with Tab and return with Shift-Tab. Both hosted
retries passed in Firefox. Keep spoken feedback and narrow layout checks
separate.

## December 19 recovery in an empty workspace

For T11 and T12, use the [empty workspace rehearsal](https://github.com/knovak/siteprep/blob/cf668de372cff61b225c8bc94b84176a29fb35ad/initiatives/flings/notes/empty-workspace-20261219.md)
with the example and a downloaded fictional export. The rejected review
must leave all tables unchanged. After a fresh review, remove the temporary
gathering in the local database and compare the surviving gathering's
exported records across a restart. Test the real ten-minute expiry on
the host separately from the controlled local clock.

After an export, use Tab and Shift-Tab between the preparation button
and the download link. Confirm a local restore with Enter. Check focus
on the link to the new gathering. If the review expired instead, check
focus on **Reload workspace** and wait through a timed refresh before
reloading. Recheck the file and organizer choices. Do not interpret
application-level JSON recovery as a provider backup restore.

## December 19 · Approval rollback and sending deadline

For T8–T10 and T12, follow the [approval recovery check](https://github.com/knovak/siteprep/blob/main/initiatives/flings/notes/approval-recovery-20261219.md).
Fail the last approval write, compare every table, reopen the database
and try both organizers. Verify that a repeated approval cannot duplicate
the post. Check copying on either side of the sending deadline and reopen
the database once more. Keep prompt contents in memory and never send a
message. This extends the existing database and restore driver.

## December 19 · Local organizer, member and interruption matrix

See [the browser procedure and results](https://github.com/knovak/siteprep/blob/main/initiatives/flings/notes/local-acceptance-20261219.md)
for T1, T2, T11 and T12. The launcher serves the app and tests in an
isolated local database. Run both pages at both widths in all three
engines. Verify account assignments, backup rejection, approval reset,
restored data, deletion and member reload. Check that retry recovers
from lost or invalid responses without retaining private details on the
error screen. Keep local browser results separate from
[hosted acceptance](https://github.com/knovak/siteprep/blob/main/initiatives/flings/notes/hosted-acceptance-20261219.md).
