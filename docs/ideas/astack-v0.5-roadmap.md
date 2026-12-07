# AStack v0.5 Multi-Wave Roadmap

> Status: Wave 1 in execution on branch `astack_cloud_sidebar_features`. Waves 2 to 4 are captured here so design insights stay anchored while Wave 1 ships cleanly.

## Wave Overview

| Wave | Theme | Key Capabilities | Status |
|---|---|---|---|
| **Wave 1** | Full-Surface Visual OS + Cloud Repo Kit | One payload + SDK-free renderer + multi-shell MCP Apps (`inline`, `aux_pane`, `global`, `file`), `.astack-proof` snapshot viewer, static `--format html`, Remote probe, uploadable Cloud Skill Pack (`<= 2 MiB`) | **In Progress** |
| **Wave 2** | DuoDiscover Optimization + `/run-workflow` | Clean-room Evaluator isolating allowlisted diffs on a pristine baseline branch, Kendall's tau proxy-vs-true rank fidelity checks, Combiner workers merging disjoint confirmed wins, Python `/run-workflow` orchestration pipelines | Planned |
| **Wave 3** | Trust-Rewarding Hooks + Parallel Browser + Neon Triggers | Category `L2`/`L3` earned auto-approval via `PreToolUse` `decision: "auto_approve"` / `overwrite`, `injectSteps[].systemMessage.metadata.user_markdown` progress rails (requires live verification against Antigravity hooks runtime), parallel Built-in Browser verification receipts, **Orchestrator** (Orchestrator Model + Executor Model pairing including **Gemini 4 Neon**) routing hints | Planned |
| **Wave 4** | Cloud MCP Companion + Marketplace 1.0 | Optional separate `astack-cloud` Streamable HTTP MCP package (leaving `astack` Core strictly local-first `stdio`), Marketplace distribution hygiene, and final sidecar retirement once every exit gate below is met | Planned |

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
| **Pipeline Rail & Stage Status** | Live timeline view outside chat | `open_astack_workbench` (`aux_pane`) updating in place on stage changes | Dev host + live Antigravity App check |
| **Direct Command Dispatch & Slash Launcher** | Clipboard copy-only command pills in sidecar timeline | `open_astack_workbench` (`aux_pane`) quick strip + `Commands` tab via `ui/message` (`DEFAULT_H2_POLICY` defaults to `"send"` pending Gate H2 calibration) and `ui/update-model-context`, with clipboard fallback when `!hostCaps.message` | Dev host verified; live Antigravity App Manual Gate H2 (H2-A/B/C) open |
| **Settings & Ledger Hash-Chain View** | Displays `ledger.jsonl` chain validity | Control Tower verifies both `ledger.jsonl` and `settings-audit.jsonl` chains live | Automated `test:mcp` + `test:trust` |
| **Host-Independent Human Trust Channel** | Localhost browser UI served by `sidecars/astack_timeline` outside model tool calls | **Mandatory:** Either (a) host-enforced app-only tool blocking PLUS verified host refusal on every Antigravity release (Gate H1 Part A), OR (b) confirmed hook interception of `call_mcp_tool` blocking `apply_trust_settings` / `record_trust_outcome` independently of UI hiding (Gate H1 Part B fallback), PLUS human-only localhost CLI fallback when offline | Gate H1 Part A + Part B + automated hook test |
