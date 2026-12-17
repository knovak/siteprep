# Skills Library objectives

Someone who has never used siteprep should be able to see what a skill does,
download it once, run it on fake data and change it to suit their needs.
Ken should be able to improve the original without changing anyone's
published version.

## First working example

Start with **tag-bookmarks**. A reader can try it with six sample bookmarks
and Node.js, without a mailbox, a paid model call or access to siteprep.

- **See the result first.** The README opens with a link to the tagged file,
  its input and the prompt. It explains what the skill reads, writes and needs.
- **Try it independently.** Unzip one folder, replay the example with supplied
  tag choices, reject a bad tag and rerun the tests after a customization.
- **Check it in two assistants.** In fresh Codex and Claude Code projects,
  ask each to tag the sample. Record what it actually did, including whether
  it avoided tagging when asked only for a count.

## First public release

A visitor can find the example in the top-level Skills Library, get the
tested version from `knovak/skills` and see its license and history. A later
development edit leaves that download and its examples intact. Publication requires Ken's explicit request.

## What to prove next

Bring in a second skill without exposing private data or losing local edits.
Once two related skills work alone, try installing them together as a plugin.
Keep a new format only when it helps someone install, update or use a skill.

The [specification](spec.html) defines the package and release rules.
The [plan](plan.html) and [tests](test-plan.html) separate the first example
from later experiments. See the original [wish](wish.html) and
[decisions](decisions.html) for the scope.
