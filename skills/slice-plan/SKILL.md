---
name: slice-plan
description: Break a spec or feature into vertical, atomic engineering tasks (<= 5 files each, S/M scope) with a Mermaid dependency DAG, verification checkpoints, and oracle-first migration rules. Use for /slice-plan or inside /plan.
disable-model-invocation: true
---

# Slice Plan

Decompose a confirmed goal or specification into an ordered, vertically sliced implementation plan where every task is small enough to review and revert cleanly, verifiable on its own, and sequenced along explicit dependency frontiers.

Pairs directly with the [`/plan` contract](../astack-mode/references/plan-contract.md) and [`multi-phase-plan.md`](../astack-mode/playbooks/multi-phase-plan.md).

## 1. Vertical Slicing Rules

1. **Slice vertically, never horizontally.** Each task cuts end-to-end through the real contract, implementation, caller, and test for one cohesive behavior. Never schedule "write all schemas in Task 1, all logic in Task 2, all tests in Task 3."
2. **Cap every task at `<= 5` files.** If a task touches more than 5 files (excluding generated artifacts rebuilt by a single script), split it along a clean seam before presenting the plan.
3. **Size every task `S` or `M`.**
   - `S`: 1–2 files, one clear contract or behavior change, fast local test.
   - `M`: 3–5 files, one cohesive vertical slice with tests and caller wiring.
   - `L`: **Split before approval.** An `L` task hides unexamined coupling or missing seams.
4. **One task or phase = one atomic commit.** Every checkpoint must leave the repository compiling and passing tests with zero half-wired callers.

## 2. Migration Oracle-First Rule

When refactoring, migrating, or replacing existing behavior:
- **Task 1 MUST build or freeze the oracle first** (characterization tests, golden input/output fixtures, equivalence harness, or `/statechart` trace) on the unmodified code before changing production behavior.
- Never delete legacy paths until all callers pass against the frozen oracle (`principle-migrate-callers-then-delete-legacy-apis`).

## 3. Required Task Card Format

Every task in `implementation_plan.md` must declare:

- **Title & ID:** e.g., `Task 1.1: ...`
- **Description:** concrete behavior delivered and boundary respected.
- **Files (`<= 5`, scope `S` | `M`):** explicit list tagged `[NEW]`, `[MODIFY]`, or `[DELETE]` with the substance of each edit.
- **Dependencies:** upstream task IDs or `None`.
- **Acceptance Criteria:** checkable `- [ ]` statements verifiable from code or command output.
- **Verification:** exact runnable command(s) proving the slice works.

## 4. Dependency DAG, Checkpoints & Pipeline Rail

1. **Mermaid DAG:** Include a `flowchart TD` or `flowchart LR` graph making parallel frontiers and phase checkpoints obvious at a glance. Tasks with no mutual dependencies form one parallel frontier suitable for `/fanout` or `/swarm`.
2. **Checkpoints every 2–3 tasks:** Place a named verification checkpoint after each phase or frontier running real tests, validators, and architecture/surface checks before advancing.
3. **Risks table:** List concrete technical and rollout risks with deterministic mitigations.
4. **Pipeline rail & human gates:** Map the plan onto AStack's 6-stage rail (`1. Understand & Align` -> `2. Implementation Plan` -> `3. Build & Guard` -> `4. Clean & Harden` -> `5. Live Proof & AI Review` -> `6. Visual PR Review & Merge`) and embed the three Post-Approval Finish Gates from [`plan-contract.md`](../astack-mode/references/plan-contract.md).

## 5. Anti-Rationalization Table

| Rationalization | Why It Fails | Required Action |
|---|---|---|
| "Tests belong in a final cleanup task" | Deferring tests hides contract errors across every earlier task | Co-locate targeted behavioral tests inside every vertical slice |
| "Splitting this 9-file task adds overhead" | Jumbo tasks resist review, bisecting, and clean revert | Split along module or phase boundaries until every task is `<= 5` files |
| "We can skip the oracle; the migration is simple" | Undocumented edge cases break silently without a baseline | Freeze characterization tests or golden outputs in Task 1 first |
| "Everything is linear, no DAG needed" | Implicit dependencies cause merge conflicts and missed parallelism | Draw the Mermaid DAG so serial constraints and parallel frontiers are explicit |
| "Acceptance criteria are obvious from the title" | Ambiguous criteria invite scope drift and unverifiable claims | Write checkable criteria paired with a concrete verification command |
