# Member links on Flings Test · December 19, 2026

This exercise covered organizer controls in F1 and part of the T2 and T12
access checks. [Flings Test](https://flings-test.ken-novak.chatgpt.site)
ran version 25. The Site source matched the
[committed application](https://github.com/knovak/siteprep/tree/a8af3653a02f4a38dfdfdbed7d0509ea969e6b2a/initiatives/flings/work/app).
All 194 application tests, type checking and the application build passed.

## Reproduce with fictional data

1. Use the [paired backup helper](verify-hosted-pair.mjs) in prepare mode
   with a unique tag and an empty local directory. Restore only A through
   a signed-in organizer workspace. Review the 46 records in 22 collections
   and keep both historical organizers separate with **History only**.
2. In a separate signed-out browser, check that the organizer workspace
   requires sign-in. In the new copy, open **Member links** for Alex Morgan.
   Prepare a link, open it privately in the second browser and refresh the
   organizer's link list. Exclude private URLs from screenshots and reports.
3. Cancel revocation and reload the cleaned member page. Then confirm
   revocation, reload the member page and retry the original link.
4. Prepare another link, open it, then confirm **Replace all links**.
   Check the existing session, previous link and new link separately.
   Prepare again during the sending window and compare privately.
5. Check the second browser's organizer access again. Remove only the
   temporary copy after matching its full title to the original backup.

## Observations

Chrome used one existing organizer sign-in. The in-app browser required
sign-in for organizer access before and after the exercise.

| Action | Observed result |
| --- | --- |
| Open each of three valid links | Alex's page opened and the fragment disappeared. Refresh showed first use and one active session. |
| Cancel revocation | Keep access had initial focus. The member session survived reload. |
| Confirm revocation | The panel showed no active links or sessions. Reload and a fresh visit with the revoked link both showed the generic unavailable page. |
| Confirm replacement | The prior session and link both failed. The replacement worked, and preparing it again returned the same URL. |
| Remove the disposable gathering | All 25 application tables matched their original counts and checksums across 241 rows. |

No messages were sent and no historical organizer gained account access.
The local keyboard check also covered Escape, reuse after cancellation
and focus returning to **Refresh links** after revocation. This run did
not check OS clipboard integration, wait out the actual 35-day expiry,
or verify a second signed-in organizer. Expiry boundaries and overlapping
links remain covered by controlled-clock tests.
