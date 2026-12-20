# Flings Test · Backup validation and keyboard focus, December 19, 2026

One signed-in organizer used Chrome on macOS and opened the fictional
September 16 coordination and recovery gathering on
[Flings Test](https://flings-test.ken-novak.chatgpt.site), version 22.
Each test used a separate copy of `work/app/public/recovery/example-v1.json`.
Replace just the value in the first column, choose that file and press
Enter on **Check backup file**. Press Enter on **Clear file and result**
between files.

| Field under `records` | Replacement | Result |
| --- | --- | --- |
| `payment_ledger[0].request` | `missing-request` | Missing request and invalid report reference on the first ledger record |
| `votes[0].poll` | `missing-poll` | Missing poll and unmatched vote history |
| `payment_requests[0].member` | `missing-member` | Missing member and inconsistent historical role for the second ledger record |
| Unchanged | None | Passed with 46 records in 22 collections and two historical organizers |

Each damaged file showed two issues with record paths. Each clear
disabled both buttons. The test stopped at validation. No restore,
deletion, invitation or change to a gathering took place.

After each check, the document body held focus. From the successful
result, Tab reached **Clear file and result**. Pressing Enter there
left focus on the body again. The next Tab reached **Delete this
gathering…** instead of the file picker. The test stopped without
activating the deletion button.

## Retest on version 23

The [fix](https://github.com/knovak/siteprep/commit/b70794e8d3035e7bdc707dcac1bde1872ddd55a6)
kept the check button focusable while busy and returned focus to the
file input on clear. Local Chrome passed the missing-poll and unmodified
cases with Casey in the movie gathering.

The replacement test deployment used the same 256 tracked files as
the app tree at that commit. In Chrome on version 23, all four files
produced the validation results above. For every case the check button
retained visible keyboard focus. Tab reached Clear, then Enter returned
visible focus to the empty file input and disabled both buttons. The
hosted retest made no changes to any gathering. It did not hold the
response open, simulate a late response or verify spoken announcements.
