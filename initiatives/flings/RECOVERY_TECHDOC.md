# Gathering recovery export

September 14, 2026 — Phase 5 local implementation. Assigned organizers can prepare an
unencrypted per-gathering JSON snapshot, then save it through the browser.
The format, field guide and complete fictional example live in
`work/app/public/recovery/`. The second increment adds an in-memory edited-file
checker. A third increment adds explicit organizer mapping and a read-only
restore preview. Confirmed atomic restore and permanent active-storage deletion
are now implemented, as described in the final section below. Independent hosted
identity, provider retention/recovery evidence and real-data activation remain
separate acceptance work.

## Contract and data

`POST /api/flings/:fling/organizer/recovery/export` accepts
`{"confirm_unencrypted":true}` through the existing same-origin, CSRF-protected
organizer request path, including the page's expected organizer identity.
The private, no-store response contains `file`, its formatted UTF-8 `bytes`,
and a sanitized suggested `filename`. A false or missing acknowledgement fails
400; member and preview actors fail 403. Current assignment loss, an unreadable
stored record or exceeding 10,000 records fails 409. An export over 8 MiB fails
413. No partial download is offered. Closed gatherings allow this read.

`file` contains the `flings-recovery` format identifier, `schema_version:1`,
package `application_version`, UTC `exported_at`, `fling_id`, initially empty
`migration_notes`, 22 `records` arrays, matching `counts`, and `redactions` with
a count and JSON-pointer-style paths. Application version is the package version,
not a source commit or deployment version. IDs, relationships and historical
revisions are preserved. Events use ISO instants; other record times use Unix
milliseconds. Amounts use whole minor currency units. Poll votes use zero-based
option indexes. The guide describes each field, including nullable values,
attribution, historical state, corrections and result attempts.

Every business table in migrations 0000–0008 is included except access codes,
sessions, rate-limit attempts and temporary guards. Parent queries scope
`post_history` through posts and `payment_ledger` through payment requests.
Organizer records contain only IDs/names referenced by the selected gathering's
assignments or history, including removed co-organizers. No other gathering's
members, assignments, activities or contacts are selected.

## Consistency and exclusion

`lib/recovery-export.ts` extends the existing store. One D1 batch checks current
organizer assignment, enforces the aggregate record limit and reads all 22
collections. It uses the existing authorized-read purge of expired code and
message ciphertext. An export adds no business/audit records, sends nothing and
performs no restore or deletion. D1's transaction gives an all-before or all-after
snapshot during a concurrent multi-record edit. The timestamp marks preparation,
not the start time of a competing write.

Explicit SELECT columns and nested-object projections come from the reviewed
versioned JSON schema, never from `SELECT *`, live schema discovery or caller
input. Excluded columns include organizer authentication subjects, member access
generation, delivery code references, message context/audience/payload hashes and
ciphertext. The redacted message manifest is exported; encrypted payloads and raw
sending prompts are never read. Result-report fingerprints are historical
non-secret deduplication hashes and do not authenticate an edited export.

All declared string values are inspected for member/preview links, including
repeated URL encoding, Unicode escapes, escaped slashes and malformed percent
segments. Detection decodes a copy only; ordinary text retains its exact value.
A detected link replaces the whole field with `[personal access link removed]`
and records its path. Previously redacted manifest placeholders stay intact.
Undeclared nested fields are dropped and missing required or incorrectly shaped
stored values fail. The file still contains private user-written text and must
be inspected before sharing; no claim is made to recognize arbitrary secrets
that someone types into ordinary prose without an access-link structure.

## Browser lifetime

`components/recovery-export-panel.tsx` requires acknowledgement before requesting
an export. The browser creates an in-memory Blob URL and offers a separate save
link; no export is stored on the server or in localStorage. Preparing again,
unchecking the notice, unmounting, or changing organizer invalidates the prepared
link. The expected-organizer refresh and panel identity prevent an old response
from recreating it after access changes. Downloaded files remain wherever the
browser/user saved them and cannot be recalled. The guide explains folder
selection, retaining the original and editing a separate migration copy.

## Compatibility and extension

`schema-v1.json` is a strict draft-07 envelope, record and basic-type contract,
with `additionalProperties:false`. Version 1 does not include an importer. The separate checker below adds
semantic checks without changing the version-1 field contract. Ajv 8.20.0 is pinned as a development-only independent
schema validator. It checks actual export results and the committed fictional
example; the server uses the small allowlisted projector and existing database
constraints, not Ajv. Public schema/guide/example contain no real data.

