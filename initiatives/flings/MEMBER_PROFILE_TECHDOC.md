# Organizer member-profile keyboard focus

`work/app/components/organizer-page.tsx` focuses the name field when a member's
profile editor opens. The effect depends on the membership ID, so typing and
ordinary data refreshes do not move focus back to the first field.

The page remembers the membership ID in a ref and marks each edit button with
`data-edit-member`. After cancellation or a successful save and refresh, it
finds the current button for that membership, even when the member's name has
changed. Restoration waits until the page is no longer busy or initializing.
If the member is absent, the Members & invitations heading is the fallback;
if the workspace was invalidated, Reload workspace is the fallback. Neither
path changes authorization, profile revisions or save behavior.

The independent-gathering browser matrix checks keyboard entry, typing without
focus theft, cancellation without a write, and return to the renamed trigger
after saving, alongside its existing stale-profile and role-isolation checks.
Use the pinned application dependencies and local fictional server:

```sh
FLINGS_EVIDENCE=../../notes/member-profile-focus-20260920.json node test/independent-gatherings-browser.mjs
```

The evidence override preserves earlier receipts; `FLINGS_BROWSER` can select
one engine and each engine can use its own receipt filename. The hosted reproduction and
separate deployment recheck are recorded in
`notes/member-profile-focus-20260920.md`.


## Member-link reentry

`work/app/components/member-page.tsx` listens for `hashchange`. A new `code`
or `preview` fragment on an already open member page clears the current
credentials and profile, then reloads the document. The existing entry effect
captures the fragment in memory, removes it with `history.replaceState`, and
exchanges the code or checks the preview. A full document reload discards old
profile drafts, child-panel state and outstanding reads. Ordinary anchors do
not reload. No code or session lifetime changes.

This handles a browser's same-document navigation: changing only the fragment
does not remount React. Without the listener, the previous member could remain
visible and the new capability stayed in the address bar until a manual reload.

The local `work/app/test/browser.mjs` matrix checks another member's link in
the same tab, a second exchange of that same link producing a distinct session,
and an invalid replacement hiding the prior profile. It retains the existing
two-fling, stale-tab, cookie, history and request/console checks. Run with the
local fictional server and pinned dependencies:

```sh
FLINGS_EVIDENCE=test/evidence/member-link-reentry-20261010.json npm run test:browser
```

`FLINGS_BROWSER` optionally selects one engine. The evidence override preserves
the original receipt. Neither option changes the test's assertions.

## Organizer controls for member links

Open **Member links** in a member card. Only assigned organizers can list
access for an active member in that gathering. The organizer route
`GET /api/flings/:fling/organizer/:member/links` returns an opaque record ID,
issue and first-use times, the sending deadline, expiry and live session
count. The list never contains the code, its digest or its encrypted value.
Times are UTC milliseconds and appear in the organizer's local time.

`work/app/lib/access.ts` uses the same query for the list and the transaction
guard on revocation. Current-generation links stay on the list while they
can start a session or still have one. Revoking an expired link can therefore
end a longer-lived session. A stale or duplicate revocation fails with a
conflict and cannot create a second audit entry.

- **Prepare link** uses the existing 14-day reuse window. The organizer can
  copy the URL or select it manually. Only the fragment contains the code.
  The panel forgets the URL on hide, collapse, window blur, refresh or
  sending deadline. Returning to the window refreshes the metadata.
- **Revoke link** ends the selected link and its sessions. Other links
  remain valid. Revocation is also available when a gathering is closed.
- **Replace all links** requires confirmation. Verify the intended member
  through an existing contact channel before sharing the replacement.
  Preparing and replacing links require an open gathering.

Both confirmation dialogs default to keeping access. Confirming clears the
current message draft or review so a previous link cannot be copied from
that panel. No action sends a message or changes previously downloaded files.
Check `work/app/test/access.test.ts` with `npm test` from `work/app`. It covers
access boundaries, overlapping links, closed gatherings, stale requests,
expired links with live sessions and concurrent revocations.
