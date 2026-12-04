# Antigravity Multi-Agent Orchestration & Swarm Coordination

AStack integrates its verification-first workflows natively with Google Antigravity's orchestration tiers and native slash commands ([native-commands.md](./native-commands.md)).

## 1. Lean 6-Agent Roster (<= 900B Subagent Budget)

AStack keeps one primary orchestrator plus five permanent subagents (totaling `<= 900` description bytes enforced by `scripts/catalog.json` + `scripts/validate-astack.mjs`) paired with Antigravity built-ins (`research`, `browser`, native Plan Mode):

| Agent | Role & Scope | Isolation & Policy |
|---|---|---|
| `astack-engineer` (`mainAgent: true, subagent: false`) | Primary Trust-First Auto Mode orchestrator; sole owner of `ask_question`, planning gates, and Stage 5 synthesis | `sandbox`, `inheritCustomizations: true` |
| `astack-agent` (`subagent: true`) | Vertical-slice Builder with co-located `/tdd`, `/deslop`, and `TESTS_ARE_LOAD_BEARING`; never self-grades PRs | Inherits context; spawn fresh per slice |
| `comment-sicko` (`subagent: true`) | Comment-cleanup auditor for `/no-comments`; deletes narration/workaround comments and flags guilty symbols `MUST KILL` | `inheritCustomizations: false` |
| `pr-verifier` (`mainAgent: true, subagent: true`) | Read-only fresh-context empirical verifier; audits base `REVIEW.md`, `done_when`, tests, and disposable-worktree `prove-test` -> `findings.json` | `inheritCustomizations: false`, `sandbox`, omits `tools:` |
| `design-critic` (`subagent: true`) | Read-only adversarial architecture critic; hunts assumption propagation, abstraction bloat, hidden behavior shifts, and comprehension debt -> `critique.json` | `inheritCustomizations: false`, `sandbox`, omits `tools:` |
| `security-auditor` (`subagent: true`) | Conditional read-only security auditor wired to `skills/security-audit`; audits trust boundaries, OWASP/LLM Top 10, secrets, CVEs, `.agents/boundaries.json` -> `security-findings.json` | `inheritCustomizations: false`, `sandbox`, omits `tools:` |

### Conditional `security-auditor` Triggers

Always include `security-auditor` alongside `pr-verifier` and `design-critic` in Stage 5 whenever the diff touches:
- Authentication, authorization, sessions, cryptography, or access control
- Untrusted input parsing, network/HTTP/IPC/MCP/shell boundaries, or SQL/command builders
- Governance/trust surfaces (`REVIEW.md`, `hooks.json`, `scripts/hooks/**`, `scripts/trust/**`, `.agents/**`, `sidecars/*/sidecar.json`, `mcp_config.json`)
- Dependencies (`package.json`, lockfiles), secrets handling, or any Tier 2 / Tier 3 risk change

## 2. Choose the Right Execution Tier

| Problem Topology | Antigravity Mechanism | When to Choose It |
|---|---|---|
| Focused, self-contained side task or 2-5 lightweight slices | `invoke_subagent` (`TypeName: "astack-agent" \| "comment-sicko" \| "pr-verifier" \| "design-critic" \| "security-auditor" \| "research" \| "browser"`) or `/fanout` | Exploration, live UI check, comment audit, Stage 5 multi-axis evaluation, targeted slice, or `/how`, `/why`, `/arena`. Parent aggregates and keeps main context clean (**principle-guard-the-context-window**). |
| Same task across many files, or staged phases with structured outputs | `/run-workflow` (`run` mode: `run-workflow` skill + `run_workflow`) | Programmatic Python orchestration using `parallel()` and `pipeline()` across N items or sequential phases (All plans). |
| Hard, coupled problem across shared code | `/boost` (`recommend` mode) | Race conditions, flaky tests, perf optimization, algorithmic work, or coupled refactors where hypotheses are challenged, fixed, and re-verified across rounds (Paid plans). |
| Broad, cleanly divisible work across files, packages, PRs, or test suites | Native Antigravity `/swarm` (`run` mode: `swarm` skill + `swarm`, `post_message`, `read_board`, `swarm_wait`) | Parallel implementation across separate modules, N-lane verification gauntlets, PR autopilot queues, and multi-worker audits with an independent `@verifier` on a live message board (All plans). |
| Long-horizon, multi-milestone program (hours to days) | `/teamwork` + `/goal` (`recommend` mode) | Repository-wide migrations, formal proofs, or multi-PR programs needing upfront `/grill-me` scoping, `/architect` type sketches, milestone audit gates, and persistent `show-me-your-work` decision logs until completion. |

