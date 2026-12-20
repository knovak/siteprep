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

## Second attempt · December 19, 2026, Pacific time

**P4a passed on ChatGPT web in Chrome on macOS.** The first attempt
above stopped at upload. On the second attempt, the personal upload menu
accepted a fresh copy of the same 0.1.0 pilot. All six cases ran in
separate chats. The model selector showed 6.2 Sol High. No separately
billed API, real bookmark data, publishing credentials or other assistant
was used.

I repeated the [offline checks](../test-plan.md) from SitePrep
`c23fd6301ac7918e9841655da7898f69f780a5ec` with Python 3.9.6 and
Node.js 23.11.0. Both sets of 26 tests and the three trial helper tests
passed. The pilot ZIP still matched the [recorded hash](portable-pilot-20261219.md).
The upload had a new name and kept the original description. I attached
only the synthetic files for each case.

| Case | Observed result |
| --- | --- |
| Explicit selection | **Try in chat** inserted the temporary skill. I kept the selection and replaced the suggested prompt. The activity showed preparation, validation and file creation. Five rows gained vocabulary tags. The untitled page received only the run tag. |
| Automatic selection | The request named no skill. ChatGPT identified the Bookmark Sorter tagging workflow, ran five commands and returned the same choices with a new run tag. See the attribution limit below. |
| Count only | The activity showed a JSON inspection. The answer was six. There was no tagging pass or import file. |
| Custom vocabulary | The first row alone gained `water_policy`. Every row received the run tag. No default tag appeared. |
| Invalid assignment | The activity showed validation. ChatGPT reported exit 2 for `unknown_tag`, unchanged input checksums and no import file. No download was offered. |
| Reordered input | The download preserved the shuffled order and matched the new fingerprint `fe7e2a91cb08af44`. Choices followed the URLs. |

### How the automatic selection was identified

The original was absent. The temporary copy was the only installed skill
for Bookmark Sorter. I inferred which copy ran from that inventory,
the named workflow, the command activity and the verified output together.
The automatic activity list did not display a unique skill identifier.
The fixed `tagged_by.skill` field alone cannot distinguish copies.
If two matching skills are present in a future trial, this evidence would
be inconclusive. Use the separate description experiment in the test plan.

### Download review and removal

I checked all four actual downloads with `web_trial.py check`, using
`--custom` for the replacement vocabulary and the new input file for
the shuffled case. All matched a local replay. The three original-order
files used `16f1e8b342c24050`. All four had distinct run times, six
matching titles and URLs, consistent timestamps and no private notes
or verdicts.

The default passes paired California with USA, Cameroon with Africa and
AI with technology. The water article received the 2020-onward period.
The WHO item used the vocabulary's intergovernmental category. The queue
article already had the technology tag, so the import omitted it. The
museum's nonprofit classification is plausible from the example host,
though the fixture cannot establish its legal status.

I deleted only the new copy and refreshed the page. It was absent from
both **Installed** and **Created by me**. Both lists matched the original
inventory. This verifies the renamed pilot on this account. The unchanged
release name and desktop clients remain untested. Claude web is next.
