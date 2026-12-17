---
name: pre-pr
description: "Compile a visual multi-axis Pre-PR proof dossier (Blast-Radius Risk Tiers 0-3, screenshots, pr-verifier + worktree prove-test, design-critic, conditional security-auditor) capped at 3 rounds before opening or updating a PR. Use for /pre-pr."
disable-model-invocation: true
---

# Pre-PR Check Workbench (`/pre-pr`)

Compile a deterministic multi-axis visual review dossier in Markdown, Mermaid, and screenshot carousels paired with Antigravity's native Review pane and parallel read-only Stage 5 auditors (`pr-verifier` + disposable-worktree `prove-test.mjs`, `design-critic`, and conditional `security-auditor`). Never generate throwaway HTML dashboards or sidecar servers.

## 1. Compile Initial Evidence and Visual Dossier

When the bundled `astack_trust` MCP server is connected, the **parent** conversation (never a read-only subagent) calls `compile_pr_dossier` directly, which renders the interactive PR Dossier card inline in Antigravity App (while the `AStack` sidecar panel's Dossier view lets reviewers inspect clusters and multi-axis verdicts anytime) and returns plain Markdown in CLI. Otherwise, or when producing GitHub PR bodies, run [`scripts/pr-dossier.mjs`](./scripts/pr-dossier.mjs) against the target branch and base ref (pass `--screenshots` for any UI images captured during `control-ui` or `design-audit`):

```bash
node "<skill-dir>/scripts/pr-dossier.mjs" \
  --base origin/main \
  --artifact-dir "<artifact-dir>" \
  --out "<artifact-dir>/pr-review.md" \
  --json
```

For GitHub PR descriptions, pass `--format github` (with optional `--proof-manifest`, `--statechart`, `--feature-map`, `--repo-url`, and `--merge-body`) to emit a `PASS`/`FAIL`/`SKIP`/`UNREACHABLE` verification table and a single-line bot metadata comment inside `<!-- astack:pr-proof:start/end -->` markers, plus an earned `stateDiagram-v2` statechart when changing state machines, protocols, or formal verifiers. Validate any PR body file or stdin stream with `--check-pr-body <file|->`.

If UI screenshots were captured outside `<artifact-dir>`, keep intermediate/debug theme captures inside `<artifact-dir>/scratch/` and copy only curated proof screenshots into `<artifact-dir>/` (`write_file`, `UserFacing: true`, `RequestFeedback: false`) when embedding them in `pr-review.md` or `walkthrough.md` so the Timeline collapses them into a single `Visual Captures` gallery without cluttering the step list.

## 2. Parallel Stage 5 Multi-Axis Fan-Out

Run the independent read-only Stage 5 evaluators in parallel (`Workspace: "inherit"`, flat delegation `depth <= 1`, strictly headless — none may edit repo files or call interactive MCP App tools):

1. **Empirical verifier (`pr-verifier`) + disposable-worktree `prove-test.mjs`:**
   - Read `REVIEW.md` and `GLOSSARY.md` strictly from the base ref (`git show <base>:REVIEW.md`).
   - Spawn `pr-verifier` (`agents/pr-verifier.md`) with the base ref, `evidence.json` path, and `skills/pre-pr/scripts/findings-schema.json`.
   - When non-test implementation changes have targeted tests, run disposable-worktree mutation proof:
     `node skills/pre-pr/scripts/prove-test.mjs --base origin/main --record --artifact-dir "<artifact-dir>" --json -- <targeted-test-command>`
     (`prove-test.mjs` executes inside a disposable temp git worktree, never mutating the main working tree, so parallel readers never race.)
   - Persist validated output via `record_review_report` (MCP) or `--record-report findings --input -` (CLI) — **never** call `write_file` directly on `<artifact-dir>/astack-trust/*.json`.
2. **Adversarial architecture critic (`design-critic`):**
   - Spawn `design-critic` (`agents/design-critic.md`) with the base ref and `skills/pre-pr/scripts/critique-schema.json`.
   - Keep `design-critic` strictly orthogonal: it hunts assumption propagation, abstraction bloat, hidden behavior shifts behind green tests, blast radius, and comprehension debt without re-running tests or emitting style nits.
   - Persist validated output via `record_review_report` (`kind: "critique"`) or `--record-report critique --input -`.
3. **Conditional security auditor (`security-auditor`):**
   - Spawn `security-auditor` (`agents/security-auditor.md`) whenever the diff touches auth, crypto, untrusted parsing/network/shell boundaries, hooks, `scripts/trust/**`, `.agents/**`, `REVIEW.md`, `sidecar.json`, `mcp_config.json`, dependencies, secrets, or Tier 2/3 files.
   - Persist validated output via `record_review_report` (`kind: "security"`) or `--record-report security --input -`.
4. **Re-compile multi-axis dossier (no score merging):**
   - Every report carries `plainSummary`, and every finding or smell carries `plain` (`problem`, `fix`) and, where one symbol owns the problem, `symbol`. The card leads with those words, and it lists a problem once when different reviewers name the same `symbol` in the same file. Keep the reviewers independent: never show one reviewer another's report, and never rewrite their words yourself.
   - Confirm `git status --short` in the parent workspace remains clean of auditor edits.
   - Re-run `compile_pr_dossier` in the parent conversation (rendering the unified multi-axis Review Findings PR Dossier card inline while the `AStack` sidecar Dossier view reflects all attached reports) and `pr-dossier.mjs` passing `--findings`, `--critique`, and (when run) `--security-findings`. Each axis renders separately without merging or reranking verdicts; `critic.position === "oppose"`, `prove-test: FAILED`, or any `security` `important` finding blocks `autoMergeEligible`.

## 3. Remediation Loop (3-Round Cap)

- If `pr-verifier` reports `FAIL`, `design-critic` returns `oppose`, `prove-test` returns `FAILED`, or `security-auditor` reports an `important` finding, fix the verified issue, rerun verification, and re-run `/pre-pr` up to `maxReviewRounds` (default `3`).
- At round 3 failure (or after two disproven hypotheses), stop autonomous retries (`roundState: "escalated"`) and escalate to the human reviewer with `<artifact-dir>/pr-review.md`. Start one more round only when the human approves it in chat; the dossier card's fix prompt states that approval. It covers only the round and the numbered list in that prompt. Before editing, compare the SHA-256 prefix of each report file named there, and re-run each listed check that has no report. Ask again if a file changed or has no fingerprint, if a check now fails for a reason other than its recorded result, or if a later round already ran.

## 4. Human Review Gate

Present the Risk Tier (`Tier 0..3`), `Freshness`, orthogonal multi-axis verdicts (`Verifier | Prove-Test | Critic | Security`), `Auto-Merge Eligible` flag, and a direct link to `<artifact-dir>/pr-review.md`. Handle interactive and autonomous runs explicitly:

- **Interactive mode (default, Tier 1–3 PRs or Tier 0 without opt-in auto-merge):** Write `<artifact-dir>/pr-review.md` with `UserFacing: true, RequestFeedback: true`, then call native `ask_question` (`questions.length === 1`, unnumbered choices with `(Recommended)` first, e.g. proceed to open/merge PR, fix remaining findings first, or inspect a specific cluster) in the main conversation so Antigravity natively pauses, displays its pending-input indicator, and fires desktop/Remote Control notifications.
- **Full-autonomy / Auto Mode (`/goal`, `autopilot-full`, `autopilot-stack`, Auto Mode full automation, or Tier 0 when `.agents/risk-policy.json` sets `allowTier0AutoMerge: true` and `humanGates.prReview: "tier0-auto"` with all proof checks green):** Never block. Update `compile_pr_dossier` non-blockingly, write `<artifact-dir>/pr-review.md` with `UserFacing: true, RequestFeedback: false`, skip `ask_question`, and proceed automatically when all axes pass (pausing on `roundState: "escalated"`, `critic: oppose`, `prove-test: FAILED`, `security: important`, or an unauthorized irreversible action).

When the AStack Timeline sidecar is enabled in an Antigravity App session and the pill has not yet appeared in this conversation, close with `[AStack Timeline](sidecar://astack/astack_timeline/)` on its own line.