## 3. Flat Delegation & Context-Pointer Briefs (`invoke_subagent`)

- **Flat delegation depth:** Keep delegation strictly flat (`depth <= 1` for `invoke_subagent`, and `<= 2` only for `/swarm` coordinator -> workers). Subagents never recursively spawn nested trees of subagents, and builder workers never spawn their own nested reviewer subagents (independent reviewers run strictly at coordinator level).
- **Pre-flight cross-task interface scan:** Before dispatching Task 1, check declared `Produces` / `Consumes` interfaces across parallel or adjacent tasks to confirm identical file paths, exported symbol names, and schema keys.
- **Small same-shape batching:** Batch multiple tiny, same-shape cross-file edits (such as mechanical 1-line updates or repetitive header additions) into one focused worker instead of paying per-slice orchestration overhead per file.
- **Anti-pre-judging rule for reviewers:** Never tell an evaluator what to overlook or minimize. Omit phrases like `"do not flag"`, `"at most minor"`, or `"the plan chose"` from reviewer briefs so `pr-verifier`, `design-critic`, and `@verifier` judge independently.
- **Context-pointer handoffs:** Pass crisp pointers (absolute file paths, symbol names, commit SHAs `<base>...HEAD`, owned/out-of-bounds globs, scratch report output path, and the exact verification command) rather than pasting raw conversation transcripts or entire files into briefs. Keep worker chat replies `<= 15` lines using `DONE | DONE_WITH_CONCERNS | NEEDS_CONTEXT | BLOCKED` with verbose command logs written to the scratch report file.
- **Role & persona:** Pass `TypeName: "astack-agent"` for vertical-slice builds (falling back to `"self"` reading `agents/astack-agent.md` + `skills/astack-mode/SKILL.md` only if plugin agents are unavailable), `comment-sicko` for comment sweeps, `pr-verifier` + `design-critic` (+ conditional `security-auditor`) for Stage 5 evaluation, `research` for read-only sweeps, and `browser` for interactive UI flows (built-in zero-focus-theft parallel browser on App `v2.30.0+` personal accounts, or Chrome `v144+` DevTools MCP on CLI/Enterprise; see [`control-ui`](../../control-ui/SKILL.md)).
- **Workspace isolation:** Keep `Workspace: "inherit"` for read-only explorers and Stage 5 evaluators (`pr-verifier`, `design-critic`, `security-auditor` never mutate the working tree; `prove-test.mjs` uses a disposable temp worktree). Use `Workspace: "share"` for parallel authors editing separate files, or `Workspace: "branch"` for speculative `/arena` candidates.
- **No polling & fresh delegates by default:** `invoke_subagent` notifies automatically on completion. Start a fresh delegate per discrete slice; reuse via `send_message` only when that delegate owns costly live state (running dev server, active browser session, or uncommitted WIP).

## 4. Native `/swarm` Coordinator Contract

AStack names its lightweight parallel subagent runner [`/fanout`](../../fanout/SKILL.md) (`skills/fanout/`) so Antigravity's built-in `/swarm` is never shadowed. When running a native Swarm:

1. **Name & structure the board**:
   - Call `swarm{action: "title", title: "<short descriptive title>"}`.
   - Choose clear role names (`worker-1`, `frontend-ui`, `api-fix`, `verifier`, `monitor`).
   - Add concurrent writers with `workspace: "share"` (or `"branch"` for independent PR clones) so authors never overwrite each other (**principle-separate-before-serializing-shared-state**).
   - Keep readers, reviewers, and `@verifier` workers on `workspace: "inherit"` unless they need an isolated checkout of a worker's branch.
2. **Write self-contained context-pointer `@mention` briefs**:
   - Workers start fresh with zero view of the coordinator's conversation history (unless `fork: "<member>"` is explicitly set).
   - Every brief MUST state: (a) user goal & problem (**Why**), (b) exact owned files/directories and out-of-bounds files, (c) required read of `agents/astack-agent.md` and `skills/astack-mode/SKILL.md`, (d) concrete empirical done predicate (`control-ui`, `control-cli`, `node --test`, build/lint command), and (e) instruction to report back `@coordinator` on the board with `#seq` evidence.
