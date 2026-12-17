# MCP Apps, portable proof exports, and cloud kit reference

This reference documents the `astack_trust` MCP server, the unified MCP App view architecture, static HTML and `.astack-proof` exports, the Cloud Repo Kit, and canonical outcome ledger verification.

## Overview and architecture

AStack renders interactive UI across Antigravity surfaces from a three-layer architecture recorded in [ADR 0001](./adr/0001-one-renderer-many-hosts.md).

1. **Shared payload layer.** [`scripts/trust/internal/payloads.mjs`](../scripts/trust/internal/payloads.mjs) (re-exported via [`scripts/trust/index.mjs`](../scripts/trust/index.mjs)) exports `buildDossierPayload`, `buildAuditPayload`, `createProofBundle`, and `verifyProofBundleDigest`. MCP handlers, static HTML exports, and `.astack-proof` snapshots share one payload shape.
2. **SDK-free renderer layer.** [`scripts/mcp/src/dom.js`](../scripts/mcp/src/dom.js), [`scripts/mcp/src/theme-css.js`](../scripts/mcp/src/theme-css.js), and [`scripts/mcp/src/views/`](../scripts/mcp/src/views/) contain pure DOM views with zero imports from `@modelcontextprotocol/ext-apps` or `node_modules/`. Esbuild metafile verification in [`scripts/mcp/build-ui.mjs`](../scripts/mcp/build-ui.mjs) fails if any static template or view module pulls in `node_modules` code.
3. **Thin host shells.** [`scripts/mcp/src/shell-mcp.js`](../scripts/mcp/src/shell-mcp.js) owns `@modelcontextprotocol/ext-apps` transport, theme synchronization, capability detection, and view routing inside [`scripts/mcp/ui/astack-app.html`](../scripts/mcp/ui/astack-app.html). When `resources/read` serves a view, the server injects `<meta name="astack-view" content="<view-id>">` at serve time. [`scripts/mcp/src/shell-static.js`](../scripts/mcp/src/shell-static.js) boots the same view modules inside standalone static HTML templates from serialized `<script type="application/json" id="astack-data">` blocks with `<noscript>` Markdown fallbacks.

## MCP server and capability gate

[`scripts/mcp/server.mjs`](../scripts/mcp/server.mjs) and [`scripts/mcp/tools.mjs`](../scripts/mcp/tools.mjs) run the local `astack_trust` stdio server with zero runtime dependencies. Because MCP clients without `io.modelcontextprotocol/ui` support can ignore `_meta.ui.visibility`, [`scripts/mcp/server.mjs`](../scripts/mcp/server.mjs) enforces a fail-closed UI capability gate (`isUiOnlyTool` and `listToolsForContext`):

- `context.uiSupported` defaults to `false`, including before `initialize`.
- `tools/list` filters out app-only tools when `context.uiSupported` is `false`.
- `tools/call` rejects any app-only tool with `isError: true` when `context.uiSupported` is `false`.

## MCP tools reference

`astack_trust` exposes `19` tools total. Non-UI clients see `9` always-visible core tools, while UI-capable hosts (`io.modelcontextprotocol/ui`) also receive `2` file-viewer entrypoints (`open_tla_viewer`, `open_proof_viewer`, making `11` model-visible tools) and `8` app-only helper tools over the UI bridge (`10` UI-gated tools total).

