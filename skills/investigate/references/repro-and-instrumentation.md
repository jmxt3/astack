# Reproduction and Instrumentation

Investigate defects by building the smallest deterministic red-to-green reproduction loop available before changing production code.

## Tight feedback-loop ladder

Choose the highest-signal rung you can run locally:

1. **Unit or integration test** targeting the exact boundary or state transition.
2. **HTTP or API request** against a local server with captured status, headers, and response body.
3. **CLI run with fixture comparison** checking exit code, stdout/stderr, and persisted files.
4. **Headless browser drive** via `/control-ui` with DOM, console, and network inspection.
5. **Trace or log replay** re-feeding captured production events through the local handler.
6. **Throwaway single-file harness** isolating the failing component outside full app boot.
7. **1000x fuzz or property loop** generating edge inputs against invariant assertions.
8. **`git bisect run <repro>`** locating the exact introducing commit automatically.
9. **Differential old-vs-new check** running the same fixture against known-good and suspect code.
10. **Human-in-the-loop capture checklist** only when a defect requires external hardware, MFA, or an external SaaS console (give numbered steps, ask for exact artifact captures, and avoid guessing).

## Flake amplification

Do not form root-cause hypotheses around a failure you cannot trigger on demand. Drive low-probability flakes to at least a **50% reproduction rate** first:

- Run 100+ tight iterations under load (`for i in 1..100` or repeated test invocations).
- Increase worker concurrency or add CPU/I/O contention during the suspected race window.
- Narrow timeout thresholds or jitter sleeps in a local repro harness to widen interleaving overlap.

## Boundary instrumentation and backward tracing

- Add structured logs at **component boundaries** showing exact entry arguments and exit values or state transitions rather than peppering arbitrary intermediate lines.
- When tracing a failure (`bad value X passed to Y`), trace **backward up the call stack** until you reach the first frame that transformed or omitted the original input.

## Condition-based waiting in async tests

Replace arbitrary `setTimeout` or fixed `sleep` pauses with bounded polling on the exact observable state condition:

```js
async function waitForCondition(predicate, { timeoutMs = 2000, intervalMs = 20, label = "condition" } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await predicate();
    if (value) return value;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}`);
}
```

Use an explicit numeric delay only when the behavior under test explicitly measures elapsed clock time (debounce windows, TTL expiry, rate-limit cooldowns), and state that timing dependency alongside the wait.

## Cross-test pollution bisection

When a test passes in isolation but fails after earlier suite tests leave behind files, locks, env mutations, or cached state, bisect the polluter using `../scripts/find-polluter.mjs`:

```bash
node skills/investigate/scripts/find-polluter.mjs --artifact "<path>" --test-cmd "node --test {file}" --mode bisect --files "<comma-separated-files>"
```

Ensure the workspace is clean before running (`find-polluter.mjs` exits `2` with `pre_existing_artifact` if the artifact already exists).
