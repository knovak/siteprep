# Flings backup recovery from an empty workspace · December 19, 2026

## One download from Test, two independent local recoveries

Chrome 159.0.8154.112 on macOS 27.3 opened the organizer workspace on
[Flings Test](https://flings-test.ken-novak.chatgpt.site), version 26,
in an existing ChatGPT session. The organizer saw nine gatherings.
**Hosted populated recovery — fictional — 2026-09-16** produced a
24,604-byte export with 60 records across 22 collections and no removed
text fields. The downloaded file is unencrypted and stays out of Git.

Run the [restart script](verify-restart-20261219.mjs) once with the
built-in 46-record example, then again with the downloaded fictional
file as its argument. Both runs used Node 23.11.0, Miniflare 4.20260515.0
and the recovery handler from SitePrep `80cd7995c`. All five checks
passed on each run.

| Step in the fifth check | Result in each run |
| --- | --- |
| Start an empty database and enroll one simulated organizer | No gatherings appeared. Creating a temporary gathering gave the organizer a place to open the review. |
| Assign no access to historical names and restart at the ten-minute deadline | The first use of the confirmation returned HTTP 409. All 28 tables matched their earlier contents. |
| Review again and confirm | HTTP 201 created a separate gathering. The current organizer alone received access. |
| Remove the temporary gathering and validate the recovered export | Non-account collection counts matched the input with one additional audit entry. There were no codes, sessions, stored message payloads or delivery codes. |
| Restart again | Only the restored gathering remained. All 22 exported record collections matched the preceding export. Foreign key checks passed. |

## Keyboard observations

In Chrome on version 26, pressing Enter twice in separate export attempts
left focus on the document both times. Tab still reached **Save JSON file**.
A local successful restore also left focus on the document.

The revised app in the in-app browser kept focus on **Prepare JSON export**.
Tab reached **Save JSON file** and Shift-Tab returned to the button.
Confirmation moved focus to **Open restored gathering**. At 390 × 844
both focus targets were inside the viewport and neither page overflowed
horizontally. The local confirmation used the 46-record example with
both historical names kept as history. No message was sent.

## Expired confirmation on the host

On Test version 26, check the 46-record example and keep both names as
history. The preview gave a deadline of 9:58:41 p.m. Pacific. After
acknowledging, press Enter on the confirmation button. At 9:58:49 the
server rejected the expired review, the backup panel disappeared and
focus fell to the document. Tab found **Reload workspace**, but the
automatic refresh then removed the alert and focus fell to the document
again.

All 25 checked application tables had matching counts and row checksums
before and after the rejection, with 221 rows in total. The comparison
excluded attempts, codes and sessions. The database still had 12
gatherings and three imports. No new gathering appeared.

## Version 27

The deployed source tree matched the application in `505ace42f`.
In the same Chrome organizer session at 1925 × 1079, two Enter presses
in separate export attempts each produced 60 records and 24,604 bytes.
**Prepare JSON export** retained focus during preparation and after each
reply. Tab reached the download and Shift-Tab returned to preparation.

The application build, TypeScript, lint on changed application files and
194 application tests passed. The two updated three-engine Playwright
scripts were linted only. Independent organizer sign-in, member-link
expiry, managed restart, migration and provider backup recovery, and
the full browser and screen-reader matrix remain open.

### Expired review retest

In Chrome, the 46-record preview with both names kept as history expired
at 10:12:16 p.m. Pacific. Space checked the acknowledgment, Tab reached
confirmation and Enter submitted the expired review. By 10:12:26 the
server had rejected the review. The backup panel disappeared and focus
moved to **Reload workspace**. At 10:12:42 the error was still visible,
the button still had focus and the backup panel was still hidden.
Enter reopened the original gathering with **Check backup file** disabled
and no pending confirmation.

All 25 application tables compared above still matched the original
counts and row checksums. The 221 rows included 12 gatherings and three
imports. The expired confirmation created no gathering.
