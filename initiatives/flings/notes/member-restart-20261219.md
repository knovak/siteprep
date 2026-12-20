# Flings member coordination and recovery, December 19, 2026

The public checks used only anonymous reads. The writes, simulated clock,
backup checks and runtime restarts all used disposable local data.

## Flings Test

Sites reported [Flings Test](https://flings-test.ken-novak.chatgpt.site)
active and public with latest version 22. Node 23.11.0 on macOS 27.3
fetched four paths under `/api/flings/` over HTTPS with credentials omitted
and redirects disabled. The gathering and member were the fictional pair
in the [October 12 receipt](hosted-incognito-writes-20261012.md).

| GET path | Status | Response |
| --- | --- | --- |
| `native/status` | 200 | Native mode on, rehearsal off, signed out, empty email |
| `{gathering}/session` | 401 | Member link unavailable |
| `{gathering}/member/{member}/coordination` | 409 | Access or the record changed. Reload and try again. |
| `{gathering}/organizer/coordination` | 401 | ChatGPT sign-in required |

Each denial contained only an error. All four responses had
`Cache-Control: no-store, private`, `Referrer-Policy: no-referrer` and
`X-Content-Type-Options: nosniff`. None issued a Flings cookie. No hosted
write, link exchange or sign-in was requested. The run did not inspect
hosted database rows.

## Local D1

Run the [script](verify-member-restart-20261219.mjs) as described in the
[technical notes](../COORDINATION_TECHDOC.md). The app source at
`58d2e542d02049788f98422deccb2ff89c1c372e` used Miniflare 4.20260515.0
and the same Node and macOS versions as the public checks. The client
sent both membership cookies to the in-process handler. No request
carried a ChatGPT identity.

1. Issue outing and concert links for two memberships with matching
   fictional contact details. First open both on day 34. Each membership
   posted to its own event. The outing member voted for salad. The
   organizer saw one vote for salad and none for soup. The member saw
   their choice while the open poll hid totals.
2. Submit two concurrent copies of a USD 4 report on the USD 10 dinner
   request at the same revision. One save returned 200 and the other
   returned 409. Only one ledger entry appeared. The balance stayed
   USD 10 pending confirmation. The concert view stayed unchanged.
3. Reopen the same D1 storage in a fresh runtime. Both member views
   matched their earlier responses. Every exported outing record matched
   the pre-restart backup, including one post, one vote and one report.
   The file passed the recovery checker.
4. Revoke the outing link. The session and link exchange each returned
   401. A post returned 409. The exported outing records still matched
   the snapshot taken immediately after revocation. The concert session
   and its view remained intact.
5. Restart again. The revoked session remained unavailable. The concert
   link opened a second session one millisecond before day 35. Exchange
   failed exactly at day 35 and one millisecond later. The original
   session still read its view one millisecond before day 69. Its session
   check failed at day 69 and one millisecond later. A post at expiry
   returned 409. The second session still returned the unchanged concert
   view. D1 reported no foreign key violations.

The script uses a manually maintained cookie jar. Browser enforcement,
hosted writes across two memberships, an independent second organizer
and managed recovery remain open. No real payment, message or invitation
was sent.

All three consecutive runs passed. Each made 38 in-process requests,
with 28 successes, seven expected 401 responses and three expected 409
responses. These counts exclude the four public GETs.
