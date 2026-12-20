# Log

## 2026-09-10 — Draft objectives.md - what "done" would mean

Defined wish-derived outcomes and acceptance journeys for independent flings, organizer/member views, coded member access, invitations, discussions, polls, payment coordination and assisted direct messaging; queued the specification and its open design choices.

## 2026-09-10 — Draft spec.md with alternatives for roles, invitations, member access, payments and messaging

Specified roles, member capabilities, invitation disclosure, discussions, polls, payment records, reviewed AI-assisted sending and independent delivery/discussion outcomes; compared alternatives and queued the implementation and test plans.

## 2026-09-10 — First specification review response

Addressed four review threads on PR #498: organizer-created profiles editable
by members, with email/text/both notification preferences; independent organizer
and member roles across multiple flings; fixed 35-day member sessions; and
overlapping member codes with 14-day sending windows, 35-day expiry from first
issue and first-use records. Distinguished routine rotation from emergency
revocation, preserved per-fling profile isolation and added acceptance cases.
The wish and lifecycle stage are unchanged by this response.

The four-thread sweep budget is spent. Two specific review requests remain
unanswered and are not superseded by this commit: [computer-control messaging
as the first provider, with advantages, disadvantages and improvements](https://github.com/knovak/siteprep/pull/498#discussion_r3976712643),
and [unencrypted, potentially editable backup exports before considering an
encrypted format](https://github.com/knovak/siteprep/pull/498#discussion_r3976757289).
The provider and backup choices in the specification are still pending that
review; this revision does not claim to settle either request.

## 2026-09-10 — Complete the two carried-over specification reviews

Addressed the two requests explicitly deferred by the prior four-thread pass.
The specification now proposes a computer-control prompt as the first sending
path, with organizer-supplied core text, resolved preference-aware recipients,
personal links, an escaped manifest, per-delivery results and a discussion post
whose status does not overstate sending. It compares the benefits and limits
against manual/API delivery and records improvements and pilot acceptance.

Recovery now starts with editable, unencrypted versioned JSON, excludes live
credentials, validates an isolated restore and cannot resume old sends or
sessions. Encryption is deferred until useful production experience. The
recommendations and remaining decisions are recorded in decisions.md. The
wish, objectives and lifecycle stage are unchanged by this response.

## 2026-09-10 — Draft plan.md and test-plan.md from the Flings specification, including provider activation prerequisites

Prepared phased implementation and objective-mapped test plans for isolated flings, member codes and sessions, coordination, reviewed computer-control sending, editable recovery and separately authorized hosted/live acceptance; queued critique-plan.

## 2026-09-10 — Critique the Flings implementation and test plans before building the access foundations

Critiqued the plan and revised atomic revocation, session context, secret retention and staged acceptance; queued Phase 1 access foundations.

## 2026-09-10 — Build local Flings access foundations, member-code lifecycle and authorization projections

Completed all four local access checkpoints: real D1 rollback and authority races, code/session lifecycle, browser session transport, and profile/preview projections. Evidence in work/app/test/evidence/phase-1.md; full organizer/member journeys follow in Phase 2.

## 2026-09-11 — Build the first organizer/member interface journeys

Added assigned-gathering lists, profile creation, invitation/withdrawal controls,
read-only member previews, acceptance/decline/reacceptance, and confirmed
closure/reopening. Events show their stored instant in their own IANA zone.
Invitation and closure writes check current authority and the fling revision
inside the existing atomic D1 batches. Stale requests fail without partial
invitation or audit changes; closed profiles remain editable.

Validation passed 21 real-D1 domain/HTTP tests, 18 new organizer/member browser
journeys and all six existing access journeys across Chromium, Firefox and
WebKit at desktop/phone sizes. Corrected startup hydration and long-name phone
overflow found by those journeys. Type and lint checks pass. The original
`build-member-journeys` item remains actionable for event authoring, ordering,
draft/cancellation, organizer maintenance and DST-entry acceptance. This is a
Phase 2 increment, not completion; the plan records the next checkpoints.

## 2026-09-11 — Add gathering and event authoring

Added new fling creation/renaming, draft/published/cancelled activity editing,
activity order, and event creation/editing. Saves check current organizer
assignment, fling revision, open state and child relationships in the same
transaction. Event input rejects timezone gaps and requires an explicit offset
for repeated local times; edits preserve the chosen instant and zone.

Browser verification exposed a focus-refresh interaction that could consume an
edit click. Focus rechecks now preserve the editor and only the newest response
updates its snapshot. Each draft retains its opening revision, so a concurrent
save still rejects it. Six new desktop/phone authoring journeys passed across
Chromium, Firefox and WebKit, including this stale-draft regression. All 26
real-database/domain/HTTP and timezone tests pass.

The original member-journey todo remains open for organizer maintenance,
assignment controls, event end/location fields, fling description/default zone
and the final independent-gathering acceptance matrix. This remains local
fictional-data work; no hosting, live identity or sending was activated.

After the focus fix, the existing six access and 18 invitation/closure browser
journeys also passed against a fresh local fixture database. The final browser
evidence therefore covers 30 journeys, with the application build, TypeScript
and lint passing on the final implementation.

## 2026-09-11 — Extend event details and fling settings

Implemented member-visible fling descriptions/default zones and event end times,
invitation location text, accepted-participant name/address/link fields and
server-recorded update times. Existing event times are preserved when changing
the default zone. The server rejects invalid/ambiguous ends, backwards ranges
and unsafe links before the current-authority/revision transaction. Participant
locations use the same member/preview redaction as other private event details.

The original member-journey todo remains actionable for organizer maintenance,
assignment controls and final independent-gathering acceptance. This is the
next bounded Phase 2 increment, without a lifecycle change. Test results and
limits are recorded in `work/app/test/evidence/event-details-20260911.md`.

## 2026-09-12 — Build organizer and member journeys, events, invitations, preview and closure

Completed local Phase 2 acceptance across three independently authored flings: fixed organizer addition confirmation and member-profile correction forms; 33 real-D1/HTTP/time tests and 60 browser journeys passed across Chromium, Firefox and WebKit at desktop/phone sizes. Later poll/payment/message closure checks stay with their planned capabilities; hosted and human acceptance remain Phases 6/7.

## 2026-09-12 — Build discussions, polls and attributed payment coordination

Built and verified local scoped discussions, replacement polls and attributed payment records; 45 real-D1/domain/HTTP/time tests and six coordination browser journeys pass. Preserved independent regression receipts and queued Phase 4 reviewed message handoff.

## 2026-09-12 — Message audience review increment

Added organizer-only recipient review for the three planned groups and their
individual, unanswered-invitation/poll and outstanding-payment refinements.
Current profile preferences preserve separate membership/channel rows, expose
omissions and flag shared destinations. The read uses one guarded D1 snapshot
and returns no access codes or approved handoff records. The larger
`build-message-handoff` item stays open for approval, exact prompt export,
optional discussion posting and reported outcomes. Evidence is recorded in
`work/app/test/evidence/audience-20260912.md`.

## 2026-09-12 — Exact message review and prompt export increment

Added organizer-owned message batches, exact per-recipient review, explicit
shared-destination approval, encrypted expiring personal-link payloads and
copyable JSON sending prompts. Recopy preserves the approved text and delivery
IDs; outcomes remain unknown. Current recipient/authority/state and code/poll
window checks reject stale exports, including changes between verification and
the final transaction. Fixed the workspace error display when a rejected action
clears a stale child view, and disabled composition until recipient review is
ready to prevent a loading result from resetting newly entered text. Evidence: 70 D1/domain/HTTP/time tests and 18 browser
journeys in `work/app/test/evidence/messages-20260912.md`.

The selected `build-message-handoff` todo stays actionable for optional atomic
discussion posting, result preview/reporting and explicit selected retries.
No lifecycle change, real message, provider account or deployment was made.


## 2026-09-13 — Attributed result preview and reporting increment

Added strict result JSON validation, signed previews, explicit confirmation,
per-delivery reported/failed/suppressed/unknown states and append-only corrections
with reporting organizer, server time and claimed evidence. Missing rows preserve
prior outcomes. Current authority/context/results-revision guards reject stale or
competing reports; an injected later insert failure rolls back the full report.
Reporting uses redacted approval history after link expiry/revocation and stops
full-batch recopy after any report. The interface shows preview changes, counts,
provenance and prior reports, and clears a displayed prompt after recording.

The selected `build-message-handoff` todo remains actionable for the optional
atomic discussion post and selected retries with attempt tracking. Evidence is
in `work/app/test/evidence/message-results-20260913.md`; no lifecycle completion,
real send or deployment is claimed.


## 2026-09-13 — Prepare the requested private test rehearsal

Added an explicit private-test mode using the Sites-dispatched signed-in user
ID and exact HTTPS origin. Fictional organizer and preview tickets bind to that
visitor; the local mode remains loopback-only. Registered the separate Flings
test target and D1 binding, and kept runtime secrets outside source control.
Updated the server/build dependencies required for hosting; the production
dependency audit is clear. All 87 database/domain/HTTP/time tests pass, including
four new hosted-rehearsal boundary tests. This is an early review deployment,
not Phase 6 completion or authorization for real data, real sends or production.

## 2026-09-13 — Publish and verify the private test Site

Published Flings Test version 1 with its own D1 database and owner-only ChatGPT
sign-in. The real browser sign-in, fictional organizer workspace/detail and
member-link exchange all succeeded. The updated stack also passed six local
member browser journeys across three engines at desktop/phone sizes. Deployment
identity, source consistency, validation and remaining limitations are recorded
in `notes/private-test-deployment-20260913.md`. The Phase 4 todo remains open;
production has not been released.

- 2026-09-14: Advanced `build-message-handoff` with separately reviewed optional discussion content/readers, atomic single-post approval and privacy-filtered reported outcome counts. Added failure/concurrency and interface evidence; the item remains actionable for selected retries and attempt tracking. No real messages or production release.

## 2026-09-14 — Build reviewed message audiences, exact sending-prompt export and reported outcomes

Completed local Phase 4 with reviewed selected retries, per-delivery account-history observations, atomic attempt exports and attempt-specific outcome history. Simulated tests do not establish real sending or receipt; Phase 5 recovery follows.

## 2026-09-14 — Add a versioned gathering export

Advanced `build-recovery` with an organizer-only JSON download, strict version-1
field schema, complete fictional example and file guide. A single D1 transaction
captures 22 business collections with stable IDs and history, excluding access
credentials and redacting personal links. Local validation passed 118 tests and
18 desktop/phone browser journeys. The todo remains actionable for edited-file
validation, isolated restore and deletion; T11 and later hosted/pilot acceptance
remain open. No real messages or production release.


## 2026-09-14 — Check edited gathering backups

Advanced `build-recovery` with an organizer-only, in-memory file checker and
record-level errors for the versioned export. The read-only path validates
relationships, roles, times, polls, payment and message history, and rejects
unexpected fields and encoded personal links without persisting uploads or
changing application tables. Local validation passed 149 tests and six new
three-engine desktop/phone journeys. Identity mapping, atomic restore, deletion
and full T11 remain on the actionable recovery item.

## 2026-09-14 — Preview recovery organizer mappings

Advanced `build-recovery` with explicit historical-organizer choices and a
read-only new-gathering preview. Current account choices are scoped to the
authorized gathering; names never grant authority and the importer stays in
the proposed organizer set. All 160 local tests and 18 desktop/phone preview,
checking and export journeys pass, including unchanged application storage and
late account/file changes. Confirmed atomic restore, rollback and deletion stay
on the actionable recovery item; no phase completion or production release is
claimed. Evidence is in `work/app/test/evidence/recovery-preview-20260914.md`.

## 2026-09-14 — Build versioned editable export, isolated restore and deletion

Implemented confirmed atomic restore with fresh identities, imported-only message history, replay protection and permanent active-record deletion; local T11 evidence passes, with independent hosted identity and provider retention evidence carried in verify-hosted-test.

## 2026-09-15 — Record the user's hosted-test decisions

Recorded native ChatGPT Sites organizer sign-in; Ken Novak
(`krnovak@gmail.com`) and Lucas Novak (`lucas.d.novak@gmail.com`) as the initial
organizers; organizer action history retained until the gathering is deleted;
and no additional backup preference, keeping recovery simple. Made
`verify-hosted-test` actionable for implementation and hosted verification.
Provider backup behavior remains an investigation task; acceptance is not yet
complete. See the dated entry in `decisions.md`.

## 2026-09-15 — Native ChatGPT identity increment

Implemented explicit native organizer enrollment with approved-account checking,
immutable Site-subject binding, account-bound anti-forgery checks, current
assignment enforcement and viewer-bound previews. Native mode disables fictional
impersonation and starts each real organizer with no inherited gathering access.
Documented the simple JSON recovery path and the limits of managed-host backup
evidence. Local native tests and six browser journeys pass; see the dated
acceptance receipt. The full hosted item remains open.

- 2026-09-15: After merging native sign-in PR #535, the sweep verified an actual owner-only hosted fictional workflow: draft/invited preview, DST validation, stale edit after closure, closed profile correction, reopening, invalid-schema rejection and explicit edited restore. Downloaded source records were unchanged; restored IDs/relationships and absence of member credentials were checked. See `notes/hosted-workflow-acceptance-20260915.md`. `verify-hosted-test` remains open for the rest of Phase 6; no app source, audience, messages or production changed.
- 2026-09-15: The same hosted-acceptance sweep exposed a local interrupted-status bug: blank initial workspace, then stale gathering links with a disabled retry after focus refresh. Fixed refresh cleanup/error recovery and added six real-UI/local-D1 browser journeys across three engines and two sizes. These injected failures are separate from actual hosted acceptance and do not claim managed-host outage/restart coverage.

- 2026-09-16: Advanced `verify-hosted-test` with actual private hosted restoration of the populated 46-record fictional backup, imported-only message outcome checks and accepted/invited read-only coordination previews. The downloaded 47-record result passed identifier, relationship and preserved-history assertions; database inspection found no restored credentials. Narrow previews had no horizontal overflow. See `notes/hosted-populated-recovery-20260916.md`. Phase 6 remains open; no application source, deployment, sharing, real sending or production changed.

- 2026-09-17: Verified actual hosted two-tab stale-edit rejection and recovery on a new empty fictional gathering. The stale form could not overwrite the first save; Reload workspace preserved it, a fresh Enter-activated save succeeded, and the first tab's reload showed the new value. See `notes/hosted-conflict-recovery-20260917.md`. This is ordered stale-form evidence with one native owner, not simultaneous transactions or full Phase 6 acceptance. No source, deployment, sharing or sending changed.

- 2026-09-17: Hosted keyboard acceptance found Add event skipped its inserted form and Save lost focus. Corrected gathering-editor focus on explicit open and save/cancel return, with six desktop/phone browser journeys across three engines and all 176 existing application tests passing. See `notes/authoring-focus-20260917.md`; full Phase 6 remains open.

- 2026-09-17: Continued `verify-hosted-test` with an actual fictional hosted
  member-code exchange. Fixed the indefinite loading state after a denied
  coordination write; retry stays bound to the original membership. All 176
  tests and six browser journeys passed; private test version 12 verified
  closure/reload/vote preservation. See `notes/member-recovery-20260917.md`.
  Full hosted acceptance remains open; no messages sent or production release.

- 2026-09-17: Continued hosted acceptance with eight missing-identity requests
  against test version 12. Organizer/member reads and sign-in attempts failed
  closed as expected; owner-only policy unchanged. Recorded the platform versus
  application identity boundary in `notes/hosted-access-boundary-20260917.md`.
  Independent identities and full Phase 6 acceptance remain open.

- 2026-09-18 (UTC): Continued hosted T12 acceptance with twelve layout checks
  across 320, 390 and 1280 pixels, including expanded message history and both
  member-preview states. Documented label probes and targeted keyboard checks
  in `notes/hosted-reflow-20260918.md`. No overflow or missing label candidates
  were found; no business records, source, audience or deployment changed.
  `verify-hosted-test` remains actionable for the rest of Phase 6.

- 2026-09-18 (UTC): Hosted sequential keyboard acceptance found that opening
  and cancelling a coordination form left focus on the page body. Added entry
  and return focus for post, poll, payment and ledger forms, including heading
  fallback when an action disappears. All 176 application tests and six
  expanded desktop/phone coordination journeys pass. See
  `notes/coordination-focus-20260918.md`. The live test Site reported public
  access before any deployment; this run preserves that existing audience.
  Full hosted acceptance remains open.

- 2026-09-18 (UTC): Refreshed Flings test version 13 and verified twelve hosted
  coordination-form opening/cancellation checks at desktop and phone widths.
  Corrected the recorded test access to public to match the live policy already
  present before deployment; no access-setting call was made. Hosted business
  records and production remain unchanged. See the same coordination-focus
  receipt for source, build and deployment evidence.

- 2026-09-20 (UTC): Hosted acceptance found lost keyboard focus after
  cancelling an organizer's member-profile edit. Added entry and save/cancel
  return focus, including renamed members. All 176 application tests and 18
  expanded browser journeys pass; four hosted entry/Tab/cancel checks passed
  on test version 14. See `notes/member-profile-focus-20260920.md` for the
  initial preview-test timeout, rerun evidence and remaining limits. Existing
  public test access was preserved. Full hosted acceptance remains open.

- 2026-09-22 (UTC): Recorded six hosted sequential-keyboard passes on the
  organizer page and both read-only member previews at desktop/phone widths.
  All 114 content stops intersected the viewport and matched `:focus-visible`;
  deletion-dialog cancellation and notification-history navigation passed.
  `notes/hosted-keyboard-20260922.md` records scope, observation limits and an
  excluded resize/focus-refresh attempt. No business records, application
  source, deployment or access settings changed. Phase 6 remains open.

- 2026-09-25 (UTC): Recorded twenty hosted native-validation focus checks on
  five organizer forms at desktop/phone widths. Missing required fields and a
  malformed optional URL focused their invalid control; ten cancellations
  returned to the opening buttons. See
  `notes/hosted-validation-focus-20260925.md` for the completed cases and
  excluded browser-control attempts. No valid draft, message, deployment or
  access change was submitted. `verify-hosted-test` and Phase 6 remain open.

- 2026-09-25 (UTC): Added thirteen hosted T12 semantic snapshots covering the
  organizer index, populated gathering, editors, deletion cancellation, expanded
  history and both read-only member previews. The targeted DOM probe found no
  unnamed selected controls, duplicate IDs, broken ARIA references or skipped
  heading levels. `notes/hosted-semantics-20260925.md` records the exact probe,
  counts, dialog observation and limits. No business records, application
  source, deployment or access changed; full accessibility and Phase 6 remain
  open.

- 2026-09-25 (UTC): Hosted native-validation checks found phone fields focused
  at the viewport edge with labels and focus outlines clipped. Added a shared
  first-invalid-field scroll handler to organizer/member workspaces. The
  failing regression now passes in twelve three-engine desktop/phone journeys;
  all 176 application tests pass. See `notes/validation-scroll-20260925.md`.
  The parent hosted-acceptance item and Phase 6 remain open.
- 2026-09-25 (UTC): Refreshed test version 15 with the validation-scroll fix,
  preserving its existing public audience. Four hosted payment/event checks
  passed at phone/desktop widths; labels and full inputs now fit and Cancel
  returns focus. No production release or access change.

- 2026-10-06 (UTC): Recorded ten hosted event end-time rejection checks at
  desktop/phone widths, including independent repeated-hour offsets and instant
  ordering. Both drafts were cancelled; a reload retained only the original
  fictional event. See `notes/hosted-end-times-20261006.md` for the recovered
  platform sign-in interruption and the client-validation evidence limits.
  No application source, deployment, access or messages changed. The parent
  hosted-acceptance item and Phase 6 remain open.

- 2026-10-06 (UTC): Added hosted end-time persistence evidence in a separate
  fictional draft gathering: four successful create/edit/clear/restore states
  and one rejected edit, with reloads and read-only D1 comparisons. Both DST
  occurrences round-trip correctly; all nine earlier event rows are unchanged.
  See `notes/hosted-end-roundtrip-20261006.md` and its structured receipt.
  The wall-time-only summary still needs DST display clarity review. No app
  source, deployment, audience or messages changed; Phase 6 remains open.

- 2026-10-07 (UTC): Corrected event summaries to show each endpoint's UTC offset,
  including repeated-hour intervals whose end wall time looks earlier. Six
  three-engine desktop/phone journeys and all 177 application tests pass;
  corrected a real-clock versus fixed-fixture mismatch in the HTTP retry test.
  Test version 16 preserves public access, with hosted organizer checks at
  desktop/phone widths. See `notes/hosted-dst-display-20261007.md`. The parent
  hosted-acceptance item remains actionable; no messages or production release.

- 2026-10-08 (UTC): Added eight hosted member/preview DST-offset observations
  at desktop/phone widths, covering invited and accepted states and member
  reload. Published the existing fictional rehearsal activity, added and
  invited one fictional member, and accepted through its member session; one
  message review remains unapproved, with no sends. The receipt records DOM
  measurements, excluded resize attempts and unavailable screenshots. See
  `notes/hosted-member-offsets-20261008.md`. No app source, deployment, audience
  or production setting changed; `verify-hosted-test` and Phase 6 remain open.

- 2026-10-08 (UTC): Restored an edited copy of the fictional DST gathering after
  a hosted invalid-end rejection. Verified exact 45-minute UTC preservation,
  fresh business IDs, accepted invitation references, canceled imported message
  history, identical source business records and no restored codes/sessions.
  Retained the separate fictional fixture and native preview screenshots. See
  `notes/hosted-dst-recovery-20261008.md`. No app source, deployment, access or
  sending change; Phase 6 and `verify-hosted-test` remain open.

- 2026-10-09 (UTC): Recorded 26 hosted public HTTP access-boundary checks with
  no gateway credential or account session. Public documents loaded; protected
  routes denied access, fabricated identity/session/preview credentials granted
  no access, and targeted origin/marker checks passed. No application cookie
  was issued; rejected exchanges may update rate-limit counters. See
  `notes/hosted-public-access-20261009.md`. No app source, deployment, access or
  sending change; Phase 6 and `verify-hosted-test` remain open.

- 2026-10-09 (UTC): Recorded six hosted Chrome page-zoom checks at 200% and
  400%, including repeated-hour offsets, event-editor entry/cancel focus and
  accepted read-only preview. Documents fit horizontally; a partial native
  date-time Tab walk is explicitly excluded. Restored normal zoom and closed
  temporary tabs; no business forms, sending, app source, deployment or access
  changed. See `notes/hosted-zoom-20261009.md`. Phase 6 remains open.

## 2026-10-10 — Verify hosted public member exchange, session scope and CSRF boundaries

Recorded 23 passing public HTTP checks without ChatGPT identity: valid member exchange, protected fixed-lifetime cookies, repeated-link sessions, cross-gathering/organizer denial and rejected CSRF writes. Complete before/after D1 pages preserve profiles, events, invitations, gatherings, assignments and codes; three sessions added including one documented harness preflight. One fictional message review remains unapproved; nothing sent. Phase 6 and verify-hosted-test remain open.


- 2026-10-10 (UTC): Fixed member links reopened as fragment-only navigations:
  the previous profile and code could remain until manual reload. A failing
  regression now passes in six desktop/phone journeys across three engines;
  all 177 application tests and typecheck pass. Refreshed existing public test
  version 17 and verified valid reentry, invalid replacement and recovery.
  See `notes/hosted-member-reentry-20261010.md` for the owner-session limitation
  and one unapproved fictional review. No sends or production release; Phase 6
  and `verify-hosted-test` remain open.

## 2026-10-11 — Verify signed-out Chrome member entry, reentry and organizer isolation

Recorded ten passing native Chrome Incognito checks on public test version 17: signed-out entry, reload and second-tab session reuse, valid reentry, invalid-link clearing/recovery, and organizer-route denial. One fictional review remains unapproved; no business forms, sends, app source, deployment or audience changes. Four transitional observations are excluded. Phase 6 and verify-hosted-test remain actionable.

## 2026-10-12 — Verify signed-out profile and invitation writes with fixture restoration

Recorded ten targeted native Chrome Incognito and D1 checks on test version 17. Signed-out profile and invitation writes persisted and appeared to the organizer; original values restored with advanced revisions. All other member/invitation rows unchanged. One additional fictional review remains unapproved; no sends, source, deployment or audience changes. Phase 6 and verify-hosted-test stay open.


## 2026-10-21 — Verify hosted event-editor keyboard traversal

After explicit sign-in approval and user-completed authentication, recorded
forward/reverse event-editor traversal, native datetime focus, repeated-hour
selector operation and cancellation focus at desktop/phone widths. All 171
observations intersect the viewport with no horizontal document scrolling.
Unsaved selector changes were restored and cancelled; the original event
summary remained after reload. See `notes/hosted-event-keyboard-20261021.md`
for evidence and limits. No business submission, sends, app-source change,
deployment or access change. Phase 6 and `verify-hosted-test` stay open.

## 2026-10-21 — Verify hosted native date-picker operation

Extended event-editor acceptance with native calendar entry, one-day start/end
date movement, repeated-hour selection reset and cancellation at desktop/phone
widths. Nineteen DOM observations and native focus checks preserve the distinction
between date-change popup closure and Escape dismissal. Reload retained the
original saved summary. See `notes/hosted-native-pickers-20261021.md` for evidence
and limits. No business submission, sends, app-source/deployment or access change;
Phase 6 and `verify-hosted-test` remain open.

## 2026-10-21 — Refresh managed-host backup and recovery evidence

Rechecked official Sites and Cloudflare D1 documentation and read-only metadata
for the existing test Site. The DB schema listing contains 28 tables without
omissions; no rows were requested. Recorded plan-specific D1 limits separately
from unverified managed-host retention, recovery and erasure, with the provider
evidence needed for the existing T11/T12 rehearsal. See the October 21 addendum
in `notes/host-backup-review-20260915.md`. No restore, deletion, business write,
message, app-source change, deployment or access change; Phase 6 and
`verify-hosted-test` remain open.


## 2026-10-21 — Fix the public member error heading and audit entry screens

Eight anonymous hosted axe scans found a missing h1 on the unavailable-member
page at both widths. Added the heading and refreshed public test version 18;
eight post-deploy scans have zero detected violations, with one landing-link
manual-review result retained. Typecheck, 177 application tests and six
three-engine member journeys pass; expired HTTP fixtures now match the real
HTTP clock. See `notes/hosted-public-accessibility-20261021.md`. No business
mutation requests, messages, access changes or production release; Phase 6 stays
open.

## 2026-10-21 — Landing-link accessibility follow-up

Reviewed the outstanding public landing-link finding, added a persistent
underline and retained keyboard focus. Test version 19 has passing targeted
link/contrast checks and visible cues at both widths. Recorded sanitized
before/after evidence; typecheck, 177 tests and Sites build passed. Broader
Phase 6 remains actionable; no production release or business mutation.
## 2026-10-21 — Anonymous startup interruption follow-up

Probed four native-status failure modes at desktop/phone widths in anonymous
Chromium and WebKit contexts on Test version 19: 14/16 passes, with two WebKit
malformed-JSON messages exposing engine text. Normalized that parser failure;
typecheck, 177 tests and six local three-engine resilience journeys pass. The
supported Sites workflow built and saved version 20; automatic approval review
rejected publication twice, including after Test-target evidence. Kept the
deployment stamp at version 19 and retained the failed hosted receipt; explicit
publication approval and hosted recheck remain. No sign-in, business write,
message, restore, deletion or access change occurred in the hosted probe.

## 2026-10-21 — Approved saved-version publication and anonymous retry acceptance

The user explicitly approved the hosting publish operation for saved version 20
on the existing public Flings Test site. Publication succeeded at
2026-10-21T08:26:53.929422Z; access revision 2 was preserved. All 16 fresh
anonymous Chromium/WebKit status-failure and keyboard-retry checks passed,
closing the two WebKit malformed-JSON findings. Recorded the actual deployment
and retained the original failed receipt. No hosted business write, sign-in,
message, restore, deletion or audience change occurred; Phase 6 remains open.

## 2026-11-12 — Participation controls

Implemented the user's activity-capacity and cascading-invitation request:
selected audiences, ordered replacement, configurable response timeout, optional
late acceptance, server-enforced closure at capacity, and recovery-file support.
Unlimited defaults and existing answers remain intact. Added real-D1 regression
coverage and a desktop/phone browser journey. Test deployment and PR are recorded
with this change; the existing Phase 6 acceptance todo remains open.

Test version 21 was deployed successfully on November 12, 2026
(Australia/Brisbane), replacing the existing public `flings-test` Site without
changing its audience. Source: `1891edb856628bd9a46c3ea7e06c58576667c33c`;
Sites source: `2ce2e228128621d87e12ad382f9a20a88eab5de8`;
deployment: `appgdep_6af4870e22148191a6f99bb0f69ac230`.
The archive contains 109 deployed files. All 191 application tests, typecheck,
application build and repository build pass. Four Chromium/WebKit desktop/phone
journeys pass; Firefox startup is unavailable on this machine. Production has
not been released.
## 2026-11-11 — Critique, visible button variants and organizer page order

Reviewed the application for interaction, completeness, appearance and code
structure and recorded 54 suggestions in `notes/critique-20261111.md`.
Implemented two areas from it. Buttons now show their declared variants,
checkboxes and field borders are visible, panels are spaced and states are
labelled in colour. The organizer page puts activities and members first, has
a section bar, keeps its scroll position across the focus re-check and shows
confirmations at the bottom of the window; the member page puts invitations
first. After merging the participation change, the organizer page's 15-second
refresh no longer hides the records, which had been taking keyboard focus out
of a field being typed in. Typecheck, 191 unit tests and the Sites build pass;
the local browser scripts pass on Chromium only. This change is not on the
Test site: the Sites hosting workflow was not available where it was made, so
Test stays at version 21. No schema, access rule, stored data or production
release changed. The other suggestions remain open.

## 2026-12-19 — Test local recovery and hosted backup validation

[Recovery checks](https://github.com/knovak/siteprep/blob/ec52f3314524879d55c891c18d99cf5168540b17/initiatives/flings/notes/restart-20261219.md) passed for two D1
runtime restarts, a separate JSON restore, rollback and retry of migration
0011, and five backup variants in the organizer form. The restored
participation settings survived reload at phone width. TypeScript and 191
application tests passed.

One organizer signed in to Flings Test with ChatGPT. The same five files
gave the same results there. The organizer preview kept both historical
organizers out of the access list. Canceling the participation changes
left the existing fictional gathering unlimited after reload.
No hosted restore, message, deployment or audience change took place.
Phase 6 and `verify-hosted-test` remain open.

## 2026-12-19 — Restore a limited gathering and keep keyboard focus

[Hosted checks](https://github.com/knovak/siteprep/blob/4d96c4f55f125a54a1f9dd6891a5bcea59ee07c4/initiatives/flings/notes/hosted-participation-20261219.md)
confirmed the invitation order, responses, history and organizer access
after restoring a fictional backup. Removing just the copy returned 25
database tables to their original counts and checksums.

The participation editor now keeps keyboard focus with the moved member
and returns it to Manage participation after cancel or save. TypeScript,
191 application tests and the app build passed. Flings Test version 22
kept public access. Chrome passed entry, moves and cancel at desktop and
phone widths on the host, plus save locally. Phase 6 remains open.

## 2026-12-19 — Exercise two memberships through local D1 restarts

[The member checks](https://github.com/knovak/siteprep/blob/6effe6299a532a28d73d9d385afcb782e71f6a43/initiatives/flings/notes/member-restart-20261219.md)
passed three times. Separate posts, a vote and the backup survived restart.
Two concurrent reports of the same partial payment produced one ledger
entry. Revoking one link left the other membership usable. The remaining
link and session expired on their own 35-day schedules. TypeScript and
191 application tests passed.

Four anonymous GETs on Flings Test showed signed-out status and withheld
member and organizer data. Multi-membership writes, expiry and revocation
were exercised locally. Phase 6 and `verify-hosted-test` remain open.

## 2026-12-19 — Keep focus in the backup checker

[Flings Test version 22](https://github.com/knovak/siteprep/blob/67fed57b3c0465d4573014144aa7f45dcde60f0a/initiatives/flings/notes/backup-keyboard-20261219.md)
caught broken payment, vote and member references and accepted the original
46-record backup. Both Check and Clear dropped keyboard focus. After
Clear, the next Tab reached the delete button.

The checker keeps the busy button focusable and returns focus to the file
picker on Clear. Added browser assertions for valid and invalid files,
pending checks and late responses. TypeScript, all 191 application tests
and lint on the changed files passed. Full application lint flagged six
diagnostics in four unchanged files.

The unchanged and missing-poll files passed the revised keyboard path
locally. On Flings Test version 23, all four validation results matched
version 22. Each Check retained focus and each Clear returned it to the
empty file picker. See the [retest](notes/backup-keyboard-20261219.md).

## 2026-12-19 — Retry a restore after a database interruption

[Three local runs](https://github.com/knovak/siteprep/blob/b9d6e3cbade6d5ea24f22e82a457d4b8c4cde343/initiatives/flings/notes/interrupted-restore-20261219.md) each tested
two fictional organizers across three D1 restarts. All 28 tables matched
after rollback. Only the importer could see the restored copy. After
deletion, the original confirmation could not recreate it. A new restore
removed the expired confirmation entry. TypeScript, lint on the changed
script and all 191 application tests passed. The second organizer's
hosted sign-in and managed recovery remain open.

## 2026-12-19 — Keep keyboard focus in the restore preview

[Flings Test version 23](https://github.com/knovak/siteprep/blob/11c0a6da0e71514f7848e275ba81092b53d87afc/initiatives/flings/notes/preview-keyboard-20261219.md)
accepted the 46-record example and proposed access for the importer
alone. In Chrome, both loading organizer choices and preparing the
preview dropped focus. Changing one choice removed the preview and
clearing the file returned focus to the picker. No restore was confirmed.

Each action now keeps its own button focusable while busy. The browser
test checks the next Tab stop, a second Enter while waiting and focus
after moving back to an organizer choice. TypeScript, lint on the changed
app files, all 191 application tests and the app build passed. The
three-engine browser test was not run on this Mac.

## 2026-12-19 — Verify the restore preview on Flings Test version 24

Chrome kept keyboard focus during and after both preview requests.
Tab reached the expected next control and Shift+Tab moved away without
the response taking focus back. Both historical names stayed unassigned.
No gathering was created or changed.

## 2026-12-19 — Check organizer access across two restores

[Flings Test version 24](https://github.com/knovak/siteprep/blob/7eafd34722dd8542431ef676f086d56ee8eeb434/initiatives/flings/notes/restore-mappings-20261219.md)
listed the signed-in organizer once when both historical names mapped
to that account. Changing one choice cleared the acknowledgement.
The hosted check stopped at preview.

The local restart script rejected an approval after an organizer
change. Two simulated organizers could export the second restored
gathering after deletion of the first and a restart. Their records
matched the earlier export. Independent organizer sign-in and managed
recovery on the host remain open.

## 2026-12-19 — Check two signed-out memberships on Flings Test

[Two fictional gatherings](https://github.com/knovak/siteprep/blob/39f95d677761f8d0fe55c3fbac19ac3680d5734d/initiatives/flings/notes/hosted-pair-20261219.md)
kept posts, votes and payment reports separate. Two tabs submitted the
same report and only one saved. Deleting A prevented a stale post while
B still accepted one. Three downloaded backups passed local verification.
Both temporary copies were removed. All 25 table counts returned to their
initial values. Two checksums changed consistently with expired sending
data being cleared. Independent organizer and managed recovery work remains.

## 2026-12-19 — Verify organizer link controls on Flings Test

Organizers can list, prepare, copy, revoke and replace links on a member
card. [The hosted check](https://github.com/knovak/siteprep/blob/efa30c6e5d3d43661f2dbc5d566abd45a7bc1c0e/initiatives/flings/notes/member-links-20261219.md)
confirmed that revocation and replacement each stopped both the old link
and an existing session while the gathering remained open. The replacement
worked. All 25 table counts and checksums matched after cleanup. All 194
application tests passed. Hosted expiry, a second organizer and managed
recovery still need verification.

## 2026-12-19 — Preserve keyboard focus on both retry buttons

[Firefox at 200% text zoom](https://github.com/knovak/siteprep/blob/29d4fbcebb4c38affdf8887f2dcd7ff446cbe5cb/initiatives/flings/notes/firefox-retry-20261219.md)
lost focus on failed organizer and member retries. Both controls now
stay mounted. Each retained focus through two denials on Test version 26.
The stale member tab exposed neither profile after switching, and history
navigation kept the draft hidden. All 25 table checksums matched after
cleanup. Phase 6 remains open for the rest of the hosted acceptance checks.

## 2026-12-19 — Recover a backup without the original database

[Two fictional backups](https://github.com/knovak/siteprep/blob/cf668de372cff61b225c8bc94b84176a29fb35ad/initiatives/flings/notes/empty-workspace-20261219.md)
restored into empty local workspaces. Each copy survived deletion of the
temporary gathering and another restart. Test 26 rejected an expired
review. Test 27 kept focus on the export button, then moved focus to
**Reload workspace** after an expired confirmation. The error stayed
visible across a refresh interval and all 25 checked tables were unchanged.
A successful local confirmation focused the restored gathering link.
All 194 application tests passed. Phase 6 remains open for the other
hosted and accessibility checks.

## 2026-12-20 — Verify native ChatGPT organizer sign-in, hosted acceptance and simple backup recovery

The locally executable part of Phase 6 is complete. **Phase 6 remains
open** for independent organizer sign-in and provider operations. This
December 19 Pacific review splits those checks from the completed work.

- [Local browser results](https://github.com/knovak/siteprep/blob/main/initiatives/flings/notes/local-acceptance-20261219.md)
  record 50 main and 40 interruption checks in each of Chrome, Safari and
  Firefox across two widths. All passed. Eighteen axe scans reported zero
  violations. Spoken walkthroughs were waived and keyboard checks optional.
- [Restart and rollback results](https://github.com/knovak/siteprep/blob/main/initiatives/flings/notes/approval-recovery-20261219.md)
  cover 194 app tests, six D1 recovery scenarios and 38 member requests.
  Approval failure, retry and timed link rejection were exercised locally.
- [Hosted results](https://github.com/knovak/siteprep/blob/main/initiatives/flings/notes/hosted-acceptance-20261219.md)
  cover 28 tables and 252 unchanged rows, an existing organizer session,
  expired records hidden after refresh and a fresh 41-record export
  restored locally. No live approval or expired-link replay was tested.

Track the second organizer under `verify-independent-organizer`. Track
hosted restart, failure, rollback, expiry, provider backup and erasure
under `verify-managed-recovery`. The separate `run-authorized-pilot`
requires acceptance, dependency review and permission before any sends.
