---
name: principle-prove-it-works
description: "Apply after completing a task, before declaring done. Verify against the real artifact (run the feature, read the actual value, inspect the diff), not a proxy, self-report, or 'it compiles.'"
disable-model-invocation: true
---

# Prove It Works

Verify every task output by checking the real thing directly. Do not infer from proxies, self-reports, or "it compiles."

**Why:** Unverified work has unknown correctness. Indirect verification (file mtimes, output freshness, agent self-reports, cached screenshots) feels cheaper than direct observation. Acting on a wrong inference costs far more than checking the source.

Check the real thing, not a proxy:
- Check process liveness directly, not indirectly through derived state
- Read the actual value, not a cached or derived representation
- When verification fails, suspect the observation method before suspecting the system

## Verification Evidence Gate

| Claim | Requires | Not Sufficient |
| --- | --- | --- |
| Tests pass | Fresh post-edit test run command and `0` exit output | Earlier green run, single-file pass on multi-file edit |
| Linter or validator clean | Exact validator command run after final edit with `0` errors | Paraphrased check or typecheck-only pass |
| Bug fixed or behavior live | Direct execution on matching CLI/UI/repro surface passing | Code reading, `"should pass"`, `"probably fixed"`, `"seems to work"` |

Ban hedging phrases (`"should pass"`, `"probably fixed"`, `"seems to work"`) before running fresh post-edit verification on the current `HEAD`.

## Script the check when you can

The strongest proof is a deterministic script that re-runs the same comparison, not a one-time eyeball. Write the script, run it, and keep its output as an artifact a reviewer can re-run instead of trusting your word.

Keep the artifact visible for the human. Commit it only for large or complex work where the trail has to be auditable later, like a big port or migration (the **show-me-your-work** skill).