| Tool | Visibility | UI resource | Purpose |
|---|---|---|---|
| `compile_pr_dossier` | `model`, `app` | `ui://astack/pr-dossier.html` | Compile a Blast-Radius Risk Tier evidence snapshot, Guided Reading clusters, recent verification checks, and optional PR verifier findings for a git repository. |
| `audit_architecture` | `model`, `app` | `ui://astack/arch-audit.html` | Scan the repository against `.agents/boundaries.json` import rules, banned patterns, Ousterhout shallow module thresholds, and workaround comments. |
| `doctor_workspace` | `model`, `app` | `ui://astack/doctor.html` | Run read-only AStack environment and repository health diagnostics (Node version, verification skill freshness, `hooks.json` split defaults, policies, model routing, and git worktrees). |
| `get_trust_status` | `model`, `app` | `ui://astack/trust.html` | Read merged execution receipts, `HEAD` SHA, verification freshness, risk policy gates, and the deterministic 6-stage AStack pipeline rail. |
| `declare_intent` | `model`, `app` | `ui://astack/intent.html` | Record a structured pre-write Intent Card (goal, affected globs, assumptions, edge cases, rollback plan, and predicted risk) in the active trust directory before modifying code. |
| `record_proof_manifest` | `model` | None | Validate and atomically write `proof-manifest.json` into the active session trust directory. |
| `record_review_report` | `model` | None | Validate and atomically persist `findings.json`, `critique.json`, or `security-findings.json` inside `astack-trust/` without emitting raw JSON chat artifact cards. |
| `open_tla_viewer` | `model` | `ui://astack/tla-viewer.html` | Open a `.tla` formal specification in AStack's interactive TLA+ outline and editor view. |
| `open_proof_viewer` | `model` | `ui://astack/proof-viewer.html` | Verify SHA-256 integrity and open a portable `.astack-proof` snapshot in AStack's dossier viewer. |
| `open_astack_control_tower` | `model`, `app` | `ui://astack/control-tower.html` | Open the full-page interactive AStack Control Tower across enrolled repositories. |
| `open_astack_workbench` | `model`, `app` | `ui://astack/workbench.html` | Open or update the AStack Workbench (Rail, Commands, PR Findings, Topology, Doctor & Trust) inline in chat (also embedded inside the main `AStack` sidecar panel so Overview -> Plugins shows only `AStack`). |
| `get_dossier_detail` | `app` | None | Return full dossier clusters and verifier findings for inline card expansion. |
| `scaffold_repo_policies` | `app` | None | Idempotently scaffold `.agents/risk-policy.json`, `boundaries.json`, `REVIEW.md`, and `GLOSSARY.md`. |
| `get_control_tower_state` | `app` | None | Return a read-only snapshot of enrolled repositories, trust matrices, and hash-chain health. |
| `get_workbench_state` | `app` | None | Return cached dossier, architecture topology, intent, doctor, and trust status for the active workspace. |
| `save_tla_draft` | `app` | None | Store debounced `.tla` edits keyed by filename and SHA-256 digest of the loaded source. |
| `load_tla_draft` | `app` | None | Retrieve a cached `.tla` draft matching a filename and loaded source SHA-256 digest. |
| `apply_trust_settings` | `app` | None | Update human trust settings (`promotionMode`, `setCeiling`, `promoteCategory`, `undoAutoPromo`, `beastOn`) with `settings-audit.jsonl` logging. |
| `record_trust_outcome` | `app` | None | Append a verified outcome into `ledger.jsonl` and synchronize Earned Trust settings with `source: "control_tower"`. |

## MCP App views reference

[`scripts/mcp/views.mjs`](../scripts/mcp/views.mjs) registers `9` `ui://astack/*.html` resources rendered by [`scripts/mcp/src/views/`](../scripts/mcp/src/views/).

