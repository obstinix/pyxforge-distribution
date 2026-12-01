# Tooling evaluation

Evaluated on 2 December 2026 by reading each repository's README, its `SKILL.md` files and any
scripts they would run. Installed skills are copied, unmodified, into `.claude/skills/`, where
Claude Code discovers them for anyone working in this repository.

| # | Repository | Kind | Licence | Verdict | Reason |
|---|---|---|---|---|---|
| 1 | nutlope/hallmark | design skill + Node scripts (7 MB) | MIT | Optional | Good anti-slop design guidance, but overlaps `impeccable`; its scripts install a lint hook and call image APIs |
| 2 | obra/superpowers | methodology skills (15) | MIT | Optional | Planning/TDD workflows for any project; nothing specific to this one |
| 3 | cathrynlavery/diagram-design | diagram skill + Python (6.6 MB) | MIT | Useful, not installed | The two diagrams here are hand-drawn SVG; too heavy for that |
| 4 | mvanhorn/last30days-skill | research skill | MIT | Irrelevant | Social-media trend research |
| 5 | google-labs-code/stitch-skills | skills for the Stitch MCP | Apache-2.0 | Irrelevant | Needs Google Stitch and an account |
| 6 | GoogleChrome/modern-web-guidance-src | search skill | Apache-2.0 | Useful, not installed | Runs `npx modern-web-guidance@latest` on every use: an unpinned download each time |
| 7 | backnotprop/plannotator | plan-review app + skills | Apache-2.0 | Irrelevant | A separate UI for reviewing agent plans |
| 8 | ag-ui-protocol/ag-ui | protocol and SDKs | MIT | Irrelevant | For agent front ends; not a skill |
| 9 | obsidianmd/obsidian-skills | Obsidian skills | MIT | Irrelevant | Obsidian vaults |
| 10 | anthropics/skills | official skill collection | per skill | Optional | Already available to the user globally (frontend-design, webapp-testing …); no copy needed |
| 11 | thedotmack/claude-mem | memory plugin + background worker | Apache-2.0 | Irrelevant | Runs a background service and records sessions: privacy cost without a need here |
| 12 | pbakaus/impeccable | design skill | Apache-2.0 | Essential, already installed | Present in the user's global skills; used for design review |
| 13 | CloudAI-X/threejs-skills | Three.js reference skills (13) | MIT | **Installed: 2** | `threejs-fundamentals`, `threejs-performance`: the hero scene; the other 11 are unused topics |
| 14 | LottieFiles/motion-design-skill | motion principles | MIT | **Installed** | `motion-design`: timing and choreography; its optional Lottie MCP was not set up |
| 15 | ryanoasis/nerd-fonts | font collection | MIT/OFL | Irrelevant | Icon-patched terminal fonts; a font, not a skill |
| 16 | adobe-fonts/source-code-pro | font | OFL-1.1 | Evaluated, not used | Considered for code; Monaspace chosen |
| 17 | githubnext/monaspace | font family | OFL-1.1 | **Used as a font** | Neon, subset to 65 KB and renamed "Forge Mono" (the OFL's Reserved Font Name rule) |
| 18 | ubuwaits/beautiful-web-type | type reference site | MIT | Useful reference | Informed the pairing; nothing to install |
| — | cloudflare/skills | Cloudflare skills (24) | Apache-2.0 | **Installed: 2** | `workers-best-practices`, `wrangler`; the rest cover products not used here |

## Installed

| Skill | Path | Checked |
|---|---|---|
| motion-design | `.claude/skills/motion-design` | frontmatter `name` matches the folder; discovered by Claude Code |
| threejs-fundamentals | `.claude/skills/threejs-fundamentals` | same |
| threejs-performance | `.claude/skills/threejs-performance` | same |
| workers-best-practices | `.claude/skills/workers-best-practices` | same |
| wrangler | `.claude/skills/wrangler` | same |

All five are Markdown only: no scripts, hooks, MCP servers or network calls. Claude Code listed all
five as available skills when the folder was created.

## Not created

No project-specific skills were written: the conventions they would hold (release rules, design
tokens, deployment) are documented in `docs/`, which serves people and agents alike without a second
copy to keep in sync.
