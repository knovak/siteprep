# Flings restore preview, December 19, 2026

One organizer signed in through ChatGPT in Chrome on macOS at
[Flings Test](https://flings-test.ken-novak.chatgpt.site), version 23.
The unmodified `work/app/public/recovery/example-v1.json` passed
validation with 46 records in 22 collections and two historical
organizer names.

| Keyboard action | Observed focus | Next Tab |
| --- | --- | --- |
| Enter on Check backup file | Check backup file | Clear file and result, followed by Records in this file and Load organizer choices |
| Enter on Load organizer choices | Web area during and after loading | Account for historical organizer 1 |
| Enter on Review restore preview | Web area during and after preparation | Proposed record additions |

The organizer chose **History only** for both names. The preview listed
only the importer for access. Changing a choice removed the preview and
confirmation controls. Clearing the file returned focus to the file
picker. The check ended without confirming a restore or creating a
gathering.

The two preview actions disabled their buttons during the request.
The change lets the active button keep focus while it remains disabled.
Repeat the steps above and check that each button retains focus until
Tab moves to the indicated control. The separate browser test also
checks a repeated Enter while waiting and a deliberate Shift+Tab away
from the preview button.

## Version 24 retest

Repeated the keyboard path in the same browser and signed-in session
after deploying the fix to Flings Test. Both buttons kept focus while
disabled and after the reply. Tab from **Load organizer choices** went
to the first account selector. Tab from **Review restore preview** went
to **Proposed record additions**. On a separate request, Shift+Tab moved
back to the second account selector and focus stayed there when the
reply arrived.

The same 46 records passed validation. With both historical names set
to **History only**, the current organizer was the only proposed account.
Changing a mapping dismissed the old preview and confirmation controls.
Clear returned focus to the empty file picker. No restore was confirmed.
The hosted check covered Chrome and one account. The repeated Enter
test with a deliberately delayed reply remains a browser-suite check.
