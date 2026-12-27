# Skills Library implementation plan

The first deliverable is a ZIP that another person can try. Use the
[specification](spec.html) and [test plan](test-plan.html) for acceptance.
The pilot passed the offline tests and both required web trials under
temporary names. Gemini rejected the Node.js helper during upload.

## 1. Prove the example locally

1. **Review the pilot** (`critique-plan`). The [December 19 review](https://github.com/knovak/siteprep/blob/9afc904f5f53f88ea934cf34e4b307a0d155841c/initiatives/skills-library/notes/pilot-review-20261219.md)
   identifies the seven source files and the repository MIT notice. It also
   records the fixes needed for paths, titles and the example's period tag.
2. **Prepare the ZIP** (`prepare-portable-pilot`). Take the tracked
   `tag-bookmarks` folder and root `LICENSE` from the reviewed revision.
   Copy the license unchanged into the candidate under `work/`. Correct the
   instructions, link to the existing input fixture and add the prompt,
   assignments, reviewed output, version and changelog. If the source has
   changed, review its differences first. Run P1–P3 outside siteprep. Move
   to `building` with this first implementation.

The steps above describe the original pilot. After integration, use the
committed canonical folder and the [test plan](test-plan.html) to build
a fresh candidate outside the repository. Keep dated results in `notes/`.

## 2. Test the recipient's workflow

Use the web apps in order, one at a time. Start each row only when the
previous required check has passed, including cleanup. The [test plan](test-plan.html)
defines each check. Use the same candidate and six synthetic bookmarks.

| Order | Task | When to run |
|---|---|---|
| 1. ChatGPT web | P4a · `test-chatgpt` | Start after P1–P3. Ken has the most usage available here. Fix packaging and instructions before trying Claude. |
| 2. Claude web | P4b · `test-claude` | Start after ChatGPT passes. If Claude stalls, record the obstacle. Gemini can be dropped entirely, even if Claude later recovers. |
| 3. Gemini web | P4c · `try-gemini` | Start only after Claude passes. If the ZIP, script or output has major problems, document the failure and drop Gemini from this release. |

Keep a failed required task open. If Gemini is dropped, record why
and retire the optional task without marking the product as supported.
If the candidate changes, repeat affected
checks in order, starting with the offline tests and ChatGPT for any
shared change. Never carry a pass across an untested package change.

### Who does the work

The agent prepares the examples, inventories existing skills, uploads a
uniquely named copy, runs fresh chats, checks the downloaded files and
removes the copy. Repeat with the existing accounts. No extra accounts,
real bookmarks, assistant CLIs or publishing credentials are needed.
Keep account tests out of routine builds. If a scheduled run lacks access
to a signed-in app, record the pending step for an interactive session.

Involve Ken only for a sign-in or account action the agent cannot complete
or a permission only he can grant. Use only free skills. All evaluations,
including retries and comparisons, have a combined budget of $0. Skip
paid or uncertain routes and record what remains unverified.

Check desktop apps separately before claiming desktop support. Defer
Antigravity and developer CLIs until there is demand for those routes.
See the [upload findings](background.html) and [decision](decisions.html).

## 3. Share one version and improve it

Use the [integration checklist](https://github.com/knovak/siteprep/blob/8b63c05673fec1c03a5f9d221f1ff78ba0485331/initiatives/skills-library/notes/integration-20261219.md)
for the separate integration PR. The canonical skill replaces the
temporary copy. The reader catalog starts empty and uses only the release
list and committed skill files. Preserve full history in the Pages workflow.
The sweep cannot edit the canonical skill, release list, build, navigation
or CI.

The [local tests](test-plan.html) cover R1 archive checks, catalog examples
and R2 recovery. The examples include HTML to display as text and expected
link destinations for desktop and phone. Keep synthetic releases out of
the public catalog. The README rehearsal verified two batches, repeated
imports and selective removal against Bookmark Sorter. The canonical
guide includes those steps.

After integration, rebuild the unchanged ZIP from the merged commit.
Repeat P1–P3, then check the original name on ChatGPT and Claude in
order, only where the trial is free and the name is available. Record
results and cleanup in the initiative. Omit Gemini for this version.

Setting up `knovak/skills` and publication credentials needs
separate authorization. Release only on request and check actual delivery
with R3. Then reproduce one problem with fake data, improve the skill through
a PR and verify the original download stays unchanged.

## 4. Expand when an example needs it

| When | Next experiment | What to learn |
|---|---|---|
| A second shareable skill is available | Try Newsletter Reader with exported synthetic messages first. Rehearse import and reimport (I1). Then test optional Gmail access with the recipient's own authorization. | Can a reader get useful output offline and a clear explanation when access is missing? |
| Two related skills work independently | Try the `calendar-makers` plugin with weeks-planner and years-planner. The [local checks](test-plan.html) pass. Both standalone ZIPs ran in Gemini Task mode. Trying the combined plugin in Claude is next (G1). Keep scheduled jobs separate. | Does one install simplify setup while both requests still select the right skill? |
| Several workflows need the same code | Try rental accounting with fictional properties and statements (G2). | Do separate importers use identical workbook rules and replace rows by `SourceRef` without duplicating them? |
| An actual recipient wants another route | Try the built-in Mac import, a product-specific plugin upload, or a pinned `skills` CLI install from the mirror. Test one route at a time (G1). | Which steps transfer, which need sign-in, and how do updates arrive? |
| Repeated work or model changes warrant automation | Automate proven release and recovery steps. Compare results with and without the skill (E1). | Which manual steps fail repeatedly, and does the skill still help? |

For future [skills.sh discovery](https://www.skills.sh/docs/faq), check the
installer against an actual mirror commit before documenting the command.
Leave siteprep-specific workflows here. Defer signing, a custom domain and
broad migration. A new distribution format needs a working example before
it becomes a dependency.
