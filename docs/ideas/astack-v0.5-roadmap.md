# AStack v0.5 Multi-Wave Roadmap

> Status: Wave 1 core capabilities (including Workbench command dispatch and Round 2 security/design hardening) are built and verified on branch `astack_cloud_sidebar_features` (PR #69). Manual host gates (H1, H2, Remote Agents probe) and `v0.5.0` release hygiene remain before merge and cut, followed by Waves 2 to 4.

## Wave Overview

| Wave | Theme | Key Capabilities | Status |
|---|---|---|---|
| **Wave 1** | Full-Surface Visual OS + Cloud Repo Kit | One payload + SDK-free renderer + multi-shell MCP Apps (`inline`, `aux_pane`, `global`, `file`), Workbench direct command dispatch (`Commands` tab), hardened `.astack-proof` snapshot viewer and MCP schema boundaries, static `--format html`, Remote probe, uploadable Cloud Skill Pack (`<= 2 MiB`) | **Core Built (Gates & v0.5.0 Pending)** |
| **Wave 2** | DuoDiscover Optimization + `/run-workflow` | Clean-room Evaluator isolating allowlisted diffs on a pristine baseline branch, Kendall's tau proxy-vs-true rank fidelity checks, Combiner workers merging disjoint confirmed wins, Python `/run-workflow` orchestration pipelines | Planned |
| **Wave 3** | Trust-Rewarding Hooks + Parallel Browser + Neon Triggers | Category `L2`/`L3` earned auto-approval via `PreToolUse` `decision: "auto_approve"` / `overwrite`, `injectSteps[].systemMessage.metadata.user_markdown` progress rails (requires live verification against Antigravity hooks runtime), parallel Built-in Browser verification receipts, **Orchestrator** (Orchestrator Model + Executor Model pairing including **Gemini 4 Neon**) routing hints | Planned |
| **Wave 4** | Cloud MCP Companion + Marketplace 1.0 | Optional separate `astack-cloud` Streamable HTTP MCP package (leaving `astack` Core strictly local-first `stdio`), Marketplace distribution hygiene, and final sidecar retirement once every exit gate below is met | Planned |

---

## Immediate Next Steps (Wave 1 Completion -> v0.5.0)

### Built vs Remaining Tracker

| Track | Implemented Status | Remaining Gate / Action |
|---|---|---|
| Core MCP App Renderer (`astack-app.html`) & 9 Views | Built & tested (`check:mcp-ui`, `test:mcp`) | Visual spot-check in Dev Host + live Antigravity App |
| Workbench & Command Dispatch (`commands.js`) | Built & merged (PR #69 + #70) | Calibrate `DEFAULT_H2_POLICY` via **Gate H2** |
| Control Tower (`open_astack_control_tower`) | Read-only built & tested | Run **Gate H1** before enabling Task 3.4 mutations |
| Static HTML & `.astack-proof` Exports | Built & hardened (`SEC-1`..`SEC-3` + `SEC-R2-001`) | Complete |
| Cloud Probe & Cloud Skill Kit (`<= 2 MiB`) | Builder & probe scripts built | Run **Task 4.1** probe in personal Pro/Ultra Remote session |
| Single-Source `v0.5.0` Release Hygiene | `0.5.0` wired + validator checks passing | Final **Gate H1/H2** sign-off and release tag cut |

### Visual Verification Checklist

- [ ] **Dev Host pass (`node --run dev:mcp-ui` at `http://127.0.0.1:4173/`):** Verify all `9` views (`pr-dossier`, `arch-audit`, `doctor`, `trust`, `intent`, `workbench`, `control-tower`, `tla-viewer`, `proof-viewer`) at `800px`, `420px`, and `1280px` in both `Light` and `Dark` themes, test `Message Cap` on/off in `workbench`, test `tla-viewer` live SVG updates, and open `/static/pr-dossier` plus `/static/arch-audit`.
- [ ] **Static HTML and `.astack-proof` offline pass:** Export `pr-dossier.html` and `arch-audit.html` on this repo, verify `<noscript>` Markdown fallback with JavaScript disabled in browser DevTools, and inspect `branch.astack-proof` paths and SHA-256 digest.
- [ ] **Live Antigravity App pass:** Load branch `astack_cloud_sidebar_features`, confirm `Overview > Plugins` lists only `AStack` (no separate `AStack Workbench` entry), open **Workbench** from inside `AStack` across all 5 tabs, exercise inline cards, open Control Tower (`global`), and open `.tla` plus `.astack-proof` files (`file` viewers).

### 1. Manual Gate H1 (Live Antigravity App Check for Control Tower Mutations)

- [ ] **Part A (App-only hiding):** Install the PR #69 build in Antigravity App and ask an agent to invoke `get_control_tower_state` through `call_mcp_tool` to verify whether the host refuses.
- [ ] **Part B (Hook firing):** Click **Refresh** inside Control Tower and check `receipts.<convId>.jsonl` to verify whether app-initiated `callServerTool` calls trigger `PostToolUse` hooks.
- [ ] **Decision branch:**
  - If Part A passes, implement **Task 3.4** (`settings-audit.jsonl` append-only hash-chained log, app-only `apply_trust_settings` and `record_trust_outcome` with `source: "control_tower"`, `isProtectedTrustShellCommand` hardening for `node ... scripts/mcp/server.mjs`, two-process concurrent writer test, plus the conditional narrow `PreToolUse` deny hook if Part B shows app calls bypass hooks).
  - If Part A fails, skip Task 3.4 and ship Control Tower read-only.
  - Re-run Gate H1 on every Antigravity App release.

### 2. Manual Gate H2 (Live Calibration of Workbench Command Dispatch)

- [ ] Exercise `H2-A`, `H2-B`, and `H2-C` in a live Antigravity App session to confirm `ui/message` dispatch behavior for `autoSkills`, `manualOnlySkills`, and `nativeHarness` commands from the Workbench `Commands` tab.
- [ ] Update `DEFAULT_H2_POLICY` in `scripts/mcp/command-dispatch.mjs` to downgrade any command class that does not trigger reliably to `copy_only`.

### 3. Remote Agents Probe (Task 4.1) and Conditional Session Context (Task 4.4)

- [ ] In a personal Google AI Pro or Google AI Ultra Remote Agents session (unavailable on Google Workspace or Enterprise accounts), run `node scripts/cloud/probe-remote.mjs` and open a generated `pr-dossier.mjs --format html` artifact in the Remote Agents viewer, recording findings in [remote-agents-findings.md](./remote-agents-findings.md).
- [ ] If the probe proves `hooks.json` fires remotely with a safe detection signal, implement **Task 4.4** (suppressing local-only `sidecar://` hints in Remote Agents while keeping `non_repo` silent). Otherwise drop Task 4.4 and rely on the zero-server `astack-cloud-kit` bundle (`npm run build:cloud-skill`).

### 4. Pre-Release Cleanup (Round 2 Hardening — Completed)

- [x] `SEC-R2-001` (`scripts/trust/internal/payloads.mjs`): extend `sanitizePortableData` to strip embedded forward-slash Windows drive paths (such as `C:/Users/...`) inside prose or summaries.
- [x] Design-critic follow-ups: move `uiState` in `scripts/mcp/src/views/pr-dossier.js` to a per-root `WeakMap`, enforce `headSha` validation (`requireHeadSha` on `persistReviewReport` and string check on `validateFindingsDocument`), use `resolveToolConversationId(args)` in `handleDeclareIntent`, remove the dead `renderStatus` call before `replaceChildren` in `scripts/mcp/src/views/trust.js`, pass `(args, context)` consistently into `handleRecordProofManifest`, and remove the pass-through `detectSessionTestRegression` re-export in `scripts/trust/internal/intent.mjs`.

### 5. Single-Source Version `0.5.0` and Release Hygiene (Task 5.1)

- [x] Bump `plugin.json` from `0.4.0` to `0.5.0` and update `69 skills` in the `plugin.json` description to `70 skills`.
- [x] Wire `scripts/mcp/server.mjs` and `scripts/mcp/build-ui.mjs` to read the version from `plugin.json` and extend `scripts/validate-astack.mjs` to assert `README.md` and `docs/agent-timeline.md` match `plugin.json`.
- [ ] Run the full release checklist before final merge and tagging `v0.5.0`: `npm ci && node --run test`, `node skills/audit-architecture/scripts/arch-audit.mjs --strict`, `agy plugin validate --strict .`, formal verifiers, dev-host real-browser screenshots plus Lighthouse accessibility >= 90, and Gate H1/H2 sign-off.

### 6. Post-`v0.5.0` Sequence (Waves 2 to 4)

Once `v0.5.0` ships, execution advances to **Wave 2** (Clean-Room DuoDiscover Evaluator + `/run-workflow` pipelines), then **Wave 3** (earned `PreToolUse` `auto_approve`, hook progress rails, parallel browser receipts, Orchestrator/Executor tuning), and **Wave 4** (optional `astack-cloud` Streamable HTTP companion + sidecar retirement once every row of the Sidecar Exit Criterion Parity Matrix holds).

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
| **Direct Command Dispatch & Slash Launcher** | Clipboard copy-only command pills in sidecar timeline (and inside embedded **Workbench**) | Embedded / chat `Commands` tab via `ui/message` (`DEFAULT_H2_POLICY` defaults to `"send"` pending Gate H2 calibration) and `ui/update-model-context`, with clipboard fallback when `!hostCaps.message` | Dev host verified; live Antigravity App Manual Gate H2 (H2-A/B/C) open |
| **Settings & Ledger Hash-Chain View** | Displays `ledger.jsonl` chain validity | Control Tower verifies both `ledger.jsonl` and `settings-audit.jsonl` chains live | Automated `test:mcp` + `test:trust` |
| **Host-Independent Human Trust Channel** | Localhost browser UI served by `sidecars/astack_timeline` outside model tool calls | **Mandatory:** Either (a) host-enforced app-only tool blocking PLUS verified host refusal on every Antigravity release (Gate H1 Part A), OR (b) confirmed hook interception of `call_mcp_tool` blocking `apply_trust_settings` / `record_trust_outcome` independently of UI hiding (Gate H1 Part B fallback), PLUS human-only localhost CLI fallback when offline | Gate H1 Part A + Part B + automated hook test |
