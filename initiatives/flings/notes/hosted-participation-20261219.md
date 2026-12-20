# Flings Test recovery and keyboard checks, December 19, 2026

One organizer used an existing ChatGPT session in Chrome on macOS. The
workspace showed nine gatherings. All test records were fictional. The
[earlier checks](restart-20261219.md) stopped at the restore preview.
This run created a separate copy, checked it and removed it.

## Version 21 · Restore a gathering with a participation limit

Copy `work/app/public/recovery/example-v1.json` and make these edits.

- Give the gathering a unique name. This run used
  `Fictional restore check 20261219-1549`.
- Rename the first event to `Dinner after recovery` and the second member
  to `Robin Test`.
- Set the first activity's `capacity` to 2, `cascading` to 1,
  `timeout_minutes` to 45 and `allow_late` to 1. Set `invitation_order` to
  `["another-outing", "alex-outing"]`, reversing the member array order.

The two-space indented JSON with a trailing newline occupied 15,597 bytes.
Local validation and the hosted checker accepted 46 records in 22 collections.
In the fictional October 8 gathering, select **History only** for both
organizers in the file. The first choice alone left preview disabled.
The preview named just the importer for access. Space on the acknowledgement
enabled confirmation. Enter created one separate gathering.

| Check | Observed result |
| --- | --- |
| Participation | One of two places confirmed, one response pending. The editor retained cascading, 45 minutes and late acceptance. Robin was invited and first. Alex was accepted and second. |
| Accepted member preview | Read-only. Alex saw the edited dinner, the checked Salad vote, the meal payment with 1,000 minor units confirmed and the event discussion. |
| Invited member preview | Read-only. Robin saw the invitation and event title. The event discussion, vote and payment were absent. |
| Message history | The discussion reported imported history with three unknown outcomes. The imported batch had no ciphertext. All three delivery code references were null. |
| Access | The new gathering had one assignment to its importer, two historical organizers without assignments, and no member codes or sessions. |
| Identifiers | The order referenced two new member IDs. Both invitation rows linked them to the same restored activity. The renamed event also referenced that activity. |

### Deletion and database comparison

The deletion dialog initially focused the title. A wrong title with
acknowledgement left deletion disabled. The exact title enabled it.
**Keep gathering** cancelled. Reopening cleared the entry and acknowledgement.
The exact title alone was insufficient. With both inputs set, deleting
only the new copy returned the workspace to its nine original gatherings.

The Sites connector read all pages of 25 D1 tables before restore, while
the copy existed and after deletion. They cover the 22 export collections,
`codes`, `sessions` and `recovery_imports`. There were 241 rows initially,
including 12 gatherings across the database. For each table, serialize
each returned row with sorted keys, sort those strings and join them
with a newline. Compare count, string length and a 32-bit FNV-1a checksum
over UTF-16 code units. This detects ordinary changes in returned data.
It does not establish byte identity of the underlying database.

The copy added one gathering and one import. The original rows matched
the baseline after excluding that gathering, its historical organizers,
and the associated payment ledger and post history rows identified via
their parents. The code and session counts stayed at four and 17. After
deletion, all 25 summaries matched the baseline without exclusions.
The comparison excludes `attempts`, `guards` and `recovery_tokens`.
No raw database rows or credentials are included here. This test covers
active application storage only.

## Keyboard regression and version 22

In version 21 at 390 × 844, moving Robin to the end disabled the focused
button and left focus on the document body. Cancelling also left focus
on the body. Reloading showed the original order.

[The fix](https://github.com/knovak/siteprep/commit/ffabbd9ff1e22b12075251499ce140360900bdd9)
keeps focus on an enabled move button in the same row. The local
movie gathering passed entry, both moves, cancellation and successful
save at desktop and phone widths. TypeScript, all 191 application tests
and the application build passed. The three-engine browser script now
also checks a move through the middle of a list. That script was not run
on this Mac.

On [Flings Test](https://flings-test.ken-novak.chatgpt.site) version 22,
the section links appeared in order for activities, members, coordination,
messages and backup. The fictional September 16 populated recovery
gathering passed the following sequence at both widths.

1. Press Enter on **Manage participation**. Focus moved to **Limit participation**.
2. Enable limits and cascading and set the maximum to two. All 13 controls
   fit horizontally. Document and scroll widths matched at 1,329 and 375
   CSS pixels, respectively, in the desktop and 390 × 844 viewports.
3. Move Robin earlier with Enter. Focus moved to Robin's Later button.
   Moving Robin back focused Robin's Earlier button. Both controls were
   in view and matched the browser's visible keyboard focus state.
4. Press Enter on **Cancel participation edit**. Focus returned to **Manage
   participation**. Reload showed unlimited participation and one pending
   response. No settings were saved on the host.

The same file passed validation again on version 22. Clearing it disabled
both file actions. The full restore and deletion were tested on version 21.
No messages were sent, payments initiated or access settings changed.

Independent organizer access, signed-out coordination changes, link
lifecycle checks, other browser engines, spoken screen-reader and text
zoom checks, hosted restart, migration and managed database recovery
remain open. This run did not start a pilot.
