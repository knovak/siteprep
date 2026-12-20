# ChatGPT web trial · December 19, 2026

**P4a remains open.** The signed-in ChatGPT web session in Chrome on
macOS showed the personal upload dialog. The generated name was unused.
The browser declined the file upload before installation. The dialog
was closed and the visible installed and created lists matched their
initial state. There was no temporary entry to remove. No prompts or
bookmark files were sent. No paid service was used.

The explicit and automatic selections, count-only request, custom
vocabulary, invalid assignment and reordered input all remain untested
on the web. This result says nothing about whether ChatGPT accepts the
ZIP or can run its helper. Claude and Gemini have not started.

## Offline checks

The [pilot](portable-pilot-20261219.md) at SitePrep
`58d2e542d02049788f98422deccb2ff89c1c372e` passed P1–P3 again with
Python 3.9.6 and Node.js 23.11.0. All 26 tests passed before and after
the custom vocabulary. The archive was unchanged.

The [test plan](../test-plan.md) gives the commands. The new preparation
step generated an installable copy for testing with 12 files. Only
identifiers in the directory name, instructions, guide and OpenAI
manifest changed. The description, example, script and vocabulary
matched the original bytes. The six sample URLs produced fingerprint
`16f1e8b342c24050`. A shuffle after packaging produced
`829f90999826ae83` on this attempt. Generate a fresh copy and use its
own printed fingerprint for any later authorized attempt.

The offline checker accepted the original example and a custom import
with just the water article tagged `water_policy`. It rejected the
original result on reordered input, a changed title, an extra note and
a missing implied tag. These checks cannot identify which skill ran or
assess whether the model chose appropriate tags.
