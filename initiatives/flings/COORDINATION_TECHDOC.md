# Coordination interface keyboard focus

`work/app/components/coordination-panel.tsx` renders the organizer and member
discussion, poll and payment forms. Opening a form removes the action buttons
until the form closes, so keeping a reference to the original button cannot
restore focus: that DOM node no longer exists.

Each opening button has a stable `data-coordination-action` key scoped to this
panel. `begin` remembers the key and opens the draft. A layout effect focuses
the first enabled input, select or textarea. Scope selection and audience
changes do not recreate the draft or refocus the form while a person types.

After Cancel, or after a successful save and its refresh finish, the effect
finds the newly rendered button with that same key. Focus returns to that
button. If an action removed its trigger, such as hiding a post, focus moves
to the panel heading, which is programmatically focusable without adding a Tab
stop. Current authorization, revisions, validation and failed-request behavior
remain in the existing request layer.

## Verification

Start the pinned local D1 runtime with `npm run dev:local`, then run:

```sh
FLINGS_EVIDENCE=test/evidence/coordination-focus-20260918.json node test/coordination-browser.mjs
```

The existing six Chromium/Firefox/WebKit desktop/phone coordination journeys
now assert keyboard entry, Cancel and save return for organizer and member
forms, poll replacement cancellation, and heading fallback after hiding a
post. They retain the discussion privacy, voting, payment attribution,
preview, closure and history assertions. `FLINGS_BROWSER` optionally selects
one engine; `FLINGS_EVIDENCE` preserves earlier dated receipts when rerunning.
These local fictional-data journeys do not establish hosted screen-reader
or independent-account acceptance.

## Two memberships across local D1 restarts

From the repository root, install the pinned app dependencies and run the
standalone check with Node 22.13 or later.

```sh
(cd initiatives/flings/work/app && npm ci)
node --experimental-strip-types initiatives/flings/notes/verify-member-restart-20261219.mjs
```

The script applies the app migrations and seeds fictional data in a temporary
Miniflare D1 directory. It calls the Worker request handler in process in
ChatGPT mode without an organizer identity. Organizer setup, revocation and
export comparisons use the local store directly. The client returns both
gathering cookies on requests and chooses the matching CSRF value per write.

The Node process controls the clock. It keeps the same secret and client
through two D1 runtime restarts, then restores the clock and removes the
temporary directory. Run it as a separate process. It needs no browser,
hosted database, real account or provider access. The printed response
counts include expected errors for refused requests and one concurrent save.
See the [December 19 results](notes/member-restart-20261219.md) for the
separate public GET checks.

## Verify two hosted memberships from local files

The [pair verifier](notes/verify-hosted-pair.mjs) prepares fictional files
and checks exports locally. It makes no network calls. Use the pinned app
dependencies above. Run from the repository root and keep the temporary
directory outside the checkout.

```sh
pair=initiatives/flings/notes/verify-hosted-pair.mjs
run=$(date +%Y%m%d-%H%M)
folder=$(mktemp -d)
node --experimental-strip-types "$pair" prepare "$run" "$folder"
```

1. In a fictional gathering on Test, restore each generated file separately.
   Keep both historical names as history only. In each new copy, review one
   email to the accepted member of **Movie & dinner**. Stop before approval.
   Use the personal link from the review only in a signed-out browser.
2. Open A and B in separate tabs in the same browser. Use the last four
   digits of the run tag for `HHMM`. Post `Fictional dinner A · member rehearsal HHMM`
   to Dinner A and the corresponding B text to Dinner B. In A, change the
   vote to Soup. Open A's clean member address in a third tab. Submit the
   same fictional 400-unit report from both A tabs with reference
   `Fictional A only · no transfer HHMM`. Reload the losing tab.
3. Export the two new gatherings as `A.json` and `B.json`. Leave a draft
   open in A. Remove only the temporary A copy. Try to save the stale
   draft and reopen the old link. Reload B and post
   `Fictional B still available after A · HHMM` to Dinner B. Export B again
   as `B-after.json`. Remove the temporary B copy. Verify the workspace
   count and the unavailable member page.
4. Put the three unedited exports in the temporary directory and run the
   comparison below. It checks the app's recovery rules, distinct memberships
   with matching contacts, post attribution, vote history, ledger amounts,
   unapproved reviews and every collection in the two B exports. Check
   actual browser behavior separately. Keep the exports private.

```sh
node --experimental-strip-types "$pair" verify "$run" \
  "$folder/A.json" "$folder/B.json" "$folder/B-after.json"
```
