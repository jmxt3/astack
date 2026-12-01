import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sanitizeConversationId } from "./envelope.mjs";
import { resolveBaseRef } from "./policy.mjs";

export const PROVE_TEST_EXIT_CODES = {
  PROVEN: 0,
  FAILED: 1,
  MISCONFIGURED: 2,
  INCONCLUSIVE: 3,
};

const DEFAULT_TEST_PATH_RE =
  /(?:^|\/)(?:tests?|__tests__|specs?|fixtures?|mocks?)(?:\/|$)|\.(?:test|spec)\.[cm]?[jt]sx?$|_test\.go$|test_[^/]+\.py$/i;

const REVERT_LOAD_ERROR_PATTERNS = [
  /ERR_MODULE_NOT_FOUND/i,
  /Cannot find module\b/i,
  /Cannot find package\b/i,
  /ModuleNotFoundError/i,
  /No module named\b/i,
  /ImportError\b/i,
  /\bSyntaxError\b/,
  /does not provide an export named/i,
  /Failed to resolve import/i,
  /ERR_UNSUPPORTED_DIR_IMPORT/i,
  /cannot find package\b/i,
  /error\[E043[23]\]/i,
];

function normalizePosix(p) {
  return String(p ?? "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
}

function tryGit(cwd, args) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return null;
  }
}

/**
 * Splits changed repo-relative paths into test files and non-test implementation files.
 */
