# Organizer, recovery and member checks · December 19, 2026

## Setup

Use a disposable copy of the application at `7f9ffca` with its locked
dependencies, local rehearsal mode, 12 migrations and a new local D1
database. The run used macOS 27.3, Node 23.11.0 and Vinext 1.0.0-beta.9.
The test page ran the app in a same-origin frame at 1280 × 900 and
390 × 844. These are desktop browser viewports.

A temporary local test page checked rehearsal mode first, then used the
visible forms with synthetic clicks, change events and an in-memory file.
It examined the export link's JSON blob in the browser. It did not
download files to disk, control a native picker, sign in to a real account
or contact a sender. No test page ships with the app.

## Run the checks

From the repository root, start the local server. It takes the app from
the current Git commit and uses both lockfiles. It writes a new local
secret in a temporary directory, runs migrations there and serves the
fixture only on localhost. Stop with Control-C to remove the temporary
directory. It never starts a browser.

```sh
bash initiatives/flings/notes/serve-acceptance.sh
```

In a managed browser, open the [main checks](http://localhost:5191/acceptance),
then [interruption checks](http://localhost:5191/acceptance?mode=retry).
Use a separate test window and finish one run before opening the next in
the same browser. Other localhost sessions can share cookies across ports.
Both URLs run both widths. Use `width=390` or `width=1280` as an optional
query parameter to repeat just one. Adding `progress=1` logs the fixed
step names and document visibility via local status reads with cookies
omitted. Check the report above the frame and its final failure count.
Keep any incomplete axe checks separate from passing results.

## Reproduce each journey

1. In the organizer workspace, check that Casey sees the movie and
   wedding, Rowan sees the wedding only and Sam sees the concerts only.
   Return to Casey, open the movie, open **Manage participation** and
   cancel.
2. Check malformed JSON. Confirm the error, then use the version 1
   example with a unique gathering title and the first event renamed
   **Edited dinner check**. The example has 46 records in 22 collections.
3. Load organizer choices. Set one name to **History only** and check that
   review still needs the second choice. Set both to history, review and
   acknowledge. Map the first name to Casey. The app must discard the
   old approval and require a second review and acknowledgement.
4. Confirm the restore. Check that no links were created, open the new
   gathering and verify the edited event. Check that export requires
   acknowledgement. Verify a new ID, only Casey assigned, all 22
   collections, and no member or preview URL fragment, session collection
   or ciphertext field in the JSON.
5. Match the new title before opening deletion. A wrong title with the
   acknowledgement must keep deletion disabled. Use the exact title to
   remove only the temporary copy. Check the original is still listed.
6. Open the movie member page from the rehearsal home. Check that Alex
   sees the participant details and the URL loses its fragment. Reload
   the clean address and check the member still has access without
   organizer controls.

Check document width in the editor, preview, restored gathering and member
view. Run axe-core 4.11.1 from the repository lockfile against the editor,
restore preview and signed-in member view. Record incomplete checks
separately. Tests of spoken output were excluded by the December 19
decision. The fixture did not measure keyboard navigation.

## Browser results

Chrome 159.0.8154.112, Safari 27.3 and Firefox 155 each reported 50
completed checks across two widths with zero failures. None of the
18 axe scans reported a violation. These scans covered the three
specific screen states above.

Each interruption case replaces one local read in the test frame.
For the organizer, simulate a rejected network request, HTTP 503,
malformed JSON and a missing status field. For the member, simulate a
network failure and HTTP 503. For each failure, require an alert and
a usable retry, check that private information and controls disappear,
check width, then restore the normal reader. Retry must reload the
records from local D1 and clear the alert.

Chrome, Firefox and Safari each passed 40 checks in retry mode over
the two widths. The three browsers exercised 36 interruptions in total,
with the normal local service handling each retry. These simulated read
failures did not take down a server or alter a real network connection.

Early Safari runs stopped making progress at different points in
background tabs and are excluded. A fresh visible Safari window completed
all 50 main checks and all 40 retry checks. The progress log
recorded all 12 retry layouts as visible.
The harness now bounds the font-readiness wait to two seconds and reports
the current step. No application behavior changed for this retest.

The final run repeated both pages with the saved launcher and a fresh
database. All three browsers reproduced the counts above. The totals count
each test once per browser.

## Timing

The local development server recorded these requests across the first six
journeys. Times exclude human input, page rendering and network travel to a
remote host.

| Action | Responses | Observed time |
| --- | --- | --- |
| Check the edited file | 6 × HTTP 200 | 14–36 ms |
| Load choices or preview the restore | 18 × HTTP 200 | 8–211 ms |
| Restore | 6 × HTTP 201 | 28–76 ms |
| Export | 6 × HTTP 200 | 22–169 ms |
| Delete the temporary copy | 6 × HTTP 200 | 16–75 ms |
| Exchange a member link | 6 × HTTP 200 | 7–54 ms |
| Reload the session | 6 × HTTP 200 | 8–30 ms |
