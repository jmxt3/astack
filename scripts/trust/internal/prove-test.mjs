import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sanitizeConversationId } from "./envelope.mjs";
import { isTestFilePath, resolveBaseRef } from "./policy.mjs";

export const PROVE_TEST_EXIT_CODES = {
  PROVEN: 0,
  FAILED: 1,
  MISCONFIGURED: 2,
  INCONCLUSIVE: 3,
};

const REVERT_LOAD_ERROR_PATTERNS = [
  /ERR_MODULE_NOT_FOUND/i,
  /ERR_IMPORT_NOT_FOUND/i,
  /Cannot find module\b/i,
  /Cannot find package\b/i,
  /ModuleNotFoundError/i,
  /No module named\b/i,
  /ImportError\b/i,
  /\bSyntaxError\b/,
  /does not provide an export named/i,
  /Failed to resolve import/i,
  /ERR_UNSUPPORTED_DIR_IMPORT/i,
  /error\[E043[23]\]/i,
  /Missing script:\s*["']?/i,
  /Could not find ['"][^'"]+['"]/i,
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
    if (matchesExplicit || isTestFilePath(clean)) {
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

const WIN_PKG_RUNNER_RE = /^(?:npm|npx|pnpm|yarn)(?:\.cmd)?$/i;
const WIN_CMD_METACHAR_RE = /["&|<>^()%!\r\n\0]/;

function resolveWindowsNodePkgCli(runnerToken, env) {
  const base = path.win32.basename(String(runnerToken ?? "").replace(/\//g, "\\")).toLowerCase().replace(/\.cmd$/, "");
  const nodeDir = path.dirname(process.execPath);
  if (base === "npm" || base === "npx") {
    const bundled = path.join(nodeDir, "node_modules", "npm", "bin", `${base}-cli.js`);
    if (fs.existsSync(bundled)) return bundled;
  }
  const pathVal = env?.PATH || env?.Path || process.env.PATH || "";
  for (const dir of pathVal.split(path.delimiter).filter(Boolean)) {
    const cmdPath = path.join(dir, `${base}.cmd`);
    if (!fs.existsSync(cmdPath)) continue;
    try {
      const text = fs.readFileSync(cmdPath, "utf8");
      const m = text.match(/%(?:~?dp0|dp0)%[\\/]+([^\s"']+\.[cm]?js)/i);
      if (m) {
        const candidate = path.resolve(dir, m[1].replace(/[\\/]+/g, path.sep));
        if (fs.existsSync(candidate)) return candidate;
      }
    } catch {
      // Ignore unreadable shim and keep searching PATH.
    }
    const siblingCandidates = [
      path.join(dir, "node_modules", base, "bin", `${base}.cjs`),
      path.join(dir, "node_modules", base, "bin", `${base}.js`),
      path.join(dir, "node_modules", "npm", "bin", `${base}-cli.js`),
    ];
    for (const candidate of siblingCandidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function executeWorktreeCommand(cmdArray, { useShell, cwd, timeoutMs, env }) {
  if (!useShell && cmdArray.some((arg) => /[\r\n\0]/.test(String(arg ?? "")))) {
    return {
      status: null,
      signal: null,
      stdout: "",
      stderr: "",
      error: new Error("Control characters (CR/LF/NUL) are not permitted in command arguments."),
    };
  }
  if (!useShell && process.platform === "win32" && WIN_PKG_RUNNER_RE.test(cmdArray[0])) {
    const cliJs = resolveWindowsNodePkgCli(cmdArray[0], env);
    if (cliJs) {
      return spawnSync(process.execPath, [cliJs, ...cmdArray.slice(1)], {
        cwd,
        encoding: "utf8",
        timeout: timeoutMs,
        shell: false,
        env,
        maxBuffer: 16 * 1024 * 1024,
      });
    }
    if (cmdArray.some((arg) => WIN_CMD_METACHAR_RE.test(String(arg ?? "")))) {
      return {
        status: null,
        signal: null,
        stdout: "",
        stderr: "",
        error: new Error(`Refusing shell fallback for ${cmdArray[0]} with Windows shell metacharacters.`),
      };
    }
  }
  return spawnSync(cmdArray[0], cmdArray.slice(1), {
    cwd,
    encoding: "utf8",
    timeout: timeoutMs,
    shell: useShell,
    env,
    maxBuffer: 16 * 1024 * 1024,
  });
}

function prepareWorktreeEnv(repoRoot) {
  const env = { ...process.env };
  const mainNodeModules = path.join(repoRoot, "node_modules");
  if (fs.existsSync(mainNodeModules)) {
    env.NODE_PATH = env.NODE_PATH
      ? `${mainNodeModules}${path.delimiter}${env.NODE_PATH}`
      : mainNodeModules;
    const binDir = path.join(mainNodeModules, ".bin");
    if (fs.existsSync(binDir)) {
      const pathKey = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH";
      env[pathKey] = env[pathKey] ? `${binDir}${path.delimiter}${env[pathKey]}` : binDir;
    }
  }
  return env;
}

function assertNotSymlink(filePath) {
  try {
    if (fs.lstatSync(filePath).isSymbolicLink()) {
      throw new Error(`Refusing symlink target inside trustDir: ${path.basename(filePath)}`);
    }
  } catch (err) {
    if (err?.code === "ENOENT") return;
    throw err;
  }
}

/**
 * Proves a targeted test fails when non-test changes from `<baseRef>...<headRef>` are reverted,
 * executing strictly inside a disposable temp git worktree so the main working tree is never mutated.
 */
function realpathSafe(p) {
  const resolved = path.resolve(String(p ?? ""));
  try {
    return typeof fs.realpathSync.native === "function"
      ? fs.realpathSync.native(resolved)
      : fs.realpathSync(resolved);
  } catch {
    return resolved;
  }
}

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

  const workspaceDir = realpathSafe(cwd);
  const repoRootRaw = tryGit(workspaceDir, ["rev-parse", "--show-toplevel"]);
  if (!repoRootRaw) {
    return buildResult({
      status: "MISCONFIGURED",
      command: cmdArray,
      reason: `Not a git repository: ${workspaceDir}`,
      durationMs: Date.now() - startedAt,
    });
  }
  const repoRoot = realpathSafe(repoRootRaw.trim());
  const prefixRaw = tryGit(workspaceDir, ["rev-parse", "--show-prefix"]);
  const cleanPrefix =
    prefixRaw && prefixRaw.trim()
      ? prefixRaw
          .trim()
          .replace(/^\/+|\/+$/g, "")
          .split("/")
          .filter(Boolean)
          .join(path.sep)
      : "";
  const relCwdRaw = cleanPrefix || path.relative(repoRoot, workspaceDir);
  const relCwd =
    relCwdRaw && !relCwdRaw.startsWith("..") && !path.isAbsolute(relCwdRaw) ? relCwdRaw : "";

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
  const wtNodeModules = path.join(wtDir, "node_modules");
  let worktreeAdded = false;
  let linkedNodeModules = false;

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

    const mainNodeModules = path.join(repoRoot, "node_modules");
    const diffTouchesNodeModules = classified.implPaths.some(
      (p) => p === "node_modules" || p.startsWith("node_modules/"),
    );
    if (!diffTouchesNodeModules && fs.existsSync(mainNodeModules) && !fs.existsSync(wtNodeModules)) {
      try {
        fs.symlinkSync(mainNodeModules, wtNodeModules, process.platform === "win32" ? "junction" : "dir");
        linkedNodeModules = true;
      } catch {
        linkedNodeModules = false;
      }
    }

    const env = prepareWorktreeEnv(repoRoot);
    const baselineExecCwd = relCwd && fs.existsSync(path.join(wtDir, relCwd)) ? path.join(wtDir, relCwd) : wtDir;

    const baseRes = executeWorktreeCommand(cmdArray, {
      useShell,
      cwd: baselineExecCwd,
      timeoutMs,
      env,
    });
    if (baseRes.error) {
      const timedOut = baseRes.error.code === "ETIMEDOUT";
      return buildResult({
        status: timedOut ? "INCONCLUSIVE" : "MISCONFIGURED",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        testExitCode: baseRes.status ?? null,
        reason: timedOut
          ? `Baseline test command timed out after ${timeoutMs}ms on HEAD inside disposable worktree.`
          : `Failed to run test command on HEAD: ${baseRes.error.message}`,
        stdout: (baseRes.stdout ?? "").slice(0, 4000),
        stderr: (baseRes.stderr ?? "").slice(0, 4000),
        durationMs: Date.now() - startedAt,
      });
    }
    if (baseRes.signal || baseRes.status === null) {
      return buildResult({
        status: "INCONCLUSIVE",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        testExitCode: null,
        reason: `Baseline test command on HEAD terminated by signal ${baseRes.signal ?? "unknown"}.`,
        stdout: (baseRes.stdout ?? "").slice(0, 4000),
        stderr: (baseRes.stderr ?? "").slice(0, 4000),
        durationMs: Date.now() - startedAt,
      });
    }
    if (baseRes.status !== 0) {
      return buildResult({
        status: "MISCONFIGURED",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        testExitCode: baseRes.status,
        reason: `Targeted test did not pass on unmodified HEAD before reverting implementation changes (exit ${baseRes.status}).`,
        stdout: (baseRes.stdout ?? "").slice(0, 4000),
        stderr: (baseRes.stderr ?? "").slice(0, 4000),
        durationMs: Date.now() - startedAt,
      });
    }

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

    const postRevertExecCwd = relCwd ? path.join(wtDir, relCwd) : wtDir;
    if (!fs.existsSync(postRevertExecCwd)) {
      return buildResult({
        status: "INCONCLUSIVE",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        reason: `Working subdirectory "${relCwd}" was removed when reverting newly added implementation files.`,
        durationMs: Date.now() - startedAt,
      });
    }

    const testRes = executeWorktreeCommand(cmdArray, {
      useShell,
      cwd: postRevertExecCwd,
      timeoutMs,
      env,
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

    if (testRes.signal || testRes.status === null) {
      return buildResult({
        status: "INCONCLUSIVE",
        baseRef: resolvedBase,
        baseSha,
        headSha,
        implPaths: classified.implPaths,
        testPaths: classified.testPaths,
        revertedNewFiles,
        command: cmdArray,
        testExitCode: null,
        reason: `Test command terminated by signal ${testRes.signal ?? "unknown"} after reverting non-test changes.`,
        stdout: (testRes.stdout ?? "").slice(0, 4000),
        stderr: (testRes.stderr ?? "").slice(0, 4000),
        durationMs: Date.now() - startedAt,
      });
    }

    const testExitCode = testRes.status;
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
    if (linkedNodeModules) {
      try {
        if (fs.lstatSync(wtNodeModules).isSymbolicLink()) {
          fs.unlinkSync(wtNodeModules);
        }
      } catch {
      }
    }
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
  const targetFile = path.resolve(resolvedRoot, `receipts.${safeId}.jsonl`);
  if (path.dirname(targetFile) !== resolvedRoot) {
    throw new Error(`Invalid conversationId escaped trustDir: ${safeId}`);
  }
  fs.mkdirSync(resolvedRoot, { recursive: true });
  assertNotSymlink(targetFile);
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