export function classifyTestPaths(changedPaths = [], explicitTestPaths = []) {
  const explicitSet = new Set(
    (Array.isArray(explicitTestPaths) ? explicitTestPaths : [])
      .map(normalizePosix)
      .filter(Boolean),
  );
  const testPaths = [];
  const implPaths = [];
  const seen = new Set();

  for (const raw of changedPaths) {
    const clean = normalizePosix(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    const matchesExplicit =
      explicitSet.has(clean) ||
      [...explicitSet].some((prefix) => clean.startsWith(`${prefix.replace(/\/+$/, "")}/`));
    if (matchesExplicit || DEFAULT_TEST_PATH_RE.test(clean)) {
      testPaths.push(clean);
    } else {
      implPaths.push(clean);
    }
  }

  return { testPaths, implPaths };
}

/**
 * Classifies test command outcome after reverting non-test hunks inside a disposable worktree.
 */
export function classifyRevertFailure({ exitCode, stdout = "", stderr = "", revertedNewFiles = [] } = {}) {
  if (exitCode === 0) {
    return {
      status: "FAILED",
      reason: "Targeted test still passed after reverting non-test implementation changes.",
    };
  }
  const combined = `${stdout}\n${stderr}`;
  for (const pattern of REVERT_LOAD_ERROR_PATTERNS) {
    if (pattern.test(combined)) {
      const suffix =
        revertedNewFiles.length > 0
          ? ` (reverted newly added file(s): ${revertedNewFiles.slice(0, 3).join(", ")})`
          : "";
      return {
        status: "INCONCLUSIVE",
        reason: `Reverting implementation caused a module/import or syntax error instead of an assertion failure${suffix}.`,
      };
    }
  }
  return {
    status: "PROVEN",
    reason: "Targeted test failed with a behavioral/assertion failure after reverting non-test implementation changes.",
  };
}

function buildResult(fields) {
  const status = fields.status ?? "MISCONFIGURED";
  return {
    status,
    exitCode: PROVE_TEST_EXIT_CODES[status] ?? 2,
    baseRef: fields.baseRef ?? null,
    baseSha: fields.baseSha ?? null,
    headSha: fields.headSha ?? null,
    implPaths: fields.implPaths ?? [],
    testPaths: fields.testPaths ?? [],
    revertedNewFiles: fields.revertedNewFiles ?? [],
    command: fields.command ?? [],
    testExitCode: fields.testExitCode ?? null,
    reason: fields.reason ?? "",
    stdout: fields.stdout ?? "",
    stderr: fields.stderr ?? "",
    durationMs: fields.durationMs ?? 0,
    checkedAt: fields.checkedAt ?? new Date().toISOString(),
  };
}

/**
 * Proves a targeted test fails when non-test changes from `<baseRef>...<headRef>` are reverted,
 * executing strictly inside a disposable temp git worktree so the main working tree is never mutated.
 */
export function runProveTest({
  cwd = process.cwd(),
  baseRef = null,
  headRef = "HEAD",
  testPaths = [],
  command = [],
  timeoutMs = 60000,
} = {}) {
  const startedAt = Date.now();
  const cmdArray = Array.isArray(command)
    ? command.map(String).filter((s) => s.length > 0)
    : typeof command === "string" && command.trim()
      ? [command.trim()]
      : [];
  const useShell = !Array.isArray(command) && typeof command === "string";

  if (cmdArray.length === 0) {
    return buildResult({
      status: "MISCONFIGURED",
      reason: "A test command must be provided after -- (for example: -- node --test path/to/file.test.mjs).",
      durationMs: Date.now() - startedAt,
    });
  }

  const workspaceDir = path.resolve(cwd);
  const repoRootRaw = tryGit(workspaceDir, ["rev-parse", "--show-toplevel"]);
  if (!repoRootRaw) {
    return buildResult({
      status: "MISCONFIGURED",
      command: cmdArray,
      reason: `Not a git repository: ${workspaceDir}`,
      durationMs: Date.now() - startedAt,
    });
  }
  const repoRoot = repoRootRaw.trim();

  const resolvedBase = resolveBaseRef(repoRoot, baseRef, { allowHeadFallback: true });
  const headSha = tryGit(repoRoot, ["rev-parse", "--verify", "--end-of-options", `${headRef}^{commit}`])?.trim() || null;
  const baseSha = resolvedBase
    ? tryGit(repoRoot, ["rev-parse", "--verify", "--end-of-options", `${resolvedBase}^{commit}`])?.trim() || null
    : null;

  if (!resolvedBase || !baseSha || !headSha) {
    return buildResult({
      status: "MISCONFIGURED",
      baseRef: resolvedBase,
      baseSha,
      headSha,
      command: cmdArray,
      reason: `Could not resolve base (${baseRef ?? "auto"}) or head (${headRef}) commit.`,
      durationMs: Date.now() - startedAt,
    });
  }

  const mergeBase = tryGit(repoRoot, ["merge-base", baseSha, headSha])?.trim() || baseSha;
  const changedRaw = tryGit(repoRoot, [
    "-c",
    "core.quotepath=false",
    "diff",
    "--name-only",
    "--no-renames",
    mergeBase,
    headSha,
  ]);
  const changedPaths = String(changedRaw ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const classified = classifyTestPaths(changedPaths, testPaths);
  if (classified.implPaths.length === 0) {
    return buildResult({
      status: "MISCONFIGURED",
      baseRef: resolvedBase,
      baseSha,
      headSha,
      implPaths: [],
      testPaths: classified.testPaths,
      command: cmdArray,
      reason: "Diff contains no non-test implementation changes to revert.",
      durationMs: Date.now() - startedAt,
    });
  }

  const addedImplRaw = tryGit(repoRoot, [
    "-c",
    "core.quotepath=false",
    "diff",
    "--diff-filter=A",
    "--name-only",
    "--no-renames",
    mergeBase,
    headSha,
    "--",
    ...classified.implPaths,
  ]);
  const revertedNewFiles = String(addedImplRaw ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const implDiff = tryGit(repoRoot, [
    "-c",
    "core.quotepath=false",
    "diff",
    "--binary",
    "--no-renames",
    mergeBase,
    headSha,
    "--",
    ...classified.implPaths,
  ]);
  if (!implDiff || !implDiff.trim()) {
    return buildResult({
      status: "MISCONFIGURED",
      baseRef: resolvedBase,
      baseSha,
      headSha,
      implPaths: classified.implPaths,
      testPaths: classified.testPaths,
      revertedNewFiles,
      command: cmdArray,
      reason: "Non-test implementation diff was empty.",
      durationMs: Date.now() - startedAt,
    });
  }

  const tmpParent = fs.mkdtempSync(path.join(os.tmpdir(), "astack-prove-test-"));
  const wtDir = path.join(tmpParent, "wt");
  let worktreeAdded = false;

  try {
    const addRes = spawnSync("git", ["worktree", "add", "--detach", wtDir, headSha], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (addRes.status !== 0) {
      return buildResult({
        status: "INCONCLUSIVE",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        reason: `Failed to create disposable worktree: ${(addRes.stderr || addRes.stdout || "").trim()}`,
        durationMs: Date.now() - startedAt,
      });
    }
    worktreeAdded = true;

    const applyRes = spawnSync("git", ["apply", "--reverse", "--whitespace=nowarn", "-"], {
      cwd: wtDir,
      input: implDiff,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
    if (applyRes.status !== 0) {
      return buildResult({
        status: "INCONCLUSIVE",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        reason: `Failed to reverse-apply non-test diff in disposable worktree: ${(applyRes.stderr || "").trim()}`,
        durationMs: Date.now() - startedAt,
      });
    }

    const env = { ...process.env };
    const mainNodeModules = path.join(repoRoot, "node_modules");
    if (fs.existsSync(mainNodeModules)) {
      env.NODE_PATH = env.NODE_PATH
        ? `${mainNodeModules}${path.delimiter}${env.NODE_PATH}`
        : mainNodeModules;
    }

    let execBin = cmdArray[0];
    let execArgs = cmdArray.slice(1);
    let execShell = useShell;
    if (!execShell && process.platform === "win32" && /^(?:npm|npx|pnpm|yarn)$/i.test(execBin)) {
      execShell = true;
    }

    const testRes = spawnSync(execBin, execArgs, {
      cwd: wtDir,
      encoding: "utf8",
      timeout: timeoutMs,
      shell: execShell,
      env,
      maxBuffer: 16 * 1024 * 1024,
    });

    if (testRes.error) {
      const timedOut = testRes.error.code === "ETIMEDOUT";
      return buildResult({
        status: timedOut ? "INCONCLUSIVE" : "MISCONFIGURED",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        testExitCode: testRes.status ?? null,
        reason: timedOut
          ? `Test command timed out after ${timeoutMs}ms inside disposable worktree.`
          : `Failed to run test command: ${testRes.error.message}`,
        stdout: (testRes.stdout ?? "").slice(0, 4000),
        stderr: (testRes.stderr ?? "").slice(0, 4000),
        durationMs: Date.now() - startedAt,
      });
    }

    const testExitCode = testRes.status ?? 1;
    const verdict = classifyRevertFailure({
      exitCode: testExitCode,
      stdout: testRes.stdout ?? "",
      stderr: testRes.stderr ?? "",
      revertedNewFiles,
    });

    return buildResult({
      status: verdict.status,
      baseRef: resolvedBase,
      baseSha,
      headSha,
      implPaths: classified.implPaths,
      testPaths: classified.testPaths,
      revertedNewFiles,
      command: cmdArray,
      testExitCode,
      reason: verdict.reason,
      stdout: (testRes.stdout ?? "").slice(0, 4000),
      stderr: (testRes.stderr ?? "").slice(0, 4000),
      durationMs: Date.now() - startedAt,
    });
  } finally {
    if (worktreeAdded) {
      spawnSync("git", ["worktree", "remove", "--force", wtDir], {
        cwd: repoRoot,
        stdio: "ignore",
      });
      spawnSync("git", ["worktree", "prune"], {
        cwd: repoRoot,
        stdio: "ignore",
      });
    }
    fs.rmSync(tmpParent, { recursive: true, force: true });
  }
}

/**
 * Appends a `prove_test` verification receipt to `<trustDir>/receipts.<conversationId>.jsonl`.
 */
export function recordProveTestReceipt({
  trustDir,
  conversationId = "prove-test",
  result,
  now = new Date().toISOString(),
} = {}) {
  if (!trustDir || !result || typeof result !== "object") return null;
  const safeId = sanitizeConversationId(conversationId || "prove-test");
  const resolvedRoot = path.resolve(trustDir);
  fs.mkdirSync(resolvedRoot, { recursive: true });
  const targetFile = path.join(resolvedRoot, `receipts.${safeId}.jsonl`);
  const entry = {
    schemaVersion: 1,
    ts: now,
    conversationId: safeId,
    kind: "prove_test",
    category: "verify",
    headSha: result.headSha ?? null,
    baseSha: result.baseSha ?? null,
    treeDirty: false,
    ok: result.status === "PROVEN",
    status: result.status,
    summary: `prove-test ${result.status}: ${result.reason}`,
    paths: Array.isArray(result.testPaths) ? result.testPaths : [],
    implPaths: Array.isArray(result.implPaths) ? result.implPaths : [],
    reason: result.reason ?? "",
  };
  fs.appendFileSync(targetFile, `${JSON.stringify(entry)}\n`, "utf8");
  return entry;
}
