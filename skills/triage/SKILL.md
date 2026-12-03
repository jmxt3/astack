---
name: triage
description: Forge-native issue and PR triage workflow with canonical status state machine, duplicate and .out-of-scope/ memory checks, non-blocking Triage Notes exit, and astack-handoff:v1 contract. Use for /triage.
disable-model-invocation: true
---

# Forge-Native Triage

Triage incoming GitHub issues or pull requests cleanly via `gh` CLI or `github-mcp-server`, keeping human maintainers in control while turning ready items into crisp, verifiable handoffs for `/plan` and `/slice-plan`.

## 1. Canonical Triage State Machine

Classify every item into exactly one state:

| State | Meaning | Next Action |
|---|---|---|
| `needs-triage` | Newly opened, uninspected | Read body, linked PRs, repo code, and `.out-of-scope/` |
| `needs-info` | Missing reproducer, ambiguous goal, or unverified premise | Post factual **Triage Notes** with concrete questions and stop |
| `ready-to-spec` | Valid problem or feature, but architecture/UX forks remain | Hand off to `/plan` + `/grill-me` (or `/architect`) |
| `ready-to-implement` | Scoped, reproducible, checkable `doneWhen` predicate defined | Emit `astack-handoff:v1` block per [`references/handoff-contract.md`](./references/handoff-contract.md) |
| `in-review` | Active PR exists and awaits review or `/pre-pr` checks | Route to `/pre-pr` or `playbooks/babysit.md` |
| `wontfix` | Duplicate, invalid premise, or matches `.out-of-scope/` | Cite exact duplicate or `.out-of-scope/` entry politely and let maintainer close |

## 2. Read-Only Discovery & Memory Checks

Before posting or labeling anything:

1. **Check `.out-of-scope/` first.** Read `.out-of-scope/*.md` (when present in the repo) to see explicitly rejected ideas, deferred scope, and prior rationale so the team never re-litigates closed decisions.
2. **Check duplicates & existing PRs.** Search open and recently closed issues/PRs (`gh issue list --search ...`, `gh pr list --search ...`) for overlapping reports or in-flight fixes.
3. **Verify against live code.** Inspect referenced files and symbols read-only (`read_file` / `research` subagent) to verify whether the reported behavior still reproduces on the base branch and estimate likely `riskTier` and `expectedFiles`.

## 3. Non-Blocking `Triage Notes` Exit

When an issue is ambiguous, lacks reproduction steps, or spans contested product tradeoffs:
- **Do not fabricate a specification or start coding.**
- Draft a concise **Triage Notes** comment listing: observed code pointers, open ambiguities (at most 3 concrete questions), and recommended next state (`needs-info` or `ready-to-spec`), then stop cleanly.

## 4. Handoff Contract & External Comment Rules

- When an item qualifies for `ready-to-implement`, attach an `astack-handoff:v1` block matching [`references/handoff-contract.md`](./references/handoff-contract.md) (`riskTier`, `expectedFiles`, `doneWhen`, `gateLevel`, `oracle`, `confidence`).
- **Pause before external tracker writes** unless the user explicitly asked to post/label comments on GitHub.
- **Mandatory AI disclaimer:** end every posted issue/PR comment with:
  `*Triaged with AStack; human maintainer decides final priority and labels.*`
