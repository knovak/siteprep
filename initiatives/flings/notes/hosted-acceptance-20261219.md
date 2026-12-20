# Flings Test version 28 · December 19, 2026

## What survived the update

[Flings Test](https://flings-test.ken-novak.chatgpt.site) kept its public
audience and its managed D1 binding. Before publishing, version 27’s
source tree matched the app in SitePrep main at `19aef70`. Version 28
uses the [app at 7f9ffca](https://github.com/knovak/siteprep/tree/7f9ffcaf82ef07cdf4420a41a011bd6ad4e20909/initiatives/flings/work/app).
The source checkout and the committed application both had tree
`c475a630476fa6fd35d7d314608464c12dacdb2d`. The test update changed
documentation, one lint annotation and a test assertion. It added no
migration, identity or data change.

Before the update, immediately after it, and after the organizer checks
below, read all 28 user tables in pages of at most 25 rows through the
Sites database viewer. Each page reported no omitted rows, omitted columns
or truncated values. For comparison in memory, sort field names and
serialized rows in each table, then compute row counts and two rolling
checksums over the ordered text. All counts and checksums matched across
the three reads. The 252 rows included 12 gatherings, four link records
and 17 session records. These are observations at three points in time.
They cannot rule out a transient change between reads.

## Native sign-in and natural expiry

Chrome 159.0.8154.112 used the existing signed-in organizer session on
macOS 27.3. Safari 27.3 and Firefox 155 both required ChatGPT sign-in
when opening the organizer page without that session. Neither showed
gathering records.

Use the [October fixture](hosted-incognito-writes-20261012.md). In
**Hosted end-time round trip — fictional — 2026-10-06**, open **Member
links** for **Fictional DST Member — Oct 8** and choose **Refresh links**.

- The member remained active. The previously used link still matched the
  current access generation and had no revocation. It was issued October 8
  at 02:06:34 UTC and expired November 12 at 02:06:34 UTC. Its sending
  window lasted 14 days and the encrypted sending copy was absent.
- All 13 sessions for that link matched the member, gathering and access
  generation. Each expired exactly 35 days after creation, between
  November 12 and November 16 UTC.
- The initial list and manual refresh both showed **No active links or
  sessions**. No new link was prepared. The expired link itself was
  unavailable for an exchange attempt. The local clock-controlled tests
  cover the exact boundary separately.

All four stored link records and 17 sessions were past their deadlines.
Two other expired records still had encrypted sending copies. Neither
belongs to this gathering. This check establishes filtering for the
inspected member only. It does not establish immediate physical deletion
of all expired data.

## Fresh backup and recovery

Prepare and download the JSON export for that fictional gathering. The
file contained 41 records in 19,983 bytes, with zero text fields removed.
Run the [restart checks](verify-restart-20261219.mjs) with the downloaded
file as the argument. The output and original file contain no evidence
of a second organizer signing in.

```sh
node --experimental-strip-types initiatives/flings/notes/verify-restart-20261219.mjs "$backup"
```

All six checks passed. In the empty-workspace case the local database
rejected an expired confirmation, accepted a fresh review, retained only
the new gathering after removal of the temporary one, and reopened with
the same exported records. The separate rollback cases ran on disposable
local D1 databases. No message was sent, no hosted gathering was deleted
or restored, and the export stays out of Git.

## Operations still requiring independent evidence

The December 19 Sites tools supported deployment and read-only table
inspection. They exposed no isolated rollback, migration failure,
forced Worker restart, restore-point listing, backup restore or erasure
operation for this Site. [Cloudflare’s D1 recovery documentation](https://developers.cloudflare.com/d1/reference/time-travel/)
describes different recovery windows by plan. It does not establish this
managed Site’s plan or give the organizer access to that procedure.
A successful update and a local JSON restore do not verify a provider
backup. Keep the test data fictional pending provider guidance and a
supported isolated exercise. The second authorized organizer must still
sign in independently.