When adding a record collection or exported field, review its privacy and parent
scope, use a new schema version when the version-1 contract changes, and keep
old format definitions available for an explicit migration. Update the guide,
fictional example, exporter and boundary tests together. Never let a new live
database column enter an old format automatically. A future importer must reject
unsupported versions with a supported-version explanation; validate size, IDs,
references, boundaries, timestamps, roles, polls and payment arithmetic in
isolation; and preview fresh identity mapping before atomic confirmation. It
must grant no authority from imported names, revive no codes/sessions, send
nothing and leave existing gatherings unchanged. T11 is not complete until that
restore/deletion work and its rollback evidence exist.

## Verification

Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and
`npm run build` in `work/app`. With `npm run dev:local` running, execute
`node test/recovery-export-browser.mjs`; existing message-retry and coordination
browser suites cover adjacent organizer functionality. The new test suite uses
real Miniflare D1 with all committed migrations, including concurrency and late
assignment-loss tests. Browser downloads are inspected in disposable Playwright
storage and discarded. Receipts contain browser versions/check names only;
owner-only screenshot state stays in ignored `.wrangler/qa/`.

The example can be deliberately regenerated with
`FLINGS_WRITE_EXAMPLE=1 node --experimental-strip-types --test test/recovery-export.test.ts`.
This opt-in writes only fictional seeded records. Ordinary tests do not rewrite
it. Inspect the generated file for credential exclusion before committing.


## Edited-file checker — September 14, 2026

`POST /api/flings/:fling/organizer/recovery/check` accepts the recovery JSON file
itself, not a wrapper object. It uses the existing expected-organizer, same-origin
and CSRF transport. The caller must be an organizer currently assigned to the
page's gathering; a backup can name another source gathering without acquiring
access to it. Neither the source ID nor imported organizer names authorize any
query. Assignment is read before and after checking. The request only performs
those two SELECTs: it does not use the store's purge-on-read transaction or write
business, audit, staging, code or session records.

The HTTP reader stops at 8 MiB of incoming bytes (including whitespace) and
rejects malformed UTF-8/JSON. Other JSON forms retain their 16 KiB limit. The
checker also bounds serialized bytes and aggregates collection lengths before
examining records, rejecting more than 10,000 records. Its fixed-schema walker
supports every validation keyword currently present in the committed schema;
a regression test fails if a new keyword requires implementation. It interprets
no uploaded schema, SQL or code and requires no runtime code generation or new
dependency. Ajv remains the export's independent development-only validator.

A check returns `{valid, issues, truncated, summary}`. Invalid files have a null
summary and at most 100 `{path,message}` issues. Paths are made from known schema
fields and numeric array indexes; even an unexpected key's spelling is omitted
because it may contain a secret. No uploaded values, names or contacts are
returned. A valid summary contains collection counts, total records, redaction
count, historical-organizer count and unfinished-handoff count. It is an
inventory, not a signed restore ticket, checksum, permission grant or claim of
trustworthiness. No byte buffer or parsed file is retained for a later request.

The checker enforces the strict envelope/types and the following semantics:

- Exact collection counts, one matching fling, primary/composite identities,
  secondary history uniqueness, parent IDs and consistent fling/activity/event
  and message-batch boundaries. Historical actors must exist in the file with
  the required role; they do not map to authentication accounts.
- Real UTC instants (event seconds with optional milliseconds), supported zones,
  nonnegative millisecond timestamps/revisions, event end after start, recorded
  state/role flags and HTTP(S) links without embedded credentials.
- Distinct bounded poll options, matching vote choices, historical invitation
  generations/audiences and acyclic same-event poll replacements. Declined,
  removed or withdrawn members retain their historical records.
- Supported currency codes, integer minor units, confirmation-to-report and
  role constraints, confirmation totals, balances and refunds. BigInt sums avoid
  rounding maliciously large aggregate values. Entries sharing a millisecond
  are evaluated together: version 1 stores no ordering within that millisecond,
  so the checker cannot establish an intermediate sequence within such a group.
- Manifest/delivery agreement, audience references, discussion readers,
  report/retry relationships, redaction paths and encoded access-link exclusion
  in every declared string. Audit target IDs may refer to intentionally excluded
  access records; those targets are retained as historical identifiers only.

`recovery-check-panel.tsx` reads the selected file only on an explicit check,
rejects oversized or malformed files, and renders summaries/errors as text.
It keeps only the selected browser File and returned report in component state.
Clearing, replacement, unmount and organizer changes invalidate in-flight reads
and responses. It uses no localStorage and creates no download URL. React escapes
text; the application never executes instruction-like content from an upload.

### Completion boundary and extension

