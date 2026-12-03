#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  recordProveTestReceipt,
  resolveTrustDir,
  runProveTest,
} from "../../../scripts/trust/index.mjs";

const USAGE = `Usage: node skills/pre-pr/scripts/prove-test.mjs [options] -- <test-command...>

Proves a targeted test fails when non-test implementation hunks are reverted inside
a disposable temp git worktree (never mutating the main working tree).

Options:
  --base <ref>          Base git ref (defaults to origin/main, main, or HEAD~1)
  --head <ref>          Head git ref (defaults to HEAD)
  --cwd <dir>           Repository working directory (defaults to cwd)
  --test-path <path>    Additional test file/dir path (repeatable or comma-separated)
  --artifact-dir <dir>     Conversation artifact directory for recording receipts
  --conversation-id <id>   Conversation identifier for recorded receipt file (default: prove-test)
  --record                 Append a prove_test receipt to trustDir
  --timeout <ms>        Test execution timeout in milliseconds (default: 60000)
  --json                Emit machine-readable JSON output
  -h, --help            Show this help text and exit 0

Exit codes:
  0  PROVEN         Test failed with an assertion/runtime failure without the fix
  1  FAILED         Test still passed after reverting non-test changes
  2  MISCONFIGURED  Missing command, non-git repo, or test-only diff
  3  INCONCLUSIVE   Revert caused module/import/syntax load error or timeout`;

function main() {
  const argv = process.argv.slice(2);
  const sepIdx = argv.indexOf("--");
  const flagArgs = sepIdx === -1 ? argv : argv.slice(0, sepIdx);
  const cmdArgs = sepIdx === -1 ? [] : argv.slice(sepIdx + 1);

  const { values } = parseArgs({
    args: flagArgs,
    options: {
      base: { type: "string" },
      head: { type: "string", default: "HEAD" },
      cwd: { type: "string" },
      "test-path": { type: "string", multiple: true },
      "artifact-dir": { type: "string" },
      "conversation-id": { type: "string" },
      record: { type: "boolean", default: false },
      timeout: { type: "string" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }

  const testPaths = (values["test-path"] ?? [])
    .flatMap((v) => String(v).split(","))
    .map((s) => s.trim())
    .filter(Boolean);

  const timeoutMs = values.timeout ? Math.max(1000, Number.parseInt(values.timeout, 10) || 60000) : 60000;
  const cwd = values.cwd ? path.resolve(values.cwd) : process.cwd();

  const result = runProveTest({
    cwd,
    baseRef: values.base ?? null,
    headRef: values.head,
    testPaths,
    command: cmdArgs,
    timeoutMs,
  });

  let receipt = null;
  if (values.record) {
    const trustDir = resolveTrustDir({ workspaceDir: cwd, artifactDir: values["artifact-dir"] ?? null });
    if (trustDir) {
      receipt = recordProveTestReceipt({
        trustDir,
        conversationId: values["conversation-id"] || "prove-test",
        result,
      });
    }
  }

  if (values.json) {
    process.stdout.write(`${JSON.stringify({ ...result, receipt }, null, 2)}\n`);
  } else {
    process.stdout.write(
      `[prove-test] status=${result.status} impl=${result.implPaths.length} tests=${result.testPaths.length} (${result.durationMs}ms)\n${result.reason}\n`,
    );
  }

  process.exit(result.exitCode);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
