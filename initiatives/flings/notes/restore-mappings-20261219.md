# Organizer access across two restores, December 19, 2026

## Hosted preview

One signed-in organizer used Chrome on macOS at
[Flings Test](https://flings-test.ken-novak.chatgpt.site), version 24.
In a fictional gathering, the example at
`work/app/public/recovery/example-v1.json` passed the file check with
46 records in 22 collections and two historical organizers.

| Action | Result |
| --- | --- |
| Select **your account** for both Casey and Rowan, then review | The preview proposed 46 records and listed the current account once. Each name kept its own historical attribution. |
| Tick the acknowledgement | Confirmation changed from disabled to enabled. |
| Change Rowan to **History only** | The preview, acknowledgement and confirmation disappeared. Review was still available. |
| Review again | Casey mapped to the current account. Rowan stayed in history. The preview still listed 46 records and one account. The acknowledgement was empty and confirmation was disabled. |
| Clear the file and result | The preview and choices disappeared. Check and Clear were disabled. |

The organizer returned to the workspace without confirming a restore.
No gathering changed on the host.

## Local restore, export and second restore

The [restart script](verify-restart-20261219.mjs) used the app at
`ada8509ec`, Node 23.11.0 and Miniflare 4.20260515.0 on macOS 27.3.
The local HTTP handler received two simulated platform identities with
the same names as the historical organizers. The test used a separate
disk-backed D1 database.

1. Casey and Rowan shared the original gathering. Casey mapped both
   historical names to Casey's account, then removed Rowan from the
   original. After restart, the old confirmation failed with 409 even
   though only Casey would have received access.
2. Casey reviewed again and created the first copy. Its export contained
   one assignment to Casey's current account. The discussion still
   referenced two separate historical organizers. Restoring Rowan's
   assignment on the original did not grant access to the copy.
3. Casey used the first copy's export for a second restore. A preview
   that mapped an unassigned historical organizer to a current account
   failed with 400. The rejected preview, Rowan's denied read and the
   stale confirmation each left all 28 application tables unchanged.
4. Casey kept both historical names in history and mapped the one
   assigned organizer to Rowan. The second copy granted access to Rowan
   and retained Casey as importer. The first copy's exported records
   stayed unchanged.
5. Casey deleted the first copy. After another restart, both organizers
   saw only the original and the second copy. Each exported the same
   records from the second copy as before deletion. One import record
   remained, with no member codes, sessions or foreign key errors.

The host check covered the preview only. Independent hosted sign-in,
a managed restart and recovery from a provider backup remain open.
