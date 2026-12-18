# AStack v0.5 Multi-Wave Roadmap

> Status: Wave 1 core code (`v0.5.0`) plus Control Tower trust mutations and Wave 1 cleanups (`v0.5.1`: roadmap `Task 3.4` shipped with `settings-audit.jsonl`, app-only `apply_trust_settings` / `record_trust_outcome`, opt-in `PreToolUse` / `server.mjs` defense-in-depth, sidecar decoupling, UI/dispatch/contrast fixes, and `pr-proof.mjs` bare-path redaction) are complete; optional live `Task 4.1` Remote Agents probing (with `Task 4.4` still blocked on `Task 4.1`) and Wave 2 follow.

## Wave Overview

| Wave | Theme | Key Capabilities | Status |
|---|---|---|---|
| **Wave 1** | Full-Surface Visual OS + Cloud Repo Kit | One payload + SDK-free renderer + multi-shell MCP Apps (`inline`, `aux_pane`, `global`, `file`), embedded Workbench inside the main `AStack` sidecar panel, Workbench direct command dispatch (`Commands` tab), hardened `.astack-proof` snapshot viewer and cross-OS path sanitizer, static `--format html`, Remote probe, uploadable Cloud Skill Pack (`<= 2 MiB`) | **Shipped (`v0.5.1` completes roadmap Task 3.4 interactive Control Tower writes and Wave 1 cleanups; optional live Task 4.1 and blocked Task 4.4 remain queued)** |
| **Wave 2** | DuoDiscover Optimization + `/run-workflow` | Clean-room Evaluator isolating allowlisted diffs on a pristine baseline branch, Kendall's tau proxy-vs-true rank fidelity checks, Combiner workers merging disjoint confirmed wins, Python `/run-workflow` orchestration pipelines | Planned |
| **Wave 3** | Trust-Rewarding Hooks + Parallel Browser + Neon Triggers | `PreToolUse` wire adapter translating internal `"auto_approve"` to valid `"allow"` + Gate H3-verified earned `permissionOverrides` speedup for strictly allowlisted read/verification commands, governance-safe one-click **"Turn on"** activation for `astack-trust-gate` from Control Tower, `injectSteps[].systemMessage.metadata.user_markdown` progress rails (requires live verification against Antigravity hooks runtime), parallel Built-in Browser verification receipts, **Orchestrator** (Orchestrator Model + Executor Model pairing including **Gemini 4 Neon**) routing hints | Planned |
| **Wave 4** | Cloud MCP Companion + Marketplace 1.0 | Optional separate `astack-cloud` Streamable HTTP MCP package (leaving `astack` Core strictly local-first `stdio`), Marketplace distribution hygiene, and final sidecar retirement once every exit gate below is met | Planned |

---

## Immediate Next Steps (Wave 1 Completion -> v0.5.0)

### Built vs Remaining Tracker

