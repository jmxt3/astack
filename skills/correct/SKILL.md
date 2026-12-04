---
name: correct
description: "Use for /correct or whenever the operator repeats a correction and the repo should prevent that class of mistake permanently."
---

# Correct

The operator keeps correcting agents in this repo for the same mistakes. Change the repo so the next agent can't make them.

Assume every contributor is an agent that sees only the files it opened, copies the nearest example, and takes the shortest path that compiles. Design the repo so a change that looks right from one file is right for the whole repo.

## Find the mistake classes

First, read recent commits, reverts, review comments, agent instruction files, and comments that explain workarounds. Group the mistakes into classes. A class counts once it has happened twice.

## Fix each class at the highest level that works

1. **Eliminate it with architecture.** Give each piece of state one owner and each task one supported way. Hide internals so the wrong import fails. Replace hand-synced lists with one source of truth. Delete old ways and dead code an agent would copy.
2. **Enforce it with types so the bad state can't be written.** If bad code still compiles, add a lint or CI check whose error names the file, type, or function to use instead. If the pattern is already common, fail only when a change adds more.
3. **Test the behavior.** Fix or delete any test that still passes when the behavior it checks breaks, or that fails when only the internals change.
4. **Write docs or agent rules last, using an Implementation vs Review context-pressure split.** Nothing fails automatically when an agent skips prose. Route judgment-heavy review standards to `REVIEW.md` and Stage 5 reviewers (`pr-verifier`, `design-critic`, `security-auditor`), while keeping always-loaded steering files (`.agents/rules/`, `AGENTS.md`) minimal and durable via the `/learn` contract in [`plan-contract.md`](../astack-mode/references/plan-contract.md) (`learning_proposal.md` with `RequestFeedback: true` after exhausting architecture, types, lints, and tests). Enforce **Tool Economy** (replace recurring multi-step CLI lookups with one script), **Navigation Pointers** (short pointers over copied excerpts), and **No-op Pruning** (delete rules restating default model behavior) in every steering update.

## Fix and prove

Then fix the most frequent classes now, one commit each. Prove each new check fails on a real past mistake. Run the same command locally and in CI. Exceptions go on the offending line with a reason, an expiry date, and a human's approval.

## Keep the rule table

Last, keep a table in the agent instruction file (`.agents/rules/` or `AGENTS.md`) that pairs each rule with what enforces it. When the operator corrects you, propose the rule update via the `/learn` contract (`learning_proposal.md`) once higher enforcement levels are exhausted. If the rule was already there and nothing enforces it, that's a repeat, so fix it at the highest level in the same change. Drop a rule once its mistake can't happen.

**Reply:** each class with its evidence, the level you picked, and why a higher level didn't work.
