import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_ENGINEERING_MCP_SERVERS,
  collectDualViewLeafSegments,
  collectLeafSegments,
  loadRiskPolicy,
  normalizeCommandVerb,
  resolveBaseRef,
  stripTransparentWrappers,
  tokenizeSimpleWords,
  unwrapPackageRunnerInvocation,
} from "./policy.mjs";
import { sanitizeConversationId } from "./envelope.mjs";
import { validatePrBodyContract } from "./pr-proof.mjs";
import { readIntentCard } from "./intent.mjs";
import { resolveGitDirs, resolveWorkspaceScope } from "./workspace-scope.mjs";

export { resolveGitDirs, resolveWorkspaceScope };

export const PIPELINE_STAGES = [
  {
    id: "understand",
    number: 1,
    gate: "AUTO",
    title: "Understand & Align",
    tools: ["research", "/triage", "/how", "/why", "base REVIEW.md", "GLOSSARY.md", ".out-of-scope/"],
  },
  {
    id: "plan",
    number: 2,
    gate: "HUMAN GATE",
    title: "Implementation Plan",
    tools: ["/plan", "/slice-plan", "/grill-me", "implementation_plan.md", "Proceed"],
  },
  {
    id: "build",
    number: 3,
    gate: "AUTO",
    title: "Build & Guard",
    tools: ["astack-agent", "/swarm", "/tdd", "TESTS_ARE_LOAD_BEARING", "receipt-ledger", "guards"],
  },
  {
    id: "clean",
    number: 4,
    gate: "AUTO",
    title: "Clean & Harden",
    tools: ["/deslop", "/no-comments (comment-sicko)", "re-verify tests"],
  },
  {
    id: "verify",
    number: 5,
    gate: "AUTO",
    title: "Live Proof & AI Review",
    tools: ["verify-<app>", "control-ui", "control-cli", "pr-verifier + prove-test", "design-critic", "security-auditor"],
  },
  {
    id: "pr-review",
    number: 6,
    gate: "HUMAN GATE",
    title: "Visual PR Review & Merge",
    tools: ["multi-axis pr-dossier", "Earned Trust L0-L3", "Antigravity Review pane", "risk-policy"],
  },
];

/**
 * Formats the deterministic 6-stage `/astack-mode` flight rail showing automated stages and human gates.
 */
export function formatPipelineRail({
  playbook = "feature",
  policy = null,
  stageStates = {},
} = {}) {
  const planMode = policy?.humanGates?.planApproval ?? "nontrivial";
  const prMode = policy?.humanGates?.prReview ?? "always";
  const lines = [`AStack Pipeline (${playbook}) | planGate=${planMode} | prGate=${prMode}`];
  for (const stage of PIPELINE_STAGES) {
    let gate = stage.gate;
    if (stage.id === "plan" && planMode === "never") gate = "AUTO";
    if (stage.id === "pr-review" && prMode === "tier0-auto" && policy?.allowTier0AutoMerge) {
      gate = "HUMAN GATE (Tier 0 opt-in auto)";
    }
    const status = stageStates[stage.id] ?? "pending";
    lines.push(`${stage.number}. [${gate}] ${stage.title} (${status}) -> ${stage.tools.join(", ")}`);
  }
  return lines.join("\n");
}

/**
 * Reads current HEAD SHA directly from `.git/HEAD` without spawning a child process.
 */
