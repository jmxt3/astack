# AStack Triage Handoff Contract (`astack-handoff:v1`)

Attach this fenced JSON block inside a triage summary or issue comment when transitioning an item to `ready-to-implement` (or drafting a `ready-to-spec` brief for `/plan`).

## Schema

```json
{
  "contract": "astack-handoff:v1",
  "state": "ready-to-implement",
  "riskTier": 1,
  "expectedFiles": [
    "src/example/module.mjs",
    "src/example/module.test.mjs"
  ],
  "doneWhen": "node --test src/example/module.test.mjs exits 0 and prove-test returns PROVEN",
  "gateLevel": "L2",
  "oracle": "Characterization test failing on HEAD before the fix and passing after",
  "confidence": "high"
}
```

## Field Rules

| Field | Type | Required Meaning |
|---|---|---|
| `contract` | `"astack-handoff:v1"` | Fixed schema marker for deterministic parsing |
| `state` | `"needs-triage" \| "needs-info" \| "ready-to-spec" \| "ready-to-implement" \| "in-review" \| "wontfix"` | Canonical triage state |
| `riskTier` | `0 \| 1 \| 2 \| 3` | Estimated AStack risk tier (`3` for governance, security, auth, or migrations) |
| `expectedFiles` | `string[]` | Narrow repo-relative paths or globs expected to change (feeds Intent Card `affectedGlobs`) |
| `doneWhen` | `string` | Concrete, checkable verification predicate runnable locally |
| `gateLevel` | `"L0" \| "L1" \| "L2" \| "L3"` | Recommended autonomy level (governance always capped at `L2`) |
| `oracle` | `string` | How correctness is proven before/after edits (required for migrations and bug fixes) |
| `confidence` | `"low" \| "medium" \| "high"` | Honest assessment; `"low"` must stay in `needs-info` or `ready-to-spec`, never `ready-to-implement` |

## Paired Durable Agent Brief

Pair every `astack-handoff:v1` JSON block for `ready-to-implement` or `ready-to-spec` items with a crisp markdown **Agent Brief** so planning and execution stay immune to line-number drift (use zero brittle line numbers):

```markdown
### Agent Brief
- **Current behavior:** <what happens on base branch today>
- **Desired behavior:** <what changes for users or callers>
- **Key interfaces:** <module, type, CLI flag, or API contract names>
- **Acceptance criteria:** <checkable predicates>
- **Out of scope:** <explicit non-goals>
```
