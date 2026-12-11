# AStack Architecture & Antigravity Mode Integration

**Author & Maintainer:** **João Machete** ([`@jmxt3`](https://github.com/jmxt3))

AStack provides a verification-first engineering environment (Control Glass verification skills, materialized feature maps, engineering playbooks, and anti-slop discipline) built natively for **Google Antigravity**, pairing it with **Orchestrator** (dynamic bidirectional model routing), `Subagents`, all 18 native Antigravity slash commands ([`native-commands.md`](../skills/astack-mode/references/native-commands.md), including `/plan`, `/grill-me`, `/learn`, `/boost`, `/swarm`, `/teamwork`, `/run-workflow`, `/goal`, `/schedule`, `/automation`, `/browser`, `/mcp-app-development`, `/compact`), and opt-in lifecycle hooks.

## Core Thesis: Trust Through the Environment

High-throughput agentic engineering does not come from reviewing thousands of unverified diffs by hand. It comes from encoding verification and engineering constraints into the environment so agents can prove correctness themselves before asking for attention.

### The 5-Layer Enforcement Hierarchy

When agents repeat a mistake, push the fix as high up this hierarchy as possible:

| Layer | Strength | Mechanism in AStack / Antigravity |
|---|---|---|
| 1. Codebase & Architecture | Strongest | Data structures, module boundaries, single paved path (`principle-type-system-discipline`, `principle-model-the-domain`, `/correct`). Make the bad thing unrepresentable. |
| 2. Static Analysis & Tests | Strong | TypeScript strictness, linters, CI checks whose error names the fix, TLA+ models (`/statechart`, `/create-formal-verification-skill`), `/tdd`. |
| 3. Rules & Lifecycle Hooks | Medium | Always-on/triggered rules ([`rules/astack-orchestration.md`](../rules/astack-orchestration.md)) and opt-in [`hooks.json`](../hooks.json) (`PreToolUse` destructive command gate, `Stop` verify reminder). |
| 4. Skills & Playbooks | Situational | `/astack-mode` router, 26 playbooks, 24 named principles, `/how`, `/why`, `/architect`, `/arena`, `/interrogate`, `/deslop`, `/no-comments`. |
| 5. Human Review | Weakest | Reserved for design taste, product tradeoffs, and high-risk irreversible actions, assisted by `/teach`, `/ketchup`, and `/show-me-your-work`. |

## Control Glass & Verification Infrastructure

AStack bundles ready-to-use verification skills plus repo-specific generators:

- **Live UI Verification ([`control-ui`](../skills/control-ui/SKILL.md))**: Drives web, Electron, and browser apps through Antigravity's `browser` subagent and `chrome-devtools-mcp`, starts dev servers cleanly (`IsDaemon: true`), verifies console/network/DOM state, collects traces/screenshots, and tears down processes via `manage_task`.
- **CLI / TUI / Daemon Verification ([`control-cli`](../skills/control-cli/SKILL.md))**: Exercises commands against isolated temp directories and fixtures, checks exit codes and stdout/stderr contracts, and cleans up background processes.
- **Materialized Memory (`verify-<app>` + `features/`)**: [`/create-verification-skill`](../skills/create-verification-skill/SKILL.md) interviews the repository and generates `.agents/skills/verify-<app>/` with a `features/` sitemap so any future agent can map vague bug reports to exact user flows and proof checks. [`/maintain-verification-skill`](../skills/maintain-verification-skill/SKILL.md) keeps it accurate as the app evolves.
- **Post-Cleanup Hygiene ([`deslop`](../skills/deslop/SKILL.md) + [`no-comments`](../skills/no-comments/SKILL.md))**: Inlines single-caller indirection, removes narrating comments and unsupported defensive guards, runs adversarial comment review via `comment-sicko`, and re-verifies afterward.
- **Formal & Statechart Verification ([`statechart`](../skills/statechart/SKILL.md))**: Cross-platform Node 22+ TypeScript runner (`statechart.mjs`) converting TLA+ / TLC checks into Mermaid statecharts and bug-path traces.

## Dynamic Bidirectional Model Routing (Orchestrator)

Traditional static model routers guess task difficulty from the first prompt and lock the entire session onto one model. Antigravity's **Orchestrator** performs dynamic bidirectional model routing within a single session or trajectory between a frontier reasoning planner and the fast execution model [Gemini 4 Hydrogen](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/) ([Gemini 4 Hydrogen in Google Antigravity](https://antigravity.google/blog/gemini-4-hydrogen-in-google-antigravity/)):

- **Orchestrator (Carbon)** (**Google AI Ultra**): Pairs [Gemini 4 Carbon](https://antigravity.google/blog/gemini-4-carbon-in-google-antigravity) as the deep long-horizon planner with Gemini 4 Hydrogen for high-speed execution.
- **Orchestrator (Argon)** (**Google AI Pro** and **Google AI Ultra**): Pairs Gemini 4 Argon as the frontier planner with Gemini 4 Hydrogen for high-speed execution.

```mermaid
flowchart LR
    Plan["`**Read-only plan (Carbon / Argon)**
Explore dependencies via /how, /why, /architect
Write explicit plan and Re-plan if triggers`"] -->|"Hand off to executor"| Exec["`**Execute and check (Hydrogen)**
Write edits, update packages, run tests
Clean diff (/deslop, /no-comments) and run verify-{app}, /control-ui, /control-cli, /interrogate`"]
    Exec --> Gate{"Runtime check?"}
    Gate -->|"Verified"| Done["`Report empirical evidence`"]
    Gate -->|"Friction or broken premise"| Recover["`**Hand back to planner**
Apply principle-attack-the-premise
Inspect live state and repair plan`"]
    Recover -->|"Resume execution"| Exec
```

| Orchestrator phase | What Antigravity does | How AStack strengthens the hand-off |
|---|---|---|
| **Read-only frontier planning (Carbon / Argon)** | Explores dependencies, resolves ambiguities, and writes an explicit plan with re-planning triggers | [`/how`](../skills/how/SKILL.md), [`/why`](../skills/why/SKILL.md), `/grill-me`, [`/architect`](../skills/architect/SKILL.md), and `principle-model-the-domain` settle boundaries and data shapes upfront so the executor never guesses architecture mid-edit. |
| **High-speed execution (Hydrogen)** | Writes code edits, updates packages, and runs builds and tests | Playbook checklists, [`/tdd`](../skills/tdd/SKILL.md), [`/deslop`](../skills/deslop/SKILL.md), [`/no-comments`](../skills/no-comments/SKILL.md), [`/interrogate`](../skills/interrogate/SKILL.md), [`/control-ui`](../skills/control-ui/SKILL.md), [`/control-cli`](../skills/control-cli/SKILL.md), and `verify-<app>` turn "done" into a deterministic runtime check. |
| **Bidirectional friction recovery (Hydrogen back to planner)** | Hands control back to Carbon or Argon when execution hits roadblocks | Objective Control Glass failures and [`principle-attack-the-premise`](../skills/principle-attack-the-premise/SKILL.md) halt blind retry loops after repeated gate failures so the planner inspects live state and repairs the plan. |

AStack preserves bidirectional routing by omitting hardcoded model overrides (`Model: "inherit"` by default on `invoke_subagent` and unset `model` on `swarm{action: "add"}`). AStack reserves evergreen `flash` aliases for high-volume read-only sweeps and uses `swarm{action: "models"}` to discover distinct live model families only when [`/arena`](../skills/arena/SKILL.md) runs cross-family bakeoffs.

## Antigravity Orchestration & Autonomy Decision Matrix

`/astack-mode` routes each task along three axes: native command intent ([`native-commands.md`](../skills/astack-mode/references/native-commands.md)), engineering playbook plus principle rigor, and execution mode. Short follow-ups stay sticky on the active playbook until `"new task"` resets classification or an explicit slash command takes over.

```mermaid
flowchart TD
    Req["User Request + /astack-mode"] --> PlanGate{"Plan intent?"}
    PlanGate -->|Yes| Plan["/plan contract -> implementation_plan.md + approval gate"]
    PlanGate -->|No| Shape{"Task shape?"}
    Shape -->|Focused side task or 2-5 slices| Sub["Focused Subagents<br/>invoke_subagent or /fanout"]
    Shape -->|Many items or staged Python phases| Flow["/run-workflow<br/>parallel() and pipeline()"]
    Shape -->|Hard, coupled bug / perf / race| Boost["/boost<br/>Iterative challenge and verify"]
    Shape -->|Broad, cleanly divisible across files or PRs| Swarm["/swarm<br/>Board + isolated workers + @verifier"]
    Shape -->|Multi-milestone, multi-hour or multi-day| Team["/teamwork<br/>Scoping interview + milestone gates"]
    Shape -->|Overnight loop or persistent cron| Auto["/goal, /schedule, or /automation<br/>Decision log + audit trail"]
```

| Antigravity Mode | Engagement | Use When | AStack Pairing | Workspace & Isolation |
|---|---|---|---|---|
| **Subagents & `/fanout`** | `run` (`invoke_subagent`) | Self-contained research, browser check (`/browser`), comment pass (`comment-sicko`), or 2-5 slices/races | `/how`, `/why`, `/fanout`, `/arena`, `/interrogate`, `/reflect`, `/recall` | `Workspace: "inherit"` for readers; `"share"` or `"branch"` for writers |
| **`/run-workflow`** | `run` (`run_workflow` + `run-workflow`) | Same check or refactor across many files, or staged multi-phase Python pipelines (Pro & Ultra) | `/fanout`, [`swarm-coordination.md`](../skills/astack-mode/references/swarm-coordination.md) | Managed per-item workflow workers |
| **`/boost`** | `recommend` | Problem is **hard rather than broad**: coupled debugging, race conditions, algorithmic optimization (Paid plans) | `bug-fix`, `perf-issue`, `hillclimb`, `runtime-forensics`, `/tdd`, `/benchmark-checklist`, `/statechart` | Single focused thread with multi-round challenge/fix/verify |
| **`/swarm`** | `run` (`swarm` + `swarm` skill) | Work is **broad and divides cleanly** across modules, test suites, or PRs needing board coordination (Pro & Ultra) | `autopilot-full`, `autopilot-stack`, [`swarm-coordination.md`](../skills/astack-mode/references/swarm-coordination.md) | `workspace: "share"` / `"branch"` for writers; `inherit` for `@verifier` and `@monitor` |
| **`/teamwork`** | `recommend` | **Long-horizon, multi-milestone** migrations, rewrites, or simulations spanning hours or days (Paid plans) | `orchestrate`, `multi-phase-plan`, `/architect`, `/interrogate`, `/show-me-your-work` | Dedicated project directory + milestone audit gates |
| **`/goal`, `/schedule`, `/automation`** | `recommend` / `run` / `load` | `/goal` for uninterrupted completion; `/schedule` for in-session timers/crons; `/automation` (App only, `CRON_TZ=`) for persistent background triggers | `autonomous-run`, `/figure-it-out`, `/show-me-your-work` (`decisions.tsv`), `/ketchup` | Isolated git worktree (`pause-safely`) or App sidecar (`sidecar.json`) |

### Customization Precedence, Namespacing & Why `/fanout` Replaces `/swarm`

In Antigravity's customization discovery and precedence order (**Workspace Project** > **Declared Configurations** > **Global `~/.gemini/config/`** > **Built-in Customizations** > **Global Declared Configurations**), installed plugin customizations follow declared-configuration priority and collide cleanly via `<plugin>:<skill>` namespacing (for example `astack:tdd`), while plugin MCP servers are namespaced as `<plugin>_<server>`.

To avoid ever shadowing a native slash command or built-in skill:

- AStack keeps slice fan-out under **`skills/fanout`** (`/fanout`), letting `/fanout` handle lightweight `invoke_subagent` fan-out matrices and escalate cleanly to native `/swarm` when workers need a shared message board or dedicated `@verifier`.
- [`validate-astack.mjs`](../scripts/validate-astack.mjs) and [`catalog.mjs`](../scripts/catalog.mjs) enforce `RESERVED_SKILL_NAMES` against all 18 native slash commands and the 15 built-in reserved names.
- **Context budget (`disable-model-invocation: true` & subagent byte cap)**: Antigravity preloads only `name` and `description` for auto-invocable skills and permanent subagents. AStack sets `disable-model-invocation: true` on `51` manual-only/reference skills (`24` `principle-*` skills plus `27` explicit slash entrypoints listed in [`catalog.json`](../scripts/catalog.json)), keeping `19` auto-invocable workflow skills (`<= 20` / `<= 5,500B`) and `5` permanent subagents (`<= 900B` combined description bytes, strictly below the `1,024B` baseline) lean in the session index.
- **Lean 6-agent roster & flat delegation**: One primary orchestrator ([`astack-engineer`](../agents/astack-engineer.md), `subagent: false`, sole owner of `ask_question`) plus five permanent subagents ([`astack-agent`](../agents/astack-agent.md), [`comment-sicko`](../agents/comment-sicko.md), [`pr-verifier`](../agents/pr-verifier.md), [`design-critic`](../agents/design-critic.md), [`security-auditor`](../agents/security-auditor.md)) paired with built-in `research` and `browser`. Delegation stays flat (`depth <= 1` for `invoke_subagent`, `<= 2` for `/swarm`) using crisp context pointers instead of transcript dumps.

See [`skills/astack-mode/references/swarm-coordination.md`](../skills/astack-mode/references/swarm-coordination.md) for concrete `swarm` (`title`, `add`, `workspace`, `@verifier`, `@monitor`, cleanup) patterns.

## Zero-Dependency Trust Core & Split Lifecycle Hooks

AStack centralizes Antigravity wire normalization, per-actor receipt logging, policy parsing, visual PR dossier compilation, and repository boundary auditing inside one zero-dependency pure-ESM facade ([`scripts/trust/index.mjs`](../scripts/trust/index.mjs)):

- **Deterministic 6-stage pipeline rail**: `/astack-mode` prints `[AUTO]` stages (1 Understand, 3 Build & Guard, 4 Clean, 5 Live Proof & AI Review) and `[HUMAN GATE]` stages (2 Implementation Plan, 6 Visual PR Review via [`/pre-pr`](../skills/pre-pr/SKILL.md)), governed by optional `.agents/risk-policy.json` (`allowTier0AutoMerge: false` by default).
- **Split-default hooks ([`hooks.json`](../hooks.json))**: 3 passive observe-only hooks (`astack-receipt-ledger` on `PostToolUse` writing per-actor `receipts.<conversationId>.jsonl`, `astack-session-context` on `SessionStart` injecting base-branch `REVIEW.md` and `GLOSSARY.md`, and `astack-pr-intent` on `PreInvocation` injecting the PR proof workflow on PR prompts) plus `astack-verify-reminder --dirty-only` (`Stop` auto-re-verify on `dirty_after_verify`) run enabled by default, while the remaining 6 opt-in blocking gates (`astack-irreversible-guard`, `astack-secret-guard`, `astack-evidence-gate`, `astack-boundary-guard`, `astack-round-limiter`, and `astack-trust-gate`) remain `"enabled": false` until opted in.
- **Orthogonal Stage 5 auditors & disposable-worktree `prove-test`**: Read-only fresh-context agents ([`pr-verifier`](../agents/pr-verifier.md), [`design-critic`](../agents/design-critic.md), and conditional [`security-auditor`](../agents/security-auditor.md)) all omit `tools:` safely across App/CLI, keep `inheritCustomizations: false`, and emit distinct structured JSON (`findings.json`, `critique.json`, `security-findings.json`) rendered orthogonally in the PR Dossier without merging verdicts. [`prove-test.mjs`](../skills/pre-pr/scripts/prove-test.mjs) verifies targeted tests fail when non-test hunks are reverted strictly inside a disposable temp git worktree (leaving the main working tree untouched and classifying missing-module/syntax load errors as `INCONCLUSIVE`). Incident-replay evals run via [`scripts/eval/incident-replay.mjs`](../scripts/eval/incident-replay.mjs).
- **Local MCP server and MCP Apps ([`mcp_config.json`](../mcp_config.json))**: zero-dependency local `stdio` server (`astack_trust` at [`scripts/mcp/server.mjs`](../scripts/mcp/server.mjs), tool handlers in [`scripts/mcp/tools.mjs`](../scripts/mcp/tools.mjs), view registry in [`scripts/mcp/views.mjs`](../scripts/mcp/views.mjs)) exposing `19` tools (`9` always-visible core tools plus `10` UI-gated tools comprising `2` file-viewer entrypoints and `8` app-only UI helpers behind `io.modelcontextprotocol/ui`) and `9` `ui://astack/*.html` resources served from one shared bundle ([`scripts/mcp/ui/astack-app.html`](../scripts/mcp/ui/astack-app.html)) with serve-time `<meta name="astack-view">` injection.
- **Shared payloads, static exports, topology SVG, canonical ledger checks, and cloud kit**: [`scripts/trust/internal/payloads.mjs`](../scripts/trust/internal/payloads.mjs) generates unified PR Dossier (`buildDossierPayload`), Architecture Audit (`buildAuditPayload`), and `.astack-proof` (`createProofBundle`, `verifyProofBundleDigest`) payloads shared across MCP Apps, SDK-free views (`dom.js`, `theme-css.js`, `views/*.js`), and standalone `--format html` static exports (`pr-dossier.mjs`, `arch-audit.mjs`), paired with single-pass SVG topology rendering ([`topology.js`](../scripts/mcp/src/views/topology.js)), canonical `OUTCOME_SCORES` enforcement in `verifyLedgerChain`, and the Cloud Repo Kit ([`scripts/build-cloud-skill.mjs`](../scripts/build-cloud-skill.mjs) and [`scripts/cloud/probe-remote.mjs`](../scripts/cloud/probe-remote.mjs)). See [MCP Apps, Proof Exports, and Cloud Kit](./mcp-apps-and-cloud.md) and [ADR 0001](./adr/0001-one-renderer-many-hosts.md).

## Outer Loop Automations (`beacon`, `pr-triage`, `weekly-correct`)

AStack includes [`docs/automations/beacon/`](./automations/beacon/README.md), [`docs/automations/pr-triage/`](./automations/pr-triage/README.md), and [`docs/automations/weekly-correct/`](./automations/weekly-correct/README.md), dormant automation templates adapted to Antigravity `/automation` (`sidecar.json` + `CRON_TZ=` + `agentapi`), **Remote Agents** (`agy --remote-agent`), headless `agy -p` runners, and `/schedule`.

## Native Antigravity Component Map

| Capability | AStack Antigravity Implementation | Notes |
|---|---|---|
| Plugin manifest and lifecycle hooks | [`plugin.json`](../plugin.json) + opt-in [`hooks.json`](../hooks.json) | Verified by [`validate-astack.mjs`](../scripts/validate-astack.mjs) and `agy plugin validate --strict` |
| Mode router, help, and repo setup | [`/astack-mode`](../skills/astack-mode/SKILL.md), [`/astack-help`](../skills/astack-help/SKILL.md), [`/setup-astack`](../skills/setup-astack/SKILL.md) | `SKILL.md` allows `name`, `description`, `disable-model-invocation` (`51` manual-only / `19` auto-invocable), `license`, `compatibility`; body `<= 24,000` bytes; `astack-agent` inherits context and `comment-sicko` sets `inheritCustomizations: false` |
| Slice fan-out vs coordinated board | [`/fanout`](../skills/fanout/SKILL.md) (`invoke_subagent`) + built-in `/swarm` (`swarm`, `post_message`, `read_board`, `swarm_wait`) | Dedicated `/fanout` skill prevents shadowing Antigravity's built-in `/swarm` |
| Model routing and cross-family diversity | `Model: "inherit"` default (UI picker and **Orchestrator** bidirectional routing), `Model: "flash"` for broad `research`/`browser` sweeps, live `swarm{action: "models", all: true}` discovery, optional `astack-models.md` | Cross-family `/arena` and `/interrogate` discover healthy `quota_remaining` live |
| Workspace and global customizations | `.agents/skills/` and `~/.gemini/config/skills/`; `.agents/rules/` and `~/.gemini/config/rules/` | Global skills live under `~/.gemini/config/skills/` |
| Structured multi-choice prompts & `/plan` | `ask_question` (`is_multi_select: true`, unnumbered options, `(Recommended)` first, built-in `"Other (write your answer)"`) + [`plan-contract.md`](../skills/astack-mode/references/plan-contract.md) | Supports both direct `implementation_plan.md` writes and Orchestrator Plan Mode handoffs with inline comments and **Proceed** |
| Conversation transcripts | `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` | Paired with `transcript_full.jsonl` when `truncated_fields` is present |
| MCP Apps, static proof, and cloud kit | [`mcp-apps-and-cloud.md`](./mcp-apps-and-cloud.md), [`scripts/mcp/views.mjs`](../scripts/mcp/views.mjs), [`scripts/build-cloud-skill.mjs`](../scripts/build-cloud-skill.mjs) | `9` unified views from one bundle, standalone `--format html` and SHA-256 `.astack-proof` snapshots, plus an uploadable Remote Agents skill pack |
| Verification harnesses, watch & outer loop | [`/control-ui`](../skills/control-ui/SKILL.md), [`/control-cli`](../skills/control-cli/SKILL.md), [`/deslop`](../skills/deslop/SKILL.md), repo `.agents/skills/verify-<app>/`, [`upstream-watch.mjs`](../scripts/upstream-watch.mjs), [`docs/automations/beacon/`](./automations/beacon/README.md) | Concrete runtime proof before reporting done |
