---
name: review-pr
description: "Auto-route colleague PR reviews (1 PR, any-size queue, or PR stack) from git/GitHub facts, choosing /teach, /interrogate, /blast-radius, /security-audit, /fanout, /run-workflow, or /swarm automatically. Use for reviewing colleague PRs; use /pre-pr for your own branch proof gate."
---

# Auto-Routed Colleague PR Review (`/review-pr`)

Review colleague pull requests without guessing thresholds or chaining commands by hand. One pre-flight inspection of real git and GitHub facts selects and runs the exact read-only review sequence automatically.

## 1. Inspect Facts and Compute the Route

Run the deterministic router script with `--json` first (passing `--prompt` with the user's request, plus `--prs` when numbers were supplied):

```bash
node "<skill-dir>/scripts/route-pr-review.mjs" --cwd "<repo>" --prompt "<user-prompt>" --json
```

Read the emitted `PrReviewPlan` fields: `topology`, `executionMode`, `prCount`, `stackOrder`, `sequence`, `skippedOptional`, `facts`, and `summaryLine`.

## 2. Print the Auto-Route Decision

Before spawning reviewers, print one concise line stating the chosen route and observed facts:

`Auto-Route Decision: <summaryLine>`

## 3. Execute the Routed Sequence Read-Only

Keep the parent working tree clean of tracked edits across every path (`principle-prove-it-works`).

1. **`executionMode === "needs_target"`**: No open review PRs or local branch diff was found. Ask the user which PR number, URL, or branch to review (or report `gh` authentication status if offline).
2. **`executionMode === "direct"` (1 PR)**: Execute every step in `sequence` in order:
   - Run [`/teach`](../teach/SKILL.md) first when `largeOrUnfamiliar` (or explicit request) triggered it.
   - Always run [`/interrogate`](../interrogate/SKILL.md) in read-only mode to reproduce real defects and drop style noise.
   - Run [`/blast-radius`](../blast-radius/SKILL.md) when `touchesSharedContract` triggered it.
   - Run [`/security-audit`](../security-audit/SKILL.md) (`Guidance` mode) when `touchesSecurityBoundary` triggered it.
3. **`executionMode === "fanout"` (2 to 9 independent PRs)**:
   - Fetch pull request refs (`git fetch origin '+refs/pull/*/head:refs/remotes/origin/pr/*'`) when reviewing remote PRs.
   - Run [`/fanout`](../fanout/SKILL.md) with one isolated `Workspace: "branch"` reviewer per PR returning `PASS`, `ISSUES`, or `BLOCKED` with real command output.
   - Automatically run `/interrogate` (plus triggered `/blast-radius` or `/security-audit`) on every PR flagged `ISSUES` without asking the user to run a second command.
4. **`executionMode === "run_workflow"` (10 or more independent PRs)**:
   - Load Antigravity's `run-workflow` skill and invoke `run_workflow` on [`scripts/workflows/pr-queue-triage.py`](./scripts/workflows/pr-queue-triage.py) passing `Args={"prs": [...], "cwd": "<repo>"}`.
   - Automatically run `/interrogate` on the highest-risk `ISSUES` PRs returned by the ranked report.
5. **`executionMode === "swarm"` (PR stack)**:
   - Follow [`swarm-coordination.md`](../astack-mode/references/swarm-coordination.md) using native Antigravity `/swarm` with one `workspace: "branch"` reviewer per PR in `stackOrder`, plus an independent `@verifier` that reruns every candidate break across shared contracts.

## 4. Report

Return a single structured review summary containing:

- **Auto-Route Decision.** Exact `summaryLine`, observed diff/queue facts, and any skipped optional checks with reasons.
- **Verified Findings.** Live-reproduced bugs or ranked per-PR verdicts (`PASS`, `ISSUES`, `BLOCKED`) with exact commands and observed output.
- **Cleared & Dropped.** Checks that passed and unverified claims filtered out.
- **Suggested Review Action.** Approve, request changes with paste-ready reproduction commands, or inspect remaining blocked items.
