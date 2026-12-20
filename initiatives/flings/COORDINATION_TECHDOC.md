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
