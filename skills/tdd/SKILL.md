---
name: tdd
description: "Use only when the user explicitly asks for TDD, a failing test, or a regression test, OR when the bug has an obvious cheap local test target. Skip when the test path is unclear, expensive, integration-heavy, or not requested."
---

# TDD (Features & Bug Fixes)

When fixing a bug or implementing a requested feature with a clear, cheap test path, make the expected behavior executable before writing production code. The goal is focused vertical slices tested through public seams that fail before the change and pass after it.

Do not force a test when it would be impractical. If the available test would require broad harness setup, brittle mocks, slow end-to-end infrastructure, production-only state, vague reproduction steps, or large unrelated fixture churn, skip adding a new test and use the closest useful verification instead.

See [`./references/writing-good-tests-and-mocks.md`](./references/writing-good-tests-and-mocks.md) for assertion quality, boundary-only mocking, and test-isolation rules.

## Workflow

1. **Pre-agree public seams.** Before writing tests, state each public seam you will exercise, what bug or behavior it catches, and what it intentionally leaves uncovered.
2. **Choose the narrowest executable check.** Prefer the closest unit, component, integration, or regression test already used for that codepath.
3. **Run one vertical tracer-bullet cycle at a time.** Pick one seam, write one failing test, and watch it fail for the expected reason. Then write the minimal production code to make it pass, confirm green, and move to the next vertical slice. Never write a whole file of horizontal failing tests ahead of implementation.
4. **Keep refactoring outside the red loop.** Only clean up structure after the active slice is green, then rerun tests before starting the next slice.

## Scoped Anti-Rationalization Table

Once TDD is active for a seam, never skip the failing step:

| Excuse | Reality | Required Action |
| --- | --- | --- |
| "It is too simple to watch red first" | Unwatched tests often pass trivially on stale code or wrong assertions | Run the single test first and record the expected failure |
| "The production edit is already written" | An unverified post-hoc test can be tautological or non-load-bearing | Prove it catches failure via `skills/pre-pr/scripts/prove-test.mjs`, or revert and write test-first |
| "Writing all tests up front saves time" | Bulk speculative tests lock internal shapes and fail noisily before code exists | Go one vertical slice at a time (`red -> green -> next slice`) |
| "This unit file passed, so the suite is green" | Passing only one new file misses regressions in callers and shared fixtures | Run the full project test suite before reporting done |

## Full-Suite Honesty Rule

Passing only the newly added test file is not a green suite. Run the project's real test command before closing work, and report every observed failure by exact test name without masking or skipping failing suites.

## If a Failing Test Is Impractical

Use the closest executable regression check instead: a targeted script, manual reproduction command, browser automation, snapshot comparison, log assertion, or focused integration check.

Prefer no new test over a bad test. A bad test is one that mostly tests mocks, encodes current implementation details, depends on timing or unrelated global state, needs expensive infrastructure for a small fix, or would be deleted immediately after proving the fix.

## Guardrails

- Do not change tests merely to match a wrong implementation.
- Do not weaken existing assertions unless the expected behavior has genuinely changed and the reason is clear.
- Keep the regression test focused on the bug. Avoid broad fixture churn or unrelated coverage expansion.
- If the bug is flaky, make the test deterministic where possible and document the signal being locked down.
- If the bug exposes a broader class of failures, first land the focused regression path, then consider additional sibling coverage.

## Final Response

Report the evidence, not just the outcome:

- Name the failing-before test or executable check and the failure it produced.
- Name the passing-after test run and any nearby validation performed.
- If failing-before evidence could not be demonstrated, state why and describe the closest regression check used instead.
