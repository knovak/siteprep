# Background

## Web upload findings, 19 December 2026

The signed-in web interfaces offered all three upload options below.
We inspected the menus only. No file was submitted. These observations
do not establish which ZIPs load, whether the included script runs or
whether a recipient can retrieve a valid file.

| Product | Observed route | What to verify with the pilot |
|---|---|---|
| [ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) | Plugins → Skills → Add → Upload from your computer | Check the scan result and the installed skill. Availability depends on the account and client. Test the skill upload separately from plugin import. |
| [Claude](https://support.claude.com/en/articles/12512180-use-skills-in-claude) | Customize → Add → Upload plugin | The dialog also accepts a skill ZIP. Check code execution and file creation, then verify the [named folder layout](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills). Disable the test copy before deleting it. |
| [Gemini](https://support.google.com/gemini/answer/17094296) | Customize → Skills → Create → Upload | Google accepts a ZIP or folder with a root `SKILL.md` on web and Mac. Check that the upload preserves the helper and vocabulary. |

Gemini limits skill files to 100 MB and disallows external web requests
from scripts. The bookmark helper works offline. Google lists `.js` and
`.json` as supported and leaves `.mjs` unspecified. Check that the client
can run the bundled Node.js module and return its output. Try the common
archive first. A major failure can end the optional Gemini trial.

### Other Google installation routes

The [Antigravity app](https://antigravity.google/docs/skills/) discovers
unpacked folders under `.agents/skills/` in a project. Use a disposable
project for isolation. [Remote agents](https://antigravity.google/docs/remote-agents/)
also support personal skill folder uploads (up to 2 MiB and 100 files).
These are documented options only. Neither establishes Gemini web support.

## What carries across products, 16 December 2026

**Share a self-contained skill first.** Many products read the same skill
files. Each has its own rules for installing, authorizing and updating them.
The comparison describes documented options. The local trial below tested
only the bookmark script.

### One skill, several installation routes

The [Agent Skills standard](https://agentskills.io/specification) defines a
folder with `SKILL.md`, a matching name and a description of up to 1,024
characters. A short description helps distinguish tasks. Clients choose when
to load it. Test both activation and nonactivation.

| Destination | What the documentation establishes |
|---|---|
| [Codex](https://learn.chatgpt.com/docs/build-skills) and [Claude Code](https://code.claude.com/docs/en/skills) | Project skills use `.agents/skills/` and `.claude/skills/` respectively. Both can follow local folder links. Test a real copy to catch missing files. |
| [Claude skill upload](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) | A skill ZIP contains one named folder with `SKILL.md` inside. Code execution must be enabled. |
| [ChatGPT desktop import](https://learn.chatgpt.com/docs/import) | On the same Mac, Settings → Import can bring over selected supported items from Claude Code or Cowork. Optional automatic updates follow the original. Recheck permissions. This is separate from distributing a release to someone else. |
| [ChatGPT Skills](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) | Account, workspace and client affect availability. Check the actual upload option before offering a personal web install. |

### What plugin compatibility means

- **Claude.** [Plugin ZIPs](https://claude.com/docs/plugins/build) can put
  `.claude-plugin/plugin.json` and `skills/` at the archive root or inside
  one enclosing directory. [Account installs](https://claude.com/docs/plugins/platform-support)
  can reach Claude Code at session start. A local Code install does not flow
  back to the account. Components such as hooks vary by app.
  [Direct sharing](https://support.claude.com/en/articles/13837440-use-plugins-in-claude)
  within Team or Enterprise depends on organization policy. Recipients
  get the creator's current version.
- **ChatGPT personal copies.** Where available, web users can exchange
  [personal plugin ZIPs](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)
  through Add ZIP file. Recipients get independent copies and authorize
  their own apps. Copies receive no creator updates. The guide does not
  guarantee that an arbitrary Claude archive will upload.
- **Managed workspaces.** [OpenAI's GitHub import](https://learn.chatgpt.com/docs/enterprise/plugin-management)
  requires a workspace admin with read access. It accepts public or private
  repositories, including `.claude-plugin/marketplace.json` or a single
  `.claude-plugin/plugin.json` when no marketplace is present. A branch can
  track changes. A commit pins the selection.
- **Public directory.** OpenAI's
  [submission portal](https://developers.openai.com/plugins/guides/submit-claude-plugin)
  can convert qualifying Claude archives. Some components need changes,
  including Claude-specific configuration prompts.
- **New OpenAI packages.** [OpenAI's guide](https://developers.openai.com/plugins/build/plugins)
  recommends root `plugin.json` plus `skills/`. It retains
  `.codex-plugin/plugin.json` for compatibility and documents local
  marketplaces with cached installs. Its example uses schema 1.0.0 while
  the [Agent Plugins specification](https://agent-plugins.org/specification)
  describes 1.1.0. Record the version that passes on each target.

[Claude Code](https://code.claude.com/docs/en/plugins/loading) can load a
local plugin in place. A marketplace install can run from a cached copy.
Testing only in the original folder can hide a dependency on a nearby file.
Extracting a single skill also leaves any plugin-level library behind.

### Why start with bookmarks?

A trial ZIP of the [seven tracked files](https://github.com/knovak/siteprep/tree/963ab162325a9b250d9774ae39d4f886169fffd3/.claude/skills/tag-bookmarks)
was 22,365 bytes (66,697 unpacked). On Node.js 23.11.0 all 26 existing tests
passed outside the repository. Two runs with the same tag choices produced
matching items. Fixing the run tag still left two changing timestamps.
An invalid tag returned exit code 2 without writing output. The instructions
still use checkout paths. No assistant, account import or release was tested.

The proposed Newsletter Reader tests a different question about connectors.
The existing siteprep newsletter harvester relies on the initiative's code
and store. Treat a portable reader as a separate candidate.

## Original survey, 4 December 2026

The survey below records what was found then. Use the comparison above for
current packaging and upload options.

Researched 2026-12-04, before objectives were drafted. Findings only. Several
figures come from secondary reporting, and sources sometimes disagree on counts
and dates; each claim links to where it was read.

## Already being provided

### Agent Skills specification - https://agentskills.io/specification

A skill is a folder containing `SKILL.md`, which starts with YAML frontmatter.
`name` is required (1-64 characters of lowercase letters, digits and hyphens,
matching the folder name), as is `description` (1-1024 characters). `license`,
`compatibility` (1-500 characters), `metadata` (a map of string keys to string
values) and an experimental `allowed-tools` are optional.
([specification](https://agentskills.io/specification))

The conventional folders are `scripts/`, `references/` and `assets/`, and any
other files are allowed. The spec recommends keeping `SKILL.md` under 500 lines
and about 5,000 tokens, with detail moved to files it references.
([specification](https://agentskills.io/specification))

The spec defines no version field. Its only mention of a version is an example
key under `metadata`. ([specification](https://agentskills.io/specification))

Anthropic developed the format and released it as an open standard that is
discussed on GitHub. ([home](https://agentskills.io),
[repository](https://github.com/agentskills/agentskills)) Secondary sources
count roughly 40 or more supporting clients during 2026, including Claude,
OpenAI Codex, GitHub Copilot, Gemini CLI, Cursor and VS Code, and give
conflicting dates for a move to foundation governance.
([Atlan](https://atlan.com/know/ai-agent/ai-agent-skills/what-are-agent-skills/),
[Daniel Vaughan](https://codex.danielvaughan.com/2026/05/05/agent-skills-open-standard-portable-skills-codex-cli-cross-agent/))

The reference validator, `skills-ref`, offers `validate`, `read-properties` and
`to-prompt`; its README says it is for demonstration, not production use.
([skills-ref](https://github.com/agentskills/agentskills/tree/main/skills-ref))

### skills.sh and the `npx skills` CLI - https://www.skills.sh

Vercel Labs runs the directory and its CLI. There is no submission step: skills
appear on the leaderboard through anonymous telemetry when users run
`npx skills add <owner/repo>`. ([FAQ](https://www.skills.sh/docs/faq))

In a source repository the CLI looks at the root, at `skills/` (up to three
levels deep), at `.agents/skills/`, at `.claude/skills/` and about fifty other
agent-specific folders, and at `.claude-plugin/marketplace.json` and
`plugin.json`. `--list`, `--skill <name>` and `--all` choose among the skills in
a repository that holds many.
([README](https://github.com/vercel-labs/skills),
[creating skills](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md))

A source may be GitHub shorthand, a GitHub tree URL, GitLab, any git URL, a
local path, a website domain (read through `/.well-known/agent-skills/index.json`),
or a direct download of a `SKILL.md` or an archive. `owner/repo@v1.2.3` pins a
ref. ([commands](https://github.com/vercel-labs/skills/blob/main/docs/commands.md))

It installs into about 75 agents. Symlinking is the default and `--copy` makes
independent copies. `skills-lock.json` records each skill's commit and a SHA-256
hash over its files; `npx skills install --frozen-lockfile` restores from it, and
`npx skills check` reports available updates and local changes.
([commands](https://github.com/vercel-labs/skills/blob/main/docs/commands.md),
[agents](https://github.com/vercel-labs/skills/blob/main/docs/agents.md))

Frontmatter `metadata.internal: true` hides a skill unless
`INSTALL_INTERNAL_SKILLS=1` is set.
([creating skills](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md))

A `skills.sh.json` file at the repository root groups skills for display on
skills.sh. One page says it does not change what the CLI installs; another says
its `paths` field changes where the CLI looks.
([customize](https://www.skills.sh/docs/customize),
[creating skills](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md))

Listings show install counts and security audit results from Gen Agent Trust
Hub, Socket and Snyk, which run after a skill's first install; the docs disclaim
any guarantee. A README badge is available.
([audits](https://www.skills.sh/audits), [API](https://www.skills.sh/docs/api),
[FAQ](https://www.skills.sh/docs/faq))

Packs are unlisted collections installed from a `skills.sh/p/<id>` URL, which
anyone holding the URL can install. ([packs](https://www.skills.sh/docs/packs))

### GitHub CLI `gh skill` - https://cli.github.com/manual/gh_skill

In preview since April 2026 (GitHub CLI 2.90.0 or later). It installs from a
repository or a local folder, pins a tag or commit, searches, previews a
`SKILL.md` before installing, and updates. The named hosts include Copilot,
Claude Code, Cursor, Codex, Gemini CLI and Antigravity.
([manual](https://cli.github.com/manual/gh_skill_install),
[changelog](https://github.blog/changelog/2026-04-17-manage-agent-skills-with-github-cli/))

### Claude Code skills, plugins and plugin evals - https://code.claude.com/docs/en/skills

Claude Code reads skills from `~/.claude/skills/`, `.claude/skills/`, plugins,
managed settings, and claude.ai skills synced to `~/.claude/skills/synced/`. It
reads frontmatter fields beyond the spec, such as `disable-model-invocation` and
`context`, and documents no version field.
([skills](https://code.claude.com/docs/en/skills))

Plugins are distributed through `.claude-plugin/marketplace.json`, added with
`/plugin marketplace add owner/repo`. An entry can point at a relative path, a
GitHub repository, a subdirectory of a git repository, an npm package or an
archive. A `version` in `plugin.json` holds users on that version until it
changes; without one, users follow commits. Automatic updates are off by
default. ([marketplaces](https://code.claude.com/docs/en/plugin-marketplaces))

`claude plugin eval` runs cases from `evals/<case>/prompt.md` with graders
(regex, tool used, tool order, file exists, LLM judge, baseline). By default it
runs each case three times with the plugin and three times without, and writes
the difference, a JSON aggregate and an HTML report; it takes a cost ceiling and
returns CI exit codes. ([plugin evals](https://code.claude.com/docs/en/plugin-evals))

The skill-creator plugin keeps its cases in a different file, `evals/evals.json`,
and the docs say neither tool reads the other's cases.
([plugin evals](https://code.claude.com/docs/en/plugin-evals))

### Evaluating skills, agentskills.io - https://agentskills.io/skill-creation/evaluating-skills.md

Cases go in `evals/evals.json` inside the skill, each with `id`, `prompt`,
`expected_output`, optional `files`, and later `assertions`. Results go in a
sibling workspace per iteration, with runs both with and without the skill. The
page advises starting with two or three cases, writing assertions after seeing
first outputs, preferring checks in code, and using human review for style.
([evaluating skills](https://agentskills.io/skill-creation/evaluating-skills.md))

### claude.ai - https://support.claude.com/en/articles/12512180-use-skills-in-claude

A user uploads a skill folder as a ZIP under Customize > Skills, with code
execution turned on. An upload fails if the folder name does not match the
skill name. A custom skill can also be downloaded.
([use skills](https://support.claude.com/en/articles/12512180-use-skills-in-claude))

Team and Enterprise plans can share a skill with people or groups, publish it to
an organization library with review, and provision it for everyone, after which
users no longer upload it themselves. Recipients of a shared skill get the
updated version at next use.
([use skills](https://support.claude.com/en/articles/12512180-use-skills-in-claude),
[provision](https://support.claude.com/en/articles/13119606-provision-and-manage-skills-for-your-organization))

### ChatGPT and Codex - https://learn.chatgpt.com/docs/build-skills

They use the same folder format, plus an optional `agents/openai.yaml` with
`interface` (display name, descriptions, icons, default prompt),
`policy.allow_implicit_invocation`, and `dependencies.tools` for MCP servers.
ChatGPT users pick a skill with `@` and Codex users with `$`. ChatGPT's Record &
Replay drafts a skill from a recorded demonstration.
([build skills](https://learn.chatgpt.com/docs/build-skills))

Codex reads `.agents/skills` from the working folder up to the repository root,
`~/.agents/skills`, and admin and system folders. The initial list of skills may
take at most 2% of the context window, or 8,000 characters when the window size
is unknown. ([build skills](https://learn.chatgpt.com/docs/build-skills))

For distribution OpenAI says to prefer plugins, which go through a plugin
directory shared by ChatGPT and Codex. See the December 16 update above for
personal plugin ZIP uploads. ([build skills](https://learn.chatgpt.com/docs/build-skills),
[plugins](https://developers.openai.com/plugins/build/plugins)) The plugin
manifest location is changing: `.codex-plugin/plugin.json` remains supported,
while newer documentation describes a root `plugin.json` with OpenAI settings in
an extensions block. ([Apps SDK plugins](https://developers.openai.com/apps-sdk/build/plugins/),
[Codex plugins](https://developers.openai.com/codex/plugins/build/))

### Website discovery index - https://evilmartians.com/chronicles/publishing-agent-skills-discovery-index

A Cloudflare-led draft (v0.2.0) places a JSON index at
`/.well-known/agent-skills/index.json`. Each entry has `name`, `description`,
`type` (`skill-md` or `archive`), `url` and `digest` (`sha256:<hex>`), and a
conformant client must reject content whose digest does not match.
`npx skills add example.com` reads it.
([Evil Martians](https://evilmartians.com/chronicles/publishing-agent-skills-discovery-index))
A separate IETF draft uses `/.well-known/skills/index.json` instead.
([draft-zzn-dvs-00](https://www.ietf.org/archive/id/draft-zzn-dvs-00.html))

## Lessons from similar attempts

### Apache DataFusion Python skills - https://datafusion.apache.org/blog/2026/05/28/writing-agent-skills/

Written 2026-05-28. The project publishes its user skill at
`skills/<project>/SKILL.md`, where `npx skills` looks, and keeps
maintainer-only skills in `.ai/skills/`, with `AGENTS.md` pointing to them
because agents do not find that folder on their own. It splits a skill only when
a meaningful share of users would skip the topic, since finer splits add
discovery cost.

An agent drafted the skills from the hand-written user guide rather than the
generated API reference. To debug a bad output, the authors replay it with the
skill pinned to the commit in use at the time and ask the agent which guidance
it followed and where the guidance was silent. Validation used fresh sessions,
forbade reading existing solutions, and did not let the agent correct its first
attempt, followed by human review for idiomatic style.

A test caught a false classification before review did, and stale examples
elsewhere in the project were a source of bad patterns, fixed at the source. The
post calls skills software that "will not be finished": each upstream sync
surfaces gaps.

### Evil Martians skills catalog - https://evilmartians.com/chronicles/publishing-agent-skills-discovery-index

Written 2026-08-12. One set of skills is published through four install
methods: `npx skills` through the website index (the only one that verifies the
digest), a Claude plugin marketplace, `gh skill install`, and `curl` with `tar`.
Each archive and its digest are built in the same step with reproducible `tar`
settings, because raw GitHub URLs break a digest as soon as the file changes
upstream. Multi-file skills ship as a flat `<name>.tar.gz` with `SKILL.md` at
the root.

Their four checks before shipping: the index is valid, each digest matches the
bytes served, archives are flat, and an end-to-end `npx skills add` works. As of
August 2026 the installer no longer falls back to the root index when given a
path. The post had no install results to report yet.

### Security studies of public skill registries

Reported figures from 2026: Snyk's ToxicSkills study found at least one
critical issue in 13.4% of 3,984 skills on ClawHub and skills.sh, and 76
confirmed malicious payloads; Koi Security flagged 341 of 2,857 ClawHub skills
as malicious in February 2026, later revised to 824. The studies used different
methods and dates.
([CSA research note](https://labs.cloudsecurityalliance.org/research/csa-research-note-ai-skill-supply-chain-attacks-20260624-csa/),
[LLM-Hacking](https://www.llm-hacking.com/hacks/agent-skills-supply-chain-malware.md/))

A technique named SkillCloak evaded eight commercial and open-source scanners
more than 90% of the time across 1,613 malicious skills. The note recommends
restricting installs to an internally reviewed allowlist.
([CSA SkillCloak note](https://labs.cloudsecurityalliance.org/research/csa-research-note-skillcloak-agent-skill-evasion-20260706-cs/))
OWASP maintains an Agentic Skills Top 10.
([OWASP](https://owasp.github.io/www-project-agentic-skills-top-10/))

### Research on skills that models outgrow, or that agents rewrite

"Beyond Gain" measures when a model has internalized a skill so that the skill
can be retired. Its excerpt reports a threshold rule that retired 19-29% of a
skill library across three models while keeping 91-97% of retrieval utility, and
recommends a reversible soft retirement.
([arXiv 2610.32322](https://arxiv.org/pdf/2610.32322))

A paper titled "Practice Makes Unsafe: Skill Misevolution in Self-Improving LLM
Agents" studies skills that become unsafe as agents revise them.
([arXiv 2608.12851](https://arxiv.org/pdf/2608.12851))

A practitioner guide describes skills as encoding a procedure and MCP servers as
providing live, authenticated access, and reports that using both together is
becoming the default.
([Atlan](https://atlan.com/know/ai-agent/ai-agent-skills/agent-skills-vs-mcp/))

## Questions this raises

- Installers that read a GitHub repository clone it. How large a repository is
  acceptable to download for one skill?
- skills.sh lists skills and counts installs per repository. Which repository
  should the collection be listed under, and can that change later without
  losing the listing?
- The CLI scans `.claude/skills/` as well as `skills/`. How are skills meant
  only for this repository kept from being installed elsewhere?
- One vendor's two eval formats do not read each other's cases. Which format, if
  either, should test cases be written in?
- The spec has no version field. Where does a version live so that every install
  channel shows the same one?
- Can a pinned ref such as `owner/repo@<tag>` name a release of one skill in a
  repository that holds many?
- Which personal details in day-to-day skills would have to come out before they
  could be published, and where do skills that cannot be published live?
- Symlinked installs are overwritten on update. How does someone keep their own
  changes and still take updates?
- How would anyone tell that a newer model no longer needs a skill?
- The discovery index must be served from a domain root. Does the site's current
  hosting allow that?
