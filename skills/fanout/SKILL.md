---
name: fanout
description: "Use for /fanout or when running 2 to 5 independent read-only sweeps, disjoint fixes, or competing approaches in parallel subagents."
---

# Fanout

Run $N$ independent tasks concurrently using Antigravity `invoke_subagent` without spinning up a full message-board swarm.

> [!NOTE]
> AStack names this lightweight runner **`/fanout`** so it never shadows Antigravity's built-in **`/swarm`**. See [`swarm-coordination.md`](../astack-mode/references/swarm-coordination.md) for the full tier matrix (`invoke_subagent`, `/boost`, native `/swarm`, `/teamwork`).

## Automatic Scale Routing

Start with `/fanout` regardless of batch size; never ask the user to count items or pick between subagents and Python pipelines manually:

| Observed Batch Facts | Automatic Route |
|---|---|
| `1` item | Execute directly in one focused worker (`invoke_subagent`) without fan-out overhead. |
| `2` to `9` independent items | Launch parallel `invoke_subagent` workers in one turn (`Workspace: "inherit"`, `"share"`, or `"branch"`). |
| `10` or more independent items | Automatically load `run-workflow` and invoke `run_workflow` on [`scripts/workflows/fanout-audit.py`](./scripts/workflows/fanout-audit.py) (`Args={"files": [...], "criteria": "..."}`) to keep the main context clean. |
| Dependent items needing peer handoffs or `@verifier` | Graduate automatically to native Antigravity `/swarm` per [`swarm-coordination.md`](../astack-mode/references/swarm-coordination.md). |

If the problem is *hard and tightly coupled* rather than cleanly divisible (race conditions, deep algorithmic defects, coupled refactors), use **`/boost`** instead of parallel fan-out.

## 1. Frame

Declare the shape, selection contract, isolation, and pinned inputs before spawning any worker:

- **Shape.** Declare whether the run is a `partition` (disjoint slices covering one whole), a `race` (competing independent arms solving one goal), or `mixed`.
- **Selection rule (for races).** Declare upfront before spawning: `first pass` (take earliest verified winner and cancel the rest), `rank all` (run all arms to completion and compare), or `best-of` (synthesize and land winner via `arena` criteria). Never pick a selection criterion after seeing outputs.
- **Isolation** (`principle-separate-before-serializing-shared-state`). Keep `Workspace: "inherit"` for read-only sweeps, `Workspace: "share"` for disjoint file writers, and `Workspace: "branch"` for competing `race` arms.
- **Pinned baseline and method.** Record exact `git rev-parse HEAD` SHA (`sha`) and explicit **measurement method** (exact command, sample count, unit, warm-up or interleaving order) whenever comparing timings, counts, or pass rates across workers.

## 2. Fan out

Launch all independent workers in one turn via `invoke_subagent`. Default model inheritance preserves your UI model and **Orchestrator** routing (honoring `~/.gemini/config/rules/astack-models.md` or `.agents/rules/astack-models.md` only if present):

- Code or verification slices (`TypeName: "self"`): omit `Model` (`"inherit"`), directing each worker to read `agents/astack-agent.md` plus `skills/astack-mode/SKILL.md`.
- Broad read-only sweeps (`TypeName: "research"`) or live browser checks (`TypeName: "browser"`): `Model: "flash"` (or `"inherit"`).

Give every worker:

1. Its exact slice, out-of-bounds files, pinned `git rev-parse HEAD` SHA, and measurement method.
2. The strict worker return contract (`<= 15` lines in chat, writing verbose command logs to an assigned scratch report file when given one):
   - Status matching role: builders (`astack-agent`) emit `DONE`, `DONE_WITH_CONCERNS`, `NEEDS_CONTEXT`, or `BLOCKED`; verifiers and review slices emit `PASS`, `ISSUES`, or `BLOCKED`.
   - Echoed commit SHA and measurement method actually executed.
   - Observed command outputs (`principle-prove-it-works`).
   - An `ISSUES` worker MUST report **every** provable defect found in its slice rather than stopping at the first failure.
   - A `BLOCKED` or `NEEDS_CONTEXT` worker states exact missing facts or prerequisites; never respawn an identical retry blindly on `BLOCKED`.

Wait reactively without polling (`invoke_subagent` wakes automatically).

## 3. Aggregate

1. **Audit protocol compliance first.** Verify each worker echoed the pinned commit SHA, followed the measurement method, and included real command output.
2. **Respawn once on missing metadata or skipped checks.** If a worker omitted its SHA or measurement method or skipped running checks, respawn that slice **once** with a corrective brief. If the respawn still omits required proof or returns `BLOCKED`, record an explicit coverage gap rather than guessing or silently shrinking scope.
3. **Apply declared selection and land safely.** Apply `first pass`, `rank all`, or `best-of` as framed in Step 1. Land chosen edits into the parent working tree **before** killing branch workers (`manage_subagents` `kill` deletes branched workspaces), then re-run full verification (`principle-prove-it-works`) on the merged workspace state.

## 4. Report

Return one compact report containing:

- **Frame.** Declared shape, selection rule (when racing), pinned SHA, and measurement method.
- **Slice verdicts.** Each slice's `PASS`, `ISSUES`, or `BLOCKED` status with echoed SHA and measured output.
- **Verified findings or winning arm.** Reproduced failures (with exact files and commands) or landed winning change plus post-merge proof.
- **Gaps and dropouts.** Any respawned slices, remaining unverified slices, or `BLOCKED` coverage holes.