This increment completes the read-only checking interface, not T11 or Phase 5.
The next restore increment must explicitly map organizer authority, assign fresh
identities, cancel unfinished handoffs, mark message outcomes imported, validate
again at atomic confirmation, and prove all-or-none failure. It must not trust a
client's prior `valid` response. Deletion and provider retention/recovery evidence
remain later acceptance work. No restore/deletion endpoint or misleading inactive
confirmation control is included here. Update this checker, the documented
format, example and boundary tests together when introducing another version.

Verification adds 31 adversarial/domain/HTTP tests using actual Miniflare D1,
including an every-application-table comparison before/after valid and invalid
checks with expired ciphertext present, and injected assignment loss at the final
read. The complete suite now passes 149 tests. Six new browser journeys cover
edited and malformed files, errors, keyboard operation, oversized uploads,
clear/replace lifetime, late organizer responses and desktop/phone layout.

## Organizer mapping preview — September 14, 2026

`POST /api/flings/:fling/organizer/recovery/restore-preview` accepts
`{"file":<version-1 export>}` to load historical identities and available
organizer accounts. Add `organizer_mapping:[{"source":"<file organizer id>",
"target":"<current account id>"}]` to review the proposed assignment plan;
`target:null` explicitly keeps an identity as history only. The whole request,
including choices, is bounded to 8 MiB. Unknown wrapper/mapping fields, missing
choices, duplicate/foreign source IDs and unavailable target accounts fail.

`lib/recovery-preview.ts` extends the checker. Every call revalidates the file,
even if the browser previously received a successful check. Invalid files return
the existing bounded issue report with no identities, accounts or plan. Valid
files return historical names and IDs as text, never authentication subjects.
Available real accounts come only from the caller's currently assigned gathering,
not the gathering named in the upload or the global organizer directory. Names
and identifiers that happen to match do not select an account automatically.
Only historical organizers assigned in the file may map to a current account;
unassigned historical actors can only be kept as history. The current importer
is always included in proposed access. Multiple historical labels may explicitly
map to one account without merging their historical attribution.

The response's `plan` inventories the imported records, source title/state,
organizer choices, personal-link redactions, unfinished handoffs and historical
result count. Collection counts describe the imported inventory, not a promise
of an identical number of future database inserts: fresh assignment/provenance
records are still required by the importer. It describes a new private gathering,
fresh record identities, unchanged existing gatherings, cancelled unfinished
handoffs and imported-only results. It never creates a gathering, reserves IDs,
issues a credential, collects a payment or sends a message. This is not a signed
confirmation ticket or a claim that the file is trustworthy.

All database operations are SELECTs. The authorized current account roster is
read before and after validation/mapping; loss of the importer, a co-organizer
removal, or a changed account name rejects the response. No purge-on-read batch,
upload staging row, audit event or persisted preview is created. The roster can
change after the response, so the later atomic importer must independently
validate file, mappings and current authority at confirmation, bind the exact
review to that action, and commit all restored records or none. This preview
alone cannot authorize a subsequent write.

`components/recovery-preview-panel.tsx` appears after a successful file check.
**Load organizer choices** reads the selected file again; every identity starts
with an unselected choice. **Review restore preview** submits explicit choices
and displays the additions/omissions and proposed account access. Uploaded names
render as escaped text. Choices and previews live only in component memory:
changing a choice, replacing/clearing the file, leaving the page or changing
organizer invalidates pending responses. No localStorage or browser download
is used. There is no inactive or misleading restore-confirmation button.

Run `node test/recovery-preview-browser.mjs` for the six desktop/phone journeys.
`test/recovery-preview.test.ts` exercises real D1 isolation across all application
tables, foreign/duplicate/incomplete mappings, historical role constraints,
prototype-like IDs, late authority changes and HTTP boundaries. The dated
receipt records actual results. T11 remains incomplete until atomic restore,
fresh relationship mapping, failure rollback, deletion and retention evidence
are implemented.

## Confirmed restore and deletion — September 14, 2026

The sections above record the earlier increments. `RecoveryRestoreStore` now
adds confirmation to the existing preview and implements the final mutations.
A valid mapped preview includes a ten-minute HMAC ticket binding its purpose,
nonce, current organizer, authorized source-page gathering, exact parsed file,
mapping and offered account roster. Only hashes and internal IDs appear in the
ticket; no uploaded contact or text is persisted. A checksum does not establish
trust in edited data: the signer proves only which review was issued.

`POST /api/flings/:fling/organizer/recovery/restore` accepts `file`,
`organizer_mapping`, `ticket` and `confirm_restore:true`. The existing transport
enforces same origin, session/CSRF, expected organizer and an 8 MiB total request.
It verifies the ticket, reruns the semantic checker and mapping preview, then
checks current assignment and the exact account roster inside the transaction.
The response is a no-store 201 with the new gathering ID, title and import time.
Invalid consent fails 400; invalid/stale reviews, replay or database failures
fail 409 without a partial gathering. An uncertain network result requires
checking the gathering list before preparing another review.

