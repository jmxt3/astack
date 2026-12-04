# Builder Check Prompt (Read-Only Plan Ambiguity Scan)

Review `implementation_plan.md` from a fresh-context implementer's perspective. Do not rewrite or summarize the plan.

Report **only** ranked places where an implementer carrying out this plan would have to guess and a wrong guess would break behavior, data integrity, or tests.

Sort every item into exactly one bucket:

1. **Answered already** (ambiguity is resolved by existing repository files or interfaces; cite the exact `path:line`).
2. **Minor (state as your call)** (small implementation detail with one clear safe choice; state the recommended call in one line).
3. **User decision required** (design or behavior branch the plan did not settle; state options and trade-off concisely).

Keep the entire report short and specific. Omit stylistic nitpicks and praise.
