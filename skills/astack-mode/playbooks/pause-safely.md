### Pause safely

**You own a clean stop. Leave a checkpoint a cold-start agent can resume from.** This is explicit only. On "keep going", "going to bed, keep going", or "don't stop", do not pause.

## Phase Boundary Decision Tree

When finishing a coherent phase or approaching context limits, choose among five options rather than continuing blindly or resetting impulsively:

| Situation | Action | Why |
| --- | --- | --- |
| Current task still clear, context fresh | `Continue` | Lowest overhead; momentum intact |
| Completed clean local phase commit, next task independent | Fresh session + short re-seed | Drops stale tool output with zero state loss |
| Stepping away or handing work to a fresh session | `handoff` (steps 1 to 4 below) | Writes durable resume doc off-context |
| Independent exploratory sweep or isolated slice needed | `Subagent` (`invoke_subagent`) | Keeps noisy logs out of parent context |
| Long active trajectory needing mid-stream trimming | `/compact` | Summarizes history without dropping loaded session state |

Treat durable repo artifacts (`git log`, `implementation_plan.md`, `plan-progress.md`, passing test runs) as **Primary sources**; treat old chat summaries and handoff prose as **Secondary pointers** that must be verified against Primary sources on resume.

## Creating a Clean Stop / Portable Handoff

1. Stop at a safe boundary. Finish the current atomic step or back out of it. Start nothing new, and cancel any nested subagents.
2. Take no irreversible action to pause. No PR and no push unless you already had one out.
3. Make the work durable. Commit uncommitted edits as one clear `wip:` commit on the current branch so nothing is lost. If the tree is broken, say so in the commit body in one line.
4. Write the resume note off-context. Capture intent, what you were doing, progress and what is verified (by pointer to commits, `implementation_plan.md`, diffs, and `show-me-your-work` trails rather than duplicating their contents), current state, `Suggested skills` to load on resume, next steps, key files, and gotchas. Replace any tokens, keys, or auth strings with `<REDACTED>` before saving to `<appDataDir>/brain/<conversation-id>/scratch/<slug>-resume.md` (or OS temp dir) so a fresh session can pick it up safely.

**Reply:** where you are in the loop, what's on disk versus still in your head (paths, no diff dumps), the commits you made and whether the tree is clean, and the first action on resume. This is a pause, not a final report.
