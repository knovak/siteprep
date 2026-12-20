# Firefox keyboard retries on Flings Test · December 19, 2026

Firefox 155.0.1 on macOS exercised T2 and T12 in a private window.
Chrome used an existing organizer session on the same
[public Test site](https://flings-test.ken-novak.chatgpt.site).
Version 25 lost focus after a failed retry. Version 26 preserved it.
The deployed source tree matched the
[application at 12dcf8cf9](https://github.com/knovak/siteprep/tree/12dcf8cf95386e65df1b784001ee7232217e72c1/initiatives/flings/work/app).

## Text sizing

Select **View → Zoom → Zoom Text Only**. At 200%, the width of ten
monospace M characters at 16 CSS pixels on a local calibration page
increased from 96 to 193 pixels. A 100-pixel box stayed 100 pixels wide,
the viewport stayed 1475 pixels wide and the device pixel ratio stayed 1.
Firefox reported 200% on the hosted pages. The measurements establish
the zoom mode. They do not measure clipping on the hosted pages.

## Reproduction with two members of one gathering

1. Restore A from the [fictional pair](verify-hosted-pair.mjs). Keep both
   historical organizers as history only. Use the member cards to prepare
   separate links for Alex and Robin. Keep the links out of reports.
2. In signed-out Firefox, use Tab and Enter to open the organizer workspace.
   Tab through the wordmark, workspace link, **Reload workspace** and
   **Sign in with ChatGPT**. Shift-Tab back to Reload and press Enter.
   Do not sign in.
3. Open Alex's private link. Tab through the invitation, coordination,
   post, poll, payment and contact controls without activating any action.
   Replace the selected name with an unsaved draft. Open Robin's link in
   a second private tab. Both tabs share the same gathering session.
4. Return to the first tab. Check for the access warning, missing profile
   and absent draft. Tab to **Reload member page** and press Enter.
   Keep the other member's tab open.
5. Repeat after a fresh load of the revised app. Switch the two members
   so the earlier tab now belongs to Robin. Try Enter twice on each
   reload button without moving focus between attempts. Use Tab and
   Shift-Tab to verify the next control and the way back.

## Results

| Check | Version 25 | Version 26 |
| --- | --- | --- |
| Organizer without sign-in | Retry returned focus to the document. Tab had to find Reload again. | Both denials retained focus on Reload. Tab reached Sign in and Shift-Tab returned to Reload. |
| Earlier member tab | Alex's draft disappeared and the page denied access. Retrying returned focus to the document. | Robin's tab showed no profile. Both denials retained focus on Reload. Tab reached Return to the rehearsals and Shift-Tab came back. |
| Back and Forward | Going back to the organizer and forward to the stale tab exposed no draft or profile. | Returning from the landing page via Back restored the denial. Forward opened the landing page. Alex's active tab still showed the original name. |

An independent signed-out in-app browser also showed the focus ring
after organizer retry on version 26. Native Firefox screenshots were
unavailable. Firefox results use the accessibility tree, selected text
and focused element. No spoken screen-reader result is claimed.

The original zoom mode and 100% scale were restored. A 110% page-zoom
cross-check preserved the 96-pixel sample width and reduced the viewport
to 1352 pixels. Reset restored the original dimensions. The private tabs
were closed. The disposable gathering was removed and the organizer list
matched its nine starting entries. All 25 application table counts and
checksums matched across 241 rows. No profile, invitation, vote, payment
or message was submitted.

The two new Playwright scenarios also cover a held request followed by
denial and eventual success. Those scripts were type-checked where
applicable and linted, but were not run on this Mac. The hosted checks
above exercised real repeated denials. Narrow Firefox layouts, spoken
feedback, and the full organizer and member journeys still need coverage.
