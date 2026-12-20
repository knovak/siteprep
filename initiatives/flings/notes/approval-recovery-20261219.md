# Failed approval and recovery · December 19, 2026

The app at `7f9ffca` passed type checking, lint, the Vinext build and all
194 application tests on macOS 27.3 with Node 23.11.0. The two additional
drivers below used Miniflare 4.20260515.0 and disposable D1 storage.
All participants, accounts and messages were fictional.

## If the last approval write fails

Two organizers shared one gathering. Two members selected three deliveries
between them, one by email and text, the other by email alone. The first
organizer prepared a message with a discussion post. The driver called the
application's HTTP handler in process. It never invoked a sender.

| Condition | Observed result |
| --- | --- |
| A database trigger rejects the last approval audit entry | HTTP 409. Rows in all 28 tables matched the pre-approval snapshot immediately and after restart. |
| Remove the trigger and try both accounts | The second organizer received 409 and left the database unchanged. The author approved the same review and exported it. |
| Restart and replay the approval | Both repeated approval and export by the other organizer returned 409. One post, its link, three deliveries and a single approval entry remained. |
| Recopy one millisecond before the 14-day sending deadline | The author's copy matched the earlier prompt by digest. No rows changed. |
| Copy at the deadline and again after restart | Both requests returned 409. Only the two encrypted member codes and one encrypted message body had been cleared. The post and redacted history survived, with outcome still unknown. |

Elapsed times for one run were 503 ms for preparing the review, 248 ms
for approval, 195 ms for export and 157 ms for recopy. These measure the
local handler and database. Host latency, actual email and text delivery
and performance with a larger gathering were outside this measurement.

## Other recovery checks

The same run restored a 12-record backup, checked rollback and retry of
migration 0011 with seven activities and ten invitations, and interrupted
a restore before its final write. A repeated restore with changed organizer
access and recovery from the 46-record example into an empty workspace
also passed. All six scenarios used separate databases.

The member driver checked two gatherings, independent 35-day link and
session limits, revocation and the saved discussion, vote and partial
payment after restart. Of 38 requests, 28 returned 200, seven returned the
expected 401 and three returned the expected 409. Both drivers checked
foreign keys and removed their temporary databases.

## Reproduce

From the repository root, install the application's locked dependencies,
then run both drivers.

```sh
(cd initiatives/flings/work/app && npm ci && npm run typecheck && npm run lint && npm test && npm run build)
node --experimental-strip-types initiatives/flings/notes/verify-restart-20261219.mjs
node --experimental-strip-types initiatives/flings/notes/verify-member-restart-20261219.mjs
```

The app's lint configuration now documents a single exception on the
existing input that receives focus when an organizer opens the participation
form. The browser test checks that the saved activity has the ID returned
when it was created. These edits do not change runtime behavior.

`npm audit --omit=dev` reported 52 dependency findings, including 11
critical, 10 high, 29 moderate and two low. The JSON report marked 40 transitive
packages as having fixes available. It marked 12 packages as having no
available fix, including every affected direct dependency in the lockfile.

| Direct package | Locked version | Reported severity |
| --- | --- | --- |
| @vitejs/plugin-react | 6.0.2 | Low |
| @vitejs/plugin-rsc | 0.5.34 | Critical |
| ajv | 8.20.0 | Moderate |
| react-server-dom-webpack | 19.2.8 | Critical |
| shadcn | 4.18.0 | Critical |
| vinext | 1.0.0-beta.9 | Critical |
| vite | 8.0.16 | Critical |

These are package advisories. The audit alone cannot establish deployment
reachability or the compatibility of an upgrade. No versions were changed.
Review both questions before a pilot with real data.

## What this establishes

These checks cover T1, T2 and parts of T6–T12 locally. A simulated
organizer cannot supply another person's independent sign-in. Restarting
Miniflare cannot establish what the managed provider retains, can recover
or can erase.
