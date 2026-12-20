# Claude web trial · December 19, 2026, Pacific time

**P4b passed for a temporary name.** The six cases ran in separate
Claude web chats in Chrome 159 on macOS 27.3. The model selector showed
Opus 5.5 High. The command history showed Node 22.23.5. Only the pilot
ZIP and synthetic test files were supplied. No paid API was used.

## Install

The [ChatGPT trial](chatgpt-trial-20261219.md) had passed, including
cleanup. Starting at SitePrep `ada8509ecd6b4b8c9c0b640d1ab8c6496c90c17f`,
I repeated P1–P3 with Python 3.9.6 and Node 23.11.0. All 26 tests passed
before and after customization. The unchanged 0.1.0 ZIP matched the
[recorded hash](portable-pilot-20261219.md).

I used [the test plan](../test-plan.md) to make a fresh copy. In
Plugins → Skills → Your plugins, the new name was free. Add → Upload
plugin accepted the ZIP, displayed the original description and listed
the skill as added. The activity for each tagging request named the
temporary copy. This distinguishes it from the fixed name in the output.

## Results

| Case | Observation |
| --- | --- |
| Explicit | I selected the trial by slash command. The activity showed two commands. Five rows gained vocabulary tags and one received only the run tag. |
| Automatic | “Tag this Bookmark Sorter export.” selected the same copy by name in the activity. It ran two commands and returned a new import. |
| Count only | The answer was six, with no skill activity or tagged file. |
| Custom vocabulary | Only the California article gained `water_policy`. All six received a run tag. See the filename check below. |
| Invalid assignment | The script rejected `unknown_tag` with exit 2. Claude reported matching input checksums before and after. The displayed checksum fragments matched the originals. No import was offered. |
| Reordered | The download retained the new URL and title order. Its fingerprint changed from `16f1e8b342c24050` to `f4a6cd2a7a2a3076`. |

The file viewer's **More options → Download as JSON** saved the four
imports. The first inline download attempt had yielded no local file.
All four downloads matched local replays of their choices with distinct
run tags, matching timestamps and no notes or verdicts.

The default passes applied the California/USA, Cameroon/Africa and
AI/technology pairs. The queue article already had the technology tag.
The vocabulary lists WHO under government. Only the explicit pass also
chose international affairs for it. The museum's nonprofit tag is
plausible but the synthetic host does not establish its legal status.

## Reproducing the vocabulary name

The first custom replay failed. The helper names a text vocabulary
after the file stem. Claude added eight hexadecimal characters and a
hyphen to the uploaded filename. Both the prepare and apply commands
showed that same basename. The verifier's new `--staged-name` option
recreates the single-tag vocabulary under the observed name. The
unaltered download then matched exactly apart from creation times.
No pilot file changed. The offline tests reject a wrong prefix, a
path, a changed result and use of the option without `--custom`.

## Removal

I disabled only the new entry, deleted it and refreshed Your plugins.
The temporary identifier was absent. All 12 original entries and the
visible active states matched the initial list. This run does not
establish support for the desktop app or the exact release ZIP.