| View ID | Resource URI | Host placement | Capabilities |
|---|---|---|---|
| `pr-dossier` | `ui://astack/pr-dossier.html` | Inline chat card | Answers three questions in plain words: why it matters, how we know, and what next. Problems, files, checks, the undo command, and the full report open on demand. See [How the PR Dossier card words a review](#how-the-pr-dossier-card-words-a-review). |
| `arch-audit` | `ui://astack/arch-audit.html` | Inline chat card | Renders boundary violations, banned patterns, shallow modules, gardening targets, and the single-pass SVG architecture topology from [`topology.js`](../scripts/mcp/src/views/topology.js). |
| `doctor` | `ui://astack/doctor.html` | Inline chat card | Displays read-only workspace health diagnostics and policy scaffolding controls. |
| `trust` | `ui://astack/trust.html` | Inline chat card | Shows the per-category Earned Trust matrix, receipt freshness, and Auto Mode status. |
| `intent` | `ui://astack/intent.html` | Inline chat card | Displays the active pre-write Intent Card with declared globs, assumptions, edge cases, and rollback plan. |
| `workbench` | `ui://astack/workbench.html` | Inline chat card and embedded inside `AStack` sidecar | Combines the 6-stage pipeline rail, direct commands, PR findings, architecture topology, doctor checks, and trust status. `astack_timeline` remains the sole Overview -> Plugins panel and embeds Workbench internally via Shadow DOM. |
| `control-tower` | `ui://astack/control-tower.html` | Full-page (`global`) | Interactive multi-repo Earned Trust matrix across enrolled repositories and git worktrees (`commonDir` plus capped `recentRoots`), with `ledger.jsonl` and `settings-audit.jsonl` hash-chain verification and human trust writes (`apply_trust_settings`, `record_trust_outcome`) enforced via Gate H1 `app`-only capability checks and opt-in `astack-trust-gate` defense in depth. |
| `tla-viewer` | `ui://astack/tla-viewer.html` | File viewer (`file`) | Split-pane `.tla` formal specification outline and editor with debounced `save_tla_draft` and `load_tla_draft` persistence keyed by filename and source SHA-256 digest. |
| `proof-viewer` | `ui://astack/proof-viewer.html` | File viewer (`file`) | Verifies SHA-256 integrity of a `.astack-proof` snapshot with Web Crypto before rendering the dossier. |

## How the PR Dossier card words a review

The card never writes its own opinion. It shows what the Stage 5 reviewers wrote, and it keeps each verdict separate.

| Card text | Source |
|---|---|
| **Why** | `plainSummary` from a reviewer who says no, otherwise from a reviewer who answered |
| **Problem and fix** | `plain.problem` and `plain.fix` on each finding or smell |
| **In the code** | Each reviewer's own `claim` with its `evidence`, or the smell `detail`, with a link to the line |

- **Duplicates.** The card lists a problem once when different reviewers name the same `symbol` in the same file. When one reviewer uses a `symbol` twice, those findings stay separate. Joining never changes a verdict or a blocking flag, and a note never words a blocking problem.
- **Failed checks.** Every failed automatic check is on the list, even when reviewers also found problems. The card leaves out only the parts that a blocking finding already covers: a `REVIEW.md` violation that starts with the finding's `ruleRef`, or a weakened test file with a `test_weakening` finding.
- **Escalations.** `ESCALATE_HUMAN` always reads "Needs your call", even when the report also lists blockers.
- **Approval.** After the last review round, or when a reviewer escalates, the fix button reads "Approve and fix", because the prompt it copies also approves one more round.
- **Fix prompt.** It names only blocking entries and their locations. For each report it gives the file's path, the commit that reviewer checked, and a SHA-256 prefix, and it tells the agent to stop and ask again if a file changed. A failed check with no report carries its recorded result instead. An exported `.astack-proof` file never includes the report folders, though a verifier receipt can still show a report's file name. An approval names the round it follows and covers only the listed problems, failed checks included.
- **No answer yet.** When `pr-verifier` has not run, the card says "Not checked yet" and offers no **Approve** button.
- **Older reports.** These fields are optional, and a malformed one counts as missing, so bad wording never invalidates a report. Without them, the card shows the technical `claim` and joins findings only when their wording and lines are close.

Run `node scripts/mcp/dev-host.mjs` and pick a **Scenario** to see each state.

## Static HTML and portable `.astack-proof` exports

Both the PR Dossier CLI and the Architecture Audit CLI export standalone static artifacts that share the same payloads and view renderers as the MCP App views.

- **Export a standalone PR Dossier HTML report.** This writes [`scripts/mcp/ui/static-pr-dossier.html`](../scripts/mcp/ui/static-pr-dossier.html) (`74.8 KB` template, `0` `node_modules` inputs) with a `<noscript>` Markdown fallback and zero external network URLs:

```bash
node skills/pre-pr/scripts/pr-dossier.mjs --format html --out pr-dossier.html
```

- **Export a portable `.astack-proof` bundle.** `sanitizePortableData` strips local file paths and attached raw URIs, and `createProofBundle` attaches a canonical SHA-256 digest verified by `verifyProofBundleDigest` and `open_proof_viewer`:

```bash
node skills/pre-pr/scripts/pr-dossier.mjs --export-proof branch.astack-proof
```

- **Export a standalone Architecture Audit HTML report.** This writes [`scripts/mcp/ui/static-arch-audit.html`](../scripts/mcp/ui/static-arch-audit.html) (`24.7 KB` template, `0` `node_modules` inputs) while preserving the `--strict` exit code:

```bash
node skills/audit-architecture/scripts/arch-audit.mjs --format html --out arch-audit.html
```

## Cloud repo kit and Remote Agents

AStack includes three utilities for Remote Agents sessions and cloud repositories:

- **Build the uploadable Cloud Skill Pack.** [`scripts/build-cloud-skill.mjs`](../scripts/build-cloud-skill.mjs) packages a compact skill bundle (`<= 2 MiB`) for Remote Agents sessions:

```bash
node --run build:cloud-skill
```

- **Probe Remote Agents runtime capabilities.** [`scripts/cloud/probe-remote.mjs`](../scripts/cloud/probe-remote.mjs) inspects Node version, OS, filesystem paths, hook execution, and static HTML behavior inside Remote Agents containers. Record results in [remote-agents-findings.md](./ideas/remote-agents-findings.md):

```bash
node scripts/cloud/probe-remote.mjs
```

- **Inspect `.agents/environment.json` readiness.** [`skills/setup-astack/scripts/setup-banner.mjs`](../skills/setup-astack/scripts/setup-banner.mjs) (`--doctor`) emits an `info`-level `cloud-env` diagnostic when `.agents/environment.json` is absent.

## Canonical outcome ledger verification

[`scripts/trust/internal/outcomes.mjs`](../scripts/trust/internal/outcomes.mjs) enforces canonical outcome scoring and settings audit integrity:

- `verifyLedgerChain` rejects ledger lines whose numeric `y` diverges from `OUTCOME_SCORES[outcome]`.
- `verifySettingsAuditChain` and `readSettingsAudit` verify hash-chained entries in `settings-audit.jsonl`.
- `listEnrolledRepos`, `readRepoMeta`, and `writeRepoMetaAtomic` track enrolled worktrees via `commonDir` and a capped list of 5 `recentRoots`.

## Local UI development and verification commands

All UI build, dev-host, and test commands are defined in [`package.json`](../package.json).

| Script | Underlying command | Purpose |
|---|---|---|
| `build:mcp-ui` | `node scripts/mcp/build-ui.mjs` | Build [`scripts/mcp/ui/astack-app.html`](../scripts/mcp/ui/astack-app.html) and both static HTML templates. |
| `check:mcp-ui` | `node scripts/mcp/build-ui.mjs --check` | Verify committed UI bundles match sources, zero `node_modules` metafile checks, and size budgets. |
| `dev:mcp-ui` | `node scripts/mcp/dev-host.mjs` | Serve all `9` views and both static templates locally using sanitized fixtures in [`scripts/test/fixtures/views/`](../scripts/test/fixtures/views/). |
| `build:cloud-skill` | `node scripts/build-cloud-skill.mjs` | Build the portable Cloud Skill Pack (`<= 2 MiB`). |
| `test:mcp` | `node --test scripts/test/mcp-server.test.mjs` | Test stdio MCP initialization, golden tool/resource catalog fixtures, UI capability gating, caching, `.astack-proof` verification, and TLA+ draft persistence. |
| `test:trust` | `node --test ...` | Test risk classification, mitigations, Intent Cards, canonical `verifyLedgerChain`, Earned Trust, `prove-test`, `pr-dossier`, and single-pass `arch-audit` topology. |
| `test:cli` | `node --test scripts/test/cli-statusline.test.mjs` | Test CLI status line and terminal title formatting. |
| `test` | Full `package.json` suite | Run `validate`, `check:mcp-ui`, and all test suites in sequence. |
