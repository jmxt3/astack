# Review colleague PRs at scale with automatic routing

Review single PRs, queues of any size, and stacked PRs without counting items or choosing commands manually. Invoke [`/review-pr`](../../skills/review-pr/SKILL.md) (or open the AStack sidecar's **Review PR** mode). Behind the scenes, [`route-pr-review.mjs`](../../skills/review-pr/scripts/route-pr-review.mjs) inspects PR count, `baseRefName -> headRefName` branch links, diff size, exported contract changes, and security-sensitive paths, then executes the right sequence read-only and keeps only live-reproduced findings.

## Review one PR automatically with `/review-pr`

Suppose a colleague asks you to review `PR #214` (pagination change), `PR #219` (shared `serializeEvent()` helper), or `PR #223` (800-line unfamiliar worker rewrite).

1. Run `/review-pr` against the PR or checked-out worktree:

   ```text
   /review-pr Review PR #214 skeptically and run any needed checks automatically.
   ```

2. Inspect the `Auto-Route Decision` header and verified output:

   - **Always runs [`/interrogate`](../../skills/interrogate/SKILL.md)** in isolated branch workspaces, rerunning every candidate bug in the parent and dropping unverified claims.
   - **Auto-adds [`/teach`](../../skills/teach/SKILL.md)** when the diff is large or cross-cutting (`>= 300` LOC, `>= 8` non-test files, or `>= 4` top-level areas), mapping the state flow and git history before bug hunting.
   - **Auto-adds [`/blast-radius`](../../skills/blast-radius/SKILL.md)** when shared helpers, APIs, schemas, or exported contracts change, proving downstream caller safety with real code.
   - **Auto-adds [`/security-audit`](../../skills/security-audit/SKILL.md)** when auth, secrets, hooks, trust/governance, or untrusted input paths change.

## Triage any PR queue automatically with `/review-pr`

Whether your morning queue has `3` PRs or `14` PRs, use the same prompt without counting or switching commands:

```text
/review-pr Triage all open PRs requesting my review and run deep bug checks on any PRs flagged ISSUES.
```

**How automatic queue scaling works.**

- **2 to 9 independent PRs:** `route-pr-review.mjs` routes to [`/fanout`](../../skills/fanout/SKILL.md) in isolated branch workspaces, then automatically escalates PRs flagged `ISSUES` into `/interrogate` (plus triggered `/blast-radius` or `/security-audit`).
- **10 or more independent PRs:** `route-pr-review.mjs` automatically switches to `/run-workflow` with [`pr-queue-triage.py`](../../skills/review-pr/scripts/workflows/pr-queue-triage.py), evaluating every PR in parallel and printing one ranked verdict list without filling your main context window (`principle-guard-the-context-window`), then running `/interrogate` on top `ISSUES` PRs.

## Review stacked PRs automatically with `/review-pr`

When `PR #240`, `#241`, and `#242` form a dependent branch chain (`#241` targets `#240`'s branch), `/review-pr` detects the `baseRefName -> headRefName` chain and orders them topologically:

```text
/review-pr Review stacked PRs #240, #241, and #242 end-to-end.
```

**Visible result.** `route-pr-review.mjs` selects native `/swarm` with one reviewer per PR in isolated branch workspaces plus an independent `@verifier` worker that reruns every candidate break across shared contracts (`principle-prove-it-works`).

## Run one check manually when needed

The **Review PR** sidecar panel keeps a collapsed **Run one check manually** drawer if you ever want a single standalone pass directly:

- [`/teach`](../../skills/teach/SKILL.md) to explain a large diff without bug hunting.
- [`/interrogate`](../../skills/interrogate/SKILL.md) for direct skeptical bug reproduction.
- [`/blast-radius`](../../skills/blast-radius/SKILL.md) to verify downstream callers and wire formats.
- [`/security-audit`](../../skills/security-audit/SKILL.md) for a targeted trust-boundary review.

Back to [Hands-on daily tutorials](./README.md) or [AStack User Guide](../user-guide.md).