| Track | Implemented Status | Remaining Gate / Action |
|---|---|---|
| Core MCP App Renderer (`astack-app.html`) & 9 Views | Merged on `main` (`7d363b3`); Dev Host Lighthouse passed (`100` / `91` / `93`, `0` console errors) | Interactive spot-check across live Antigravity App shells |
| Workbench & Embedded Panel + Command Dispatch (`commands.js`) | **Gate H2 Complete (`H2-A` PASS, `H2-B` `copy_only`, `H2-C` PASS)**; `DEFAULT_H2_POLICY.manualOnlySkills = "copy_only"` landed for `v0.5.0` | Complete (`Commands` tab calibrated) |
| Control Tower (`open_astack_control_tower`) | **Gate H1 Complete (`Part A` PASS + `Part B` bypasses hooks)**; **Task 3.4 shipped in `v0.5.1`** (`settings-audit.jsonl` + app-only `apply_trust_settings` / `record_trust_outcome` + opt-in `PreToolUse` / `server.mjs` deny); 3-screen UX redesign (Overview, Grade a Change modal, Area Detail) merged on `main` (`7c0470d`, PR #75) | Re-verify Gate H1 on each Antigravity App release; Wave 3 adds one-click `astack-trust-gate` activation and earned `PreToolUse` speedup |
| Static HTML & `.astack-proof` Exports | Merged on `main` (`SEC-1`..`SEC-3`, `SEC-R2-001`, cross-OS `normalizeWorkspaceRoot`); static Lighthouse accessibility `91`/`93` | Optional `<noscript>` JS-disabled browser spot-check |
| Cloud Probe & Cloud Skill Kit (`<= 2 MiB`) | Local probe dry-run (`0` errors, masked secrets) + `astack-cloud-kit` build (`24` files, `565.0 KB <= 2 MiB`) passed | Optional live **Task 4.1** in a personal Pro/Ultra Remote Agents session queued for Wave 2 |
| Single-Source `v0.5.0` Plumbing | `0.5.0` wired; `agy plugin validate --strict .` + all 4 formal verifiers passed (`0` violations) | Complete |
| Local Plugin Install & `v0.5.0` Release | Gate H1 + Gate H2 complete, H2-B `copy_only` landed, and `v0.5.0` cut from `main` | Refresh local Antigravity install from `v0.5.0`; advance to `v0.5.1` / Wave 2 |

### Visual Verification Checklist

- [x] **Dev Host Lighthouse & screenshot pass (`http://127.0.0.1:4173/`):** Audited `/` (Accessibility `100`, Best Practices `100`), `/static/pr-dossier` (Accessibility `91`, Agentic Browsing `100`, `0` console errors), and `/static/arch-audit` (Accessibility `93`, Agentic Browsing `100`, `0` console errors) with full-page screenshots.
- [ ] **Dev Host interactive 9-view pass & `<noscript>` fallback:** Step through all `9` views at `800px`, `420px`, and `1280px` in `Light` and `Dark` themes (`Message Cap`, `tla-viewer`), and verify exported HTML with JavaScript disabled in browser DevTools plus `branch.astack-proof` inspection.
- [ ] **Live Antigravity App pass:** Local plugin `0.5.0` is installed and confirmed in the App sidebar (`AStack Control Tower`, single `AStack` panel with `Workbench`, `Dossier`, `Audit`, `Trust`, `Guide`). Next open **Workbench** tabs, inline cards, **AStack Control Tower**, and `.tla`/`.astack-proof` file viewers.

### 1. Manual Gate H1 (Live Antigravity App Check for Control Tower Mutations)

- [x] **Part A (App-only hiding):** Verified on installed `0.5.0` in Antigravity App that `get_control_tower_state` is omitted from `<mcp_servers>` and rejected by the host when invoked (`tool get_control_tower_state is not enabled for server astack_trust`).
- [x] **Part B (Hook firing):** Verified on installed `0.5.0` that clicking **AStack Control Tower -> Refresh** produced `0` `PostToolUse` receipt entries across `<appDataDir>` (`receipts.3c8848df-b865-43a1-a6cf-7ba8f6fb4d37.jsonl` and all other `*receipts*.jsonl` files unchanged), proving app-initiated `callServerTool` calls bypass agent hooks.
- [x] **Decision branch (Complete -> Shipped in `v0.5.1`):** **Gate H1 PASSED (`Part A` host-refused + `Part B` hooks bypassed by app UI).**
  - [x] **Task 3.4 (`settings-audit.jsonl` + app-only `apply_trust_settings` and `record_trust_outcome` with `source: "control_tower"`, `isProtectedTrustShellCommand` hardening for `node ... scripts/mcp/server.mjs`, plus narrow opt-in `PreToolUse` defense-in-depth deny hook) shipped in `v0.5.1`.**
  - Re-run Gate H1 on every Antigravity App release.

### 2. Manual Gate H2 (Live Calibration of Workbench Command Dispatch)

- [x] Exercised `H2-A`, `H2-B`, and `H2-C` live in Antigravity App from the inline Workbench `Commands` tab (`open_astack_workbench`):
  - **`H2-A` (`autoSkills`: `/deslop`, `/no-comments`):** **PASS (`"send"`).** Clicking the pills sent verbatim commands via `ui/message`; both skills appear in `<skills>` so the agent loads their `SKILL.md` automatically.
  - **`H2-B` (`manualOnlySkills`: `/audit-architecture`):** **Downgraded to `"copy_only"` in `DEFAULT_H2_POLICY`.** Clicking sent raw text without `<SKILL>` host metadata injection, and `manualOnlySkills` are omitted from `<skills>`.
  - **`H2-C` (`nativeHarness`: `/compact`):** **PASS (`"send"`).** Clicking `/compact` via `ui/message` directly triggered Antigravity's native on-demand compaction handler.
- [x] Updated `DEFAULT_H2_POLICY` in `scripts/mcp/command-dispatch.mjs` so `manualOnlySkills` defaults to `"copy_only"` (rendering `Copy for /` pills and presets that copy to clipboard for native slash completion), while `autoSkills` and `nativeHarness` remain `"send"`.

### 3. Remote Agents Probe (Task 4.1) and Conditional Session Context (Task 4.4)

- [x] Local dry-run of `node scripts/cloud/probe-remote.mjs` (clean `schemaVersion: 1`, `4` masked sensitive env vars) and `node scripts/build-cloud-skill.mjs` (`24` files, `578,550` bytes / `565.0 KB <= 2 MiB`) passed.
- [ ] In a personal Google AI Pro or Google AI Ultra Remote Agents session (unavailable on Google Workspace or Enterprise accounts), run `node scripts/cloud/probe-remote.mjs` and open a generated `pr-dossier.mjs --format html` artifact in the Remote Agents viewer, recording findings in [remote-agents-findings.md](./remote-agents-findings.md).
- [ ] If the probe proves `hooks.json` fires remotely with a safe detection signal, implement **Task 4.4** (still blocked on Task 4.1; suppresses local-only `sidecar://` hints in Remote Agents while keeping `non_repo` silent). Otherwise drop Task 4.4 and rely on the zero-server `astack-cloud-kit` bundle (`npm run build:cloud-skill`).

### 4. Pre-Release Cleanup (Round 2 Hardening — Completed on `main`)

- [x] `SEC-R2-001` (`scripts/trust/internal/payloads.mjs`): extend `sanitizePortableData` to strip embedded forward-slash Windows drive paths (such as `C:/Users/...`) inside prose or summaries, and normalize cross-platform Windows/POSIX `workspaceDir` roots via `normalizeWorkspaceRoot` (verified across Linux, macOS, and Windows CI in PR #71 `32841ef` -> `7d363b3`).
- [x] Design-critic follow-ups: move `uiState` in `scripts/mcp/src/views/pr-dossier.js` to a per-root `WeakMap`, enforce `headSha` validation (`requireHeadSha` on `persistReviewReport` and string check on `validateFindingsDocument`), use `resolveToolConversationId(args)` in `handleDeclareIntent`, remove the dead `renderStatus` call before `replaceChildren` in `scripts/mcp/src/views/trust.js`, pass `(args, context)` consistently into `handleRecordProofManifest`, and remove the pass-through `detectSessionTestRegression` re-export in `scripts/trust/internal/intent.mjs`.

### 5. Single-Source Version `0.5.0` and Release Hygiene (Task 5.1)

- [x] Bump `plugin.json` from `0.4.0` to `0.5.0` and update `69 skills` in the `plugin.json` description to `70 skills`.
- [x] Wire `scripts/mcp/server.mjs` and `scripts/mcp/build-ui.mjs` to read the version from `plugin.json` and extend `scripts/validate-astack.mjs` to assert `README.md` and `docs/agent-timeline.md` match `plugin.json`.
- [x] Merge Wave 1 completion PR #71 (`7d363b3`) to `main` with `Validate & test` green across `ubuntu-latest`, `macos-latest`, and `windows-latest`, plus `Validate PR Proof Contract` and `Socket Security`.
- [x] Reinstall/update the local Antigravity AStack plugin install from `main` (`0.5.0` active, `AStack Control Tower` and unified `AStack` panel verified).
- [x] Run CLI and formal release checks: `agy plugin validate --strict .` passed (`skills 70`, `agents 6`, `rules 1`, `hooks 10`, `mcpServers 1`, `sidecars 1`), all 4 formal verifiers passed with `0` violations (`verify-trust`, `verify-risk`, `verify-trust-boundary`, `verify-policy`), and Dev Host real-browser Lighthouse Accessibility passed >= 90 (`/` `100`, `/static/pr-dossier` `91`, `/static/arch-audit` `93`).
- [x] Complete **Gate H1** (`Part A` PASS + `Part B` confirms app-initiated `callServerTool` bypasses `PostToolUse` hooks, unlocking Task 3.4 with narrow `PreToolUse` defense-in-depth deny hook).
- [x] Complete **Gate H2** (`H2-A` PASS, `H2-B` downgraded via `DEFAULT_H2_POLICY.manualOnlySkills = "copy_only"` with unit tests in `command-dispatch.test.mjs` and `command-launcher.test.mjs`, `H2-C` PASS) in this release PR before tagging `v0.5.0`; queue **Task 3.4** and optional live **Task 4.1** Remote Agents probing for `v0.5.1` / Wave 2.
- [x] Cut the `v0.5.0` git tag (Control Tower shipped read-only; Gate H2-B `copy_only` fix included; Task 3.4, optional live Task 4.1, and any Task 4.4 follow-ups queued for `v0.5.1` / Wave 2).

### 6. Post-`v0.5.0` Sequence (Waves 2 to 4)

Once `v0.5.0` ships, execution advances to **Wave 2** (Clean-Room DuoDiscover Evaluator + `/run-workflow` pipelines, plus non-blocking Round 2 follow-ups such as extracting read-only `getWorkbenchState` assembly out of `scripts/mcp/tools.mjs`, honoring `actions.stateKey` filter persistence in `scripts/mcp/src/views/pr-dossier.js`, redacting local Windows home paths directly inside `scripts/trust/internal/pr-proof.mjs`, and polishing minor pill color-contrast/main-landmark WCAG nits in static HTML views), then **Wave 3** (`PreToolUse` wire translation + Gate H3-verified earned `permissionOverrides` speedup for allowlisted commands, governance-safe one-click **"Turn on"** for `astack-trust-gate`, hook progress rails, parallel browser receipts, Orchestrator/Executor tuning), and **Wave 4** (optional `astack-cloud` Streamable HTTP companion + sidecar retirement once every row of the Sidecar Exit Criterion Parity Matrix holds).

---

## Wave 2 Details: Clean-Room DuoDiscover & `/run-workflow`

- **Clean-room Evaluator (`trust boundary`):** Workers hill-climb cheap local proxy yardsticks on isolated branches, while an isolated Evaluator stages allowlisted diffs onto the pristine baseline branch and runs canonical verification before recording wins to an append-only ledger.
- **Kendall's tau Rank Fidelity:** Pair proxy scores vs true clean-room evaluations above the measurement noise floor to detect drifting yardsticks early and rebuild them in place.
- **Combiners & Analysts:** When independent branches find non-overlapping improvements, spawn Combiner workers seeded from the verified best snapshot plus peer patches; run read-only Analysts when fleets plateau or duplicate work.
- **Python `/run-workflow` Orchestration:** Move deterministic multi-file sweeps, cross-PR audits, and multi-stage pipelines out of prose coordination into repeatable scripts.

---

## Wave 3 Details: Trust-Rewarding Hooks & Orchestrator Tuning

- **Earned `PreToolUse` Auto-Approval Speedup ("speed up agents"):**
  - *Current gap (`v0.5.1`):* `evaluateDecisionTable` (`scripts/trust/internal/policy.mjs`) computes an internal `decision: "auto_approve"` only when Auto Mode (`beastOn`) is active (for `local_write`/`local_exec` at `L1+`, `push_branch`/`open_pr` at `L2+`, and `merge` at `L3` / `isOwnRevert` / `legacy.tier0AutoMerge`, also consumed by `Stop` hook `evaluateStageHandoff`), and `evaluateTrustGate` (`scripts/trust/internal/handoff.mjs`) returns that string verbatim. Per Antigravity's strict `PreToolUse` protojson schema (`agy-customizations/docs/hooks.md`), only `"allow"`, `"deny"`, `"ask"`, and `"force_ask"` are valid `decision` values (plus `permissionOverrides` and `overwrite`), so unrecognized `"auto_approve"` fails validation and fails open rather than speeding up approvals. In addition, `buildActionAssessment` currently classifies `tool-command` from prior `file_write` receipts rather than inspecting `event.command` directly.
  - [ ] **Wire adapter (all internal `"auto_approve"` paths):** Keep `evaluateDecisionTable`'s internal decision vocabulary intact for `evaluateStageHandoff` and `verify-trust.ts`, and add a thin `PreToolUse` adapter in `evaluateTrustGate` (`scripts/trust/internal/handoff.mjs`) that maps **every** internal `"auto_approve"` result (`L1+`, medium-residual, non-command, and `legacy.tier0AutoMerge` paths) to valid protojson `decision: "allow"` without speculative `overwrite` argument rewrites.
  - [ ] **Allowlisted `permissionOverrides` speedup:** Emit exact single-invocation `permissionOverrides` (never wildcard binary prefixes) ONLY when earned category trust meets threshold (`L2`/`L3` within human-set Ceilings, keeping `governance` capped at `L2` forever per `REVIEW.md` Invariant #2), `residual === "low"`, and `event.command` matches a strict deterministic single-leaf read/verification allowlist (such as `isPureVerificationCommand` in `handoff.mjs`) with zero shell metacharacters, redirections, secret patterns (`evaluateSecrets`), network sinks, or governance-file targets — never for arbitrary receipt-classified `local_exec`.
  - [ ] **Interactive (`!beastOn`) isolation:** Preserve the formal `verify-trust.ts` invariant that `!beastOn` never returns internal `"auto_approve"`. Limit any interactive (`!beastOn`) earned speedup strictly to deterministic, side-effect-free read/verification local commands (`isPureVerificationCommand` at `residual === "low"` with zero write/network/governance targets), while all state-mutating and remote actions (`local_write`, arbitrary `local_exec`, `push_branch`, `open_pr`, `merge`) stay gated behind explicit per-conversation `beastOn` opt-in and host confirmation.
  - [ ] **Gate H3 (live hooks runtime verification):** Verify live in Antigravity App whether `decision: "allow"` alone vs `permissionOverrides` reduces confirmation prompts, confirm exact `permissionOverrides` syntax, prove grants are non-sticky per invocation and cannot override `deny`/`force_ask` from sibling hooks or user deny rules, update formal verifiers (`verify-trust`, `verify-trust-boundary`) and `hooks.test.mjs`, and update Control Tower banner copy once live.
- **One-Click "Turn on" for `astack-trust-gate` from Control Tower:**
  - *Current gap (`v0.5.1`):* `astack-trust-gate` ships `"enabled": false` in `hooks.json` (a governance-protected plugin manifest under `REVIEW.md` Invariant #2 managed by Antigravity on plugin upgrades), so Control Tower's **Turn on** button only expands manual setup steps.
  - [ ] **Prerequisite defense-in-depth hardening (`SEC-05`):** Before any Wave 3 toggle relies on `apply_trust_settings` defense-in-depth, extend `isProtectedTrustShellCommand` (`scripts/trust/internal/handoff.mjs`) to block inline imports/calls to `scripts/mcp/tools.mjs` (`dispatchToolCall`, `apply_trust_settings`, `record_trust_outcome`) and enforce `context.uiSupported === true` inside `dispatchToolCall` (`scripts/mcp/tools.mjs`) for UI-only tools.
  - [ ] **Pick and verify a governance-safe activation path that never lets agents edit `hooks.json` or files outside `${PLUGIN_DATA}`:**
    - **Option A (Preferred — host-native API / UI deep-link):** Use an Antigravity host-native hook-toggle API or IDE **… > Customizations > Hooks** deep-link where the host owns hook enablement (noting that Antigravity App's **Plugins > Installed** sidebar currently toggles whole plugins rather than individual hooks). Do **not** write `~/.gemini/config/*` or user-scoped `hooks.json` from `astack_trust` MCP tools (hooks merge sequentially rather than override plugin hooks by name, non-plugin hooks lack `PLUGIN_ROOT`/`PLUGIN_DATA`, and `~/.gemini/config/*` sits outside `${PLUGIN_DATA}` trust-store guards).
    - **Option B (Fallback — per-repo human-only flag in `${PLUGIN_DATA}/trust/<repoId>/settings.json`):** Only if the host exposes no toggle API: ship `astack-trust-gate` with `"enabled": true` in `hooks.json` and gate repo autonomy checks behind a per-repo `trustGateEnabled` field inside existing hex-`repoId` `settings.json` + hash-chained `settings-audit.jsonl` (avoiding an unguarded global file). Require: (1) zero-disk-write protected trust-store / CLI / MCP-mutation denies (`isProtectedTrustStorePath` and `isProtectedTrustShellCommand` in `evaluateTrustGate`) stay ahead of the `trustGateEnabled` fast-path while benign calls fast-path `{ decision: "allow" }` with zero `git` subprocesses, zero ledger reads, and zero disk writes on `non_repo` when off; (2) scope `isProtectedTrustShellCommand`'s PowerShell `-EncodedCommand` and `/mcp/server.mjs` suffix checks so `non_repo` workspaces never false-positive deny unrelated commands (`REVIEW.md` Invariant #3); (3) share one effective-state source across Control Tower, `skills/setup-astack/scripts/setup-banner.mjs` (`doctor_workspace` / `checkFactoryReadiness`), and `scripts/trust/cli.mjs` (preserving offline/CLI parity required by the Sidecar Exit Criterion Parity Matrix); and (4) measure cold shell + Node + `scripts/trust/index.mjs` barrel latency under `REVIEW.md` Invariant #5 before adopting.
  - [ ] Wire Control Tower's **Turn on** button and a persistent **Trust gate: On / Off** status control (`scripts/mcp/src/views/control-tower.js`, `scripts/mcp/tools.mjs`) to the chosen human-only path, add regression tests (`hooks.test.mjs`, `mcp-server.test.mjs`, `command-launcher.test.mjs`), and re-verify Gate H1 plus `REVIEW.md` Invariants #1–#3.
- **Rich Progress UI via Hooks (`injectSteps[].systemMessage.metadata.user_markdown`):** Antigravity's built-in hook docs (`agy-customizations/docs/hooks.md`) document `injectSteps[].systemMessage.metadata.user_markdown`. Verify this field in a live Antigravity App session before enabling rich hook progress banners in Wave 3.
- **Parallel Built-in Browser Receipts:** Collect structured visual & console receipts from Antigravity's built-in parallel browser subagent into `proof-manifest.json`.
- **Orchestrator & Executor Pairing:** Document explicit model-pair hints for **Orchestrator** (**Orchestrator Model** such as Gemini 4 Neon + **Executor Model**), keeping `astack-mode` agile on high-latency reasoning stages vs fast execution slices.

---

## Wave 4 Details: Optional Cloud MCP Companion & Sidecar Retirement

### Optional `astack-cloud` Companion
- Keep the core `astack` plugin strictly local `stdio` (`validate-astack.mjs` rejects remote `serverUrl`/`url` in core `mcp_config.json`).
- If Remote Agents sessions need centralized team telemetry or shared proof storage, publish `astack-cloud` as a separate opt-in Streamable HTTP MCP package rather than adding network dependencies to local `astack`.

### Sidecar Exit Criterion Parity Matrix (Q5)

`sidecars/astack_timeline/` remains intact and observe-only (`allows_user_interactions: false`) throughout `v0.5`. Before removing the sidecar in a future release, **every** row below must hold simultaneously:

| Requirement | Current Sidecar (`astack_timeline`) | Replacement Requirement in MCP Apps | Verification Gate |
|---|---|---|---|
| **Repo Discovery & L0-L3 Matrix** | Reads `${PLUGIN_DATA}/trust/` directly and renders per-category levels & ceilings | `open_astack_control_tower` + `get_control_tower_state` across worktrees (`commonDir` + `recentRoots`) | Dev host + live Antigravity App check |
| **Pipeline Rail & Stage Status** | Live timeline view outside chat (`astack_timeline`, sole Overview -> Plugins panel hosting embedded **Workbench**) | Embedded Workbench inside `AStack` panel plus inline/chat-invoked `open_astack_workbench` updates | Dev host + live Antigravity App check |
| **Direct Command Dispatch & Slash Launcher** | Clipboard copy-only command pills in sidecar timeline (and inside embedded **Workbench**) | Embedded / chat `Commands` tab via `ui/message` (`DEFAULT_H2_POLICY`: `autoSkills: "send"`, `manualOnlySkills: "copy_only"`, `nativeHarness: "send"`) and `ui/update-model-context`, with clipboard fallback when `!hostCaps.message` | Dev host and live Antigravity App Gate H2 (`H2-A`/`H2-B`/`H2-C`) verified |
| **Settings & Ledger Hash-Chain View** | Displays `ledger.jsonl` chain validity | Control Tower verifies both `ledger.jsonl` and `settings-audit.jsonl` chains live | Automated `test:mcp` + `test:trust` |
| **Host-Independent Human Trust Channel** | Localhost browser UI served by `sidecars/astack_timeline` outside model tool calls | **Mandatory:** Either (a) host-enforced app-only tool blocking PLUS verified host refusal on every Antigravity release (Gate H1 Part A), OR (b) confirmed hook interception of `call_mcp_tool` blocking `apply_trust_settings` / `record_trust_outcome` independently of UI hiding (Gate H1 Part B fallback), PLUS human-only localhost CLI fallback when offline | Gate H1 Part A + Part B + automated hook test |