Every imported primary ID receives a fresh UUID. Table-scoped maps rewrite
parents, invitations, poll votes, payment references, historical actors, message
deliveries, manifests, audience selections, discussion readers and retry/report
relationships. Roleless historical actor IDs shared by a member and organizer
are rejected rather than guessed. Unknown historical audit targets receive fresh
inert IDs, including omitted access-record references. Names, contacts and
ordinary text never become SQL, account matches or authentication subjects.
The current importer is always assigned, alongside explicitly selected eligible
accounts; historical organizers are separate rows in a reserved `recovery:`
subject namespace, with no assignments. Authority, account assignment, profile
updates and gathering creation reject those historical identities. Existing
gatherings, including their expired ciphertext, are not modified by restore.

All statements run in one D1 batch with a failing-CHECK authority guard. Fixed
columns from the reviewed format and bound JSON chunks perform inserts without
interpolating uploaded values. `recovery_imports` records local provenance;
`recovery_tokens` consumes the signed nonce in the same transaction, so concurrent
confirmations produce at most one gathering. A failed import rolls back the
nonce as well. Nonce tombstones contain only an ID and expiry, no account,
gathering or uploaded data; expired tombstones are purged on the next successful
restore. Keeping the tombstone after deletion prevents replay while its ticket
remains valid. There is no persisted upload/staging object to recover or expire:
request buffers end with the request and the browser discards the parsed review
on changes, failure, completion or unmount. The original browser-selected File
remains under the user's control until cleared or the page is left.