3. **Independent `@verifier` gate (mandatory before landing)**:
   - Spawn at least one `@verifier` for every 2 to 4 author workers with `workspace: "inherit"`, leaving `model` unset by default so it inherits the session's active model / **Orchestrator** (or selecting a distinct live model family with available `quota_remaining` via `swarm{action: "models"}` when cross-family verification is wanted or configured).
   - Authors self-check; `@verifier` proves behavior end-to-end on the real surface without trusting author summaries (**principle-prove-it-works**).
   - On `@verifier` FAIL (or reviewer issues), apply **fix-loop escalation**: for rounds 1 to 2, resume the original author worker (`send_message` / board mention) with scoped fix-diff re-review; at round 3, dispatch a fresh-context worker or higher-capability model with the prior scratch report file; at the loop cap, adjudicate and record the outcome explicitly (never silently discard unresolved findings).

### Compaction-Surviving Plan Progress & Rulings Ledger

For multi-task orchestrated or `/swarm` runs, append durable one-line state entries in `<artifact-dir>/scratch/plan-progress.md` (or record decision rows in an active `show-me-your-work` TSV log if one is already tracking the run) after every task and ruling so context compaction never loses progress:

- `Task N: complete (<base7>..<head7>)`
- `Ruling: <decision>. Why: <reason>. Cost if wrong: <risk>.`
- `minor (deferred): <one-liner>`

At completion, roll up every ledgered entry into `## Rulings Made` and `## Deferred Minors` inside `walkthrough.md`.
4. **Long-running swarms (`@monitor` & reactive wakeups)**:
   - Wait for worker updates via `swarm_wait` (or end your turn cleanly after posting kickoff messages; never sleep-poll in a shell loop).
   - For multi-hour swarms, spawn a dedicated `monitor` worker using the `swarm_monitor` discipline to detect stalls and wake the coordinator.
5. **Land before `kill`**:
   - Calling `swarm{action: "kill", name}` permanently terminates the worker and **deletes its `share` or `branch` workspace**.
   - Always cherry-pick, merge, or push verified worker changes before killing author workers.

### Swarm Overview Panel (`swarm_pane`)

Load Antigravity's built-in `swarm_pane` skill whenever coordinating a `/swarm` so Antigravity's Swarm Overview UI displays structured progress without spawning a narrator worker:

1. Immediately after adding workers, write `<appData>/brain/<your conversation id>/.system_generated/swarm/plan.json` containing:
   - `goal`: `{ "title": "<4-8 words>", "line": "<at most 12 words>" }`
   - `tasks`: map from each worker name to a short summary of its owned slice
   - `threads`: 1 to 6 outcome-grouped threads (`{ "id", "title", "goal", "tasks": [...] }`) covering every worker
2. Rewrite `plan.json` only when workers are added, moved, or the swarm goal changes (live status comes from board posts).
3. For visible UI or layout work, instruct each UI-verifying worker in its brief to save full-window consistent-theme screenshots inside its own `<appData>/brain/<worker-conv-id>/` folder and report each milestone step on its own post line:
   `Screenshot: <absolute path> | <what changed in at most 10 words>`

## 5. Model Routing (UI Picker & Orchestrator First)

- **Default inheritance (`inherit`).** Omit `Model` on `invoke_subagent` and omit `model` on `swarm{action: "add"}` so workers follow your Antigravity UI model selector (**Orchestrator (Neon)**, **Orchestrator (Carbon)**, **Orchestrator (Argon)**, effort levels, and newly released models). Unlike static prompt-time routers that lock a session onto one model, **Orchestrator** hands control cooperatively inside one trajectory from a read-only frontier planner (writing an explicit plan and re-planning triggers) to a fast executor (applying edits, updating packages, and running tests and Control Glass checks), handing back to the planner automatically when friction or broken premises occur. Keeping `Model` and `model` unset ensures subagents and `/swarm` workers never override this loop with static slugs or forced `Model: "pro"` defaults.
- **Evergreen fast sweeps.** Parallel read-only exploration (`TypeName: "research"`) and `TypeName: "browser"` may pass `Model: "flash"` (an evergreen capability alias, never a versioned model slug).
- **Live runtime discovery for `/arena` and cross-family gates.** Call `swarm{action: "models", all: true}` at invocation time while checking `quota_remaining` when pitting or judging across distinct model families (e.g., Gemini, Claude, GPT). Honor `.agents/rules/astack-models.md` or `~/.gemini/config/rules/astack-models.md` only when explicitly present as a power-user override (remembering that turn count usually dominates token price, so pick a more capable tier whenever an undersized model stalls or loops).
