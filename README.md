<p align="center">
  <img src="./assets/logo.svg" alt="AStack logo" width="96" height="96">
</p>

<h1 align="center">AStack</h1>

<p align="center">
  <strong>Verification-first engineering for Google Antigravity.</strong><br>
  AI agents prove their work on your running app before they report done.
</p>

<p align="center">
  <a href="https://github.com/jmxt3/astack/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/jmxt3/astack/ci.yml?branch=main&style=flat-square&label=ci" alt="CI status"></a>
  <a href="./plugin.json"><img src="https://img.shields.io/badge/version-0.5.1-38BDF8?style=flat-square" alt="Version 0.5.1"></a>
  <a href="https://antigravity.google"><img src="https://img.shields.io/badge/Google%20Antigravity-plugin-6366F1?style=flat-square" alt="Google Antigravity plugin"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D22.6-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22.6 or later"></a>
  <img src="https://img.shields.io/badge/runtime%20deps-0-22C55E?style=flat-square" alt="Zero runtime dependencies">
  <img src="https://img.shields.io/badge/telemetry-none-22C55E?style=flat-square" alt="No telemetry">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-22C55E?style=flat-square" alt="MIT License"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#example-workflows">Examples</a> ·
  <a href="#whats-inside">What's inside</a> ·
  <a href="#safety-and-governance">Safety</a> ·
  <a href="#documentation">Docs</a>
</p>

<p align="center">
  <img src="./assets/banner_ASCII%20terminal@1x.png" alt="AStack terminal banner: plan, build, prove it works" width="100%">
</p>

> **Don't trust the agent. Trust the evidence.**

AStack turns Antigravity into a disciplined engineering loop. Give it a goal and it picks a playbook, plans the change, writes the smallest sound diff, cleans it, and then exercises the real behavior in your browser or terminal. You review captured evidence, not a claim that the code "should work."

It runs entirely on your machine, adds no runtime npm dependencies, sends no telemetry, and works with whichever model you select in Antigravity, including Orchestrator.

---

## Why AStack

Agents write code fast. Reviewing code that nobody ran is slow and risky. AStack moves verification from the reviewer to the agent.

| Without AStack | With AStack |
|---|---|
| "Done" means the code compiles | "Done" means the behavior was exercised on the real surface and the output was captured |
| Tests get loosened to turn red builds green | Weakened assertions are detected and flagged as a risk signal |
| One reviewer reads a large unverified diff | Three independent read-only reviewers (verifier, design critic, security auditor) report separately |
| Autonomy is all or nothing | Autonomy is earned per repository and per category from a tamper-evident outcome ledger, capped by limits you set |
| Prompts drift into ad-hoc workflows | `26` structured playbooks route each task to a repeatable process |

## How it works

Every nontrivial task follows the same six-stage rail.

```mermaid
flowchart LR
    U("<b>1 · Understand</b><br/>reads the code")
    P{{"<b>2 · Plan</b><br/>you approve"}}
    B("<b>3 · Build</b><br/>test-first slices")
    C("<b>4 · Clean</b><br/>harden + re-test")
    V("<b>5 · Prove</b><br/>live run + AI review")
    R{{"<b>6 · Review</b><br/>you decide"}}

    U --> P --> B --> C --> V --> R
    U -. trivial fix .-> B

    classDef auto fill:transparent,stroke:#8c959f,stroke-width:1.5px
    classDef gate fill:#bc4c00,stroke:#bc4c00,color:#ffffff
    class U,B,C,V auto
    class P,R gate
```

Rounded boxes run on their own. Orange hexagons stop and wait for your approval.

Trivial fixes skip the plan gate. Use AStack for nontrivial features, root-cause bug fixes, refactors, migrations, and PR reviews. For a one-line edit, just ask the agent.

---

## Install

### Requirements

