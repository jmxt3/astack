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
