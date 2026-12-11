---
name: verify-trust-boundary-formal
description: "Formal bounded state-space and exhaustive matrix verifier for AStack's trust-store anti-self-promotion boundary, SHA-256 ledger tamper evidence, evidence-gate merge/PR enforcement, and per-conversation Auto/Manual mode isolation (`scripts/trust/index.mjs`). Use when editing `scripts/trust/internal/outcomes.mjs`, `scripts/trust/internal/handoff.mjs`, `scripts/trust/internal/ledger.mjs`, `scripts/trust/internal/envelope.mjs`, or `scripts/trust/index.mjs`."
---

# Verify Trust Boundary (Formal)

Runs an exhaustive finite-domain and bounded-BFS state-space verifier directly against the live production exports in [`scripts/trust/index.mjs`](../../../scripts/trust/index.mjs).

## Why this tool

The hash-chained outcome ledger (`outcomes.mjs`), per-conversation mode store (`sessions/<conversationId>.json`), shell/file trust-store boundary guards (`handoff.mjs`), and CLI/MCP PR evidence gates (`ledger.mjs`, `envelope.mjs`) run deterministically on Node 22+ (`engines.node >= 22.6.0`). Running a zero-dependency TypeScript verifier directly against `scripts/trust/index.mjs` eliminates hand-model drift and needs no Java 11+ / `tla2tools.jar` install (the host/CI baseline may lack Java 11+ or TLC).

## Coverage record and sync commit

- **Covered files:**
  - [`scripts/trust/internal/outcomes.mjs`](../../../scripts/trust/internal/outcomes.mjs) (`verifyLedgerChain`, `resolveConversationModePath`, `readConversationMode`, `writeConversationModeAtomic`, `isProtectedTrustStorePath`)
  - [`scripts/trust/internal/handoff.mjs`](../../../scripts/trust/internal/handoff.mjs) (`evaluateTrustGate`, `isProtectedTrustShellCommand`)
  - [`scripts/trust/internal/ledger.mjs`](../../../scripts/trust/internal/ledger.mjs) (`evaluateEvidenceGate`, `computeFreshness`)
  - [`scripts/trust/internal/envelope.mjs`](../../../scripts/trust/internal/envelope.mjs) (`parseHookPayload`)
  - [`scripts/trust/internal/trust-level.mjs`](../../../scripts/trust/internal/trust-level.mjs) (`evaluateRepoTrust`, `evaluateCategoryState`)
  - [`scripts/trust/index.mjs`](../../../scripts/trust/index.mjs) and [`scripts/trust/index.d.mts`](../../../scripts/trust/index.d.mts)
- **Sync commit:** `602a243d3abba89dd5adbc4538d8edf25ed65f53`

When a change modifies any covered file after the sync commit, run the check below before accepting the change. Move the sync commit forward only after confirming every property and scope assumption still matches the code.

## Properties checked (and the harm each prevents)

