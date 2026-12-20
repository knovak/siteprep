# Flings interrupted restore, December 19, 2026

The [restart check](verify-restart-20261219.mjs) used the app at
`c23fd6301` with Node 23.11.0 and Miniflare 4.20260515.0 on macOS 27.3.
It called the HTTP handler directly. The two organizers and their
platform identities were fictional. The test used a separate local D1
database and reopened it three times.

Casey and Rowan shared one gathering. The 46-record example backup
names two organizers with those same names. Casey selected **History
only** for both names. The preview listed only Casey for access.

| Action | Result |
| --- | --- |
| Abort the import just before recording its origin | The handler returned 409. All rows in 28 application tables matched the original snapshot, including after restart. |
| Remove the test trigger and try Casey's confirmation as Rowan | The handler rejected the confirmation with 409. All tables still matched. |
| Retry as Casey, discard the returned ID and restart | The request succeeded with 201. Casey found the original and exactly one copy in the workspace. Rowan saw only the original and could not open the copy. No member codes or sessions existed. |
| Repeat the same confirmation | The handler returned 409. All 28 tables matched the snapshot taken after the successful retry. |
| Delete the copy and restart | Only the original appeared. All rows matched the original snapshot except for one used confirmation ID and its expiration time. |
| Repeat one millisecond before the ten-minute deadline and exactly at it | Both requests returned 409. The first reported prior use and the second reported expiration. No rows changed. |
| Review again and intentionally restore another copy | The request succeeded with 201. Its confirmation replaced the expired entry. The original confirmation still failed and all tables stayed unchanged after the rejected attempt. |

Each comparison used returned row values in row ID order. All foreign
key checks passed. Restarting the local runtime between requests and
ignoring a successful response exercises recovery after an uncertain
outcome. Hosted sign-in for a second organizer, an actual connection
loss, a managed Worker restart and provider backup recovery remain
open.