Migration 0009 preserves existing delivery rows while allowing their access-code
reference to be null for imported history, adds an independent member/fling
foreign key, adds `message_batches.imported_at` and creates provenance storage.
Migration 0010 creates replay tombstones. The generated table rebuild uses
[D1's documented deferred foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/)
inside its migration transaction; populated upgrade tests preserve delivery
reports and verify all foreign keys afterward. No applied migration is edited.
No imported code or session is inserted. Imported batches have no ciphertext,
context or payload fingerprint, carry `imported_at`, and are explicitly labelled
read-only imported history with cancelled handoffs in organizer history. Server
paths reject sending, retrying and reporting them, and the corresponding UI
actions are hidden. Re-export keeps the version-1 business-field contract;
restoring any exported batch always marks it imported again.

`POST /api/flings/:fling/organizer/recovery/delete` accepts the exact current
`title`, `revision` and `confirm_delete:true`. A current-assignment/title/revision
guard and child-first deletion share one transaction, removing member contacts,
access codes/sessions, posts/history, polls/votes, payments/ledger, message
history, assignments, import provenance and that copy's historical organizers.
Real organizer accounts and other gatherings remain. Failure rolls everything
back; a removed assignment cannot authorize a stale deletion. The UI uses an
alert dialog, exact-title entry, separate acknowledgement and a cancel action.
Downloaded exports, external messages, host backups and unrelated rate-limit
metadata are outside this active-record deletion. Provider-specific retention,
backup recovery/deletion procedures and audit retention must be recorded and
rehearsed before real personal data; local success makes no claim of backup
erasure. Closed gatherings remain stored until this explicit action.

## Local restart and migration checks

After `npm ci` in `work/app`, run the following from the repository root
with Node 22.13 or later.

```sh
node --experimental-strip-types initiatives/flings/notes/verify-restart-20261219.mjs
```

The script creates four disposable, disk-backed Miniflare D1 databases.
One holds an accepted invitation across two runtime restarts and a version-1
JSON restore. The second checks rollback of migration 0011 by adding a failing
statement to the same batch, reopening the database and retrying the original
migration. The [first two checks](notes/restart-20261219.md) use the
store directly.

The [third check](notes/interrupted-restore-20261219.md) calls the
application's HTTP handler in process. Two fictional identities share
one original gathering. A temporary trigger aborts the import just
before D1 writes its provenance row. Each restart reopens the same local
database with fresh clients. Compare every application table after
rollback, retry, deletion and rejected confirmation attempts. The test
clock advances to the confirmation deadline to check that a fresh
restore removes the expired entry in `recovery_tokens`. The script makes
no requests to Sites and removes its temporary directory on exit.

The [fourth check](notes/restore-mappings-20261219.md) calls the same
handler with the example backup. It changes the list of eligible
organizers between review and restore. It then restores the file,
exports the new gathering and uses that export for a second restore.
Two restarts check whether a stale approval stays invalid and whether
deleting the first copy affects the second. Compare each organizer's
exported records with the snapshot taken before deletion.

## Keyboard focus during backup checks

The check button used to become a natively disabled button during each
read, which dropped keyboard focus. `recovery-check-panel.tsx` now uses
the Base UI button's `focusableWhenDisabled` option only while a check is
busy. The button reports its busy and disabled states, rejects activation
and keeps its place in the tab order. The existing live result and error
regions announce the response. A completed check never moves focus, so
someone who tabbed elsewhere stays there.

Clearing resets the file input and immediately focuses it before React
disables the two action buttons. This works while a check is pending too.
The sequence counter still discards late results after a clear or a file
change. With no file or an oversized file the check button remains natively
disabled.

`work/app/test/recovery-check-browser.mjs` checks focus after malformed
JSON, an invalid relationship and a valid backup. It holds a validation
response to check the busy button and Tab to Clear, then tests both clearing
and leaving focus on Clear as the response arrives. Set `FLINGS_EVIDENCE`
to choose a fresh receipt path on a browser test runner.

## Keyboard focus during restore preview

`work/app/components/recovery-preview-panel.tsx` tracks which request is
pending. While loading organizer choices or preparing a preview, the
button that started the request uses Base UI's `focusableWhenDisabled`
and reports `aria-busy`. This keeps the button in the tab order while
preventing a second activation. The other actions stay disabled. The
response never moves focus back from a field the organizer has reached
by pressing Tab or Shift+Tab. Changing a mapping still clears the plan
and confirmation.

`work/app/test/recovery-preview-browser.mjs` holds each response to check
focus and request count after a repeated Enter. It checks the next Tab
stop after each successful request and moves back to a selector while
waiting for a later preview. Set `FLINGS_EVIDENCE` to a fresh output
path when running it on a browser test runner.

## Recovering into an empty workspace

An organizer with no gatherings can create a temporary one to reach
**Backup & deletion**. Check the saved JSON there and choose which accounts
should have access. Review and confirm, then open the separate restored
gathering. Check the contents and save a new export before removing the
temporary gathering. The restored gathering has its own assignments and
does not depend on the temporary one. Keep the original file.

The fifth database in `notes/verify-restart-20261219.mjs` starts empty.
It uses the 46-record example by default. To exercise a downloaded
**fictional** export instead, supply its path as the only argument.

```sh
node --experimental-strip-types initiatives/flings/notes/verify-restart-20261219.mjs "/path/to/fictional.json"
```

The test uses a simulated organizer. It restarts at the confirmation
deadline and compares all application tables after the rejection. A new
review creates a copy with history-only mappings. After deleting the
temporary gathering locally, it checks the copy's inventory and access
and compares its exported records across a second restart. No file goes
to the host. This checks application recovery from JSON. It cannot
rehearse a managed database restore.

## Keyboard access to export and confirmation

The export button stays focusable while busy. The acknowledgement and
repeat activation are disabled separately. Tab reaches the download link
after preparation. Confirmation also stays focusable until the response
replaces it. If it still holds focus then, a successful restore focuses
**Open restored gathering**. An error that leaves the form mounted returns
focus to **Review restore preview**. Moving to another control while
waiting cancels the focus transfer.

The browser checks in `test/recovery-export-browser.mjs` and
`test/recovery-restore-browser.mjs` cover those success paths. The export
check also holds an in-flight reply and repeats Enter. Set
`FLINGS_EVIDENCE` to a different output path for each run to keep the
original records.

When a 401, 403 or 409 response clears the entire gathering, the form
goes away. If the removed controls had focus, the organizer page focuses
**Reload workspace** instead. The timed refresh leaves that focused
button alone while no records are visible. An explicit reload still
checks sign-in and access. After a rejected restore, select the file
and review the organizer choices again.

## Local browser verification without launching a browser from the shell

`notes/serve-acceptance.sh` extracts the committed app and root lockfile
into separate temporary directories and installs dependencies with
`npm ci`. It copies the locked axe script and `notes/local-acceptance.js`
only into the disposable app. The launcher uses local D1 migrations,
a random temporary secret and a loopback URL. No server or test asset
is added to the deployed application.

The [test procedure](notes/local-acceptance-20261219.md) uses a
same-origin frame. It checks the local origin and rehearsal mode before
doing any work. Only a copy with a freshly generated title can be deleted.
Export checks read the JSON blob in memory. Retry cases intercept one
local request inside the frame and restore normal fetching before
activating the retry button. The optional progress trace sends only
fixed test step labels and page visibility to the local status route.
