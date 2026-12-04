# Writing Good Tests and Mocks

Tests earn their keep by catching real production regressions without locking the codebase to today's internal wiring.

## Name the break before writing the test

Before writing or keeping a test, state in one sentence which real production bug it catches. If that sentence reduces to "it checks that my function exists" or "it verifies my own mock returned what I configured", delete or rewrite the test.

## Independent expected values

Derive assertions from independent literal expectations rather than re-running production formulas or mirroring input fixtures back out. Tautological mirror assertions pass even when both code and test encode the same mistake.

```js
// Bad: recomputes or echoes the mock input
assert.equal(totalInvoice(items), mockTotal);

// Good: asserts an independent domain outcome
assert.equal(totalInvoice([{ priceCents: 1200, qty: 2 }]), 2400);
```

## Avoid change-detector and source-grepping tests

- Assert observable public outputs, persisted state, HTTP contracts, exit codes, and returned errors rather than private helper call counts or call order.
- Never write unit tests that grep `.ts`, `.js`, or markdown source files for syntax fragments when runtime execution can test actual behavior.

## Boundary-only mocking

Mock only true external boundaries such as payment gateways, email providers, remote HTTP APIs, system clocks, or slow third-party transports.

- **Prefer injected interfaces over generic fetchers.** Accept typed service or repository adapters via dependency injection so tests swap a clean in-memory implementation rather than stubbing low-level `fetch` calls.
- **Inspect side effects first.** Never mock an internal collaborator blindly before reading what state, disk writes, or downstream hooks it triggers.
- **Mirror full real shapes.** Fake responses must include every field, header, error envelope, and status code that downstream callers read. Partial mocks hide runtime null crashes.
- **Keep test helpers out of production classes.** Never add `resetForTests()` hooks, `if (process.env.NODE_ENV === "test")` branches, or test-only methods onto production modules. Pass dependencies in explicitly or keep test setup inside test files.

## Prove load-bearing assertions

When tightening or fixing a subtle invariant test, prove it fails cleanly when broken using `skills/pre-pr/scripts/prove-test.mjs`:

```bash
node skills/pre-pr/scripts/prove-test.mjs --base <base-ref> --test-path <test-file> -- node --test <test-file>
```
