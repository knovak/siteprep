# Two signed-out memberships on Flings Test · December 19, 2026

One organizer used an existing ChatGPT session in Chrome on macOS 27.3.
The in-app browser required ChatGPT sign-in for the organizer workspace
both before and after the member actions. Two tabs in that browser opened
different membership links without signing in. Both links lost their
fragments. A third tab opened A's cleaned address without the link.

[Flings Test](https://flings-test.ken-novak.chatgpt.site) reported public
access and version 24. The application tree at
[927372b87](https://github.com/knovak/siteprep/tree/927372b8743469ea63f5936988248c6964265e50/initiatives/flings/work/app)
matched the recorded test deployment. All gathering and payment data in
this exercise were fictional. Neither message review was approved.
No message, payment or external handoff was sent.

## Results

| Check | Gathering A | Gathering B |
| --- | --- | --- |
| Restore with both organizers kept as history | 46 records, importer alone | 46 records, importer alone |
| Accepted member with matching contact details | Own dinner post only | Own dinner post only |
| Vote after reload | Soup selected, one organizer vote for Soup and zero for Salad | Salad selected, one organizer vote for Salad and zero for Soup |
| Two tabs report the same 400 minor units in A | One saved, one asked to reload. The second tab then showed one unconfirmed report. | No additional report |
| Outstanding amount | 1,000 USD minor units | 1,000 USD minor units |
| Save a draft after deleting A | Save refused. Both reload and reopening the original link showed the unavailable-link page. | Reload worked. A new event post appeared for the organizer. |
| After deleting B | Already removed | Reload showed the unavailable-link page |

The Sites database confirmed different member IDs, each post's author and
event, the two vote revisions in A and the original vote in B. Joining the
ledger through the payment request showed exactly one new 400-unit report
by A's member. The browser checks establish the visible conflict and saved
state. They do not establish the HTTP status or exact transaction order.

The organizer downloaded three exports. A had 57 records, B had 53 and
B after the extra post had 55. The [local verifier](verify-hosted-pair.mjs)
accepted all three. B gained just the post and its audit entry, with one
increment to the gathering revision. Each of five separately edited test
copies failed verification when changing the vote, amount, discussion
text, another member's name or the final audit action. The files and
member links stay out of the repository.

## Cleanup and limits

The organizer's workspace went from nine gatherings to eleven, ten and
back to nine. Before opening the source gathering and after cleanup, the
25 tables in the [earlier comparison](hosted-participation-20261219.md)
each returned their initial row count, 241 rows in total. This includes
four codes and 17 sessions. The same sorted-row length and FNV-1a check
matched for 23 tables. This comparison excludes attempts, guards and
recovery tokens.

Two tables differed. The serialized length of `codes` fell by 94 UTF-16
code units and `message_batches` by 4,846. On the October 6 fictional
gathering used to open the restore controls, the code and five batches
had October 22 sending deadlines and empty ciphertext after the run.
This is consistent with [automatic expiry cleanup on an authorized read](../work/app/lib/access.ts).
Only summaries were retained at baseline, so the comparison cannot
establish which individual fields changed.

This covers removal of a gathering. Revoking one link while retaining
the gathering, timed expiry on the host, a second organizer's sign-in,
managed recovery, restart, migration and the rest of T12 remain open.
