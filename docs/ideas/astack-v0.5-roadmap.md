# AStack v0.5 Multi-Wave Roadmap

> Status: Wave 1 core code (PR #69, PR #70, and PR #71 `7d363b3` on `main`) is shipped as `v0.5.0` (Control Tower read-only; Gate H2-B `manualOnlySkills: "copy_only"` landed; Task 3.4 and optional live Task 4.1 queued for `v0.5.1` / Wave 2). Gate H1 (`Part A` host-refused + `Part B` hooks bypassed by app UI), Gate H2 (`H2-A` PASS, `H2-B` downgraded to `copy_only`, `H2-C` PASS), `agy plugin validate --strict .`, all 4 formal verifiers, Dev Host Lighthouse accessibility (>= 90), and `astack-cloud-kit` packaging passed.

## Wave Overview

| Wave | Theme | Key Capabilities | Status |
|---|---|---|---|
| **Wave 1** | Full-Surface Visual OS + Cloud Repo Kit | One payload + SDK-free renderer + multi-shell MCP Apps (`inline`, `aux_pane`, `global`, `file`), embedded Workbench inside the main `AStack` sidecar panel, Workbench direct command dispatch (`Commands` tab), hardened `.astack-proof` snapshot viewer and cross-OS path sanitizer, static `--format html`, Remote probe, uploadable Cloud Skill Pack (`<= 2 MiB`) | **Shipped (`v0.5.0`; Control Tower read-only; Gate H2-B `manualOnlySkills: "copy_only"` landed; Task 3.4 and optional live Task 4.1 queued for `v0.5.1` / Wave 2)** |
| **Wave 2** | DuoDiscover Optimization + `/run-workflow` | Clean-room Evaluator isolating allowlisted diffs on a pristine baseline branch, Kendall's tau proxy-vs-true rank fidelity checks, Combiner workers merging disjoint confirmed wins, Python `/run-workflow` orchestration pipelines | Planned |
| **Wave 3** | Trust-Rewarding Hooks + Parallel Browser + Neon Triggers | Category `L2`/`L3` earned auto-approval via `PreToolUse` `decision: "auto_approve"` / `overwrite`, `injectSteps[].systemMessage.metadata.user_markdown` progress rails (requires live verification against Antigravity hooks runtime), parallel Built-in Browser verification receipts, **Orchestrator** (Orchestrator Model + Executor Model pairing including **Gemini 4 Neon**) routing hints | Planned |
| **Wave 4** | Cloud MCP Companion + Marketplace 1.0 | Optional separate `astack-cloud` Streamable HTTP MCP package (leaving `astack` Core strictly local-first `stdio`), Marketplace distribution hygiene, and final sidecar retirement once every exit gate below is met | Planned |

---

## Immediate Next Steps (Wave 1 Completion -> v0.5.0)

### Built vs Remaining Tracker

| Track | Implemented Status | Remaining Gate / Action |
|---|---|---|
| Core MCP App Renderer (`astack-app.html`) & 9 Views | Merged on `main` (`7d363b3`); Dev Host Lighthouse passed (`100` / `91` / `93`, `0` console errors) | Interactive spot-check across live Antigravity App shells |
| Workbench & Embedded Panel + Command Dispatch (`commands.js`) | **Gate H2 Complete (`H2-A` PASS, `H2-B` `copy_only`, `H2-C` PASS)**; `DEFAULT_H2_POLICY.manualOnlySkills = "copy_only"` landed for `v0.5.0` | Complete (`Commands` tab calibrated) |
| Control Tower (`open_astack_control_tower`) | **Gate H1 Complete (`Part A` PASS + `Part B` bypasses hooks)** on `0.5.0`; shipped read-only in `v0.5.0` | **Task 3.4 unlocked** (`settings-audit.jsonl` + app-only mutations + narrow `PreToolUse` deny hook) queued for `v0.5.1` / Wave 2 |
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
- [x] **Decision branch (Complete):** **Gate H1 PASSED (`Part A` host-refused + `Part B` hooks bypassed by app UI).**
  - **Task 3.4 (`settings-audit.jsonl` + app-only `apply_trust_settings` and `record_trust_outcome` with `source: "control_tower"`, `isProtectedTrustShellCommand` hardening for `node ... scripts/mcp/server.mjs`, plus narrow `PreToolUse` defense-in-depth deny hook) is unlocked**, or can be scheduled right after cutting `v0.5.0` if shipping Control Tower read-only first.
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
- [ ] If the probe proves `hooks.json` fires remotely with a safe detection signal, implement **Task 4.4** (suppressing local-only `sidecar://` hints in Remote Agents while keeping `non_repo` silent). Otherwise drop Task 4.4 and rely on the zero-server `astack-cloud-kit` bundle (`npm run build:cloud-skill`).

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

Once `v0.5.0` ships, execution advances to **Wave 2** (Clean-Room DuoDiscover Evaluator + `/run-workflow` pipelines, plus non-blocking Round 2 follow-ups such as extracting read-only `getWorkbenchState` assembly out of `scripts/mcp/tools.mjs`, honoring `actions.stateKey` filter persistence in `scripts/mcp/src/views/pr-dossier.js`, redacting local Windows home paths directly inside `scripts/trust/internal/pr-proof.mjs`, and polishing minor pill color-contrast/main-landmark WCAG nits in static HTML views), then **Wave 3** (earned `PreToolUse` `auto_approve`, hook progress rails, parallel browser receipts, Orchestrator/Executor tuning), and **Wave 4** (optional `astack-cloud` Streamable HTTP companion + sidecar retirement once every row of the Sidecar Exit Criterion Parity Matrix holds).

---

## Wave 2 Details: Clean-Room DuoDiscover & `/run-workflow`

- **Clean-room Evaluator (`trust boundary`):** Workers hill-climb cheap local proxy yardsticks on isolated branches, while an isolated Evaluator stages allowlisted diffs onto the pristine baseline branch and runs canonical verification before recording wins to an append-only ledger.
- **Kendall's tau Rank Fidelity:** Pair proxy scores vs true clean-room evaluations above the measurement noise floor to detect drifting yardsticks early and rebuild them in place.
- **Combiners & Analysts:** When independent branches find non-overlapping improvements, spawn Combiner workers seeded from the verified best snapshot plus peer patches; run read-only Analysts when fleets plateau or duplicate work.
- **Python `/run-workflow` Orchestration:** Move deterministic multi-file sweeps, cross-PR audits, and multi-stage pipelines out of prose coordination into repeatable scripts.

---

## Wave 3 Details: Trust-Rewarding Hooks & Orchestrator Tuning

- **Earned `PreToolUse` Auto-Approval (`decision: "auto_approve"`):** Reward high-trust categories (`L2`/`L3`) by issuing `decision: "auto_approve"` or safe argument normalization (`overwrite`) on low-risk read/build commands instead of only gating failures. Keep `governance` capped at `L2` forever (`REVIEW.md` Invariant #2).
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