export function readHeadShaFast(workspaceDir) {
  try {
    const dirs = resolveGitDirs(workspaceDir);
    if (!dirs) return null;
    const headFile = path.join(dirs.gitDir, "HEAD");
    if (!fs.existsSync(headFile)) return null;
    const headRaw = fs.readFileSync(headFile, "utf8").trim();
    if (/^[0-9a-f]{40}$/i.test(headRaw)) return headRaw.toLowerCase();
    const refMatch = headRaw.match(/^ref:\s*(\S+)$/);
    if (!refMatch) return null;
    const refRel = refMatch[1];
    for (const base of [dirs.gitDir, dirs.commonDir]) {
      const refPath = path.join(base, ...refRel.split("/"));
      if (fs.existsSync(refPath)) {
        const sha = fs.readFileSync(refPath, "utf8").trim();
        if (/^[0-9a-f]{40}$/i.test(sha)) return sha.toLowerCase();
      }
    }
    const packedPath = path.join(dirs.commonDir, "packed-refs");
    if (fs.existsSync(packedPath)) {
      for (const line of fs.readFileSync(packedPath, "utf8").split(/\r?\n/)) {
        if (!line || line.startsWith("#") || line.startsWith("^")) continue;
        const [sha, ref] = line.trim().split(/\s+/);
        if (ref === refRel && /^[0-9a-f]{40}$/i.test(sha)) {
          return sha.toLowerCase();
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves the ephemeral per-session trust directory for receipts and evidence snapshots.
 */
export function resolveTrustDir({ workspaceDir = "", artifactDir = null } = {}) {
  if (typeof artifactDir === "string" && artifactDir.trim()) {
    return path.join(path.resolve(artifactDir), "astack-trust");
  }
  if (workspaceDir) {
    const dirs = resolveGitDirs(workspaceDir);
    if (dirs?.commonDir) {
      return path.join(dirs.commonDir, "astack-trust");
    }
  }
  return null;
}

const CATEGORY_PRECEDENCE = { test: 4, verify: 3, lint: 2, build: 1, other: 0 };
const READ_ONLY_SKIP_VERBS = new Set([
  "cat",
  "type",
  "get-content",
  "gc",
  "head",
  "tail",
  "ls",
  "dir",
  "pwd",
  "get-childitem",
  "gci",
  "select-object",
  "select",
  "select-string",
  "sls",
  "rg",
  "ripgrep",
  "grep",
  "egrep",
  "fgrep",
  "findstr",
  "stat",
  "wc",
  "test-path",
  "echo",
  "write-output",
  "write-host",
  "printf",
  "measure-object",
  "sort-object",
  "where-object",
  "out-null",
  "out-host",
  "format-table",
  "remove-item",
  "rm",
  "del",
  "mkdir",
  "new-item",
  "cd",
  "set-location",
  "sl",
  "pushd",
  "popd",
  "true",
  "false",
  "which",
  "where",
  "command",
]);
const DIRECT_TEST_RUNNERS = new Set(["vitest", "jest", "pytest", "mocha", "ava", "tap", "rspec", "phpunit", "ctest"]);
const DIRECT_VERIFY_RUNNERS = new Set(["pr-dossier", "prove-test", "statechart", "control-ui", "control-cli"]);
const DIRECT_LINT_RUNNERS = new Set(["eslint", "oxlint", "biome", "ruff", "mypy", "pyright", "flake8", "shellcheck", "hadolint"]);
const SCRIPT_RUNNERS = new Set(["node", "tsx", "ts-node", "deno", "bun", "python", "python3", "py", "bash", "sh", "pwsh", "powershell"]);
const PKG_TEST_RUNNERS = new Set(["npm", "pnpm", "yarn", "bun"]);
const EXEC_WRAPPERS = new Set(["npx", "pnpx", "bunx", "uv", "uvx"]);
const NODE_VALUE_FLAGS = new Set(["-r", "--require", "--import", "--loader", "--env-file", "-C", "--conditions", "--title"]);
const VERIFY_SCRIPT_RE = /^(?:pr-dossier|prove-test|statechart|verify-[\w-]+|pr-verify-loop|run-eval|risk-backtest)\.(?:[cm]?[jt]sx?|py|sh)$/i;
const LINT_SCRIPT_RE = /^(?:validate-astack|arch-audit)\.(?:[cm]?[jt]s)$/i;
const TEST_FILE_RE = /\.(?:test|spec)\.[cm]?[jt]sx?$/i;

function basenameNoExt(tok) {
  return path.win32
    .basename(String(tok ?? "").replace(/\//g, "\\"))
    .toLowerCase()
    .replace(/\.(?:exe|cmd|bat)$/, "");
}

function classifySingleSegment(segment) {
  const rawTokens = tokenizeSimpleWords(segment)
    .map((t) => t.replace(/[;}]+$/g, ""))
    .filter(Boolean);
  let idx = 0;
  while (idx < rawTokens.length && (rawTokens[idx] === "&" || rawTokens[idx] === "{" || /^[A-Za-z_][A-Za-z0-9_]*=/.test(rawTokens[idx]))) {
    idx++;
  }
  while (idx < rawTokens.length && rawTokens[idx].startsWith("-")) idx++;
  if (idx >= rawTokens.length) return "other";

  let verb = basenameNoExt(rawTokens[idx]);
  let args = rawTokens.slice(idx + 1);
  if (verb === "measure-command") {
    let nextIdx = idx + 1;
    while (nextIdx < rawTokens.length && (rawTokens[nextIdx] === "{" || rawTokens[nextIdx] === "&")) nextIdx++;
    if (nextIdx >= rawTokens.length) return "other";
    verb = basenameNoExt(rawTokens[nextIdx]);
    args = rawTokens.slice(nextIdx + 1);
  }

  if (!verb || READ_ONLY_SKIP_VERBS.has(verb) || verb === "git") {
    return "other";
  }

  if (DIRECT_TEST_RUNNERS.has(verb)) return "test";
  if (DIRECT_VERIFY_RUNNERS.has(verb) || /^verify-[\w-]+$/.test(verb)) return "verify";
  if (DIRECT_LINT_RUNNERS.has(verb)) return "lint";
  if (verb === "playwright" && args.find((a) => !a.startsWith("-"))?.toLowerCase() === "test") return "test";

  if (verb === "tsc") {
    return args.some((a) => a === "-b" || a === "--build") ? "build" : "lint";
  }
  if (verb === "esbuild") return "build";
  if ((verb === "vite" || verb === "next") && args.find((a) => !a.startsWith("-"))?.toLowerCase() === "build") {
    return "build";
  }
  if (verb === "cargo" || verb === "go" || verb === "dotnet") {
    const sub = args.find((a) => !a.startsWith("-"))?.toLowerCase();
    if (sub === "test") return "test";
    if (sub === "build") return "build";
  }
  if (verb === "agy") {
    const pos = args.filter((a) => !a.startsWith("-")).map((a) => a.toLowerCase());
    if (pos[0] === "plugin" && pos[1] === "validate") return "lint";
  }

  if (PKG_TEST_RUNNERS.has(verb)) {
    const pos = args.filter((a) => !a.startsWith("-")).map((a) => a.toLowerCase());
    if (pos[0] === "test" || pos[0] === "t") return "test";
    if (pos[0] === "run" && pos[1]) {
      if (/^test(?::[\w-]+)?$/.test(pos[1])) return "test";
      if (/^(?:lint|typecheck|validate|arch-audit)$/.test(pos[1])) return "lint";
      if (/^build(?::[\w-]+)?$/.test(pos[1])) return "build";
    }
  }

  if (EXEC_WRAPPERS.has(verb)) {
    const pos = args.filter((a) => !a.startsWith("-")).map((a) => a.toLowerCase());
    const target = pos[0] === "run" ? pos[1] : pos[0];
    const targetVerb = basenameNoExt(target);
    if (DIRECT_TEST_RUNNERS.has(targetVerb) || (targetVerb === "playwright" && pos.includes("test"))) return "test";
    if (DIRECT_VERIFY_RUNNERS.has(targetVerb) || /^verify-[\w-]+$/.test(targetVerb)) return "verify";
    if (DIRECT_LINT_RUNNERS.has(targetVerb) || targetVerb === "validate-astack" || targetVerb === "arch-audit") {
      return "lint";
    }
  }

  if (SCRIPT_RUNNERS.has(verb)) {
    let scriptArg = null;
    if (verb === "node") {
      const nodeFlags = [];
      for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--" || arg === "-e" || arg === "--eval" || arg === "-p" || arg === "--print") {
          break;
        }
        if (NODE_VALUE_FLAGS.has(arg)) {
          i += 1;
          continue;
        }
        if (arg.startsWith("-")) {
          nodeFlags.push(arg);
          continue;
        }
        scriptArg = arg;
        break;
      }
      if (nodeFlags.includes("--test")) return "test";
      const runIdx = nodeFlags.indexOf("--run");
      if (runIdx !== -1 && scriptArg) {
        const scriptName = scriptArg.toLowerCase();
        if (/^test(?::[\w-]+)?$/.test(scriptName)) return "test";
        if (/^(?:lint|typecheck|validate)$/.test(scriptName)) return "lint";
        if (/^build(?::[\w-]+)?$/.test(scriptName)) return "build";
        scriptArg = null;
      }
    } else {
      scriptArg = args.find((a) => !a.startsWith("-"));
    }
    if (scriptArg) {
      const scriptBase = path.win32.basename(scriptArg.replace(/\//g, "\\"));
      if (TEST_FILE_RE.test(scriptBase)) return "test";
      if (VERIFY_SCRIPT_RE.test(scriptBase)) return "verify";
      if (LINT_SCRIPT_RE.test(scriptBase)) return "lint";
    }
  }

  return "other";
}

const PRINT_ECHO_SEGMENT_RE = /^(?:[A-Za-z_][A-Za-z0-9_]*=[^\s;&|]*\s+)*(?:write-output|write-host|echo|printf)(?=[\s"'`]|$)/i;

function stripBalancedCurlyQuotesForPrint(command) {
  const str = String(command ?? "");
  if (!/[\u201c\u2018]/.test(str)) return str;
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let atSegmentStart = true;
  let inPrintVerb = false;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inSingle) {
      out += ch;
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === "\\" && i + 1 < str.length) {
        out += str[i + 1];
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (ch === "\\" && i + 1 < str.length) {
      out += ch + str[i + 1];
      i++;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      atSegmentStart = false;
      out += ch;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      atSegmentStart = false;
      out += ch;
      continue;
    }
    if (ch === ";" || ch === "&" || ch === "|" || ch === "\n" || ch === "\r") {
      inPrintVerb = false;
      atSegmentStart = true;
      out += ch;
      continue;
    }
    if (/\s/.test(ch)) {
      out += ch;
      continue;
    }
    if (atSegmentStart) {
      atSegmentStart = false;
      if (PRINT_ECHO_SEGMENT_RE.test(str.slice(i))) {
        inPrintVerb = true;
      }
    }
    if (inPrintVerb && (ch === "\u201c" || ch === "\u2018")) {
      const closeCh = ch === "\u201c" ? "\u201d" : "\u2019";
      const closeIdx = str.indexOf(closeCh, i + 1);
      if (closeIdx !== -1) {
        out += ch === "\u201c" ? '""' : "''";
        i = closeIdx;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

/**
 * Classifies a shell command string in command position into a verification receipt category without trusting read-only arguments.
 */
export function classifyCommandCategory(command) {
  if (typeof command !== "string" || !command.trim()) return "other";
  const normalizedInput = stripBalancedCurlyQuotesForPrint(command);
  let best = "other";
  for (const segment of collectLeafSegments(normalizedInput)) {
    const cat = classifySingleSegment(segment);
    if ((CATEGORY_PRECEDENCE[cat] ?? 0) > (CATEGORY_PRECEDENCE[best] ?? 0)) {
      best = cat;
    }
  }
  return best;
}

function redactSummary(text) {
  return String(text ?? "")
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*/g, "[REDACTED_KEY]")
    .replace(/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{35}|sk-(?:proj|ant)-[A-Za-z0-9_-]{20,}|xox[baprs]-[0-9A-Za-z-]{10,}|AKIA[0-9A-Z]{16})\b/g, "[REDACTED_TOKEN]")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 200);
}

const EXTERNAL_ARTIFACT_PATH_RE = /(?:^|\/)(?:\.gemini|\.system_generated)(?:\/|$)/i;
const BRAIN_OR_GENERATED_RE = /(?:^|\/)(?:\.gemini\/(?:antigravity(?:-cli)?|jetski)\/brain|\.system_generated)(?:\/|$)/i;

function isSameGitCommonRepo(workspaceDir, targetFile) {
  if (!workspaceDir || !targetFile) return false;
  try {
    const wsDirs = resolveGitDirs(workspaceDir);
    if (!wsDirs?.commonDir) return false;
    let dir = path.dirname(targetFile);
    while (dir && !fs.existsSync(dir)) {
      const parent = path.dirname(dir);
      if (parent === dir) return false;
      dir = parent;
    }
    const targetDirs = resolveGitDirs(dir);
    if (!targetDirs?.commonDir) return false;
    return path.resolve(wsDirs.commonDir).toLowerCase() === path.resolve(targetDirs.commonDir).toLowerCase();
  } catch {
    return false;
  }
}

function normalizeRelPath(workspaceDir, filePath) {
  if (!filePath) return "";
  if (!workspaceDir) return filePath.replace(/\\/g, "/");
  const abs = path.resolve(workspaceDir, filePath);
  const rel = path.relative(path.resolve(workspaceDir), abs).split(path.sep).join("/");
  return rel && !rel.startsWith("..") ? rel : filePath.replace(/\\/g, "/");
}

function isNonWorkspaceWritePath(filePath, { workspaceDir = "", artifactDir = "" } = {}) {
  if (!filePath) return false;
  const norm = String(filePath).replace(/\\/g, "/");
  if (BRAIN_OR_GENERATED_RE.test(norm)) return true;
  const resolvedFile = workspaceDir ? path.resolve(workspaceDir, filePath) : path.resolve(filePath);
  if (artifactDir) {
    const absArtifact = path.resolve(artifactDir).replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
    const absFile = resolvedFile.replace(/\\/g, "/").toLowerCase();
    if (absFile === absArtifact || absFile.startsWith(`${absArtifact}/`)) return true;
  }
  if (workspaceDir) {
    const rel = path.relative(path.resolve(workspaceDir), resolvedFile);
    if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
      if (path.isAbsolute(filePath) && !EXTERNAL_ARTIFACT_PATH_RE.test(norm) && isSameGitCommonRepo(workspaceDir, resolvedFile)) {
        return false;
      }
      return true;
    }
    return EXTERNAL_ARTIFACT_PATH_RE.test(rel.replace(/\\/g, "/"));
  }
  return EXTERNAL_ARTIFACT_PATH_RE.test(norm);
}

function isNonWorkspaceReceipt(receipt) {
  return (
    receipt?.kind === "file_write" &&
    Array.isArray(receipt.paths) &&
    receipt.paths.length > 0 &&
    receipt.paths.every((p) => EXTERNAL_ARTIFACT_PATH_RE.test(String(p ?? "").replace(/\\/g, "/")))
  );
}

const RECORDABLE_RECEIPT_KINDS = new Set([
  "tool-command",
  "tool-write",
  "tool-subagent",
  "tool-workflow",
  "tool-mcp",
]);

function buildReceiptShape(event) {
  if (event.kind === "tool-command") {
    const rawCommand = String(event.command ?? "").trim();
    const commandHash = rawCommand
      ? crypto.createHash("sha256").update(rawCommand).digest("hex").slice(0, 16)
      : null;
    return {
      kind: "command",
      category: classifyCommandCategory(event.command),
      treeDirty: null,
      summary: redactSummary(event.command),
      commandHash,
      paths: [],
    };
  }
  if (event.kind === "tool-write") {
    return {
      kind: "file_write",
      category: "other",
      treeDirty: true,
      summary: redactSummary(`${event.tool} ${event.filePath}`),
      paths: event.filePath ? [normalizeRelPath(event.workspaceDir, event.filePath)] : [],
    };
  }
  if (event.kind === "tool-subagent") {
    const roleTag = event.role ? ` (${event.role})` : "";
    return {
      kind: "subagent",
      category: "delegate",
      treeDirty: null,
      summary: redactSummary(`invoke_subagent ${event.subagentType || "subagent"}${roleTag}`),
      paths: [],
    };
  }
  if (event.kind === "tool-workflow") {
    return {
      kind: "workflow",
      category: "delegate",
      treeDirty: null,
      summary: redactSummary(`run_workflow ${event.description || event.scriptPath || "script"}`),
      paths: event.scriptPath ? [normalizeRelPath(event.workspaceDir, event.scriptPath)] : [],
    };
  }
  return {
    kind: "mcp",
    category: "mcp",
    treeDirty: null,
    summary: redactSummary(`${event.serverName || "mcp"}/${event.toolName || event.tool}`),
    paths: [],
  };
}

function matchesAllowedMcpServer(serverName, allowlist) {
  const norm = String(serverName ?? "").trim().toLowerCase();
  if (!norm) return false;
  for (const rawEntry of allowlist ?? []) {
    const entry = String(rawEntry ?? "").trim().toLowerCase();
    if (!entry) continue;
    if (norm === entry) return true;
    if (entry === "astack_trust" && (norm === "astack-trust" || norm === "astack/trust")) {
      return true;
    }
  }
  return false;
}

function isEngineeringMcpServer(serverName, workspaceDir, options = {}) {
  if (Array.isArray(options.engineeringMcpServers)) {
    return matchesAllowedMcpServer(serverName, options.engineeringMcpServers);
  }
  if (matchesAllowedMcpServer(serverName, DEFAULT_ENGINEERING_MCP_SERVERS)) {
    return true;
  }
  if (!workspaceDir) return false;
  const baseRef = resolveBaseRef(workspaceDir);
  if (!baseRef) return false;
  const { policy } = loadRiskPolicy(workspaceDir, { baseRef });
  return matchesAllowedMcpServer(serverName, policy.engineeringMcpServers);
}

/**
 * Appends a single-actor PostToolUse execution receipt to `<trustDir>/receipts.<conversationId>.jsonl`.
 */
export function recordReceipt(event, options = {}) {
  if (!event || !RECORDABLE_RECEIPT_KINDS.has(event.kind)) {
    return null;
  }
  const hasExplicitOverride = Boolean(options.trustDir && options.headSha);
  if (!hasExplicitOverride) {
    const scope = resolveWorkspaceScope(event.workspaceDir, { checkEnrollment: false });
    if (scope.kind === "non_repo") {
      return null;
    }
  }
  if (event.kind === "tool-mcp" && !isEngineeringMcpServer(event.serverName, event.workspaceDir, options)) {
    return null;
  }
  if (event.kind === "tool-write" && isNonWorkspaceWritePath(event.filePath, event)) {
    return null;
  }
  const trustDir = options.trustDir ?? resolveTrustDir(event);
  if (!trustDir) return null;

  const headSha = options.headSha ?? readHeadShaFast(event.workspaceDir);
  const shape = buildReceiptShape(event);
  const { safeId, targetFile } = resolveSafeReceiptPath(trustDir, event.conversationId || "default");
  const entry = {
    schemaVersion: 1,
    ts: options.now ?? new Date().toISOString(),
    conversationId: safeId,
    kind: shape.kind,
    category: shape.category,
    headSha,
    treeDirty: shape.treeDirty,
    ok: !event.error,
    modelName: event.modelName ?? null,
    summary: shape.summary,
    ...(shape.commandHash ? { commandHash: shape.commandHash } : {}),
    paths: shape.paths,
  };

  fs.mkdirSync(trustDir, { recursive: true });
  fs.appendFileSync(targetFile, `${JSON.stringify(entry)}\n`, "utf8");
  return entry;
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

function resolveSafeReceiptPath(trustDir, conversationId) {
  const safeId = sanitizeConversationId(conversationId || "default");
  const resolvedRoot = path.resolve(trustDir);
  const targetFile = path.resolve(resolvedRoot, `receipts.${safeId}.jsonl`);
  if (path.dirname(targetFile) !== resolvedRoot) {
    throw new Error(`Invalid conversationId escaped trustDir: ${safeId}`);
  }
  assertNotSymlink(targetFile);
  return { safeId, targetFile };
}

/**
 * Appends a verifier verdict receipt into the active trust directory.
 */
export function recordVerifierReceipt({
  trustDir,
  conversationId = "verifier",
  headSha = null,
  verdict,
  findingsPath = null,
  now = new Date().toISOString(),
}) {
  if (!trustDir) return null;
  const { safeId, targetFile } = resolveSafeReceiptPath(trustDir, conversationId || "verifier");
  fs.mkdirSync(trustDir, { recursive: true });
  const entry = {
    schemaVersion: 1,
    ts: now,
    conversationId: safeId,
    kind: "verifier",
    category: "verify",
    headSha,
    treeDirty: false,
    ok: verdict === "PASS" || verdict === "PASS_WITH_NOTES",
    summary: `pr-verifier ${verdict}${findingsPath ? ` (${path.basename(findingsPath)})` : ""}`,
    paths: findingsPath ? [findingsPath] : [],
    verdict,
  };
  fs.appendFileSync(targetFile, `${JSON.stringify(entry)}\n`, "utf8");
  return entry;
}

/**
 * Appends a rollback receipt onto `<trustDir>/receipts.<conversationId>.jsonl` for current HEAD.
 */
export function recordRollbackReceipt({
  trustDir,
  conversationId = "default",
  headSha = null,
  plan,
  kind = "revert",
  now = new Date().toISOString(),
}) {
  if (!trustDir || typeof plan !== "string" || !plan.trim()) return null;
  const { safeId, targetFile } = resolveSafeReceiptPath(trustDir, conversationId || "default");
  fs.mkdirSync(trustDir, { recursive: true });
  const entry = {
    schemaVersion: 1,
    ts: now,
    conversationId: safeId,
    kind: "rollback",
    category: "verify",
    headSha,
    treeDirty: null,
    ok: true,
    summary: redactSummary(`rollback (${kind}): ${plan}`),
    paths: [],
    rollbackKind: kind,
    plan: plan.trim(),
  };
  fs.appendFileSync(targetFile, `${JSON.stringify(entry)}\n`, "utf8");
  return entry;
}

/**
 * Reads and merges all per-actor receipt logs under `trustDir` sorted chronologically.
 */
export function readMergedReceipts(trustDir) {
  if (!trustDir || !fs.existsSync(trustDir)) return [];
  const entries = [];
  const seen = new Set();
  const files = fs
    .readdirSync(trustDir, { withFileTypes: true })
    .filter((d) => d.isFile() && /^receipts(?:\..+)?\.jsonl$/i.test(d.name))
    .map((d) => d.name)
    .sort();

  for (const name of files) {
    const raw = fs.readFileSync(path.join(trustDir, name), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed);
        const dedupeKey = `${parsed.ts}|${parsed.conversationId}|${parsed.kind}|${parsed.summary}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        entries.push(parsed);
      } catch {
        // Ignore truncated partial line from concurrent or crashed writer.
      }
    }
  }

  entries.sort((a, b) => String(a.ts ?? "").localeCompare(String(b.ts ?? "")));
  return entries;
}

const SHARED_TRUST_ACTORS = new Set(["verifier", "pr-verifier", "prove-test", "default"]);
const SHARED_RECEIPT_KINDS = new Set(["verifier", "rollback", "prove_test"]);

/**
 * Reads receipts from `trustDir`, scoping shared `.git/astack-trust` logs to the active `conversationId` plus same-HEAD shared verification proofs.
 */
export function readConversationReceipts({
  trustDir,
  conversationId = null,
  workspaceDir = "",
  artifactDir = null,
  headSha = null,
} = {}) {
  const all = readMergedReceipts(trustDir);
  if (!trustDir || !conversationId) return all;
  const safeId = sanitizeConversationId(conversationId);
  if (safeId === "default") return all;
  const repoFallbackDir = workspaceDir ? resolveTrustDir({ workspaceDir, artifactDir: null }) : null;
  const isSharedRepoTrustDir = Boolean(
    !artifactDir ||
      (repoFallbackDir && path.resolve(trustDir).toLowerCase() === path.resolve(repoFallbackDir).toLowerCase()),
  );
  if (!isSharedRepoTrustDir) return all;
  return all.filter((r) => {
    if (r?.conversationId === safeId) return true;
    return (
      SHARED_RECEIPT_KINDS.has(r?.kind) &&
      SHARED_TRUST_ACTORS.has(r?.conversationId) &&
      (!headSha || !r.headSha || r.headSha === headSha)
    );
  });
}

/**
 * Reads `evidence.json` safely, returning `null` if absent or unreadable.
 */
export function readEvidenceSnapshot(trustDir) {
  if (!trustDir) return null;
  const filePath = path.join(trustDir, "evidence.json");
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Atomically persists `evidence.json` via temporary file + rename.
 */
export function writeEvidenceSnapshotAtomic(trustDir, evidence) {
  fs.mkdirSync(trustDir, { recursive: true });
  const target = path.join(trustDir, "evidence.json");
  const tmp = path.join(
    trustDir,
    `evidence.json.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
  );
  fs.writeFileSync(tmp, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, target);
  return target;
}

const VERIFY_CATEGORIES = new Set(["test", "verify", "lint", "build"]);

/**
 * Evaluates verification freshness against HEAD SHA, patch-id, and write timestamps.
 */
export function computeFreshness({
  receipts = [],
  headSha = null,
  patchId = null,
  priorEvidence = null,
  treeDirty = false,
  requirePostEditVerify = false,
} = {}) {
  const writes = receipts.filter((r) => r.kind === "file_write" && !isNonWorkspaceReceipt(r));
  const earliestWrite = writes.length > 0
    ? writes.reduce((min, r) => (String(r.ts) < String(min.ts) ? r : min), writes[0])
    : null;
  const latestWrite = writes.length > 0
    ? writes.reduce((max, r) => (String(r.ts) > String(max.ts) ? r : max), writes[0])
    : null;

  const verifyReceipts = receipts.filter(
    (r) =>
      r.ok &&
      (r.kind === "verifier" || (r.kind === "command" && VERIFY_CATEGORIES.has(r.category))) &&
      (!requirePostEditVerify || !earliestWrite || String(r.ts) >= String(earliestWrite.ts)),
  );
  if (verifyReceipts.length === 0) {
    return "missing_receipts";
  }
  const latestVerify = verifyReceipts[verifyReceipts.length - 1];

  if (treeDirty || (latestWrite && String(latestWrite.ts) > String(latestVerify.ts))) {
    return "dirty_after_verify";
  }
  if (headSha && latestVerify.headSha === headSha) {
    return "fresh";
  }
  if (
    patchId &&
    priorEvidence?.patchId === patchId &&
    (priorEvidence?.freshness === "fresh" || priorEvidence?.freshness === "fresh_rebase_patch_id")
  ) {
    return "fresh_rebase_patch_id";
  }
  return "stale_sha";
}

/**
 * Returns the latest `prove_test` receipt matching `headSha` (or valid rebase patch-id)
 * with no newer `file_write` receipt invalidating it, or `null` when none exists.
 */
export function findLatestFreshProveTestReceipt(
  receipts = [],
  { headSha = null, priorEvidence = null } = {},
) {
  if (!Array.isArray(receipts) || receipts.length === 0) return null;
  for (let i = receipts.length - 1; i >= 0; i--) {
    const r = receipts[i];
    if (r?.kind !== "prove_test") continue;
    if (headSha) {
      const exact = r.headSha === headSha;
      const rebase =
        priorEvidence?.freshness === "fresh_rebase_patch_id" &&
        Boolean(priorEvidence?.headSha) &&
        r.headSha === priorEvidence.headSha;
      if (!exact && !rebase) continue;
    }
    if (r.ts && receipts.some((w) => w?.kind === "file_write" && String(w.ts ?? "") > String(r.ts))) {
      continue;
    }
    return r;
  }
  return null;
}

/**
 * Computes the remediation round state machine (`open -> fixing -> escalated | verified`).
 */
export function evaluateRoundState({
  reviewRound = 0,
  verdict = null,
  maxReviewRounds = 3,
  fresh = false,
} = {}) {
  if (verdict === "ESCALATE_HUMAN" || (reviewRound >= maxReviewRounds && verdict === "FAIL")) {
    return "escalated";
  }
  if ((verdict === "PASS" || verdict === "PASS_WITH_NOTES") && fresh) {
    return "verified";
  }
  if (verdict === "FAIL") {
    return "fixing";
  }
  return "open";
}

/**
 * Evaluates the `Stop` verification reminder against session receipts, git tree cleanliness, and loop caps.
 */
export function evaluateVerifyReminder(event, options = {}) {
  if (!event || event.kind !== "stop") {
    return { decision: "allow" };
  }
  if (event.continuationActive === true || event.fullyIdle === false) {
    return { decision: "allow" };
  }
  if (event.terminationReason !== "model_stop") {
    return { decision: "allow" };
  }
  if (typeof event.executionNum === "number" && event.executionNum > 2) {
    return { decision: "allow" };
  }
  if (options.requireVerify === false || process.env.ASTACK_REQUIRE_VERIFY === "0") {
    return { decision: "allow" };
  }

  const workspaceDir = event.workspaceDir || "";
  const hasExplicitOverride = options.gitStatus !== undefined || Boolean(options.trustDir && options.headSha);
  if (!hasExplicitOverride) {
    const scope = resolveWorkspaceScope(workspaceDir, { checkEnrollment: false });
    if (scope.kind === "non_repo") {
      return { decision: "allow" };
    }
  }
  let dirtyCode = [];
  if (options.gitStatus !== undefined || (workspaceDir && fs.existsSync(workspaceDir))) {
    let status = options.gitStatus;
    if (status === undefined) {
      try {
        status = execFileSync("git", ["status", "--porcelain"], {
          cwd: workspaceDir,
          encoding: "utf8",
          timeout: 3000,
          stdio: ["ignore", "pipe", "ignore"],
        });
      } catch {
        status = "";
      }
    }
    dirtyCode = String(status ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !/\.md$/i.test(line));
  }

  const hasExplicitTrust = Boolean(options.trustDir);
  const trustDir = options.trustDir ?? resolveTrustDir(event);
  const headSha = options.headSha ?? (workspaceDir ? readHeadShaFast(workspaceDir) : null);
  const evidence = readWithFallback(trustDir, workspaceDir, hasExplicitTrust, readEvidenceSnapshot);
  const receipts = readWithFallback(trustDir, workspaceDir, hasExplicitTrust, (dir) =>
    readConversationReceipts({
      trustDir: dir,
      conversationId: event.conversationId,
      workspaceDir,
      artifactDir: dir === trustDir ? (event.artifactDir ?? null) : null,
      headSha,
    }),
  );
  const dirtyOnly = options.dirtyOnly ?? process.env.ASTACK_VERIFY_SCOPE === "dirty_only";

  const hasCodeWriteReceipts = receipts.some(
    (r) =>
      r.kind === "file_write" &&
      !isNonWorkspaceReceipt(r) &&
      Array.isArray(r.paths) &&
      r.paths.some((p) => !/\.md$/i.test(String(p))),
  );

  if (dirtyCode.length === 0 && !hasCodeWriteReceipts) {
    return { decision: "allow" };
  }

  const freshness = computeFreshness({
    receipts,
    headSha,
    priorEvidence: evidence,
    requirePostEditVerify: dirtyOnly,
  });
  if (dirtyOnly) {
    if (freshness !== "dirty_after_verify") {
      return { decision: "allow" };
    }
    return {
      decision: "continue",
      reason:
        "AStack auto-verify (dirty_after_verify): code edits landed after your last verification run. Re-run the relevant test or build check on HEAD now before stopping (set ASTACK_REQUIRE_VERIFY=0 to suppress).",
    };
  }
  if (freshness === "fresh" || freshness === "fresh_rebase_patch_id") {
    return { decision: "allow" };
  }

  return {
    decision: "continue",
    reason:
      `AStack verify-reminder (freshness=${freshness}): code changes exist without fresh HEAD verification receipts. Run the relevant test suite or Control Glass check (\`control-ui\` / \`control-cli\`) and \`/deslop\` before stopping (set ASTACK_REQUIRE_VERIFY=0 to suppress).`,
  };
}

function isEscalatedEvidence(evidence, maxRounds = evidence?.maxReviewRounds ?? 3) {
  if (!evidence) return false;
  return (
    evidence.roundState === "escalated" ||
    evidence.verifier?.verdict === "ESCALATE_HUMAN" ||
    ((evidence.reviewRound ?? 0) >= maxRounds && evidence.verifier?.verdict === "FAIL")
  );
}

const PR_INTENT_REGEX =
  /\b(?:open|create|submit|raise|prepare|make|draft|update|refresh|generate)\s+(?:a\s+|an\s+|the\s+|this\s+|my\s+|our\s+)?(?:pr|pull\s+request)\b|\b(?:update|refresh|generate|write|build)\s+(?:the\s+|my\s+)?pr\s+description\b/i;
const PR_QUESTION_ONLY_REGEX =
  /^\s*(?:what\s+is|explain|tell\s+me\s+about|how\s+(?:does|do)\s+(?:a\s+)?pr)\b/i;
const GH_BODY_FLAGS = new Set(["-b", "--body", "-F", "--body-file"]);
const GH_FILL_FLAGS = new Set(["-f", "--fill", "--fill-first", "--fill-verbose"]);
const GIT_FLAG_WITH_ARG = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);
const GH_FLAG_WITH_ARG = new Set(["-R", "--repo"]);

function discoverVerifyFeaturesDir(workspaceDir) {
  if (!workspaceDir) return null;
  const skillsDir = path.join(workspaceDir, ".agents", "skills");
  if (!fs.existsSync(skillsDir)) return null;
  const dirs = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith("verify-"))
    .map((d) => d.name)
    .sort();
  for (const name of dirs) {
    const featDir = path.join(skillsDir, name, "features");
    if (fs.existsSync(featDir) && fs.statSync(featDir).isDirectory()) {
      return path.posix.join(".agents", "skills", name, "features");
    }
  }
  return null;
}

function readWithFallback(primaryTrustDir, workspaceDir, hasExplicitTrustDir, reader) {
  let result = reader(primaryTrustDir);
  const empty = Array.isArray(result) ? result.length === 0 : !result;
  if (empty && !hasExplicitTrustDir && workspaceDir) {
    const fallbackDir = resolveTrustDir({ workspaceDir, artifactDir: null });
    if (fallbackDir && fallbackDir !== primaryTrustDir) {
      result = reader(fallbackDir);
    }
  }
  return result;
}

export function extractCliPrActions(command) {
  const actions = [];
  const leafList = collectDualViewLeafSegments(command);
  for (const segment of leafList) {
    const tokens = tokenizeSimpleWords(segment);
    const wrapped = stripTransparentWrappers(tokens);
    const { verb, rest: restTokens } = unwrapPackageRunnerInvocation(wrapped.verb, wrapped.rest);
    if (verb === "git") {
      let skipNext = false;
      for (let i = 0; i < restTokens.length; i++) {
        const tok = restTokens[i];
        if (skipNext) {
          skipNext = false;
          continue;
        }
        const cleanTok = tok.replace(/[\\`]/g, "");
        if (GIT_FLAG_WITH_ARG.has(cleanTok)) {
          skipNext = true;
          continue;
        }
        if (cleanTok.startsWith("-")) continue;
        if (cleanTok.toLowerCase() === "push") {
          actions.push({ kind: "git-push" });
        }
        break;
      }
    } else if (verb === "gh") {
      const positionals = [];
      let skipNext = false;
      for (let i = 0; i < restTokens.length; i++) {
        const tok = restTokens[i];
        if (skipNext) {
          skipNext = false;
          continue;
        }
        const cleanTok = tok.replace(/[\\`]/g, "");
        if (GH_FLAG_WITH_ARG.has(cleanTok)) {
          skipNext = true;
          continue;
        }
        if (cleanTok.startsWith("--repo=")) continue;
        if (cleanTok.startsWith("-")) continue;
        positionals.push({ value: cleanTok.toLowerCase(), index: i });
        if (positionals.length >= 2) break;
      }
      if (positionals[0]?.value === "pr") {
        const sub2 = positionals[1]?.value;
        const rest = restTokens.slice((positionals[1]?.index ?? -1) + 1);
        if (sub2 === "create" || sub2 === "new") {
          actions.push({ kind: "gh-pr-create", tokens: rest });
        } else if (sub2 === "merge") {
          actions.push({ kind: "gh-pr-merge", tokens: rest });
        } else if (sub2 === "edit") {
          const touchesBody = rest.some((t) => {
            const cleanFlag = t.replace(/[\\`]/g, "");
            const lower = cleanFlag.toLowerCase();
            return (
              GH_BODY_FLAGS.has(cleanFlag) ||
              lower.startsWith("--body=") ||
              lower.startsWith("--body-file=") ||
              (cleanFlag.startsWith("-b") && cleanFlag.length > 2 && !cleanFlag.startsWith("--")) ||
              (cleanFlag.startsWith("-F") && cleanFlag.length > 2 && !cleanFlag.startsWith("--"))
            );
          });
          if (touchesBody) {
            actions.push({ kind: "gh-pr-edit-body", tokens: rest });
          }
        }
      }
    }
  }
  return actions;
}

function extractGhBodyText(tokens, workspaceDir) {
  let bodyText = null;
  let bodyFile = null;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const eqIdx = tok.indexOf("=");
    const rawHead = eqIdx === -1 ? tok : tok.slice(0, eqIdx);
    const cleanHead = rawHead.replace(/[\\`]/g, "");
    const cleanHeadLower = cleanHead.toLowerCase();
    const cleanAll = tok.replace(/[\\`]/g, "");
    const cleanAllLower = cleanAll.toLowerCase();
    if (GH_FILL_FLAGS.has(cleanAll) || GH_FILL_FLAGS.has(cleanAllLower)) {
      return {
        error:
          "gh --fill flags bypass the PR statechart and proof contract; run pr-dossier.mjs --format github --out <body-file> and pass --body-file <body-file>",
      };
    }
    if (cleanAll === "-b" || cleanAllLower === "--body") {
      bodyText = tokens[++i] ?? "";
    } else if (cleanHeadLower === "--body" && eqIdx !== -1) {
      bodyText = tok.slice(eqIdx + 1);
    } else if (cleanAll.startsWith("-b") && cleanAll.length > 2 && !cleanAll.startsWith("--")) {
      bodyText = tok.replace(/^[\\`]*-[\\`]*b/, "");
    } else if (cleanAll === "-F" || cleanAllLower === "--body-file") {
      bodyFile = tokens[++i] ?? "";
    } else if (cleanHeadLower === "--body-file" && eqIdx !== -1) {
      bodyFile = tok.slice(eqIdx + 1);
    } else if (cleanAll.startsWith("-F") && cleanAll.length > 2 && !cleanAll.startsWith("--")) {
      bodyFile = tok.replace(/^[\\`]*-[\\`]*F/, "");
    }
  }

  if (bodyFile !== null) {
    const trimmedFile = String(bodyFile).trim();
    if (!trimmedFile) {
      return {
        error: "missing --body-file path; pass --body-file <path-to-compiled-pr-body.md>",
      };
    }
    if (trimmedFile === "-") {
      return {
        error:
          "stdin PR body (-F -) cannot be pre-validated; pass --body-file <path-to-compiled-pr-body.md>",
      };
    }
    const abs = path.isAbsolute(trimmedFile)
      ? trimmedFile
      : path.resolve(workspaceDir || process.cwd(), trimmedFile);
    let stat = null;
    try {
      stat = fs.statSync(abs);
    } catch {
      return { error: `PR body file not found (${trimmedFile})` };
    }
    if (!stat.isFile()) {
      return { error: `PR body target is not a regular file (${trimmedFile})` };
    }
    try {
      return { bodyText: fs.readFileSync(abs, "utf8") };
    } catch (err) {
      return { error: `Unable to read PR body file (${trimmedFile}): ${err?.message || "read error"}` };
    }
  }
  if (bodyText !== null) {
    return { bodyText };
  }
  return { error: "missing --body-file from pr-dossier.mjs --format github" };
}

/**
 * Evaluates a `PreInvocation` payload and injects PR proof instructions when the user asks to open or update a PR.
 */
export function evaluatePrIntent(event, options = {}) {
  if (!event || event.kind !== "pre-invocation") {
    return {};
  }
  const text = String(event.lastUserInput ?? "").trim();
  if (!text || PR_QUESTION_ONLY_REGEX.test(text) || !PR_INTENT_REGEX.test(text)) {
    return {};
  }

  const workspaceDir = event.workspaceDir || "";
  const hasExplicitOverride = Boolean(options.trustDir || options.headSha);
  if (!hasExplicitOverride) {
    const scope = resolveWorkspaceScope(workspaceDir, { checkEnrollment: false });
    if (scope.kind === "non_repo") {
      return {};
    }
  }
  const headSha = options.headSha ?? (workspaceDir ? readHeadShaFast(workspaceDir) : null);
  const trustDir = options.trustDir ?? resolveTrustDir(event);
  const promptHash = crypto
    .createHash("sha256")
    .update(`${headSha ?? "none"}|${text.toLowerCase()}`)
    .digest("hex")
    .slice(0, 16);

  if (trustDir) {
    const safeId = sanitizeConversationId(event.conversationId || "default");
    const resolvedRoot = path.resolve(trustDir);
    const stateFile = path.resolve(resolvedRoot, `pr-intent.${safeId}.json`);
    if (path.dirname(stateFile) === resolvedRoot) {
      try {
        assertNotSymlink(stateFile);
        if (fs.existsSync(stateFile)) {
          const prev = JSON.parse(fs.readFileSync(stateFile, "utf8"));
          if (prev?.lastHash === promptHash) {
            return {};
          }
        }
        fs.mkdirSync(resolvedRoot, { recursive: true });
        fs.writeFileSync(
          stateFile,
          `${JSON.stringify({ lastHash: promptHash, ts: new Date().toISOString() })}\n`,
          "utf8",
        );
      } catch {
      }
    }
  }

  const hasExplicitTrust = Boolean(options.trustDir);
  const evidence = readWithFallback(trustDir, workspaceDir, hasExplicitTrust, readEvidenceSnapshot);
  const receipts = readWithFallback(trustDir, workspaceDir, hasExplicitTrust, readMergedReceipts);
  const freshness = computeFreshness({ receipts, headSha, priorEvidence: evidence });

  const fallbackTrustDir =
    !hasExplicitTrust && event.artifactDir && workspaceDir
      ? resolveTrustDir({ workspaceDir, artifactDir: null })
      : null;
  const hasManifest = Boolean(
    (trustDir && fs.existsSync(path.join(trustDir, "proof-manifest.json"))) ||
      (fallbackTrustDir && fs.existsSync(path.join(fallbackTrustDir, "proof-manifest.json"))),
  );
  const featureDir = hasManifest ? discoverVerifyFeaturesDir(workspaceDir) : null;

  const artifactFlag = event.artifactDir ? ` --artifact-dir "${event.artifactDir}"` : "";
  const featureFlag = featureDir ? ` --feature-map "${featureDir}"` : "";
  const manifestStatus = hasManifest
    ? "Detected `proof-manifest.json` in trust directory."
    : "No `proof-manifest.json` detected; compiler will emit the Verification Proof table from HEAD receipts (pass `--statechart <path>` only when changing a state machine, protocol, or formal verifier).";

  const ephemeralMessage = [
    `AStack PR proof workflow triggered (HEAD \`${(headSha ?? "none").slice(0, 7)}\`, freshness \`${freshness}\`).`,
    manifestStatus,
    `Run \`node skills/pre-pr/scripts/pr-dossier.mjs --format github${artifactFlag}${featureFlag} --out <body-file>\` (pass \`--merge-body <body-file>\` to keep human sections) before opening or updating the PR.`,
    "Pass `--body-file <body-file>` to `gh pr create` or pass the compiled Markdown body to `github-mcp-server`, keeping `## Why`, `## What changed`, `## Scope`, and `## Blast Radius` concise per `skills/astack-mode/playbooks/opening-a-pr.md`.",
  ].join("\n");

  return {
    injectSteps: [
      {
        ephemeralMessage,
      },
    ],
  };
}

/**
 * Checks whether a push or PR create/edit command or MCP call has fresh HEAD evidence and satisfies base PR-body policy.
 */
export function evaluateEvidenceGate(event, options = {}) {
  if (!event || (event.kind !== "tool-command" && event.kind !== "tool-mcp")) {
    return { decision: "allow" };
  }

  let actions = [];
  if (event.kind === "tool-command") {
    actions = extractCliPrActions(event.command);
  } else {
    const mcpTool = String(event.toolName ?? "").toLowerCase();
    if (mcpTool === "create_pull_request") {
      actions = [{ kind: "mcp-pr-create", body: event.args?.body }];
    } else if (mcpTool === "update_pull_request" && typeof event.args?.body === "string") {
      actions = [{ kind: "mcp-pr-edit-body", body: event.args.body }];
    } else if (mcpTool === "merge_pull_request") {
      actions = [{ kind: "mcp-pr-merge", args: event.args ?? {} }];
    }
  }
  if (actions.length === 0) {
    return { decision: "allow" };
  }

  const hasExplicitOverride = Boolean(options.trustDir && options.headSha);
  if (!hasExplicitOverride) {
    const scope = resolveWorkspaceScope(event.workspaceDir, { checkEnrollment: false });
    if (scope.kind === "non_repo") {
      return { decision: "allow" };
    }
  }

  const hasExplicitTrust = Boolean(options.trustDir);
  const trustDir = options.trustDir ?? resolveTrustDir(event);
  const headSha = options.headSha ?? readHeadShaFast(event.workspaceDir);
  const evidence = readWithFallback(trustDir, event.workspaceDir, hasExplicitTrust, readEvidenceSnapshot);
  const receipts = readWithFallback(trustDir, event.workspaceDir, hasExplicitTrust, (dir) =>
    readConversationReceipts({
      trustDir: dir,
      conversationId: event.conversationId,
      workspaceDir: event.workspaceDir,
      artifactDir: dir === trustDir ? (event.artifactDir ?? null) : null,
      headSha,
    }),
  );
  const headless = options.headless ?? false;
  const policy =
    options.policy ??
    loadRiskPolicy(event.workspaceDir, {
      baseRef: options.baseRef ?? resolveBaseRef(event.workspaceDir),
    }).policy;

  const reasons = [];
  const isMergeAction = actions.some((a) => a.kind === "gh-pr-merge" || a.kind === "mcp-pr-merge");
  const needsFreshness = actions.some(
    (a) =>
      a.kind === "git-push" ||
      a.kind === "gh-pr-create" ||
      a.kind === "mcp-pr-create" ||
      a.kind === "gh-pr-merge" ||
      a.kind === "mcp-pr-merge",
  );

  if (needsFreshness) {
    const receiptFreshness = computeFreshness({ receipts, headSha, priorEvidence: evidence });
    let freshness;
    if (evidence && headSha && evidence.headSha === headSha) {
      if (evidence.freshness === "fresh" || evidence.freshness === "fresh_rebase_patch_id") {
        const hasNewerWrite = receipts.some(
          (r) => r.kind === "file_write" && !isNonWorkspaceReceipt(r) && String(r.ts ?? "") > String(evidence.generatedAt ?? ""),
        );
        freshness = hasNewerWrite ? "dirty_after_verify" : evidence.freshness;
      } else if (receiptFreshness === "fresh" || receiptFreshness === "fresh_rebase_patch_id") {
        freshness = receiptFreshness;
      } else {
        freshness = evidence.freshness;
      }
    } else {
      freshness = receiptFreshness;
    }

    const maxRounds = options.maxReviewRounds ?? evidence?.maxReviewRounds ?? 3;
    if (!evidence && freshness === "missing_receipts") {
      reasons.push("no verification receipts or evidence.json found for current branch");
    } else if (freshness !== "fresh" && freshness !== "fresh_rebase_patch_id") {
      reasons.push(`verification freshness is ${freshness}`);
    }
    if (evidence?.assertionDelta?.flagged) {
      reasons.push(`test assertions weakened (${evidence.assertionDelta.weakeningRatio})`);
    }
    if (isEscalatedEvidence(evidence, maxRounds)) {
      reasons.push(
        evidence?.verifier?.verdict === "ESCALATE_HUMAN"
          ? "review remediation escalated for human review"
          : `review remediation hit ${maxRounds}-round escalation cap`,
      );
    }
  }

  if (isMergeAction) {
    const verifier = evidence?.verifier ?? null;
    const hasFreshVerifierReceipt = receipts.some(
      (r) =>
        r?.kind === "verifier" &&
        r.ok &&
        (r.verdict === "PASS" || r.verdict === "PASS_WITH_NOTES") &&
        (!headSha || !r.headSha || r.headSha === headSha),
    );
    const hasEvidenceVerifierPass = Boolean(
      verifier &&
        !verifier.stale &&
        (verifier.verdict === "PASS" || verifier.verdict === "PASS_WITH_NOTES") &&
        (verifier.importantCount ?? 0) === 0 &&
        (verifier.reviewViolationCount ?? 0) === 0 &&
        (!headSha || verifier.headSha === headSha),
    );
    if (!hasFreshVerifierReceipt && !hasEvidenceVerifierPass) {
      reasons.push("merge requires isolated pr-verifier PASS receipt on current HEAD");
    }

    const residual = evidence?.riskAssessment?.residual ?? null;
    if (residual === "blocked") {
      reasons.push("residual risk is blocked for merge");
    }

    const intentCard =
      options.intent ??
      (trustDir ? readIntentCard(trustDir, event.conversationId || "default") : null);
    const hasRollbackReceipt = receipts.some(
      (r) => r?.kind === "rollback" && r.ok && (!headSha || !r.headSha || r.headSha === headSha),
    );
    const evidenceRollback = evidence?.riskAssessment?.rollback;
    const hasEvidenceRollback = Boolean(
      evidenceRollback &&
        evidenceRollback.kind &&
        evidenceRollback.kind !== "none" &&
        typeof evidenceRollback.plan === "string" &&
        evidenceRollback.plan.trim() &&
        !/^manual rollback required/i.test(evidenceRollback.plan),
    );
    const hasIntentRollback = Boolean(
      intentCard?.rollbackPlan && String(intentCard.rollbackPlan).trim(),
    );
    if (!hasRollbackReceipt && !hasEvidenceRollback && !hasIntentRollback) {
      reasons.push("merge requires a rollback receipt or rollback plan on HEAD");
    }
  }

  const prContract = policy?.prDescriptionContract;
  if (prContract?.enabled === true) {
    for (const act of actions) {
      if (act.kind === "git-push" || act.kind === "gh-pr-merge" || act.kind === "mcp-pr-merge") continue;
      let bodyText = "";
      if (act.kind === "gh-pr-create" || act.kind === "gh-pr-edit-body") {
        const extracted = extractGhBodyText(act.tokens, event.workspaceDir);
        if (extracted.error) {
          reasons.push(extracted.error);
          continue;
        }
        bodyText = extracted.bodyText;
      } else {
        bodyText = String(act.body ?? "");
      }
      const check = validatePrBodyContract(bodyText, prContract);
      if (!check.ok) {
        reasons.push(`PR description contract violation (${check.violations.join("; ")})`);
      }
    }
  }

  if (reasons.length === 0) {
    return { decision: "allow" };
  }

  const detail = reasons.join("; ");
  if (isMergeAction) {
    return {
      decision: "deny",
      reason: `AStack evidence-gate: denied unverified merge (${detail}).`,
    };
  }
  return {
    decision: headless ? "deny" : "force_ask",
    reason: headless
      ? `AStack evidence-gate: blocked push/PR in headless mode (${detail}).`
      : `AStack evidence-gate: ${detail}. Run verification or pr-dossier.mjs --format github before continuing.`,
  };
}

/**
 * Halts autonomous edit retries after 3 failed review rounds so a human reviews the blocker.
 */
export function evaluateRoundLimit(event, options = {}) {
  if (!event || event.kind === "stop") {
    return { decision: "allow" };
  }
  if (event.kind !== "tool-write") {
    return { decision: "allow" };
  }
  if (!options.trustDir) {
    const scope = resolveWorkspaceScope(event.workspaceDir, { checkEnrollment: false });
    if (scope.kind === "non_repo") {
      return { decision: "allow" };
    }
  }
  const trustDir = options.trustDir ?? resolveTrustDir(event);
  const evidence = readEvidenceSnapshot(trustDir);
  if (!evidence) return { decision: "allow" };

  const maxRounds = options.maxReviewRounds ?? evidence?.maxReviewRounds ?? 3;
  if (!isEscalatedEvidence(evidence, maxRounds)) return { decision: "allow" };

  const headless = options.headless ?? false;
  return {
    decision: headless ? "deny" : "force_ask",
    reason: headless
      ? `AStack round-limiter: blocked edit after ${evidence.reviewRound}/${maxRounds} failed review rounds. Escalate with the 2+ failed hypotheses tried.`
      : `AStack round-limiter: remediation reached ${evidence.reviewRound}/${maxRounds} failed rounds. Escalate to human review with the 2+ failed hypotheses tried or approve override.`,
  };
}