| Requirement | Version | Needed for |
|---|---|---|
| [Google Antigravity](https://antigravity.google) | App, CLI, or IDE | Everything |
| [Node.js](https://nodejs.org) | `>= 22.6` (`22.18+` or `23.6+` for unflagged TypeScript stripping) | Hooks, trust core, MCP server, helper scripts |
| [GitHub CLI](https://cli.github.com) (`gh`) | Optional | PR status, babysitting, and colleague PR review |

### Antigravity App

Open **Plugins > Marketplace** (labeled **Customizations** in earlier Antigravity App versions), search for **AStack**, and click **Add**. Then open the plugin page to try a suggested prompt.

### Antigravity CLI

```bash
agy plugin install https://github.com/jmxt3/astack
agy plugin list --json
```

### From a local clone

```bash
git clone https://github.com/jmxt3/astack.git
cd astack
agy plugin install .
```

> [!TIP]
> On Windows, if an update fails with `Access is denied` while Antigravity is running, run `agy plugin uninstall astack` and install again.

---

## Quick start

**1. Set up verification once per repository.** Run [`/setup-astack`](./skills/setup-astack/SKILL.md) and accept the recommended options. It scaffolds `.agents/skills/verify-<app>/` so future runs know how to boot and check your app, and it can add repository trust policies.

**2. Describe a goal and how to prove it.**

```text
/astack-mode clicking Save twice on the profile form creates duplicate records. Reproduce it in the browser first, fix the root cause, and prove a double click saves only once.
```

**3. Review before anything changes, when you want to.** Put `/plan` in front to approve an implementation plan first, or `/plan /grill-me` when requirements are still rough.

```text
/plan /astack-mode add rate limiting to the login endpoint
```

Not sure which workflow fits? Ask [`/astack-help`](./skills/astack-help/SKILL.md). It recommends a skill and returns a copy-ready prompt without editing files.

---

## Example workflows

| Goal | Prompt |
|---|---|
| Fix a bug with proof | `/astack-mode the export button times out on large files. Reproduce, fix the root cause, and show the export finishing.` |
| Ship a feature behind a plan | `/plan /astack-mode add CSV import to the contacts page with validation errors shown inline` |
| Check your branch before a PR | `/pre-pr` |
| Review a colleague's PR | `/review-pr review PR #128` |
| Improve a metric scientifically | `/astack-mode hillclimb p95 latency of /search below 120 ms without failing any tests` |
| Understand unfamiliar code | `/how does the session refresh flow work?` |
| Audit architecture boundaries | `/audit-architecture` |
| Run a security review | `/security-audit review this diff for trust-boundary issues` |

---

## What's inside

AStack ships `70` skills (`19` auto-invocable and `51` manual-only), `6` custom agents, `26` playbooks, lifecycle hooks, a local MCP server with interactive MCP Apps, and an optional Timeline side panel.

### Components

| Component | What you get |
|---|---|
| **Mode router** | [`/astack-mode`](./skills/astack-mode/SKILL.md) classifies each task into one of `26` playbooks and applies the matching rigor |
| **Live proof** | [`/control-ui`](./skills/control-ui/SKILL.md) drives real browsers and Electron apps. [`/control-cli`](./skills/control-cli/SKILL.md) exercises CLIs, daemons, and APIs with real exit codes and output |
| **PR Dossier** | [`/pre-pr`](./skills/pre-pr/SKILL.md) compiles a blast-radius risk tier, guided reading order, freshness checks, and three independent review axes |
| **Earned trust** | Per-repository, per-category autonomy levels (`L0` to `L3`) computed from a hash-chained outcome ledger and capped by human-set ceilings |
| **Agents** | [`astack-engineer`](./agents/astack-engineer.md) as a primary agent, plus [`astack-agent`](./agents/astack-agent.md), [`pr-verifier`](./agents/pr-verifier.md), [`design-critic`](./agents/design-critic.md), [`security-auditor`](./agents/security-auditor.md), and [`comment-sicko`](./agents/comment-sicko.md) |
| **MCP server** | `astack_trust` ([`mcp_config.json`](./mcp_config.json)), a zero-dependency local stdio server |
| **MCP Apps** | `9` unified views rendered from one shared bundle: inline PR Dossier, Architecture Audit with SVG topology, Doctor, Trust, Intent, and Workbench cards (with Workbench also embedded inside the main AStack panel), full-page interactive Control Tower, split-pane TLA+ viewer, and `.astack-proof` snapshot viewer, plus standalone HTML and `.astack-proof` exports |
| **Timeline** | Optional [AStack Timeline](./sidecars/astack_timeline/sidecar.json) side panel showing workflow stages and click-to-copy commands |

### MCP tools

| Tool | Purpose |
|---|---|
| `compile_pr_dossier` | Build the PR Dossier with risk tier, review findings, and an interactive card |
| `audit_architecture` | Check `.agents/boundaries.json` import rules, banned patterns, shallow modules, SVG topology, and stale workarounds |
| `doctor_workspace` | Read-only health check of Node, verification skills, hooks, policies, and worktrees |
| `get_trust_status` | Report `HEAD` freshness, receipts, the pipeline rail, and per-category trust levels |
| `declare_intent` | Record a pre-write Intent Card with scope, assumptions, edge cases, and a rollback plan |
| `record_proof_manifest` | Validate and save a proof manifest bound to `HEAD` |
| `record_review_report` | Validate and save verifier, critique, or security reports |
| `open_astack_control_tower` | Open the interactive multi-repo Earned Trust Control Tower dashboard |
| `open_astack_workbench` | Open or update the AStack Workbench (`Rail`, `Commands`, `PR Findings`, `Topology`, `Doctor & Trust`) |
| `open_tla_viewer` | Open a `.tla` formal specification in the split-pane outline and editor viewer |
| `open_proof_viewer` | Verify SHA-256 integrity and open a portable `.astack-proof` snapshot |

`astack_trust` exposes `19` tools total: `9` always-visible core tools plus `10` UI-gated tools behind a fail-closed `io.modelcontextprotocol/ui` check (`2` file-viewer entrypoints shown above and `8` app-only UI helpers). See [MCP Apps, Proof Exports, and Cloud Kit](./docs/mcp-apps-and-cloud.md).

### Skills by area

<details>
<summary><strong>Start and route</strong></summary>

[`/astack-mode`](./skills/astack-mode/SKILL.md) · [`/astack-help`](./skills/astack-help/SKILL.md) · [`/setup-astack`](./skills/setup-astack/SKILL.md) · [`/auto-mode`](./skills/auto-mode/SKILL.md) · [`/triage`](./skills/triage/SKILL.md) · [`/in-your-own-words`](./skills/in-your-own-words/SKILL.md) · [`/sharpen`](./skills/sharpen/SKILL.md) · [`/bro`](./skills/bro/SKILL.md)

</details>

<details>
<summary><strong>Understand</strong></summary>

[`/how`](./skills/how/SKILL.md) · [`/why`](./skills/why/SKILL.md) · [`/investigate`](./skills/investigate/SKILL.md) · [`/teach`](./skills/teach/SKILL.md) · [`/recall`](./skills/recall/SKILL.md) · [`/ketchup`](./skills/ketchup/SKILL.md) · [`/ketchup-video`](./skills/ketchup-video/SKILL.md)

</details>

<details>
<summary><strong>Design and plan</strong></summary>

[`/architect`](./skills/architect/SKILL.md) · [`/arena`](./skills/arena/SKILL.md) · [`/slice-plan`](./skills/slice-plan/SKILL.md) · [`/figure-it-out`](./skills/figure-it-out/SKILL.md) · [`/fanout`](./skills/fanout/SKILL.md)

</details>

<details>
<summary><strong>Build</strong></summary>

[`/tdd`](./skills/tdd/SKILL.md) · [`/typescript-best-practices`](./skills/typescript-best-practices/SKILL.md) · [`/make-bot-ui`](./skills/make-bot-ui/SKILL.md) · [`/automate-me`](./skills/automate-me/SKILL.md)

</details>

<details>
<summary><strong>Clean</strong></summary>

[`/deslop`](./skills/deslop/SKILL.md) · [`/no-comments`](./skills/no-comments/SKILL.md) · [`/unslop`](./skills/unslop/SKILL.md) · [`/technical-writing`](./skills/technical-writing/SKILL.md)

</details>

<details>
<summary><strong>Prove</strong></summary>

[`/control-ui`](./skills/control-ui/SKILL.md) · [`/control-cli`](./skills/control-cli/SKILL.md) · [`/design-audit`](./skills/design-audit/SKILL.md) · [`/benchmark-checklist`](./skills/benchmark-checklist/SKILL.md) · [`/statechart`](./skills/statechart/SKILL.md) · [`/create-verification-skill`](./skills/create-verification-skill/SKILL.md) · [`/maintain-verification-skill`](./skills/maintain-verification-skill/SKILL.md) · [`/create-formal-verification-skill`](./skills/create-formal-verification-skill/SKILL.md) · [`/maintain-formal-verification-skill`](./skills/maintain-formal-verification-skill/SKILL.md)

</details>

<details>
<summary><strong>Review and ship</strong></summary>

[`/pre-pr`](./skills/pre-pr/SKILL.md) · [`/review-pr`](./skills/review-pr/SKILL.md) · [`/interrogate`](./skills/interrogate/SKILL.md) · [`/blast-radius`](./skills/blast-radius/SKILL.md) · [`/security-audit`](./skills/security-audit/SKILL.md) · [`/audit-architecture`](./skills/audit-architecture/SKILL.md) · [`/show-me-your-work`](./skills/show-me-your-work/SKILL.md) · [`/correct`](./skills/correct/SKILL.md) · [`/reflect`](./skills/reflect/SKILL.md)

</details>

<details>
<summary><strong>Engineering principles</strong></summary>

`24` named principles (such as *Prove It Works*, *Fix Root Causes*, and *Laziness Protocol*) ground every decision. Read them in [The AStack Guide, chapter 8](./docs/guide/08-principles.md).

</details>

### Works with Antigravity's native tools

AStack never shadows Antigravity's built-in commands. It routes work to `/plan`, `/grill-me`, `/goal`, `/swarm`, `/run-workflow`, `/boost`, `/teamwork`, `/browser`, and `/schedule` when they fit, and adds verification rigor on top.

---

## Safety and governance

### Lifecycle hooks

[`hooks.json`](./hooks.json) enables `3` passive observe-only hooks plus a verification reminder by default. Blocking gates stay off until you opt in.

| Hook | Default | Purpose |
|---|---|---|
| `astack-receipt-ledger` | On | Records per-conversation execution receipts bound to `HEAD` |
| `astack-session-context` | On | Loads base-branch `REVIEW.md` and `GLOSSARY.md` at session start |
| `astack-pr-intent` | On | Adds the PR proof workflow when a prompt is about pull requests |
| `astack-verify-reminder` | On | Prompts re-verification when files changed after the last check |
| `astack-irreversible-guard` | Opt-in | Asks before destructive or irreversible shell commands |
| `astack-secret-guard` | Opt-in | Blocks secrets from being written to files or commands |
| `astack-evidence-gate` | Opt-in | Requires fresh `HEAD` evidence before a push or a PR create or edit |
| `astack-boundary-guard` | Opt-in | Enforces `.agents/boundaries.json` on file writes |
| `astack-round-limiter` | Opt-in | Halts autonomous edit retries after 3 failed review rounds |
| `astack-trust-gate` | Opt-in | Gates actions by earned trust level and protects the trust store |

Workflow hooks stay silent outside git repositories and write nothing to disk there.

**Enabling opt-in hooks by Antigravity surface:**

- **Antigravity App:** The **Plugins** sidebar toggles whole plugins rather than individual hooks. Edit `~/.gemini/config/plugins/astack/hooks.json` (`%USERPROFILE%\.gemini\config\plugins\astack\hooks.json` on Windows), set `"enabled": true` on the hooks you want (such as `"astack-trust-gate"`), and start a new chat or reload.
- **Antigravity IDE:** Open **… > Customizations > Hooks** in the agent side panel (or edit `hooks.json`).
- **Antigravity CLI:** Edit `hooks.json` and run /hooks in the TUI to inspect loaded hooks.

### Earned trust levels

| Level | Name | Meaning |
|---|---|---|
| `L0` | Observe | The agent proposes. You do everything else |
| `L1` | Assist | The agent edits locally. You review every change |
| `L2` | Ship with review | The agent prepares PRs. You approve the merge |
| `L3` | Auto-merge sampled | Low-risk changes can merge on their own, with sampled audits |

Levels are computed by deterministic code from graded outcomes, never by the agent. You set the ceiling per category, and governance changes (hooks, policies, `REVIEW.md`) stay capped at `L2`.

### Activating Auto Mode

1. **Enroll the repository once:** Run `/setup-astack`, scaffold repository trust policies, and commit `.agents/risk-policy.json` onto your base branch (`main` / `origin/main`).
2. **Enable `astack-trust-gate`:** Set `"astack-trust-gate"` to `"enabled": true` in your plugin `hooks.json` (plus any other opt-in blocking gates you want for unattended runs).
3. **Turn Auto Mode on for a chat:** Auto Mode is per conversation. Open the **AStack Timeline** side panel (under **Extensions** in Antigravity App) and click **Auto** in the header, or run `node scripts/trust/cli.mjs auto on --conversation <id>`, then invoke [`/auto-mode`](./skills/auto-mode/SKILL.md).
4. **Build trust past `L0` Observe:** Grade completed changes in **AStack Control Tower** (`open_astack_control_tower`). Keep **Manual promotion** to approve each level-up yourself, or switch to **Automatic promotion** to advance automatically up to your per-area ceilings.

---

## Compatibility

| Surface | Skills, agents, hooks, MCP tools | MCP Apps (interactive cards) | Timeline side panel |
|---|---|---|---|
| Antigravity App | Yes | Yes | Yes (enable under **Extensions**) |
| Antigravity CLI | Yes | Plain-text tool output | No |
| Antigravity IDE | Yes | Plain-text tool output | No |

AStack pairs well with `chrome-devtools-plugin`, `playwright`, and `github-mcp-server`. For Remote Agents and cloud environments, build an uploadable Cloud Skill Pack with `node --run build:cloud-skill` and share standalone `--format html` or `.astack-proof` artifacts. See [MCP Apps, Proof Exports, and Cloud Kit](./docs/mcp-apps-and-cloud.md).

## Security and privacy

- Runs locally. No hosted servers, no telemetry, no stored credentials.
- Zero runtime npm dependencies. The MCP server and hooks use only Node.js built-ins.
- Trust data lives in Antigravity's per-plugin data directory, protected by a SHA-256 hash chain that makes tampering detectable.
- To report a vulnerability, follow [SECURITY.md](./SECURITY.md).

---

## Documentation

| Document | Covers |
|---|---|
| [User Guide](./docs/user-guide.md) | Quick start, plan-first approval, and daily habits |
| [The AStack Guide](./docs/guide/README.md) | A 10-chapter course from setup to overnight runs |
| [Hands-on Tutorials](./docs/tutorials/README.md) | End-to-end walkthroughs from tickets to PR reviews |
| [Agent Command Timeline](./docs/agent-timeline.md) | Every skill, playbook, hook, and native command in order |
| [MCP Apps, Proof Exports, and Cloud Kit](./docs/mcp-apps-and-cloud.md) | Reference for all 9 MCP App views, 19 MCP tools, standalone HTML and `.astack-proof` exports, and cloud kit commands |
| [ADR 0001: One Renderer, Many Hosts](./docs/adr/0001-one-renderer-many-hosts.md) | Architectural decision behind the shared payload, SDK-free views, and host-shell split |
| [Architecture and Swarm](./docs/architecture-and-swarm.md) | Enforcement layers, Orchestrator routing, MCP server, hooks, and swarms |
| [Automation Templates](./docs/automations/beacon/README.md) | Opt-in background loops, including [PR triage](./docs/automations/pr-triage/README.md) and [weekly `/correct`](./docs/automations/weekly-correct/README.md) |

## FAQ

<details>
<summary><strong>Which model should I use?</strong></summary>

Any. AStack inherits the model you pick in Antigravity, including Orchestrator, so subagents follow your choice automatically. It never pins model versions.

</details>

<details>
<summary><strong>Will it slow down small tasks?</strong></summary>

No. Trivial edits skip the plan gate. Use plain prompts for one-line changes and `/astack-mode` when correctness matters.

</details>

<details>
<summary><strong>Does it push code or open PRs on its own?</strong></summary>

Not by default. After you approve a plan, AStack stops at verified local commits. It pushes or opens a PR only when you ask, or when you choose an autopilot playbook.

</details>

<details>
<summary><strong>Can I adapt it to my team?</strong></summary>

Yes. Add repository rules in `REVIEW.md`, import boundaries in `.agents/boundaries.json`, and risk tiers in `.agents/risk-policy.json`. See [Make it yours](./docs/guide/09-make-it-yours.md).

</details>

---

## Contributing

fork it. improve it. make it yours. PRs are welcome!

 Read [CONTRIBUTING.md](./CONTRIBUTING.md) and the [Code of Conduct](./CODE_OF_CONDUCT.md), or [open an issue](https://github.com/jmxt3/astack/issues/new/choose).

## Credits

AStack adapts ideas from Lauren Tan's [`pstack`](https://github.com/cursor/plugins/tree/main/pstack), Garry Tan's [`gstack`](https://github.com/garrytan/gstack), and Cloudflare's [`security-audit-skill`](https://github.com/cloudflare/security-audit-skill). See [CREDITS.md](./CREDITS.md) for full attribution.

## License

[MIT](./LICENSE) © [João Machete](https://github.com/jmxt3)
