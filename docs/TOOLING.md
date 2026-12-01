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

## Installed (project-local, `.claude/skills/`, discovered by Claude Code)

| Skill | Source | Purpose | Used in this work |
|---|---|---|---|
| impeccable 4.12.1 | pbakaus/impeccable, official `npx impeccable install --project` | design system, critique, audit, detector | **Yes**: `init` (PRODUCT.md), `detect` on source and rendered pages (189 → 0 findings), `critique` with its two isolated sub-agents, craft-floor rules applied |
| frontend-design | anthropics/skills | aesthetic direction | Installed; not invoked |
| web-design-guidelines | vercel-labs/agent-skills (snapshot SHA verified) | UI review against Web Interface Guidelines | Installed; not invoked |
| threejs-fundamentals, -performance, -animation, -interaction | CloudAI-X/threejs-skills | scene, performance, motion, picking | Installed; not invoked (scene written from the three.js API) |
| motion-design | LottieFiles/motion-design-skill | timing and choreography | Installed; not invoked |
| diagram-design | cathrynlavery/diagram-design | architecture diagrams | Installed; not invoked |
| workers-best-practices, wrangler | cloudflare/skills | Worker and deploy | Installed; not invoked this round |

Impeccable also installed five review agents in `.claude/agents/` and design-detector hooks in
`.claude/settings.local.json` (git-ignored, local only; they fire when Claude Code is opened in
this folder).

## Fonts and design resources (not skills)

Sprat Condensed and Ronzino (Collletttivo), Sligoil (Velvetyne), all SIL OFL, self-hosted in
`public/fonts` with their licences. Monaspace, Source Code Pro, Nerd Fonts and Beautiful Web Type
were evaluated as references; none ships.

## Not installed

modern-web-guidance (runs `npx …@latest` on every use: an unpinned download each time),
superpowers and plannotator (process overhead this project does not need), last30days, ag-ui,
obsidian-skills (unrelated), claude-mem (background service that records sessions), hallmark
(overlaps Impeccable), stitch-skills (needs the Stitch service and an account).
