---
name: audit-architecture
description: "Scan the repository for .agents/boundaries.json violations, Ousterhout shallow modules, and stale workaround examples agents might copy, then grill refactoring candidates into vertical slices. Use for /audit-architecture."
disable-model-invocation: true
---

# Architecture and Repo Gardening Audit (`/audit-architecture`)

Combine deep-module inspection (`improve-codebase-architecture`) with structural boundary rules (`.agents/boundaries.json`) and stale-example cleanup so agents stop copying accidental complexity.

## 1. Run Deterministic Audit

Run [`scripts/arch-audit.mjs`](./scripts/arch-audit.mjs) from the repository root:

```bash
node "<skill-dir>/scripts/arch-audit.mjs" --cwd . --json
```

If `.agents/boundaries.json` is missing, point out that boundary enforcement is unconfigured and offer `/setup-astack` (`init-repo-policy.mjs`) to scaffold it.

## 2. Scope by Git Churn & Triage Top Candidates

Before refactoring broadly, apply **Git-churn YAGNI scoping**: inspect `git log --oneline -n 60 --stat` (or churn hot spots) to target actively changing modules rather than touching stable files agents rarely modify.

Group the findings into three buckets:
1. **Boundary and banned-pattern violations.** Modules crossing declared zone fences or using banned primitives.
2. **Shallow modules and pass-throughs.** Files with wide export lists and thin implementation bodies that force callers to wire internals (`design-red-flags.md`). Classify dependencies into **4 Dependency Categories** (`in-process`, `local-substitutable`, `remote-owned Ports & Adapters`, `true external Mock`). Run the **Deletion Test** on questionable wrappers; remember that one adapter means a hypothetical seam, whereas two adapters mean a real one.
3. **Repo gardening targets.** Suppressions (`eslint-disable`, `@ts-ignore`), `TODO(hack)` comments, and zero-delay timer shims (`setTimeout(..., 0)`) that teach future agents bad conventions.

## 3. Grill, Slice Vertically & Prove Boundaries

Before editing code, pick one top candidate with the user via `/grill-me` (one question at a time via `ask_question`), agree on the target deep module shape using `GLOSSARY.md` domain terms, and offer a lean ADR (`docs/adr/NNNN-slug.md`) whenever rejecting a load-bearing architectural alternative.

Break the refactor into small vertical slices (`<= 5` files each). When deepening shallow modules, follow **replace-don't-layer** testing (replace shallow internal mocks with boundary tests matching the real new interface instead of stacking wrapper tests on top). Whenever adding a new rule to `.agents/boundaries.json` or lint config, run a **prove-the-rule-bites** cycle (`pass` on clean code -> introduce temporary violating import -> confirm `fail` -> revert test edit -> confirm `pass`) so the rule cannot fail silently (`/correct`).