1. **`LedgerHashChainTamperEvidence` (105 checks across N=1..3 chains):** Exhaustively tests valid 1-, 2-, and 3-entry SHA-256 chains across all 7 categories and 8 outcomes, rejects mutations at every line (`prevHash`, invalid `category`/`outcome`, invalid 39-hex/non-hex `headSha`, malformed JSON, line deletion, swap, and duplicate insertion), and checks `OutcomeScoreMatchesCanonicalY` so a valid-hash terminal entry cannot forge `y` against `OUTCOME_SCORES[outcome]`. Prevents forged outcome histories from inflating earned-trust EMA scores without detection.
2. **`TrustStoreAntiSelfPromotionMatrix` (229 evaluations):** Exhaustively checks all 5 file-write tools across 2 hook envelopes, 6 protected path encodings (including Windows `\\?\`, relative traversal, and `~/`), and both `headless` modes, plus 23 obfuscated shell/CLI/server vectors (`bash -c`, `sh -c`, `pwsh -EncodedCommand`, `node -e`, `python3 -c`, `base64 | sh`, `rev | sh`, `xargs`, redirection, `Set-Content`, `scripts/mcp/server.mjs`, and all 7 mutating `scripts/trust/cli.mjs` subcommands including `repair-audit`), 8 MCP trust-mutation calls (`call_mcp_tool` and eager `mcp_astack_trust_*` across `apply_trust_settings` and `record_trust_outcome`), alongside read-only controls (`cli.mjs status`, `server.mjs --help/-h`, `get_trust_status`, normal workspace write). Prevents agents from self-promoting trust, invoking app-only trust mutations, or editing `${PLUGIN_DATA}/trust/**` even on `non_repo` workspaces.
3. **`EvidenceGateMergeAndPrContractMatrix` (555 evaluations):** Exhaustively tests 15 CLI and MCP actions (`git push`, `gh pr create/edit/merge`, `call_mcp_tool`, eager `mcp_*` tools) across `non_repo` silence and 9 receipt/evidence worlds (`missing_receipts`, `stale_sha`, `dirty_after_verify`, `fresh_no_verifier`, `fresh_verifier_no_rollback`, `fresh_verifier_blocked_residual`, `fresh_verifier_escalated`, `fresh_verifier_assertion_weakened`, `fresh_verifier_with_rollback_valid`), 2 `headless` modes, and 2 `prDescriptionContract.enabled` flags. Prevents unverified merges, bypassed PR proof contracts, headless interactive hangs (`force_ask`), and `non_repo` false positives.
4. **`ConversationModeIsolationBFS` (63 checks: 15 hostile ID rejections + 48 transitions over 8 reachable `(convA, convB, default)` states):** Verifies `resolveConversationModePath` rejects path traversal/control chars/invalid `repoId`s and explores reachable per-conversation toggles via `writeConversationModeAtomic`, `readConversationMode`, and `evaluateRepoTrust`. Prevents enabling Auto Mode in one chat (or legacy `default`) from leaking into sibling chats or uninitialized conversations.

## Scope and exclusions

- **Included:** Pure hash-chain verification, `parseHookPayload` + `evaluateTrustGate` + `isProtectedTrustShellCommand`, `evaluateEvidenceGate` merge/push/PR contract enforcement, and `sessions/<conversationId>.json` path containment + isolation.
- **Excluded:** Concurrent cross-process lock contention (`ledger.lock`, `settings.lock`, `session.*.lock`), process-spawned `gh`/`git` CLI execution, symlink creation on Windows, and full 7-category lifecycle transitions (covered by `verify-earned-trust-formal` and `scripts/test/outcomes.test.mjs`).

## How to run

Run from the repository root:

```bash
node --experimental-strip-types --disable-warning=ExperimentalWarning .agents/skills/verify-trust-boundary-formal/scripts/verify-trust-boundary.ts --json
```

Pass `--emit-mermaid <path>` to write the `%% provenance: formal-ts` `stateDiagram-v2` conversation-isolation chart for PR proof compilation (`pr-dossier.mjs`).

- **Exit `0` (`ok: true`):** All 4 properties hold across every checked state.
- **Exit `1` (`ok: false`):** Prints JSON `findings` with `property`, `subproperty`, plain-English `summary`, and exact `counterexample`. Never weaken an invariant in `verify-trust-boundary.ts` to make a failing check pass; report real bugs or confirm an intentional contract change via `/maintain-formal-verification-skill`.

## Verified baseline at sync commit `602a243`

At `602a243d3abba89dd5adbc4538d8edf25ed65f53` (extending `TrustStoreAntiSelfPromotionMatrix` for `scripts/mcp/server.mjs`, `repair-audit`, and MCP `apply_trust_settings` / `record_trust_outcome` denies), all 4 properties pass with `0` findings (`LedgerHashChainTamperEvidence` 105 checks, `TrustStoreAntiSelfPromotionMatrix` 229 checks, `EvidenceGateMergeAndPrContractMatrix` 555 checks, `ConversationModeIsolationBFS` 63 checks).
