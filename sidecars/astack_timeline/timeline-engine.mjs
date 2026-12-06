import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  PIPELINE_STAGES,
  TOOL_MATCHERS,
  classifyCommandCategory,
  classifyDominantCategory,
  computeFreshness,
  evaluateRepoTrust,
  loadRiskPolicy,
  readEvidenceSnapshot,
  readHeadShaFast,
  readMergedReceipts,
  resolveTrustDir,
  resolveWorkspaceScope,
} from "../../scripts/trust/index.mjs";

import { COMMAND_DOCS, STAGE_COMMAND_CATALOG } from "./command-catalog.mjs";

export { COMMAND_DOCS };

const STAGE_BY_ID = new Map(PIPELINE_STAGES.map((stage) => [stage.id, stage]));

function makeCommandItem(command, state, optional = false) {
  const doc = COMMAND_DOCS[command] ?? {};
  const trimmed = String(command).trim();
  const invocable = doc.invocable !== false;
  return {
    command,
    kind: doc.kind ?? "skill",
    invocable,
    invokedBy: doc.invokedBy ?? null,
    backingPath: doc.backingPath ?? null,
    copyText: invocable ? trimmed : null,
    state,
    optional,
    description: doc.description ?? "",
    docsUrl: doc.docsUrl ?? null,
  };
}

function buildStageSubCommands(stageId, detected, excludeCommands = null) {
  const entry = STAGE_COMMAND_CATALOG[stageId] ?? { autoSubCommands: [], moreCommands: [] };
  const moreIds = excludeCommands
    ? entry.moreCommands.filter((cmd) => !excludeCommands.has(cmd))
    : entry.moreCommands;
  return {
    autoSubCommands: entry.autoSubCommands.map((cmd) => ({
      ...makeCommandItem(cmd, detected.has(cmd) ? "done" : "pending", true),
      ran: detected.has(cmd),
    })),
    moreCommands: moreIds.map((cmd) =>
      makeCommandItem(cmd, detected.has(cmd) ? "done" : "pending", true),
    ),
  };
}

export const TIMELINE_STEPS = [
  {
    id: "plan",
    number: 1,
    label: "Investigate & Plan",
    summary: "Investigate root cause or draft a plan before editing code.",
    gate: "GATE",
    primaryCommand: "/plan",
    optionalCommands: ["/investigate", "/grill-me"],
    pipelineStages: [STAGE_BY_ID.get("understand")?.id, STAGE_BY_ID.get("plan")?.id].filter(Boolean),
  },
  {
    id: "build",
    number: 2,
    label: "Build & Prove",
    summary: "Implement, clean the diff, and prove it works.",
    gate: "AUTO",
    primaryCommand: "/astack-mode",
    optionalCommands: ["/interrogate"],
    pipelineStages: [
      STAGE_BY_ID.get("build")?.id,
      STAGE_BY_ID.get("clean")?.id,
      STAGE_BY_ID.get("verify")?.id,
    ].filter(Boolean),
  },
  {
    id: "review",
    number: 3,
    label: "Pre-PR Check",
    summary: "Verify HEAD independently and compile PR proof.",
    gate: "GATE",
    primaryCommand: "/pre-pr",
    optionalCommands: [],
    pipelineStages: [STAGE_BY_ID.get("pr-review")?.id].filter(Boolean),
  },
  {
    id: "ship",
    number: 4,
    label: "Ship",
    summary: "Open the PR and track CI to merge-ready.",
    gate: "AUTO",
    primaryCommand: "/astack-mode open the pr",
    optionalCommands: ["/astack-mode babysit"],
    pipelineStages: [],
  },
];

const FILE_WRITE_TOOLS = new Set(TOOL_MATCHERS.fileWriteTools);
const FILE_READ_TOOLS = new Set(["read_file", "view_file"]);
const VERIFY_CATEGORIES = new Set(["test", "verify", "lint", "build"]);
const DOC_EXT_RE = /\.(?:md|txt)$/i;
const MAIN_TURN_STALE_MS = 5 * 60 * 1000;
const FAILED_STEP_STATUSES = new Set(["ERROR", "FAILED", "CANCELLED", "CANCELED", "ABORTED"]);
const POLICY_REL_PATHS = [
  [".agents/risk-policy.json", "risk-policy.json"],
  [".agents/boundaries.json", "boundaries.json"],
  ["REVIEW.md", "REVIEW.md"],
  ["GLOSSARY.md", "GLOSSARY.md"],
];

function normalizePosix(p) {
  return String(p ?? "").replace(/\\/g, "/");
}

function parseTimestampMs(raw) {
  if (!raw) return 0;
  const ms = Date.parse(String(raw));
  return Number.isFinite(ms) ? ms : 0;
}

function makeMarker(ts, order) {
  return {
    ts: ts || null,
    tsMs: parseTimestampMs(ts),
    wholeSecond: Boolean(ts && !/\.\d+/.test(String(ts))),
    order,
  };
}

function latestMarker(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.tsMs && b.tsMs && a.tsMs !== b.tsMs) {
    return a.tsMs > b.tsMs ? a : b;
  }
  return a.order >= b.order ? a : b;
}

function earliestMarker(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.tsMs && b.tsMs && a.tsMs !== b.tsMs) {
    return a.tsMs < b.tsMs ? a : b;
  }
  return a.order <= b.order ? a : b;
}

function isMarkerAfter(a, b) {
  if (!a) return false;
  if (!b) return true;
  if (a.tsMs && b.tsMs) {
    if (a.wholeSecond !== b.wholeSecond) {
      const aSec = Math.floor(a.tsMs / 1000);
      const bSec = Math.floor(b.tsMs / 1000);
      if (aSec !== bSec) return aSec > bSec;
      if (!a.wholeSecond && a.order === Number.MAX_SAFE_INTEGER && b.wholeSecond) return false;
      return a.order > b.order;
    }
    if (a.tsMs !== b.tsMs) return a.tsMs > b.tsMs;
  }
  return a.order > b.order;
}

function isTimestampBeforeCycle(isoTs, cycleStart) {
  if (!cycleStart || !cycleStart.tsMs) return false;
  const tsMs = parseTimestampMs(isoTs);
  if (!tsMs) return false;
  if (cycleStart.wholeSecond) {
    return Math.floor(tsMs / 1000) < Math.floor(cycleStart.tsMs / 1000);
  }
  return tsMs < cycleStart.tsMs;
}

function unquoteArg(v) {
  if (typeof v !== "string") return v == null ? "" : String(v);
  const s = v.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    try {
      return String(JSON.parse(s));
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith('"')) {
    return s
      .slice(1)
      .replace(/\s*<truncated\s+\d+\s+bytes>\s*$/i, "")
      .replace(/\\(\\|"|n|r|t)/g, (_, ch) => (ch === "n" ? "\n" : ch === "r" ? "\r" : ch === "t" ? "\t" : ch));
  }
  return s;
}

function targetPathOf(args) {
  return normalizePosix(unquoteArg(args.Path || args.AbsolutePath || args.TargetFile));
}

function isVerifyReceipt(receipt) {
  return receipt.kind === "verifier" || (receipt.kind === "command" && VERIFY_CATEGORIES.has(receipt.category));
}

function isFailedTranscriptVerifyReceipt(receipt, failedVerifyCmds = []) {
  if (!receipt || receipt.kind !== "command" || !receipt.ok || !isVerifyReceipt(receipt)) {
    return false;
  }
  if (!Array.isArray(failedVerifyCmds) || failedVerifyCmds.length === 0) return false;
  const rMs = Date.parse(receipt.ts || "");
  if (!Number.isFinite(rMs)) return false;
  const summaryNorm = String(receipt.summary ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  for (const failed of failedVerifyCmds) {
    const startMs = Number(failed.startMs);
    const endMs = Number(failed.endMs);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    if (rMs < startMs - 5000 || rMs > endMs + 5000) continue;
    const prefixNorm = String(failed.cmdPrefix ?? "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!prefixNorm) {
      if (Math.abs(rMs - endMs) <= 2000) return true;
      continue;
    }
    const probe = prefixNorm.slice(0, Math.min(24, prefixNorm.length));
    const sumProbe = summaryNorm.slice(0, Math.min(24, summaryNorm.length));
    if ((probe && summaryNorm.startsWith(probe)) || (sumProbe && prefixNorm.startsWith(sumProbe))) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a regular file inside `brainConvDir` to a canonical `file://` URI, rejecting traversal or external symlinks.
 */
export function resolveSafeArtifactUri(brainConvDir, relName) {
  if (!brainConvDir || !relName || typeof relName !== "string") return null;
  if (/[\\/%:\0]/.test(relName) || relName === "." || relName === "..") return null;
  try {
    const rootReal = fs.realpathSync(brainConvDir);
    const candidate = path.join(rootReal, relName);
    if (!fs.existsSync(candidate)) return null;
    const real = fs.realpathSync(candidate);
    const rootPrefix = rootReal.endsWith(path.sep) ? rootReal : `${rootReal}${path.sep}`;
    if (!real.startsWith(rootPrefix) || !fs.statSync(real).isFile()) return null;
    return pathToFileURL(real).href;
  } catch {
    return null;
  }
}

/**
 * Resolves a background task log (`task-<N>.log`) inside `<brainConvDir>/.system_generated/tasks` safely.
 */
export function resolveSafeTaskLogPath(brainConvDir, logFile) {
  if (!brainConvDir || typeof logFile !== "string" || !/^task-\d+\.log$/.test(logFile)) return null;
  try {
    const tasksDir = path.join(brainConvDir, ".system_generated", "tasks");
    if (!fs.existsSync(tasksDir)) return null;
    const rootReal = fs.realpathSync(tasksDir);
    const candidate = path.join(rootReal, logFile);
    if (!fs.existsSync(candidate)) return null;
    const real = fs.realpathSync(candidate);
    const rootPrefix = rootReal.endsWith(path.sep) ? rootReal : `${rootReal}${path.sep}`;
    if (!real.startsWith(rootPrefix) || !fs.statSync(real).isFile()) return null;
    return real;
  } catch {
    return null;
  }
}

function findGitLocationsFast(workspaceDir) {
  if (!workspaceDir) return null;
  let current = path.resolve(workspaceDir);
  while (true) {
    const dotGit = path.join(current, ".git");
    if (fs.existsSync(dotGit)) {
      try {
        const stat = fs.statSync(dotGit);
        if (stat.isDirectory()) {
          return { rootDir: current, gitDir: dotGit, commonGitDir: dotGit };
        }
        const gitDirRaw = (fs.readFileSync(dotGit, "utf8").match(/^gitdir:\s*(.+)$/im)?.[1] ?? "").trim();
        if (!gitDirRaw) return null;
        const gitDir = path.resolve(current, gitDirRaw);
        let commonGitDir = gitDir;
        const commonFile = path.join(gitDir, "commondir");
        if (fs.existsSync(commonFile)) {
          const commonRaw = fs.readFileSync(commonFile, "utf8").trim();
          if (commonRaw) commonGitDir = path.resolve(gitDir, commonRaw);
        } else {
          const wtMatch = gitDir.match(/^(.+?)[/\\]worktrees[/\\][^/\\]+$/);
          if (wtMatch) commonGitDir = wtMatch[1];
        }
        return { rootDir: current, gitDir, commonGitDir };
      } catch {
        return null;
      }
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

function readGitBranchFast(workspaceDir) {
  const locs = findGitLocationsFast(workspaceDir);
  if (!locs) return null;
  try {
    const headRaw = fs.readFileSync(path.join(locs.gitDir, "HEAD"), "utf8").trim();
    const m = headRaw.match(/^ref:\s*refs\/heads\/(.+)$/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function resolveWorkspaceRepoName(workspaceDir) {
  if (!workspaceDir) return null;
  const fallback = path.basename(path.resolve(workspaceDir));
  const locs = findGitLocationsFast(workspaceDir);
  if (!locs?.commonGitDir) return fallback;
  const repoRoot = locs.commonGitDir === locs.gitDir ? locs.rootDir : path.dirname(locs.commonGitDir);
  const name = path.basename(repoRoot);
  return name || fallback;
}

function inspectSetupReadiness(workspaceDir) {
  if (!workspaceDir || !fs.existsSync(workspaceDir)) {
    return { workspaceKnown: false, configured: false, verifySkills: [], policies: [], branch: null, headSha: null };
  }
  const verifySkills = [];
  const skillsDir = path.join(workspaceDir, ".agents", "skills");
  let skillsStat = null;
  try {
    skillsStat = fs.statSync(skillsDir);
  } catch (err) {
    if (err?.code !== "ENOENT" && err?.code !== "ENOTDIR") throw err;
  }
  if (skillsStat?.isDirectory()) {
    for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith("verify-")) continue;
      if (fs.existsSync(path.join(skillsDir, entry.name, "SKILL.md"))) {
        verifySkills.push(entry.name);
      }
    }
  }
  verifySkills.sort();

  const policies = POLICY_REL_PATHS
    .filter(([rel]) => fs.existsSync(path.join(workspaceDir, ...rel.split("/"))))
    .map(([, label]) => label);

  return {
    workspaceKnown: true,
    configured: verifySkills.length > 0 || policies.length > 0,
    verifySkills,
    policies,
    branch: readGitBranchFast(workspaceDir),
    headSha: readHeadShaFast(workspaceDir),
  };
}

function extractRequestBody(rawContent) {
  return String(rawContent ?? "").match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i)?.[1] ?? String(rawContent ?? "");
}

function extractArtifactApproval(rawContent) {
  const raw = String(rawContent ?? "");
  const reqIdx = raw.search(/<USER_REQUEST>/i);
  const header = reqIdx >= 0 ? raw.slice(0, reqIdx) : raw;
  const uriMatch = header.match(/^\s*Comments on artifact URI:\s*([^\r\n]+)/im);
  if (!uriMatch) return null;
  if (!/^\s*The user has approved this document\.\s*$/im.test(header)) return null;
  const rawUri = uriMatch[1].trim();
  let fileName = "";
  try {
    fileName = decodeURIComponent(rawUri).replace(/\\/g, "/").split("/").pop()?.toLowerCase() ?? "";
  } catch {
    fileName = rawUri.replace(/\\/g, "/").split("/").pop()?.toLowerCase() ?? "";
  }
  if (fileName === "implementation_plan.md") return "plan";
  if (fileName === "diagnosis.md") return "diagnosis";
  if (fileName === "pr-review.md") return "review";
  if (fileName === "walkthrough.md") return "walkthrough";
  return "other";
}

function extractInvokedSlashCommands(rawContent) {
  const raw = String(rawContent ?? "");
  const found = new Set();
  const stripped = extractRequestBody(raw).replace(/```[\s\S]*?```/g, " ").trim();
  const withoutNewTask = stripped.replace(/^new\s+task\.?\s*/i, "");
  const match = withoutNewTask.match(/^((?:\/[a-z0-9_-]+(?:\s+|$))+)/i);
  if (match) {
    for (const m of match[1].matchAll(/\/([a-z0-9_-]+)/gi)) {
      found.add(`/${m[1].toLowerCase()}`);
    }
  }
  const metaBody = raw.match(/<ADDITIONAL_METADATA>([\s\S]*?)<\/ADDITIONAL_METADATA>/i)?.[1] ?? "";
  for (const m of metaBody.matchAll(/^\s*(\/[a-z0-9_-]+)\s+is\s+a\s+\[Slash Command\]:/gim)) {
    found.add(m[1].toLowerCase());
  }
  return [...found];
}

function isWorkspaceSourceSkillPath(rawPath, workspaceDir) {
  if (!rawPath || !workspaceDir) return false;
  const resolvedWs = path.resolve(workspaceDir);
  const resolvedFile = path.resolve(workspaceDir, rawPath);
  const rel = normalizePosix(path.relative(resolvedWs, resolvedFile));
  if (!rel || rel === ".." || rel.startsWith("../") || path.isAbsolute(rel)) return false;
  return !rel.toLowerCase().startsWith(".agents/skills/");
}

function summarizeText(raw, maxLen = 72) {
  const firstLine = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!firstLine) return "";
  return firstLine.length > maxLen ? `${firstLine.slice(0, maxLen - 1)}…` : firstLine;
}

function cleanInlineMarkdown(raw, maxLen = 88) {
  const cleaned = String(raw ?? "")
    .replace(/^\s*#+\s*/gm, "")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1");
  return summarizeText(cleaned, maxLen);
}

function extractFinalResponseSummary(content) {
  const trimmed = String(content ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && typeof parsed.summary === "string" && parsed.summary.trim()) {
        return cleanInlineMarkdown(parsed.summary, 96);
      }
      return "";
    } catch {
      return "";
    }
  }
  return cleanInlineMarkdown(trimmed, 96);
}

function extractToolActivitySummary(name, args) {
  if (name === "run_command") {
    const cmdSummary = unquoteArg(args.toolSummary || args.Description);
    if (cmdSummary) return summarizeText(cmdSummary, 72);
    const cmd = unquoteArg(args.CommandLine || args.commandLine || args.command);
    return cmd ? summarizeText(cmd, 72) : "";
  }
  if (FILE_WRITE_TOOLS.has(name)) {
    const base = path.posix.basename(targetPathOf(args) || "");
    return base ? `${name === "edit_file" ? "Editing" : "Writing"} ${base}` : "";
  }
  if (FILE_READ_TOOLS.has(name)) {
    const base = path.posix.basename(targetPathOf(args) || "");
    return base ? `Reading ${base}` : "";
  }
  if (name === "search_web") {
    const q = unquoteArg(args.query);
    return q ? summarizeText(`Searching: ${q}`, 72) : "";
  }
  if (name === "call_mcp_tool") {
    const tn = unquoteArg(args.ToolName);
    return tn ? `Running ${tn}` : "";
  }
  return "";
}

function formatCadenceLabel(durationSec, cronExpr) {
  if (cronExpr) {
    const everyMin = String(cronExpr).match(/^\*\/(\d+)\s+\*\s+\*\s+\*\s+\*$/);
    if (everyMin) return `every ${everyMin[1]} min`;
    return String(cronExpr).trim();
  }
  const sec = Number(durationSec);
  if (!Number.isFinite(sec) || sec <= 0) return "scheduled";
  if (sec >= 60 && sec % 60 === 0) return `every ${sec / 60} min`;
  return `in ${Math.round(sec)}s`;
}

function computeScheduleNextAt(marker, durationSec, cronExpr) {
  if (!marker?.tsMs) return null;
  let deltaMs = 0;
  const sec = Number(durationSec);
  if (Number.isFinite(sec) && sec > 0) {
    deltaMs = sec * 1000;
  } else if (cronExpr) {
    const everyMin = String(cronExpr).match(/^\*\/(\d+)\s+\*\s+\*\s+\*\s+\*$/);
    if (everyMin) deltaMs = Number(everyMin[1]) * 60000;
  }
  return deltaMs > 0 ? new Date(marker.tsMs + deltaMs).toISOString() : null;
}

function parseIntArg(val) {
  const n = Number.parseInt(String(val ?? "").replace(/[^0-9-]/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

function parseBoolArg(val) {
  if (typeof val === "boolean") return val;
  return String(val ?? "").trim().toLowerCase() === "true";
}

function parseStringArrayArg(val) {
  if (Array.isArray(val)) return val.map((x) => unquoteArg(x)).filter(Boolean);
  if (typeof val === "string" && val.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x)).filter(Boolean);
    } catch {
      return [];
    }
  }
  return [];
}

function parseGitHubRepoFromUrl(rawUrl) {
  const str = String(rawUrl ?? "").trim();
  if (!str) return null;
  const m =
    str.match(/^(?:https?:\/\/|ssh:\/\/(?:[^@/\s]+@)?)github\.com\/([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:[/?#].*)?$/i) ||
    str.match(/^(?:[^@:\s]+@)?github\.com:([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:[/?#].*)?$/i);
  if (!m) return null;
  return `${m[1].toLowerCase()}/${m[2].toLowerCase()}`;
}

function isAllowedGitHubPrUrl(url, allowedRepos) {
  if (!url || !allowedRepos || allowedRepos.size === 0) return true;
  const slug = parseGitHubRepoFromUrl(url);
  return Boolean(slug && allowedRepos.has(slug));
}

function resolveMatchingLivePrMeta(item, prMetaByNumber) {
  const rawLive = prMetaByNumber instanceof Map ? prMetaByNumber.get(item.number) : prMetaByNumber?.[item.number];
  if (!rawLive) return null;
  const itemRepo = parseGitHubRepoFromUrl(item.url);
  const liveRepo = parseGitHubRepoFromUrl(rawLive.url);
  if (itemRepo && liveRepo && itemRepo !== liveRepo) return null;
  return rawLive;
}

const PR_CAPABLE_MCP_TOOL_RE =
  /^(?:mcp_[a-z0-9_-]+_)?(?:create_pull_request|update_pull_request|merge_pull_request|pull_request_read|get_pull_request|add_reply_to_pull_request_comment|pull_request_review_write|update_pull_request_branch)$/i;

function isPrCapableMcpTool(toolName) {
  return PR_CAPABLE_MCP_TOOL_RE.test(String(toolName ?? "").trim());
}

function isPrCapableCommand(cmd) {
  const str = String(cmd ?? "");
  if (!str) return false;
  return (
    /(?:^|[;&|\r\n]\s*)gh\s+pr\s+(?:create|view|edit|checks|merge|ready|reopen|close|comment|review|status|diff|list)\b/im.test(str) ||
    /(?:^|[;&|\r\n]\s*)gh\s+api\b[^\r\n]*\/pulls\b/im.test(str) ||
    /(?:^|[;&|\r\n]\s*)git\s+(?:-C\s+(?:"[^"]+"|'[^']+'|\S+)\s+)?push\b/im.test(str) ||
    /(?:^|[;&|\r\n]\s*)(?:(?:node|npx|tsx)\s+(?:(?!--test\b)[^\r\n;&|])*)?watch-pr(?:\.mjs)?\b/im.test(str) ||
    /(?:^|[;&|\r\n]\s*)(?:node\s+(?:(?!--test\b)[^\r\n;&|])*)?pr-dossier(?:\.mjs)?\b/im.test(str)
  );
}

function isFileReadOutput(content) {
  const header = String(content ?? "").split(/\r?\nCommand output:\r?\n/)[0];
  return /(?:^|\r?\n)(?:Showing lines \d+-\d+ of \d+\b|Partial read \(lines \d+-\d+ of \d+\))/.test(header);
}

function isCommandOutput(content) {
  const str = String(content ?? "");
  return (
    /(?:^|\r?\n)Command exited with code \d+/i.test(str) ||
    /(?:^|\r?\n)Command output:\r?\n/.test(str) ||
    /(?:^|\r?\n)Tool is running as a background task with task id:/i.test(str)
  );
}

function dequeueMatchingTool(pendingToolQueue, content) {
  if (pendingToolQueue.length === 0) return null;
  if (isFileReadOutput(content)) {
    const idx = pendingToolQueue.findIndex((t) => t.kind === "file_read");
    if (idx >= 0) return pendingToolQueue.splice(idx, 1)[0];
  } else if (isCommandOutput(content)) {
    const idx = pendingToolQueue.findIndex((t) => t.kind === "command");
    if (idx >= 0) return pendingToolQueue.splice(idx, 1)[0];
  } else if (/\bYou have \d+ active subagent\(s\):/i.test(content)) {
    const idx = pendingToolQueue.findIndex((t) => t.kind === "manage_subagents");
    if (idx >= 0) return pendingToolQueue.splice(idx, 1)[0];
  } else if (
    /\b(?:Created|Started)\s+(?:the\s+following\s+)?subagents?\b/i.test(content) ||
    /"conversationId"\s*:\s*"[0-9a-f-]{8,}"/i.test(content)
  ) {
    const idx = pendingToolQueue.findIndex((t) => t.kind === "subagent");
    if (idx >= 0) return pendingToolQueue.splice(idx, 1)[0];
  }
  return pendingToolQueue.shift();
}

function extractPrReferences(text, { urlsOnly = false, allowedRepos = null } = {}) {
  const str = String(text ?? "");
  const out = [];
  const seen = new Set();
  const pushRef = (number, url = null, extra = {}) => {
    if (!Number.isFinite(number) || number <= 0) return;
    const key = `${number}|${url || ""}|${extra.state || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ number, url, ...extra });
  };
  for (const m of str.matchAll(/https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\/pull\/(\d+)\b/gi)) {
    if (!isAllowedGitHubPrUrl(m[0], allowedRepos)) continue;
    pushRef(Number.parseInt(m[1], 10), m[0]);
  }
  if (!urlsOnly) {
    for (const m of str.matchAll(/watch-pr\.mjs[^\r\n]*--pr\s+(\d+)\b/gi)) {
      pushRef(Number.parseInt(m[1], 10), null);
    }
    for (const m of str.matchAll(/(?:^|[;&|\r\n]\s*)gh\s+pr\s+(view|edit|checks|merge|diff|comment|review)\s+#?(\d+)\b/gim)) {
      const action = m[1].toLowerCase();
      pushRef(Number.parseInt(m[2], 10), null, action === "merge" ? { state: "merged" } : {});
    }
  }
  return out;
}

function upsertPrEntry(prsMap, ref, { ts = null, title = null } = {}) {
  if (!ref || !Number.isFinite(ref.number) || ref.number <= 0) return;
  const existing = prsMap.get(ref.number);
  const nextState =
    ref.state === "merged" || existing?.state === "merged"
      ? "merged"
      : ref.state === "closed" || existing?.state === "closed"
        ? "closed"
        : "open";
  prsMap.set(ref.number, {
    number: ref.number,
    url: ref.url || existing?.url || null,
    title: title || ref.title || existing?.title || null,
    state: nextState,
    openedAt: existing?.openedAt || ts || null,
  });
}

function extractGhPrCreateTitle(cmd) {
  const str = String(cmd ?? "");
  if (!/\bgh\s+pr\s+create\b/i.test(str)) return null;
  const m = str.match(/(?:--title|-t)(?:\s+|=)(?:"([^"]+)"|'([^']+)')/);
  const raw = m?.[1] || m?.[2] || "";
  return raw ? summarizeText(raw, 80) : null;
}

const mergedPrCache = new Map();
const workspaceReposCache = new Map();

function readWorkspaceGitHubReposFast(workspaceDir) {
  if (!workspaceDir) return new Set();
  const locs = findGitLocationsFast(workspaceDir);
  if (!locs?.commonGitDir) return new Set();
  const configPath = path.join(locs.commonGitDir, "config");
  const fp = readFileStatFingerprint(configPath);
  const cacheKey = `${configPath}|${fp}`;
  const cached = workspaceReposCache.get(cacheKey);
  if (cached) return cached;
  const repos = new Set();
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    let inRemote = false;
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith(";")) continue;
      if (trimmed.startsWith("[")) {
        inRemote = /^\[remote\s+"[^"]+"\]$/i.test(trimmed);
        continue;
      }
      if (!inRemote) continue;
      const urlMatch = trimmed.match(/^url\s*=\s*(.+)$/i);
      if (urlMatch) {
        const slug = parseGitHubRepoFromUrl(urlMatch[1]);
        if (slug) repos.add(slug);
      }
    }
  } catch {
  }
  if (workspaceReposCache.size > 32) workspaceReposCache.clear();
  workspaceReposCache.set(cacheKey, repos);
  return repos;
}
const WORKSPACE_POLICY_CACHE_TTL_MS = 300_000;
const UNRESOLVED_BASE_CACHE_TTL_MS = 15_000;
const workspacePolicyCache = new Map();
const MAX_TRANSCRIPT_CACHE_ENTRIES = 64;
const transcriptCache = new Map();

function readFileStatFingerprint(filePath) {
  try {
    const st = fs.statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return "-";
  }
}

function readFileTextFingerprint(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8").trim();
  } catch {
    return "-";
  }
}

function buildWorkspacePolicyFingerprint(workspaceDir) {
  const resolved = path.resolve(workspaceDir);
  const locs = findGitLocationsFast(resolved);
  const parts = [
    resolved,
    locs?.gitDir ?? "",
    locs?.commonGitDir ?? "",
    readFileStatFingerprint(path.join(locs?.rootDir ?? resolved, ".agents", "risk-policy.json")),
  ];
  if (locs) {
    const headText = readFileTextFingerprint(path.join(locs.gitDir, "HEAD"));
    const originHeadText = readFileTextFingerprint(
      path.join(locs.commonGitDir, "refs", "remotes", "origin", "HEAD"),
    );
    parts.push(
      headText,
      readFileStatFingerprint(path.join(locs.commonGitDir, "config")),
      readFileStatFingerprint(path.join(locs.commonGitDir, "packed-refs")),
      readFileStatFingerprint(path.join(locs.commonGitDir, "reftable", "tables.list")),
      originHeadText,
      readFileTextFingerprint(path.join(locs.commonGitDir, "refs", "remotes", "origin", "main")),
      readFileTextFingerprint(path.join(locs.commonGitDir, "refs", "heads", "main")),
      readFileTextFingerprint(path.join(locs.commonGitDir, "refs", "remotes", "origin", "master")),
      readFileTextFingerprint(path.join(locs.commonGitDir, "refs", "heads", "master")),
    );
    const headMatch = headText.match(/^ref:\s*(refs\/.+)$/);
    if (headMatch) {
      parts.push(readFileTextFingerprint(path.join(locs.commonGitDir, ...headMatch[1].split("/"))));
    }
    const originHeadMatch = originHeadText.match(/^ref:\s*(refs\/remotes\/origin\/(.+))$/);
    if (originHeadMatch) {
      parts.push(
        readFileTextFingerprint(path.join(locs.commonGitDir, ...originHeadMatch[1].split("/"))),
        readFileTextFingerprint(path.join(locs.commonGitDir, "refs", "heads", ...originHeadMatch[2].split("/"))),
      );
    }
  }
  return parts.join("|");
}

function resolveWorkspacePolicyCached(workspaceDir) {
  if (!workspaceDir) {
    return {
      workspaceScope: { kind: "non_repo", repoRoot: null, gitDir: null, commonDir: null, repoId: null },
      policyResult: loadRiskPolicy(""),
    };
  }
  const fp = buildWorkspacePolicyFingerprint(workspaceDir);
  const now = Date.now();
  const cached = workspacePolicyCache.get(fp);
  const ttl =
    cached?.workspaceScope?.enrollment?.reason === "no_base_ref"
      ? UNRESOLVED_BASE_CACHE_TTL_MS
      : WORKSPACE_POLICY_CACHE_TTL_MS;
  if (cached && now - cached.ts < ttl) {
    return { workspaceScope: cached.workspaceScope, policyResult: cached.policyResult };
  }
  let capturedBaseRef = null;
  let capturedPolicyResult = null;
  const workspaceScope = resolveWorkspaceScope(workspaceDir, {
    onPolicyLoaded: (loaded, baseRef) => {
      capturedBaseRef = baseRef;
      capturedPolicyResult = loaded;
    },
  });
  const policyResult =
    workspaceScope.kind === "enrolled_repo" && capturedPolicyResult && capturedBaseRef === workspaceScope.baseRef
      ? capturedPolicyResult
      : workspaceScope.kind === "enrolled_repo"
        ? loadRiskPolicy(workspaceDir, { baseRef: workspaceScope.baseRef })
        : loadRiskPolicy(workspaceDir);
  if (workspaceScope.kind !== "git_unregistered" || !policyResult.present) {
    if (workspacePolicyCache.size >= 32) {
      workspacePolicyCache.clear();
    }
    workspacePolicyCache.set(fp, { ts: now, workspaceScope, policyResult });
  }
  return { workspaceScope, policyResult };
}

function readMergedPrNumbersFast(workspaceDir) {
  if (!workspaceDir) return new Set();
  const locs = findGitLocationsFast(workspaceDir);
  if (!locs) return new Set();
  let refKey = "";
  for (const refRel of ["refs/remotes/origin/main", "refs/remotes/origin/master", "refs/heads/main", "refs/heads/master"]) {
    try {
      const refPath = path.join(locs.commonGitDir, ...refRel.split("/"));
      if (fs.existsSync(refPath)) {
        refKey = `${refRel}:${fs.readFileSync(refPath, "utf8").trim()}`;
        break;
      }
    } catch {
      continue;
    }
  }
  const cacheKey = `${locs.commonGitDir}|${refKey}`;
  if (refKey && mergedPrCache.has(cacheKey)) {
    return mergedPrCache.get(cacheKey);
  }
  const merged = new Set();
  const targetRef = refKey ? refKey.split(":")[0].replace(/^refs\/(?:remotes|heads)\//, "") : "HEAD";
  try {
    const out = execFileSync("git", ["log", "-n", "80", "--format=%s", targetRef], {
      cwd: workspaceDir,
      encoding: "utf8",
      timeout: 1500,
      stdio: ["ignore", "pipe", "ignore"],
    });
    for (const line of out.split(/\r?\n/)) {
      for (const m of line.matchAll(/\(#(\d+)\)|Merge pull request #(\d+)\b/g)) {
        const num = Number.parseInt(m[1] || m[2], 10);
        if (Number.isFinite(num) && num > 0) merged.add(num);
      }
    }
  } catch {
    return merged;
  }
  if (refKey) {
    if (mergedPrCache.size > 32) mergedPrCache.clear();
    mergedPrCache.set(cacheKey, merged);
  }
  return merged;
}

function classifySwarmRole(name, brief) {
  const combined = `${name} ${brief}`;
  if (/\bverifier\b|@verifier/i.test(combined)) return "verifier";
  if (/\bmonitor\b|@monitor/i.test(combined)) return "monitor";
  return "worker";
}

const EXTRA_ARTIFACT_SKIP = new Set([
  "diagnosis.md",
  "implementation_plan.md",
  "walkthrough.md",
  "pr-review.md",
  "task.md",
  "decisions.tsv",
]);
const PRIMARY_EXTRA_ARTIFACT_RE = /\.(?:md|svg|html|pdf)$/i;
const RASTER_CAPTURE_RE = /\.(?:png|jpe?g|webp)$/i;
const CAPTURE_ACRONYMS = new Map([
  ["mcp", "MCP"],
  ["ui", "UI"],
  ["pr", "PR"],
  ["tla", "TLA+"],
  ["api", "API"],
]);
const CAPTURE_VARIANT_TOKENS = new Set(["dark", "light", "desktop", "mobile", "tablet", "wide", "narrow"]);

function formatExtraToken(token) {
  const lower = token.toLowerCase();
  if (CAPTURE_ACRONYMS.has(lower)) return CAPTURE_ACRONYMS.get(lower);
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function formatArtifactLabel(filename) {
  const stem = filename.replace(/\.[^.]+$/, "");
  return stem
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => formatExtraToken(w))
    .join(" ");
}

function parseCaptureMetadata(filename) {
  const stem = filename.replace(/\.[^.]+$/, "");
  const tokens = stem.split(/[-_]+/).filter(Boolean);
  const subjectTokens = [];
  const variantTokens = [];
  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    if (CAPTURE_VARIANT_TOKENS.has(lower) || /^\d+x\d+$/i.test(lower)) {
      variantTokens.push(formatExtraToken(tok));
    } else {
      subjectTokens.push(tok);
    }
  }
  if (subjectTokens.length > 1 && subjectTokens[0].toLowerCase() === "review") {
    subjectTokens.shift();
  }
  const subject = subjectTokens.length > 0
    ? subjectTokens.map((t) => formatExtraToken(t)).join(" ")
    : "Visual Captures";
  const variantOnly = variantTokens.join(" ") || formatArtifactLabel(filename);
  return {
    subject,
    variantOnly,
    fullLabel: variantTokens.length > 0 ? `${subject} · ${variantTokens.join(" ")}` : subject,
  };
}

function extractEmbeddedImageNames(brainConvDir) {
  const names = new Set();
  for (const docName of ["walkthrough.md", "pr-review.md"]) {
    const docPath = path.join(brainConvDir, docName);
    if (!fs.existsSync(docPath)) continue;
    let raw = "";
    try {
      raw = fs.readFileSync(docPath, "utf8");
    } catch {
      continue;
    }
    const re = /!\[[^\]]*\]\(([^)\r\n]+)\)/g;
    let match;
    while ((match = re.exec(raw)) !== null) {
      const target = match[1].trim().replace(/^<|>$/g, "").split(/[?#]/)[0];
      const base = path.posix.basename(target.replace(/\\/g, "/")).toLowerCase();
      if (base && RASTER_CAPTURE_RE.test(base)) {
        names.add(base);
      }
    }
  }
  return names;
}

function collectExtraBrainArtifacts(brainConvDir, { cycleStart = null, embeddedImages = null } = {}) {
  if (!brainConvDir || !fs.existsSync(brainConvDir)) return [];
  let entries = [];
  try {
    entries = fs.readdirSync(brainConvDir, { withFileTypes: true });
  } catch {
    return [];
  }
  const candidates = entries
    .filter(
      (e) =>
        e.isFile() &&
        !e.name.startsWith(".") &&
        !EXTRA_ARTIFACT_SKIP.has(e.name) &&
        (PRIMARY_EXTRA_ARTIFACT_RE.test(e.name) || RASTER_CAPTURE_RE.test(e.name)),
    )
    .map((e) => e.name)
    .filter((name) => {
      if (!cycleStart) return true;
      try {
        const mtimeIso = fs.statSync(path.join(brainConvDir, name)).mtime.toISOString();
        return !isTimestampBeforeCycle(mtimeIso, cycleStart);
      } catch {
        return false;
      }
    })
    .sort();

  const primaryNames = candidates.filter((name) => PRIMARY_EXTRA_ARTIFACT_RE.test(name));
  const rasterNames = candidates.filter((name) => RASTER_CAPTURE_RE.test(name));

  const out = [];
  for (const name of primaryNames) {
    const uri = resolveSafeArtifactUri(brainConvDir, name);
    if (!uri) continue;
    out.push({
      id: `extra-${name}`,
      key: name,
      name,
      label: formatArtifactLabel(name),
      uri,
      status: "done",
      badge: "",
      kind: "file",
    });
    if (out.length >= 3) break;
  }

  if (rasterNames.length > 0) {
    const embeddedSet = embeddedImages instanceof Set ? embeddedImages : extractEmbeddedImageNames(brainConvDir);
    const referenced = embeddedSet.size > 0
      ? rasterNames.filter((name) => embeddedSet.has(name.toLowerCase()))
      : [];
    const selectedRasters = referenced.length > 0 ? referenced : rasterNames;
    const rawVariants = [];
    for (const name of selectedRasters) {
      const uri = resolveSafeArtifactUri(brainConvDir, name);
      if (!uri) continue;
      const meta = parseCaptureMetadata(name);
      rawVariants.push({
        name,
        label: meta.fullLabel,
        subject: meta.subject,
        variantOnly: meta.variantOnly,
        uri,
      });
    }
    if (rawVariants.length > 0) {
      const subjects = new Set(rawVariants.map((v) => v.subject));
      const singleSubject = subjects.size === 1 ? rawVariants[0].subject : null;
      const variants = rawVariants.map((v) => ({
        name: v.name,
        label: v.label,
        subject: v.subject,
        variantLabel: singleSubject ? v.variantOnly : v.label,
        uri: v.uri,
      }));
      out.push({
        id: "extra-visual-captures",
        key: "visual-captures",
        name: variants[0].name,
        label: singleSubject || "Visual Captures",
        uri: variants[0].uri,
        status: "done",
        badge: variants.length > 1 ? `${variants.length} views` : "",
        kind: "file",
        variants,
      });
    }
  }

  return out;
}

const BRAIN_OR_GENERATED_RE = /(?:^|\/)(?:\.gemini\/(?:antigravity(?:-cli)?|jetski)\/brain|\.system_generated)(?:\/|$)/i;
const LOCAL_ARTIFACT_RE = /(?:^|\/)(?:\.system_generated|\.gemini)(?:\/|$)/i;
const ANTIGRAVITY_WORKTREE_RE = /(?:^|\/)\.gemini\/antigravity(?:-cli)?\/worktrees(?:\/|$)/i;
const NON_PROJECT_ABS_RE = /(?:^|\/)(?:tmp|temp|var\/folders|appdata\/local\/temp|\.(?:gemini|claude|cursor|vscode|config|cache))(?:\/|$)/i;
const PROJECT_PATH_HINT_RE = /(?:^|\/)(?:worktrees?|src|apps|packages|lib|scripts|tests?|cmd|internal|pkg|services|server|client|web|api|skills|docs|config|helm|charts|infra)\//i;

function isAbsoluteAnyPlatform(rawPath) {
  return path.isAbsolute(rawPath) || /^[a-zA-Z]:[/\\]/.test(String(rawPath ?? ""));
}

function isDirInsideGitRepo(targetPath) {
  if (!targetPath) return false;
  try {
    let dir = path.dirname(targetPath);
    while (dir && !fs.existsSync(dir)) {
      const parent = path.dirname(dir);
      if (parent === dir) return false;
      dir = parent;
    }
    return Boolean(dir && findGitLocationsFast(dir));
  } catch {
    return false;
  }
}

function isWorkspaceFileTarget(rawPath, workspaceDir, brainConvDir, brainDir = "") {
  if (!rawPath) return false;
  const norm = normalizePosix(rawPath);
  if (BRAIN_OR_GENERATED_RE.test(norm)) return false;
  const isAbs = isAbsoluteAnyPlatform(rawPath);
  if (!isAbs && (norm === ".." || norm.startsWith("../"))) return false;
  const resolved = workspaceDir ? path.resolve(workspaceDir, rawPath) : path.resolve(rawPath);
  const fileNorm = normalizePosix(resolved).toLowerCase();
  for (const excludedDir of [brainConvDir, brainDir]) {
    if (!excludedDir) continue;
    const exNorm = normalizePosix(path.resolve(excludedDir)).replace(/\/$/, "").toLowerCase();
    if (fileNorm === exNorm || fileNorm.startsWith(`${exNorm}/`)) return false;
  }
  if (workspaceDir) {
    const rel = path.relative(path.resolve(workspaceDir), resolved);
    if (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)) {
      return !LOCAL_ARTIFACT_RE.test(normalizePosix(rel));
    }
    if (!isAbs) return false;
    if (ANTIGRAVITY_WORKTREE_RE.test(norm)) return true;
    if (LOCAL_ARTIFACT_RE.test(norm)) return false;
    if (isDirInsideGitRepo(resolved)) return true;
    if (NON_PROJECT_ABS_RE.test(norm)) return false;
    const repoName = resolveWorkspaceRepoName(workspaceDir);
    if (repoName && norm.toLowerCase().includes(`/${repoName.toLowerCase()}/`)) return true;
    return PROJECT_PATH_HINT_RE.test(norm);
  }
  if (isAbs) {
    if (ANTIGRAVITY_WORKTREE_RE.test(norm)) return true;
    if (LOCAL_ARTIFACT_RE.test(norm)) return false;
    if (isDirInsideGitRepo(resolved)) return true;
    if (NON_PROJECT_ABS_RE.test(norm)) return false;
    return PROJECT_PATH_HINT_RE.test(norm);
  }
  return !LOCAL_ARTIFACT_RE.test(norm);
}

function formatTrackedChangedFile(rawPath, workspaceDir) {
  if (!workspaceDir) return normalizePosix(rawPath);
  const resolved = path.resolve(workspaceDir, rawPath);
  const rel = normalizePosix(path.relative(path.resolve(workspaceDir), resolved));
  if (rel && rel !== ".." && !rel.startsWith("../") && !path.isAbsolute(rel)) return rel;
  return normalizePosix(rawPath);
}

function inferTaskStageId(text, { hasWorkspaceWrite = false, investigating = false } = {}) {
  const str = String(text ?? "");
  if (/\bwatch-pr\b|\bgh\s+pr\s+(?:create|merge|checks|view|edit|comment)\b|\bgit\s+push\b|\bbabysit\b/i.test(str)) {
    return "ship";
  }
  if (/\bpr-dossier\b|\bpre-pr\b|\bpr-verifier\b|\bprove-test\b|\bdesign-critic\b|\bsecurity-auditor\b/i.test(str)) {
    return "review";
  }
  if (
    !hasWorkspaceWrite &&
    (investigating ||
      /\b(?:plan|slice-plan|triage|grill-me|investigat|diagnos|root[- ]?cause|repro|gh\s+run|git\s+(?:log|blame|bisect)|forensic|trace|profile)\b/i.test(str))
  ) {
    return "plan";
  }
  return "build";
}

function inferSubagentStageId(subType, roleText, promptText, hasWorkspaceWrite, { investigating = false } = {}) {
  const combined = `${subType} ${roleText} ${promptText}`;
  if (
    subType === "pr-verifier" ||
    subType === "design-critic" ||
    subType === "security-auditor" ||
    /\bpr[- ]?verifier\b|\bdesign[- ]?critic\b|\bsecurity[- ]?auditor\b|\bprove[- ]?test\b|\bpre[- ]?pr\b|\bpr[- ]?dossier\b/i.test(combined)
  ) {
    return "review";
  }
  if (
    /\bshipper\b/i.test(String(roleText ?? "")) ||
    /\b(?:open[- ]?(?:the[- ]?|a[- ]?)?pr|create[- ]?(?:the[- ]?|a[- ]?)?pr|watch[- ]?pr|babysit|merge[- ]?(?:the[- ]?|a[- ]?)?pr|gh\s+pr\b|ship[- ]?(?:the[- ]?|a[- ]?)?pr|land[- ]?(?:the[- ]?)?stack)\b/i.test(combined)
  ) {
    return "ship";
  }
  if (!hasWorkspaceWrite) {
    if (subType === "research") return "plan";
    if (investigating && (subType === "self" || subType === "browser")) return "plan";
    if (
      subType === "self" &&
      /\b(?:investigat|diagnos|root[- ]?cause|forensic|reproduc|triage|disproof|why|how|trace|log)\b/i.test(combined)
    ) {
      return "plan";
    }
  }
  return "build";
}

function extractRoutePrReviewPayload(text) {
  if (typeof text !== "string" || !text.includes('"schemaVersion"') || !text.includes('"executionMode"') || !text.includes('"topology"')) {
    return null;
  }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    if (
      parsed &&
      parsed.schemaVersion === 1 &&
      typeof parsed.executionMode === "string" &&
      typeof parsed.topology === "string"
    ) {
      return parsed;
    }
  } catch {
  }
  return null;
}

function makeEmptyTranscriptSignals() {
  return {
    startedAt: null,
    cycleNumber: 1,
    cycleStartedAt: null,
    cycleStartMarker: null,
    priorCycles: [],
    priorArtifacts: { diagnosis: false, plan: false, walkthrough: false, review: false },
    priorTaskSlugs: new Set(),
    childConvIds: new Set(),
    detected: new Set(),
    setupAt: null,
    investigateCmdAt: null,
    investigateReadAt: null,
    diagnosisWrittenAt: null,
    diagnosisApprovedAt: null,
    diagnosisAckAt: null,
    grillMeAt: null,
    planCmdAt: null,
    planContractAt: null,
    askQuestionAt: null,
    planWrittenAt: null,
    planApprovedAt: null,
    approvalIntentAt: null,
    intentDeclaredAt: null,
    walkthroughWrittenAt: null,
    astackModeAt: null,
    buildPlaybookAt: null,
    interrogateAt: null,
    cleanAt: null,
    verifyRunAt: null,
    latestCodeWriteAt: null,
    latestWorkspaceWriteAt: null,
    earliestWorkspaceWriteAt: null,
    reviewPrAt: null,
    openPrAt: null,
    pushOrPrAt: null,
    babysitAt: null,
    goal: { detected: false, active: false, completed: false, startedAt: null, predicate: "" },
    boost: { detected: false, active: false },
    teamwork: { detected: false, active: false },
    swarm: { active: false, title: "", posts: 0, members: [], sparks: [] },
    subagents: [],
    schedules: [],
    automations: [],
    workflow: { active: false, runsCount: 0, stageId: null },
    colleagueReview: {
      commands: new Set(),
      queueReview: false,
      stackReview: false,
      autoRouted: false,
      executionMode: null,
      routeReason: null,
      plannedCommands: new Set(),
      targetPrs: new Map(),
    },
    mainTurn: { active: false, waitingOnUser: false, lastActivityMs: 0 },
    backgroundJobs: [],
    failedVerifyCmds: [],
    sideQuestionsCount: 0,
    changedFiles: new Set(),
    pr: null,
    prs: new Map(),
    terminalDoneAt: null,
    latestTs: null,
    latestFocus: "",
    latestToolSummary: "",
    finalResponseSummary: "",
  };
}

function cloneTranscriptSignals(sig) {
  return {
    ...sig,
    cycleStartMarker: sig.cycleStartMarker ? { ...sig.cycleStartMarker } : null,
    priorCycles: (sig.priorCycles || []).map((c) => ({
      ...c,
      prs: Array.isArray(c.prs) ? c.prs.map((p) => ({ ...p })) : [],
    })),
    priorArtifacts: { ...(sig.priorArtifacts || { diagnosis: false, plan: false, walkthrough: false, review: false }) },
    priorTaskSlugs: new Set(sig.priorTaskSlugs),
    childConvIds: new Set(sig.childConvIds),
    detected: new Set(sig.detected),
    goal: { ...sig.goal },
    boost: { ...sig.boost },
    teamwork: { ...sig.teamwork },
    swarm: {
      ...sig.swarm,
      members: sig.swarm.members.map((m) => ({ ...m })),
      sparks: sig.swarm.sparks.map((s) => ({ ...s })),
    },
    subagents: sig.subagents.map((sa) => ({ ...sa })),
    schedules: sig.schedules.map((s) => ({ ...s, prNumbers: Array.isArray(s.prNumbers) ? [...s.prNumbers] : [] })),
    automations: sig.automations.map((a) => ({ ...a })),
    workflow: { ...sig.workflow },
    colleagueReview: {
      commands: new Set(sig.colleagueReview.commands),
      queueReview: sig.colleagueReview.queueReview,
      stackReview: sig.colleagueReview.stackReview,
      autoRouted: Boolean(sig.colleagueReview.autoRouted),
      executionMode: sig.colleagueReview.executionMode ?? null,
      routeReason: sig.colleagueReview.routeReason ?? null,
      plannedCommands: new Set(sig.colleagueReview.plannedCommands),
      targetPrs: new Map([...sig.colleagueReview.targetPrs.entries()].map(([k, v]) => [k, { ...v }])),
    },
    mainTurn: { ...sig.mainTurn },
    backgroundJobs: sig.backgroundJobs.map((j) => ({
      ...j,
      prNumbers: Array.isArray(j.prNumbers) ? [...j.prNumbers] : j.prNumbers,
    })),
    failedVerifyCmds: (sig.failedVerifyCmds || []).map((f) => ({ ...f })),
    changedFiles: new Set(sig.changedFiles),
    pr: sig.pr ? { ...sig.pr } : null,
    prs: new Map([...sig.prs.entries()].map(([k, v]) => [k, { ...v }])),
  };
}

const SETUP_DETECTED_COMMANDS = new Set([
  "/setup-astack",
  "/maintain-verification-skill",
  "/create-verification-skill",
  "/create-formal-verification-skill",
]);

function parseTranscriptRaw(transcriptPath, brainConvDir, workspaceDir, brainDir = "", allowedRepos = null) {
  const sig = makeEmptyTranscriptSignals();
  if (!transcriptPath || !fs.existsSync(transcriptPath)) return sig;
  const scopedRepos = allowedRepos ?? readWorkspaceGitHubReposFast(workspaceDir);

  const lines = fs.readFileSync(transcriptPath, "utf8").split(/\r?\n/);
  const pendingTestCmds = new Map();
  const pendingSubagentIndices = [];
  const subagentByConvId = new Map();
  const subagentMarkers = new Map();
  const rawPrompts = new Map();
  const pendingScheduleIndices = [];
  const scheduleTaskMap = new Map();
  const swarmMemberById = new Map();
  const bgJobByTaskId = new Map();
  let pendingToolQueue = [];
  let pendingWorkflowRun = false;
  let pendingPrTitle = null;
  let lastToolNames = new Set();
  let turnHasPrCapableTool = false;

  const reconcilePendingSpawns = (marker) => {
    while (pendingSubagentIndices.length > 0) {
      const idx = pendingSubagentIndices.shift();
      const sa = sig.subagents[idx];
      if (sa && !sa.childConvId && sa.status === "running") {
        sa.status = "failed";
        sa.completedAt = marker.ts;
      }
    }
    while (pendingScheduleIndices.length > 0) {
      const idx = pendingScheduleIndices.shift();
      const sch = sig.schedules[idx];
      if (sch && !sch.taskId && sch.active) {
        sch.active = false;
      }
    }
  };

  const hasDownstreamWorkInCycle = () =>
    Boolean(sig.latestWorkspaceWriteAt || sig.walkthroughWrittenAt || sig.reviewPrAt || sig.pushOrPrAt);

  const startNewCycle = (marker) => {
    if (!hasDownstreamWorkInCycle()) return;
    const outcome = sig.pushOrPrAt
      ? "shipped"
      : sig.reviewPrAt
        ? "reviewed"
        : sig.latestWorkspaceWriteAt || sig.walkthroughWrittenAt
          ? "built"
          : "planned";
    sig.priorCycles.push({
      cycleNumber: sig.cycleNumber,
      startedAt: sig.cycleStartedAt || sig.startedAt,
      endedAt: marker.ts,
      outcome,
      shipped: Boolean(sig.pushOrPrAt),
      reviewRan: Boolean(sig.reviewPrAt),
      hadEdits: Boolean(sig.latestWorkspaceWriteAt || sig.walkthroughWrittenAt),
      verified: Boolean(sig.verifyRunAt),
      cleaned: Boolean(sig.cleanAt),
      hadPlan: Boolean(sig.planCmdAt || sig.planWrittenAt || sig.planContractAt),
      changedFilesCount: sig.changedFiles.size,
      agentsCount: sig.subagents.length + sig.swarm.members.filter((m) => m.status !== "killed").length,
      tasksCount: bgJobByTaskId.size,
      prs: [...sig.prs.values()].map((p) => ({ ...p })),
    });
    sig.priorArtifacts.diagnosis = sig.priorArtifacts.diagnosis || Boolean(sig.diagnosisWrittenAt);
    sig.priorArtifacts.plan = sig.priorArtifacts.plan || Boolean(sig.planWrittenAt);
    sig.priorArtifacts.walkthrough = sig.priorArtifacts.walkthrough || Boolean(sig.walkthroughWrittenAt);
    sig.priorArtifacts.review = sig.priorArtifacts.review || Boolean(sig.reviewPrAt);

    for (const [tid, job] of bgJobByTaskId.entries()) {
      if (job.status === "running" && (job.isDaemon || job.isCron)) continue;
      if (job.taskSlug) sig.priorTaskSlugs.add(job.taskSlug);
      bgJobByTaskId.delete(tid);
    }

    const keptSchedules = [];
    scheduleTaskMap.clear();
    pendingScheduleIndices.length = 0;
    for (const sch of sig.schedules) {
      if (sch.active && (sch.isDaemon || Boolean(sch.cronExpression))) {
        const nextIdx = keptSchedules.length;
        keptSchedules.push(sch);
        if (sch.taskId) scheduleTaskMap.set(sch.taskId, nextIdx);
        else pendingScheduleIndices.push(nextIdx);
      }
    }
    sig.schedules = keptSchedules;

    for (const sa of sig.subagents) {
      if (sa.status === "running" && sa.childConvId && brainDir) {
        const childConvDir = path.join(brainDir, sa.childConvId);
        if (childConvDir !== brainConvDir) {
          const childTranscript = path.join(childConvDir, ".system_generated", "logs", "transcript.jsonl");
          const childSig = parseTranscriptCached(childTranscript, childConvDir, workspaceDir, brainDir);
          if (childSig.terminalDoneAt) {
            sa.status = "done";
            sa.completedAt = typeof childSig.terminalDoneAt === "string" ? childSig.terminalDoneAt : sa.startedAt;
          }
        }
      }
    }

    const keptSubagents = [];
    subagentByConvId.clear();
    pendingSubagentIndices.length = 0;
    sig.childConvIds.clear();
    for (const sa of sig.subagents) {
      if (sa.status === "running") {
        const nextIdx = keptSubagents.length;
        keptSubagents.push(sa);
        if (sa.childConvId) {
          subagentByConvId.set(sa.childConvId, nextIdx);
          sig.childConvIds.add(sa.childConvId);
        } else {
          pendingSubagentIndices.push(nextIdx);
        }
      } else {
        subagentMarkers.delete(sa);
      }
    }
    sig.subagents = keptSubagents;

    const keptDetected = new Set();
    for (const cmd of sig.detected) {
      if (SETUP_DETECTED_COMMANDS.has(cmd)) keptDetected.add(cmd);
    }
    sig.detected = keptDetected;

    sig.changedFiles.clear();
    sig.pr = null;
    sig.prs.clear();
    sig.failedVerifyCmds = [];
    sig.latestFocus = "";
    sig.latestToolSummary = "";
    sig.finalResponseSummary = "";
    pendingTestCmds.clear();
    pendingPrTitle = null;

    sig.investigateCmdAt = null;
    sig.investigateReadAt = null;
    sig.diagnosisWrittenAt = null;
    sig.diagnosisApprovedAt = null;
    sig.diagnosisAckAt = null;
    sig.grillMeAt = null;
    sig.planCmdAt = null;
    sig.planContractAt = null;
    sig.askQuestionAt = null;
    sig.planWrittenAt = null;
    sig.planApprovedAt = null;
    sig.approvalIntentAt = null;
    sig.intentDeclaredAt = null;
    sig.walkthroughWrittenAt = null;
    sig.astackModeAt = null;
    sig.buildPlaybookAt = null;
    sig.interrogateAt = null;
    sig.cleanAt = null;
    sig.verifyRunAt = null;
    sig.latestCodeWriteAt = null;
    sig.latestWorkspaceWriteAt = null;
    sig.earliestWorkspaceWriteAt = null;
    sig.reviewPrAt = null;
    sig.openPrAt = null;
    sig.pushOrPrAt = null;
    sig.babysitAt = null;

    sig.goal = { detected: false, active: false, completed: false, startedAt: null, predicate: "" };
    sig.boost = { detected: false, active: false };
    sig.teamwork = { detected: false, active: false };
    sig.swarm = { active: false, title: "", posts: 0, members: [], sparks: [] };
    swarmMemberById.clear();
    sig.workflow = { active: false, runsCount: 0, stageId: null };
    pendingWorkflowRun = false;
    sig.colleagueReview = {
      commands: new Set(),
      queueReview: false,
      stackReview: false,
      autoRouted: false,
      executionMode: null,
      routeReason: null,
      plannedCommands: new Set(),
      targetPrs: new Map(),
    };

    sig.cycleNumber = sig.priorCycles.length + 1;
    sig.cycleStartedAt = marker.ts;
    sig.cycleStartMarker = marker;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    let step;
    try {
      step = JSON.parse(raw);
    } catch {
      continue;
    }
    if (!step || typeof step !== "object") continue;

    if (step.type === "PLANNER_RESPONSE") {
      const hasTools = Array.isArray(step.tool_calls) && step.tool_calls.length > 0;
      sig.terminalDoneAt = step.status === "DONE" && !hasTools ? (step.created_at || true) : false;
    } else if (step.status === "RUNNING") {
      sig.terminalDoneAt = false;
    }

    const order = Number.isFinite(step.step_index) ? step.step_index : i;
    const marker = makeMarker(step.created_at, order);
    if (!sig.startedAt && marker.ts) sig.startedAt = marker.ts;
    if (marker.ts) sig.latestTs = marker.ts;

    if (step.type === "USER_INPUT" || step.source === "USER_EXPLICIT") {
      sig.mainTurn.active = true;
      sig.mainTurn.waitingOnUser = false;
      if (marker.tsMs) sig.mainTurn.lastActivityMs = Math.max(sig.mainTurn.lastActivityMs, marker.tsMs);
      const rawContent = String(step.content ?? "");
      const cmds = extractInvokedSlashCommands(rawContent);
      const body = extractRequestBody(rawContent).trim();
      if (cmds.includes("/plan") && hasDownstreamWorkInCycle()) {
        startNewCycle(marker);
      }
      let matchedColleaguePrCmd = false;
      for (const cmd of cmds) {
        if (COMMAND_DOCS[cmd]) sig.detected.add(cmd);
        if (cmd === "/setup-astack") sig.setupAt = latestMarker(sig.setupAt, marker);
        else if (cmd === "/investigate") sig.investigateCmdAt = latestMarker(sig.investigateCmdAt, marker);
        else if (cmd === "/how" || cmd === "/why" || cmd === "/recall") {
          sig.investigateReadAt = latestMarker(sig.investigateReadAt, marker);
        } else if (cmd === "/grill-me") sig.grillMeAt = latestMarker(sig.grillMeAt, marker);
        else if (cmd === "/plan") sig.planCmdAt = latestMarker(sig.planCmdAt, marker);
        else if (cmd === "/astack-mode") sig.astackModeAt = latestMarker(sig.astackModeAt, marker);
        else if (cmd === "/review-pr") {
          sig.colleagueReview.commands.add("/review-pr");
          sig.colleagueReview.autoRouted = true;
          matchedColleaguePrCmd = true;
          if (/\b(?:stack|stacked|chained)\b/i.test(body)) {
            sig.colleagueReview.stackReview = true;
          } else if (/\b(?:queue|all\s+open\s+prs?|open\s+prs?|triage)\b/i.test(body)) {
            sig.colleagueReview.queueReview = true;
          }
        } else if (cmd === "/interrogate") {
          sig.interrogateAt = latestMarker(sig.interrogateAt, marker);
          sig.colleagueReview.commands.add("/interrogate");
          matchedColleaguePrCmd = true;
        } else if (cmd === "/teach") {
          if (/\b(?:pr|prs|pull|review)\b|#\d+|github\.com\/[^\s]+\/pull\/\d+/i.test(body)) {
            sig.colleagueReview.commands.add("/teach");
            matchedColleaguePrCmd = true;
          } else {
            sig.investigateReadAt = latestMarker(sig.investigateReadAt, marker);
          }
        } else if (cmd === "/blast-radius") {
          sig.colleagueReview.commands.add("/blast-radius");
          matchedColleaguePrCmd = true;
        } else if (cmd === "/security-audit") {
          sig.colleagueReview.commands.add("/security-audit");
          matchedColleaguePrCmd = true;
        } else if (cmd === "/fanout" && /\b(?:pr|prs|pull|review)\b|#\d+/i.test(body)) {
          sig.colleagueReview.commands.add("/fanout");
          sig.colleagueReview.queueReview = true;
          matchedColleaguePrCmd = true;
        } else if (cmd === "/run-workflow" && /\b(?:pr|prs|pull|review)\b|#\d+/i.test(body)) {
          sig.colleagueReview.commands.add("/run-workflow");
          sig.colleagueReview.queueReview = true;
          matchedColleaguePrCmd = true;
        } else if (cmd === "/swarm" && /\b(?:pr|prs|pull|review|stack)\b|#\d+/i.test(body)) {
          sig.colleagueReview.commands.add("/swarm");
          sig.colleagueReview.stackReview = true;
          matchedColleaguePrCmd = true;
        } else if (cmd === "/pre-pr") sig.reviewPrAt = latestMarker(sig.reviewPrAt, marker);
        else if (cmd === "/boost") {
          sig.boost.detected = true;
          sig.boost.active = true;
        } else if (cmd === "/teamwork") {
          sig.teamwork.detected = true;
          sig.teamwork.active = true;
        } else if (cmd === "/btw") {
          sig.sideQuestionsCount += 1;
        } else if (cmd === "/automation" && sig.automations.length === 0) {
          const autoLabel = summarizeText(body.replace(/^\/automation\s*/i, ""), 44) || "Background automation";
          sig.automations.push({
            id: "auto-0",
            label: autoLabel,
            cadence: "recurring",
            stageId: inferTaskStageId(autoLabel, { hasWorkspaceWrite: Boolean(sig.latestWorkspaceWriteAt) }),
            active: true,
          });
        }
      }
      if (matchedColleaguePrCmd) {
        for (const prRef of extractPrReferences(body, { urlsOnly: true })) {
          upsertPrEntry(sig.colleagueReview.targetPrs, prRef, { ts: marker.ts });
        }
        for (const m of body.matchAll(/(?:\bPR\s*#?|#)(\d+)\b/gi)) {
          const num = Number.parseInt(m[1], 10);
          if (Number.isFinite(num) && num > 0 && !sig.colleagueReview.targetPrs.has(num)) {
            upsertPrEntry(sig.colleagueReview.targetPrs, { number: num, url: null }, { ts: marker.ts });
          }
        }
      }
      const isQuestionBody = /\?\s*$/.test(body);
      const hasGoalSignal =
        cmds.includes("/goal") ||
        /\/goal is a \[Slash Command\]:/i.test(rawContent) ||
        (!isQuestionBody && /(?:^|\s)\/goal(?:\s|$)/i.test(body));
      if (hasGoalSignal) {
        sig.detected.add("/goal");
        sig.goal.detected = true;
        sig.goal.active = true;
        sig.goal.completed = false;
        if (!sig.goal.startedAt && marker.ts) sig.goal.startedAt = marker.ts;
        const predMatch = body.match(/\bDone\s+when\s+([^.!?\r\n]+(?:[.!?])?)/i);
        if (predMatch) {
          sig.goal.predicate = summarizeText(predMatch[1], 80);
        } else if (cmds.includes("/goal")) {
          const rest = body.replace(/^\/goal\s*/i, "").trim();
          if (rest) sig.goal.predicate = summarizeText(rest, 80);
        }
      }
      if (cmds.includes("/astack-mode")) {
        if (/\b(?:open\s+(?:the|a)\s+pr|gh\s+pr\s+create)\b/i.test(body)) {
          sig.openPrAt = latestMarker(sig.openPrAt, marker);
          sig.detected.add("/astack-mode open the pr");
        }
        if (/\bbabysit\b/i.test(body)) {
          sig.babysitAt = latestMarker(sig.babysitAt, marker);
          sig.detected.add("/astack-mode babysit");
        }
        if (/\bland\s+(?:the\s+)?stack\b/i.test(body)) sig.detected.add("/astack-mode land the stack");
        if (/\b(?:release-and-postmortem|release\s+notes|postmortem)\b/i.test(body)) {
          sig.detected.add("/astack-mode release-and-postmortem");
        }
        if (/\bprune\s+worktrees?\b/i.test(body)) sig.detected.add("/astack-mode prune worktrees");
      }
      const artifactApproval = extractArtifactApproval(rawContent);
      const bodyWithoutLeadingCmds = body.replace(/^(?:\/[a-z0-9_-]+\s+)+/i, "").trim();
      const isTextApproval =
        /\bProceeded\s+with\b/i.test(body) ||
        /^(?:approved|approve|proceed|do it|go ahead)\b/i.test(bodyWithoutLeadingCmds);
      if (artifactApproval === "plan") {
        if (sig.planWrittenAt && isMarkerAfter(marker, sig.planWrittenAt)) {
          sig.planApprovedAt = latestMarker(sig.planApprovedAt, marker);
        } else if (!sig.planWrittenAt) {
          sig.approvalIntentAt = latestMarker(sig.approvalIntentAt, marker);
        }
      } else if (artifactApproval === "diagnosis") {
        if (sig.diagnosisWrittenAt && isMarkerAfter(marker, sig.diagnosisWrittenAt)) {
          sig.diagnosisApprovedAt = latestMarker(sig.diagnosisApprovedAt, marker);
        }
      } else if (artifactApproval === null && isTextApproval) {
        if (sig.planWrittenAt && isMarkerAfter(marker, sig.planWrittenAt)) {
          sig.planApprovedAt = latestMarker(sig.planApprovedAt, marker);
        } else if (sig.diagnosisWrittenAt && isMarkerAfter(marker, sig.diagnosisWrittenAt)) {
          sig.diagnosisApprovedAt = latestMarker(sig.diagnosisApprovedAt, marker);
        } else if (!sig.planWrittenAt) {
          sig.approvalIntentAt = latestMarker(sig.approvalIntentAt, marker);
        }
      } else if (
        sig.diagnosisWrittenAt &&
        isMarkerAfter(marker, sig.diagnosisWrittenAt) &&
        !/\b(?:fix|plan|implement|proceed|edit|change)\b/i.test(body) &&
        /^(?:thanks|thank you|got it|makes sense|understood|no fix needed|close(?:d)?|that'?s all|all good|done)\b/i.test(body)
      ) {
        sig.diagnosisAckAt = latestMarker(sig.diagnosisAckAt, marker);
      }
      continue;
    }

    if (step.type === "SYSTEM_MESSAGE" && typeof step.content === "string") {
      if (/All your subagents and background tasks have been stopped/i.test(step.content)) {
        sig.mainTurn.active = false;
        sig.mainTurn.waitingOnUser = false;
        for (const sa of sig.subagents) {
          if (sa.status === "running") {
            sa.status = "done";
            sa.completedAt = marker.ts;
          }
        }
        for (const job of bgJobByTaskId.values()) {
          if (job.status === "running") {
            job.status = "stopped";
            job.completedAt = marker.ts;
          }
        }
        pendingSubagentIndices.length = 0;
        pendingScheduleIndices.length = 0;
        for (const sch of sig.schedules) {
          if (sch.active && !sch.isDaemon) sch.active = false;
        }
        sig.workflow.active = false;
        pendingWorkflowRun = false;
      }
      const senderMatch = step.content.match(/\bsender=([^\s\]]+)/i);
      if (senderMatch) {
        sig.mainTurn.active = true;
        sig.mainTurn.waitingOnUser = false;
        if (marker.tsMs) sig.mainTurn.lastActivityMs = Math.max(sig.mainTurn.lastActivityMs, marker.tsMs);
        const sender = senderMatch[1];
        if (subagentByConvId.has(sender)) {
          const sa = sig.subagents[subagentByConvId.get(sender)];
          if (sa && sa.status !== "done") {
            sa.status = "done";
            sa.completedAt = marker.ts;
          }
        }
        if (scheduleTaskMap.has(sender)) {
          const sch = sig.schedules[scheduleTaskMap.get(sender)];
          if (sch && !sch.cronExpression) {
            sch.active = false;
          }
        }
        for (const sch of sig.schedules) {
          if (
            sch.active &&
            !sch.cronExpression &&
            sch.timerCondition &&
            (sch.timerCondition === "any" || sch.timerCondition === sender)
          ) {
            sch.active = false;
            if (sch.taskId && bgJobByTaskId.has(sch.taskId)) {
              const linkedJob = bgJobByTaskId.get(sch.taskId);
              if (linkedJob && linkedJob.status === "running") {
                linkedJob.status = "stopped";
                linkedJob.completedAt = marker.ts;
              }
            }
          }
        }
        if (bgJobByTaskId.has(sender)) {
          const job = bgJobByTaskId.get(sender);
          if (job && job.status === "running") {
            const isStillRunning = /still running after/i.test(step.content);
            if (!isStillRunning) {
              const failed = /Command exited with code [1-9]/i.test(step.content);
              const cancelled = /was\s+cancell?ed/i.test(step.content);
              if (failed) {
                job.status = "failed";
                job.completedAt = marker.ts;
                const cmdText = String(job.command || job.title || "").trim();
                const cat = classifyCommandCategory(cmdText);
                if (VERIFY_CATEGORIES.has(cat)) {
                  const startMs = Date.parse(job.startedAt || "") || marker.tsMs;
                  sig.failedVerifyCmds.push({
                    startMs,
                    endMs: marker.tsMs || startMs,
                    cmdPrefix: cmdText.slice(0, 60),
                  });
                }
              } else if (cancelled) {
                job.status = "stopped";
                job.completedAt = marker.ts;
              } else if (/finished with result:/i.test(step.content)) {
                job.status = "done";
                job.completedAt = marker.ts;
                const cat = classifyCommandCategory(String(job.command || job.title || ""));
                if (cat === "test" || cat === "verify") {
                  sig.verifyRunAt = latestMarker(sig.verifyRunAt, marker);
                }
              }
            }
          }
        }
      }
      continue;
    }

    if (step.type === "ERROR_MESSAGE" || step.type === "CHECKPOINT") {
      if (step.type === "ERROR_MESSAGE") reconcilePendingSpawns(marker);
      sig.mainTurn.active = false;
      sig.mainTurn.waitingOnUser = false;
      continue;
    }

    if (step.type === "EPHEMERAL_MESSAGE") {
      if (sig.mainTurn.active && marker.tsMs) {
        sig.mainTurn.lastActivityMs = Math.max(sig.mainTurn.lastActivityMs, marker.tsMs);
      }
      continue;
    }

    if ((step.type === "GENERIC" || step.type === "INVOKE_SUBAGENT") && typeof step.content === "string") {
      sig.mainTurn.active = true;
      sig.mainTurn.waitingOnUser = false;
      if (marker.tsMs) sig.mainTurn.lastActivityMs = Math.max(sig.mainTurn.lastActivityMs, marker.tsMs);
      const shiftedTool = dequeueMatchingTool(pendingToolQueue, step.content);
      const isStepError = step.status === "ERROR" || /Encountered error in step execution:/i.test(step.content);
      const canExtractPrFromGeneric =
        !isStepError &&
        !isFileReadOutput(step.content) &&
        (lastToolNames.size === 0 || (turnHasPrCapableTool && (shiftedTool ? Boolean(shiftedTool.prCapable) : true)));
      if (canExtractPrFromGeneric) {
        for (const prRef of extractPrReferences(step.content, { urlsOnly: true, allowedRepos: scopedRepos })) {
          upsertPrEntry(sig.prs, prRef, { ts: marker.ts, title: pendingPrTitle });
          if (pendingPrTitle) pendingPrTitle = null;
        }
      }
      if (!isStepError && !isFileReadOutput(step.content)) {
        const routePlan = extractRoutePrReviewPayload(step.content);
        if (routePlan) {
          sig.colleagueReview.autoRouted = true;
          sig.colleagueReview.executionMode = routePlan.executionMode;
          if (routePlan.summaryLine) {
            sig.colleagueReview.routeReason = summarizeText(routePlan.summaryLine, 140);
          }
          if (routePlan.intent === "stack") sig.colleagueReview.stackReview = true;
          else if (routePlan.intent === "queue") sig.colleagueReview.queueReview = true;
          for (const seqStep of Array.isArray(routePlan.sequence) ? routePlan.sequence : []) {
            if (typeof seqStep?.command === "string" && seqStep.command.trim()) {
              sig.colleagueReview.plannedCommands.add(seqStep.command.trim());
            }
          }
          for (const prItem of Array.isArray(routePlan.prs) ? routePlan.prs : []) {
            if (Number.isFinite(prItem?.number) && prItem.number > 0) {
              upsertPrEntry(
                sig.colleagueReview.targetPrs,
                {
                  number: prItem.number,
                  url: typeof prItem.url === "string" ? prItem.url : null,
                  title: typeof prItem.title === "string" ? prItem.title : null,
                },
                { ts: marker.ts },
              );
            }
          }
        }
      }

      const isSubagentListOutput =
        (shiftedTool?.kind === "manage_subagents" && shiftedTool.action === "list") ||
        /\bYou have \d+ active subagent\(s\):/i.test(step.content);
      const isExplicitSubagentSpawn =
        /(?:^|\r?\n)\s*(?:Created|Started)\s+(?:the\s+following\s+)?subagents?\b/i.test(step.content);
      const isNonSubagentTool =
        shiftedTool?.kind === "command" ||
        shiftedTool?.kind === "file_read" ||
        shiftedTool?.kind === "file_write" ||
        shiftedTool?.kind === "mcp";
      const canExtractChildConvIds =
        !isStepError &&
        !isFileReadOutput(step.content) &&
        !isCommandOutput(step.content) &&
        (step.type === "INVOKE_SUBAGENT" ||
          isExplicitSubagentSpawn ||
          (!isNonSubagentTool &&
            (shiftedTool?.kind === "subagent" ||
              (isSubagentListOutput && (lastToolNames.has("manage_subagents") || lastToolNames.size === 0)) ||
              lastToolNames.has("invoke_subagent"))));
      const cids = canExtractChildConvIds
        ? [...step.content.matchAll(/"conversationId"\s*:\s*"([0-9a-f-]{8,})"/gi)].map((m) => m[1])
        : [];

      if (cids.length > 0) {
        for (const cid of cids) {
          sig.childConvIds.add(cid);
          if (isSubagentListOutput || subagentByConvId.has(cid)) continue;
          let idx = -1;
          if (
            cids.length === 1 &&
            shiftedTool?.kind === "subagent" &&
            sig.subagents[shiftedTool.subagentIndex] &&
            !sig.subagents[shiftedTool.subagentIndex].childConvId &&
            sig.subagents[shiftedTool.subagentIndex].status !== "failed"
          ) {
            idx = shiftedTool.subagentIndex;
            const pos = pendingSubagentIndices.indexOf(idx);
            if (pos !== -1) pendingSubagentIndices.splice(pos, 1);
          } else {
            while (pendingSubagentIndices.length > 0) {
              const cand = pendingSubagentIndices.shift();
              if (sig.subagents[cand] && !sig.subagents[cand].childConvId && sig.subagents[cand].status !== "failed") {
                idx = cand;
                break;
              }
            }
          }
          if (idx >= 0 && sig.subagents[idx]) {
            sig.subagents[idx].childConvId = cid;
            subagentByConvId.set(cid, idx);
          }
        }
      } else if (isStepError && !isSubagentListOutput) {
        let failedIdx = -1;
        if (shiftedTool?.kind === "subagent" && sig.subagents[shiftedTool.subagentIndex]) {
          failedIdx = shiftedTool.subagentIndex;
          const pos = pendingSubagentIndices.indexOf(failedIdx);
          if (pos !== -1) pendingSubagentIndices.splice(pos, 1);
        } else if (
          pendingSubagentIndices.length > 0 &&
          (/subagent/i.test(step.content) || (lastToolNames.size === 1 && lastToolNames.has("invoke_subagent")))
        ) {
          failedIdx = pendingSubagentIndices.shift();
        }
        if (failedIdx >= 0 && sig.subagents[failedIdx]) {
          sig.subagents[failedIdx].status = "failed";
          sig.subagents[failedIdx].completedAt = marker.ts;
        }
      }

      const isManageTaskList =
        (shiftedTool?.kind === "manage_task" && shiftedTool.action === "list") ||
        (lastToolNames.size === 1 && lastToolNames.has("manage_task"));
      if (
        !isStepError &&
        ((isManageTaskList && /No background tasks are currently running/i.test(step.content)) ||
          /^\s*No background tasks are currently running\.?\s*$/im.test(step.content))
      ) {
        for (const sch of sig.schedules) {
          if (sch.active && !sch.isDaemon) {
            sch.active = false;
          }
        }
        for (const job of bgJobByTaskId.values()) {
          if (job.status === "running" && !job.isDaemon) {
            job.status = "done";
            job.completedAt = marker.ts;
          }
        }
      }
      const harnessHeader = step.content.split(/\r?\nCommand output:\r?\n/)[0];
      const taskCreated = harnessHeader.match(/(?:^|\r?\n)(?:Tool is running as a background task with )?task id:\s*([A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)?)\s*(?:\r?\n|$)/i);
      if (taskCreated) {
        const taskId = taskCreated[1];
        const isCommandBg = /Tool is running as a background task/i.test(harnessHeader);
        let matchedSchedule = null;
        if (pendingScheduleIndices.length > 0 && (!isCommandBg || shiftedTool?.kind === "schedule")) {
          const idx = pendingScheduleIndices.shift();
          matchedSchedule = sig.schedules[idx];
          matchedSchedule.taskId = taskId;
          scheduleTaskMap.set(taskId, idx);
        }
        if (!bgJobByTaskId.has(taskId)) {
          let toolMeta = shiftedTool && shiftedTool.kind !== "other" ? shiftedTool : null;
          if (!toolMeta) {
            const fallbackIdx = pendingToolQueue.findIndex((t) => t.kind !== "other");
            if (fallbackIdx >= 0) toolMeta = pendingToolQueue.splice(fallbackIdx, 1)[0];
          }
          const taskSlug = taskId.split("/").pop() || taskId;
          const descLine = step.content.match(/Task Description:\s*([^\r\n]+)/i)?.[1] ?? "";
          const title = toolMeta?.title || summarizeText(descLine, 68) || taskSlug;
          const cmdText = toolMeta?.cmd || descLine || "";
          const candidateLog = /^task-\d+$/.test(taskSlug) ? `${taskSlug}.log` : null;
          const logFile = candidateLog && resolveSafeTaskLogPath(brainConvDir, candidateLog) ? candidateLog : null;
          const investigating = Boolean(
            (sig.investigateCmdAt || sig.investigateReadAt || sig.diagnosisWrittenAt) && !sig.latestWorkspaceWriteAt,
          );
          const stageId = matchedSchedule?.stageId || inferTaskStageId(`${cmdText} ${title}`, {
            hasWorkspaceWrite: Boolean(sig.latestWorkspaceWriteAt),
            investigating,
          });
          bgJobByTaskId.set(taskId, {
            id: `bg-${bgJobByTaskId.size}`,
            taskId,
            taskSlug,
            logFile,
            kind: toolMeta?.kind || "command",
            stageId,
            title,
            summary: title,
            command: summarizeText(cmdText, 120),
            startedAt: toolMeta?.ts || marker.ts,
            completedAt: null,
            status: "running",
            isDaemon: Boolean(toolMeta?.isDaemon),
            isCron: Boolean(toolMeta?.isCron),
            timerCondition: toolMeta?.timerCondition || matchedSchedule?.timerCondition || null,
            prNumbers: toolMeta?.prNumbers || matchedSchedule?.prNumbers || extractPrReferences(cmdText).map((r) => r.number),
          });
        }
      } else if ((isStepError || /Wait cancell?ed/i.test(step.content)) && shiftedTool?.kind === "schedule" && Number.isInteger(shiftedTool.scheduleIndex)) {
        const pos = pendingScheduleIndices.indexOf(shiftedTool.scheduleIndex);
        if (pos !== -1) pendingScheduleIndices.splice(pos, 1);
        if (sig.schedules[shiftedTool.scheduleIndex]) {
          sig.schedules[shiftedTool.scheduleIndex].active = false;
        }
      }
      const taskCancelled = step.content.match(/Task\s+"([^"]+)"\s+(?:was\s+)?cancell?ed/i);
      if (taskCancelled) {
        const cancelledId = taskCancelled[1];
        if (scheduleTaskMap.has(cancelledId)) {
          sig.schedules[scheduleTaskMap.get(cancelledId)].active = false;
        }
        if (bgJobByTaskId.has(cancelledId)) {
          const job = bgJobByTaskId.get(cancelledId);
          job.status = "stopped";
          job.completedAt = marker.ts;
        }
      }
      if (pendingWorkflowRun && (step.status === "DONE" || step.status === "ERROR")) {
        sig.workflow.active = false;
        pendingWorkflowRun = false;
      }
      for (const [cmdOrder, cmdEntry] of pendingTestCmds.entries()) {
        if (order > cmdOrder && order <= cmdOrder + 4) {
          const isBackgrounded = /Tool is running as a background task/i.test(step.content);
          if (!isBackgrounded) {
            const failed = step.status === "ERROR" || /Command exited with code [1-9]/i.test(step.content);
            if (failed) {
              sig.failedVerifyCmds.push({
                startMs: cmdEntry.marker.tsMs || marker.tsMs,
                endMs: marker.tsMs || cmdEntry.marker.tsMs,
                cmdPrefix: String(cmdEntry.cmd || "").trim().slice(0, 60),
              });
            } else {
              sig.verifyRunAt = latestMarker(sig.verifyRunAt, cmdEntry.marker);
            }
          }
          pendingTestCmds.delete(cmdOrder);
          break;
        }
      }
      continue;
    }

    if (step.type !== "PLANNER_RESPONSE") continue;

    reconcilePendingSpawns(marker);

    const stepStatus = String(step.status ?? "").toUpperCase();
    if (FAILED_STEP_STATUSES.has(stepStatus)) {
      sig.mainTurn.active = false;
      sig.mainTurn.waitingOnUser = false;
      lastToolNames = new Set();
      turnHasPrCapableTool = false;
      pendingToolQueue = [];
      continue;
    }

    const toolCalls = Array.isArray(step.tool_calls) ? step.tool_calls : [];
    const hasTools = toolCalls.length > 0;
    const asksUser = toolCalls.some((tc) => String(tc?.name ?? "") === "ask_question");
    if (step.status === "RUNNING") {
      sig.mainTurn.active = true;
      sig.mainTurn.waitingOnUser = false;
    } else if (asksUser) {
      sig.mainTurn.active = false;
      sig.mainTurn.waitingOnUser = true;
    } else if (hasTools) {
      sig.mainTurn.active = true;
      sig.mainTurn.waitingOnUser = false;
    } else {
      sig.mainTurn.active = false;
      sig.mainTurn.waitingOnUser = false;
    }
    if (marker.tsMs) sig.mainTurn.lastActivityMs = Math.max(sig.mainTurn.lastActivityMs, marker.tsMs);

    if (typeof step.content === "string") {
      if (/<!--\s*GOAL_(?:COMPLETE|CANCELLED)\s*-->/i.test(step.content)) {
        sig.goal.active = false;
        sig.goal.completed = true;
      }
      if (step.status === "DONE" && !hasTools && step.content.trim()) {
        sig.finalResponseSummary = extractFinalResponseSummary(step.content);
      } else if (hasTools) {
        sig.finalResponseSummary = "";
      }
      const proseOnly = step.content.replace(/```[\s\S]*?```/g, " ");
      for (const prRef of extractPrReferences(proseOnly, { urlsOnly: true, allowedRepos: scopedRepos })) {
        upsertPrEntry(sig.prs, prRef, { ts: marker.ts });
      }
    } else if (hasTools) {
      sig.finalResponseSummary = "";
    }

    if (!Array.isArray(step.tool_calls)) {
      lastToolNames = new Set();
      turnHasPrCapableTool = false;
      pendingToolQueue = [];
      continue;
    }
    lastToolNames = new Set(step.tool_calls.map((tc) => String(tc?.name ?? "")).filter(Boolean));
    turnHasPrCapableTool = false;
    pendingToolQueue = [];

    for (const tc of step.tool_calls) {
      const name = String(tc?.name ?? "");
      const args = tc?.args && typeof tc.args === "object" ? tc.args : {};
      let queuedMeta = { kind: "other", prCapable: false };

      if (name === "update_focus") {
        const focusText = unquoteArg(args.focus);
        if (focusText) sig.latestFocus = cleanInlineMarkdown(focusText, 88);
      } else {
        const toolActivity = extractToolActivitySummary(name, args);
        if (toolActivity) sig.latestToolSummary = toolActivity;
      }

      if (FILE_READ_TOOLS.has(name)) {
        queuedMeta = { kind: "file_read", prCapable: false, ts: marker.ts };
        const p = targetPathOf(args);
        if (!isWorkspaceSourceSkillPath(p, workspaceDir)) {
          const skillRead = p.match(/\/skills\/([a-z0-9-]+)\/SKILL\.md$/i);
          if (skillRead) {
            const slug = `/${skillRead[1].toLowerCase()}`;
            if (COMMAND_DOCS[slug]) sig.detected.add(slug);
            if (slug === "/automation" && sig.automations.length === 0) {
              sig.automations.push({
                id: "auto-0",
                label: "App automation",
                cadence: "recurring",
                stageId: "build",
                active: true,
              });
            }
          }
          const pbRead = p.match(/\/skills\/astack-mode\/playbooks\/([a-z0-9-]+)\.md$/i);
          if (pbRead) {
            const pbName = pbRead[1].toLowerCase();
            if (pbName === "shipping") sig.detected.add("/astack-mode land the stack");
            else if (pbName === "babysit") sig.detected.add("/astack-mode babysit");
            else if (pbName === "release-and-postmortem") sig.detected.add("/astack-mode release-and-postmortem");
            else if (pbName === "worktree-cleanup") sig.detected.add("/astack-mode prune worktrees");
            else if (
              pbName === "investigation" ||
              pbName === "runtime-forensics" ||
              pbName === "trace-forensics" ||
              pbName === "prototype" ||
              pbName === "bug-fix"
            ) {
              sig.investigateReadAt = latestMarker(sig.investigateReadAt, marker);
            } else if (
              pbName === "feature" ||
              pbName === "refactoring" ||
              pbName === "perf-issue" ||
              pbName === "hillclimb" ||
              pbName === "visual-parity" ||
              pbName === "safe-migration"
            ) {
              sig.buildPlaybookAt = latestMarker(sig.buildPlaybookAt, marker);
            }
          }
          if (/\/skills\/setup-astack\/SKILL\.md$/i.test(p)) sig.setupAt = latestMarker(sig.setupAt, marker);
          else if (/\/skills\/investigate\/SKILL\.md$/i.test(p)) sig.investigateCmdAt = latestMarker(sig.investigateCmdAt, marker);
          else if (/\/skills\/(?:how|why|teach|recall|triage)\/SKILL\.md$/i.test(p)) {
            sig.investigateReadAt = latestMarker(sig.investigateReadAt, marker);
          } else if (
            /\/skills\/astack-mode\/references\/plan-contract\.md$/i.test(p) ||
            /\/skills\/slice-plan\/SKILL\.md$/i.test(p)
          ) sig.planContractAt = latestMarker(sig.planContractAt, marker);
          else if (/\/skills\/astack-mode\/SKILL\.md$/i.test(p)) sig.astackModeAt = latestMarker(sig.astackModeAt, marker);
          else if (/\/skills\/interrogate\/SKILL\.md$/i.test(p)) sig.interrogateAt = latestMarker(sig.interrogateAt, marker);
          else if (/\/skills\/(?:deslop|no-comments)\/SKILL\.md$/i.test(p)) sig.cleanAt = latestMarker(sig.cleanAt, marker);
          else if (/\/skills\/(?:control-ui|control-cli)\/SKILL\.md$/i.test(p) || /\/\.agents\/skills\/verify-[^/]+\/SKILL\.md$/i.test(p)) {
            sig.astackModeAt = latestMarker(sig.astackModeAt, marker);
          } else if (/\/skills\/pre-pr\/SKILL\.md$/i.test(p)) {
            sig.reviewPrAt = latestMarker(sig.reviewPrAt, marker);
          } else if (/\/skills\/astack-mode\/playbooks\/opening-a-pr\.md$/i.test(p)) {
            sig.openPrAt = latestMarker(sig.openPrAt, marker);
          } else if (/\/skills\/astack-mode\/playbooks\/babysit\.md$/i.test(p)) {
            sig.babysitAt = latestMarker(sig.babysitAt, marker);
          }
        }
      } else if (FILE_WRITE_TOOLS.has(name)) {
        queuedMeta = { kind: "file_write", prCapable: false, ts: marker.ts };
        const p = targetPathOf(args);
        if (/\/diagnosis\.md$/i.test(p)) {
          sig.diagnosisWrittenAt = latestMarker(sig.diagnosisWrittenAt, marker);
        } else if (/\/implementation_plan\.md$/i.test(p)) {
          if (hasDownstreamWorkInCycle()) {
            startNewCycle(marker);
          }
          sig.planWrittenAt = latestMarker(sig.planWrittenAt, marker);
        } else if (/\/walkthrough\.md$/i.test(p)) {
          sig.walkthroughWrittenAt = latestMarker(sig.walkthroughWrittenAt, marker);
        } else if (/\/pr-review\.md$/i.test(p)) {
          sig.reviewPrAt = latestMarker(sig.reviewPrAt, marker);
        } else if (isWorkspaceFileTarget(p, workspaceDir, brainConvDir, brainDir)) {
          sig.latestWorkspaceWriteAt = latestMarker(sig.latestWorkspaceWriteAt, marker);
          sig.earliestWorkspaceWriteAt = earliestMarker(sig.earliestWorkspaceWriteAt, marker);
          sig.changedFiles.add(formatTrackedChangedFile(p, workspaceDir));
          if (!DOC_EXT_RE.test(p)) {
            sig.latestCodeWriteAt = latestMarker(sig.latestCodeWriteAt, marker);
          }
        }
      } else if (name === "ask_question") {
        sig.askQuestionAt = latestMarker(sig.askQuestionAt, marker);
      } else if (name === "invoke_subagent") {
        const subType = unquoteArg(args.TypeName) || "self";
        const roleText = unquoteArg(args.Role);
        const promptText = unquoteArg(args.Prompt);
        const workspaceRaw = unquoteArg(args.Workspace).trim().toLowerCase();
        const investigating = Boolean(
          (sig.investigateCmdAt || sig.investigateReadAt || sig.diagnosisWrittenAt) && !sig.latestWorkspaceWriteAt,
        );
        const stageId = inferSubagentStageId(subType, roleText, promptText, Boolean(sig.latestWorkspaceWriteAt), {
          investigating,
        });
        const entry = {
          id: `sa-${sig.subagents.length}`,
          type: subType,
          role: roleText || subType,
          task: cleanInlineMarkdown(promptText || "", 88),
          workspace: workspaceRaw && workspaceRaw !== "inherit" ? workspaceRaw : null,
          stageId,
          childConvId: null,
          startedAt: marker.ts,
          completedAt: null,
          status: "running",
          order,
        };
        const subagentIndex = sig.subagents.length;
        pendingSubagentIndices.push(subagentIndex);
        subagentMarkers.set(entry, marker);
        rawPrompts.set(entry, promptText);
        sig.subagents.push(entry);
        queuedMeta = { kind: "subagent", subagentIndex, ts: marker.ts };
      } else if (name === "manage_subagents") {
        const act = unquoteArg(args.Action).toLowerCase();
        queuedMeta = { kind: "manage_subagents", action: act, ts: marker.ts };
        if (act === "kill_all") {
          for (const sa of sig.subagents) {
            if (sa.status === "running") {
              sa.status = "done";
              sa.completedAt = marker.ts;
            }
          }
        } else if (act === "kill") {
          for (const cid of parseStringArrayArg(args.ConversationIds)) {
            if (subagentByConvId.has(cid)) {
              const sa = sig.subagents[subagentByConvId.get(cid)];
              if (sa) {
                sa.status = "done";
                sa.completedAt = marker.ts;
              }
            }
          }
        }
      } else if (name === "swarm") {
        const action = unquoteArg(args.action).toLowerCase();
        sig.detected.add("/swarm");
        if (action === "title") {
          sig.swarm.title = summarizeText(unquoteArg(args.title), 60);
          sig.swarm.active = true;
        } else if (action === "add") {
          sig.swarm.active = true;
          const baseName = unquoteArg(args.name) || "worker";
          const brief = unquoteArg(args.brief);
          const taskList = parseStringArrayArg(args.tasks);
          const count = parseIntArg(args.n) ?? 1;
          const entries = taskList.length > 0
            ? taskList.map((tItem, idx) => [`${baseName}-${idx + 1}`, `${tItem} ${brief}`.trim()])
            : count > 1
              ? Array.from({ length: count }, (_, idx) => [`${baseName}-${idx + 1}`, brief])
              : [[baseName, brief]];
          for (const [mName, mBrief] of entries) {
            const role = classifySwarmRole(mName, mBrief);
            const member = {
              id: mName,
              name: `@${mName}`,
              role,
              task: summarizeText(mBrief, 64) || role,
              status: role === "verifier" || role === "monitor" ? "waiting" : "working",
            };
            if (swarmMemberById.has(mName)) {
              sig.swarm.members[swarmMemberById.get(mName)] = member;
            } else {
              swarmMemberById.set(mName, sig.swarm.members.length);
              sig.swarm.members.push(member);
            }
          }
        } else if (action === "kill") {
          const targetName = unquoteArg(args.name);
          if (targetName && swarmMemberById.has(targetName)) {
            sig.swarm.members[swarmMemberById.get(targetName)].status = "killed";
          }
          if (sig.swarm.members.every((m) => m.status === "killed")) {
            sig.swarm.active = false;
          }
        }
      } else if (name === "post_message") {
        sig.swarm.posts += 1;
        const fromId = unquoteArg(args.from) || "coord";
        const toId = unquoteArg(args.to) || "coord";
        sig.swarm.sparks.push({ from: fromId, to: toId, ts: marker.ts });
        if (sig.swarm.sparks.length > 8) sig.swarm.sparks.shift();
        if (swarmMemberById.has(toId)) {
          const targetMember = sig.swarm.members[swarmMemberById.get(toId)];
          if (targetMember && targetMember.status !== "killed") targetMember.status = "working";
        }
      } else if (name === "swarm_wait") {
        for (const m of sig.swarm.members) {
          if (m.status === "working") m.status = "waiting";
        }
      } else if (name === "run_workflow") {
        sig.detected.add("/run-workflow");
        sig.workflow.runsCount += 1;
        sig.workflow.active = true;
        const wfText = unquoteArg(args.Description || args.ScriptPath || args.Script);
        if (/\bship\b|\bmerge\b|\bwatch-pr\b|\bbabysit\b/i.test(wfText)) {
          sig.workflow.stageId = "ship";
        } else if (/\breview|\bpr[- ]?verifier|\bdossier\b/i.test(wfText)) {
          sig.workflow.stageId = "review";
        } else if (/\bplan\b|\bdesign\b|\barchitect\b|\binvestigat|\bdiagnos/i.test(wfText) && !sig.latestWorkspaceWriteAt) {
          sig.workflow.stageId = "plan";
        } else {
          const investigating = Boolean(
            (sig.investigateCmdAt || sig.investigateReadAt || sig.diagnosisWrittenAt) && !sig.latestWorkspaceWriteAt,
          );
          sig.workflow.stageId = inferTaskStageId(wfText, {
            hasWorkspaceWrite: Boolean(sig.latestWorkspaceWriteAt),
            investigating,
          });
        }
        pendingWorkflowRun = true;
        const wfDesc = unquoteArg(args.Description || args.ScriptPath);
        queuedMeta = {
          kind: "workflow",
          title: summarizeText(wfDesc, 72) || "Workflow run",
          cmd: wfDesc,
          isDaemon: false,
          isCron: false,
          ts: marker.ts,
        };
      } else if (name === "schedule") {
        sig.detected.add("/schedule");
        const dur = parseIntArg(args.DurationSeconds);
        const cron = unquoteArg(args.CronExpression);
        const promptText = unquoteArg(args.Prompt);
        const isDaemon = parseBoolArg(args.IsDaemon);
        const rawTimerCond = unquoteArg(args.TimerCondition).trim();
        const timerCondition = rawTimerCond && rawTimerCond.toLowerCase() !== "never" ? rawTimerCond : null;
        const prRefs = extractPrReferences(promptText, { allowedRepos: scopedRepos });
        for (const prRef of prRefs) upsertPrEntry(sig.prs, prRef, { ts: marker.ts });
        const prRef = prRefs[0] ?? null;
        const prNumbers = prRefs.map((r) => r.number);
        const label = /watch-pr/i.test(promptText)
          ? prRef
            ? `watch-pr.mjs --pr ${prRef.number}`
            : "watch-pr.mjs"
          : summarizeText(promptText, 44) || "Scheduled check";
        const stageId = /watch-pr|\bpr\b|\bci\b/i.test(promptText) ? "ship" : "build";
        const scheduleIndex = sig.schedules.length;
        pendingScheduleIndices.push(scheduleIndex);
        sig.schedules.push({
          id: `sch-${scheduleIndex}`,
          taskId: null,
          label,
          prompt: promptText,
          cadence: formatCadenceLabel(dur, cron),
          stageId,
          startedAt: marker.ts,
          nextAt: computeScheduleNextAt(marker, dur, cron),
          durationSeconds: dur,
          cronExpression: cron || null,
          isDaemon,
          timerCondition,
          prNumbers,
          active: true,
        });
        queuedMeta = {
          kind: "schedule",
          scheduleIndex,
          title: summarizeText(promptText, 72) || "Scheduled check",
          cmd: promptText,
          isDaemon,
          isCron: Boolean(cron),
          timerCondition,
          prNumbers,
          ts: marker.ts,
        };
      } else if (name === "manage_task") {
        const manageAction = unquoteArg(args.Action).toLowerCase();
        queuedMeta = { kind: "manage_task", action: manageAction };
        if (manageAction === "kill") {
          const tid = unquoteArg(args.TaskId);
          if (tid && scheduleTaskMap.has(tid)) {
            sig.schedules[scheduleTaskMap.get(tid)].active = false;
          }
          if (tid && bgJobByTaskId.has(tid)) {
            const job = bgJobByTaskId.get(tid);
            job.status = "stopped";
            job.completedAt = marker.ts;
          }
        }
      } else if (name === "run_command") {
        const cmd = unquoteArg(args.CommandLine || args.commandLine || args.command);
        const cmdSummary = unquoteArg(args.toolSummary || args.Description);
        const prCapable = isPrCapableCommand(cmd);
        if (prCapable) turnHasPrCapableTool = true;
        queuedMeta = {
          kind: "command",
          title: cmdSummary ? summarizeText(cmdSummary, 72) : summarizeText(cmd, 64),
          cmd,
          prCapable,
          isDaemon: parseBoolArg(args.IsDaemon),
          isCron: false,
          ts: marker.ts,
        };
        const createdTitle = extractGhPrCreateTitle(cmd);
        if (createdTitle) pendingPrTitle = createdTitle;
        if (prCapable) {
          for (const prRef of extractPrReferences(cmd, { allowedRepos: scopedRepos })) {
            upsertPrEntry(sig.prs, prRef, { ts: marker.ts });
          }
        }
        if (/\bsetup-banner\.mjs\b/i.test(cmd)) sig.setupAt = latestMarker(sig.setupAt, marker);
        if (/\barch-audit\.mjs\b/i.test(cmd)) {
          sig.cleanAt = latestMarker(sig.cleanAt, marker);
          sig.detected.add("/audit-architecture");
        }
        if (/\bpr-dossier\.mjs\b/i.test(cmd)) {
          sig.reviewPrAt = latestMarker(sig.reviewPrAt, marker);
          sig.detected.add("pr-dossier.mjs");
        }
        if (/\bprove-test\.mjs\b/i.test(cmd)) {
          sig.reviewPrAt = latestMarker(sig.reviewPrAt, marker);
          sig.detected.add("prove-test.mjs");
        }
        if (/\bwatch-pr\.mjs\b/i.test(cmd)) {
          sig.babysitAt = latestMarker(sig.babysitAt, marker);
          sig.detected.add("watch-pr.mjs");
        }
        if (/\bworktree-audit\.mjs\b/i.test(cmd)) sig.detected.add("/astack-mode prune worktrees");
        if (/\bstatechart\.mjs\b/i.test(cmd)) sig.detected.add("/statechart");
        if (/\blog\.mjs\b/i.test(cmd)) sig.detected.add("/show-me-your-work");
        if (/\b(?:gh\s+pr\s+create|git\s+push)\b/i.test(cmd)) sig.pushOrPrAt = latestMarker(sig.pushOrPrAt, marker);
        const category = classifyCommandCategory(cmd);
        if (category === "test" || category === "verify") {
          pendingTestCmds.set(order, { marker, cmd });
        }
      } else if (name === "call_mcp_tool") {
        const mcpTool = unquoteArg(args.ToolName);
        const prCapable = isPrCapableMcpTool(mcpTool);
        if (prCapable) turnHasPrCapableTool = true;
        queuedMeta = { kind: "mcp", mcpTool, prCapable, ts: marker.ts };
        if (mcpTool === "create_pull_request") {
          sig.pushOrPrAt = latestMarker(sig.pushOrPrAt, marker);
        } else if (mcpTool === "compile_pr_dossier") {
          sig.reviewPrAt = latestMarker(sig.reviewPrAt, marker);
          sig.detected.add("pr-dossier.mjs");
        } else if (mcpTool === "declare_intent") {
          sig.intentDeclaredAt = latestMarker(sig.intentDeclaredAt, marker);
        }
      } else if (name.startsWith("mcp_")) {
        const prCapable = isPrCapableMcpTool(name);
        if (prCapable) turnHasPrCapableTool = true;
        queuedMeta = { kind: "mcp", mcpTool: name, prCapable, ts: marker.ts };
        if (/(?:^|_)create_pull_request$/i.test(name)) {
          sig.pushOrPrAt = latestMarker(sig.pushOrPrAt, marker);
        } else if (name === "mcp_astack_trust_compile_pr_dossier") {
          sig.reviewPrAt = latestMarker(sig.reviewPrAt, marker);
          sig.detected.add("pr-dossier.mjs");
        } else if (name === "mcp_astack_trust_declare_intent") {
          sig.intentDeclaredAt = latestMarker(sig.intentDeclaredAt, marker);
        }
      }
      pendingToolQueue.push(queuedMeta);
    }
  }

  for (const sa of sig.subagents) {
    if (sa.status === "failed") continue;
    const saMarker = subagentMarkers.get(sa);
    if (!saMarker) continue;
    if (sig.cycleStartMarker && !isMarkerAfter(saMarker, sig.cycleStartMarker)) continue;
    if (sa.type === "comment-sicko") {
      sig.cleanAt = latestMarker(sig.cleanAt, saMarker);
      sig.detected.add("/no-comments");
    } else if (sa.type === "pr-verifier") {
      sig.reviewPrAt = latestMarker(sig.reviewPrAt, saMarker);
      sig.detected.add("pr-verifier");
    } else if (sa.type === "design-critic") {
      sig.reviewPrAt = latestMarker(sig.reviewPrAt, saMarker);
      sig.detected.add("design-critic");
    } else if (sa.type === "security-auditor") {
      sig.reviewPrAt = latestMarker(sig.reviewPrAt, saMarker);
      sig.detected.add("security-auditor");
    } else if (sa.type === "browser") {
      if (sa.stageId !== "plan") {
        sig.verifyRunAt = latestMarker(sig.verifyRunAt, saMarker);
        sig.detected.add("/control-ui");
      }
      sig.detected.add("/browser");
    }
  }

  if (sig.subagents.length > 1) {
    const byTask = new Map();
    for (const sa of sig.subagents) {
      if (!sa.task) continue;
      if (!byTask.has(sa.task)) byTask.set(sa.task, []);
      byTask.get(sa.task).push(sa);
    }
    for (const group of byTask.values()) {
      if (group.length < 2) continue;
      const prompts = group.map((sa) => String(rawPrompts.get(sa) || ""));
      let prefixLen = prompts[0].length;
      for (let k = 1; k < prompts.length; k++) {
        let j = 0;
        const limit = Math.min(prefixLen, prompts[k].length);
        while (j < limit && prompts[0][j] === prompts[k][j]) j++;
        prefixLen = j;
      }
      for (let k = 0; k < group.length; k++) {
        const remainder = prompts[k].slice(prefixLen).trim();
        group[k].task = remainder ? cleanInlineMarkdown(remainder, 88) : "";
      }
    }
  }

  sig.backgroundJobs = [...bgJobByTaskId.values()];
  return sig;
}

function parseTranscriptCached(transcriptPath, brainConvDir, workspaceDir, brainDir = "") {
  if (!transcriptPath) return makeEmptyTranscriptSignals();
  let st;
  try {
    st = fs.statSync(transcriptPath, { bigint: true });
  } catch {
    return makeEmptyTranscriptSignals();
  }
  const allowedRepos = readWorkspaceGitHubReposFast(workspaceDir);
  const reposKey = [...allowedRepos].sort().join(",");
  const cacheKey = `${transcriptPath}|${st.mtimeNs}:${st.ctimeNs}:${st.size}:${st.ino}|${workspaceDir}|${brainConvDir}|${brainDir}|${reposKey}`;
  const cached = transcriptCache.get(cacheKey);
  if (cached) {
    return cloneTranscriptSignals(cached);
  }
  const parsed = parseTranscriptRaw(transcriptPath, brainConvDir, workspaceDir, brainDir, allowedRepos);
  if (transcriptCache.size >= MAX_TRANSCRIPT_CACHE_ENTRIES) {
    const oldestKey = transcriptCache.keys().next().value;
    if (oldestKey !== undefined) transcriptCache.delete(oldestKey);
  }
  transcriptCache.set(cacheKey, parsed);
  return cloneTranscriptSignals(parsed);
}

function mergeUnreferencedTaskLogs(sig, brainConvDir) {
  if (!brainConvDir) return;
  const tasksDir = path.join(brainConvDir, ".system_generated", "tasks");
  try {
    if (!fs.existsSync(tasksDir)) return;
    const knownLogs = new Set(sig.backgroundJobs.map((j) => j.logFile).filter(Boolean));
    const bySlug = new Map(sig.backgroundJobs.map((j) => [j.taskSlug, j]));
    for (const entry of fs.readdirSync(tasksDir, { withFileTypes: true })) {
      if (!entry.isFile() || !/^task-\d+\.log$/.test(entry.name) || knownLogs.has(entry.name)) continue;
      const slug = entry.name.replace(/\.log$/, "");
      if (sig.priorTaskSlugs?.has(slug)) continue;
      const safeLog = resolveSafeTaskLogPath(brainConvDir, entry.name);
      if (!safeLog) continue;
      const existing = bySlug.get(slug);
      if (existing) {
        existing.logFile = entry.name;
        knownLogs.add(entry.name);
        continue;
      }
      const mtime = fs.statSync(safeLog).mtime.toISOString();
      if (sig.cycleStartMarker && isTimestampBeforeCycle(mtime, sig.cycleStartMarker)) continue;
      const job = {
        id: `bg-${sig.backgroundJobs.length}`,
        taskId: slug,
        taskSlug: slug,
        logFile: entry.name,
        kind: "command",
        stageId: "build",
        title: slug,
        summary: slug,
        command: "",
        startedAt: mtime,
        completedAt: mtime,
        status: "done",
        isDaemon: false,
        isCron: false,
      };
      sig.backgroundJobs.push(job);
      bySlug.set(slug, job);
      knownLogs.add(entry.name);
    }
  } catch {
  }
}

function analyzeTranscript(transcriptPath, brainConvDir, workspaceDir, brainDir = "") {
  const sig = parseTranscriptCached(transcriptPath, brainConvDir, workspaceDir, brainDir);
  mergeUnreferencedTaskLogs(sig, brainConvDir);

  for (const sa of sig.subagents) {
    if (sa.status !== "failed" && sa.childConvId && brainDir) {
      const childConvDir = path.join(brainDir, sa.childConvId);
      const childTranscript = path.join(childConvDir, ".system_generated", "logs", "transcript.jsonl");
      const childSig = parseTranscriptCached(childTranscript, childConvDir, workspaceDir, brainDir);
      if (childSig.startedAt && Number.isFinite(Date.parse(childSig.startedAt))) {
        sa.startedAt = childSig.startedAt;
      }
      const doneRes = childSig.terminalDoneAt;
      if (sa.status === "running" && doneRes) {
        sa.status = "done";
        sa.completedAt = typeof doneRes === "string" ? doneRes : (childSig.latestTs || sa.startedAt);
      } else if (
        sa.status === "done" &&
        typeof doneRes === "string" &&
        Number.isFinite(Date.parse(doneRes))
      ) {
        if (!sa.completedAt || Date.parse(doneRes) <= Date.parse(sa.completedAt)) {
          sa.completedAt = doneRes;
        }
      }
      if (sa.completedAt && sa.startedAt && Date.parse(sa.completedAt) < Date.parse(sa.startedAt)) {
        sa.completedAt = sa.startedAt;
      }
      if (sa.status === "done" && childSig.finalResponseSummary) {
        sa.task = childSig.finalResponseSummary;
      } else if (childSig.latestFocus) {
        sa.task = childSig.latestFocus;
      } else if (childSig.latestToolSummary) {
        sa.task = childSig.latestToolSummary;
      }
    }
  }

  return sig;
}

function mergeChildTranscriptSignals(sig, brainDir, workspaceDir, parentConvId) {
  if (!brainDir || sig.childConvIds.size === 0) return sig;
  const mergeKeys = [
    "investigateCmdAt",
    "investigateReadAt",
    "diagnosisWrittenAt",
    "buildPlaybookAt",
    "cleanAt",
    "verifyRunAt",
    "latestCodeWriteAt",
    "latestWorkspaceWriteAt",
    "walkthroughWrittenAt",
  ];
  for (const childId of sig.childConvIds) {
    if (!childId || childId === parentConvId) continue;
    const childConvDir = path.join(brainDir, childId);
    const childTranscript = path.join(childConvDir, ".system_generated", "logs", "transcript.jsonl");
    if (!fs.existsSync(childTranscript)) continue;
    const childSig = analyzeTranscript(childTranscript, childConvDir, workspaceDir, brainDir);
    for (const key of mergeKeys) {
      sig[key] = latestMarker(sig[key], childSig[key]);
    }
    sig.earliestWorkspaceWriteAt = earliestMarker(sig.earliestWorkspaceWriteAt, childSig.earliestWorkspaceWriteAt);
    for (const d of childSig.detected) {
      sig.detected.add(d);
    }
    for (const f of childSig.changedFiles) {
      sig.changedFiles.add(f);
    }
    for (const childPr of childSig.prs.values()) {
      upsertPrEntry(sig.prs, childPr);
    }
    for (const cmd of childSig.colleagueReview?.commands ?? []) {
      sig.colleagueReview.commands.add(cmd);
    }
    if (childSig.colleagueReview?.queueReview) sig.colleagueReview.queueReview = true;
    if (childSig.colleagueReview?.stackReview) sig.colleagueReview.stackReview = true;
    if (childSig.colleagueReview?.autoRouted) sig.colleagueReview.autoRouted = true;
    if (!sig.colleagueReview.executionMode && childSig.colleagueReview?.executionMode) {
      sig.colleagueReview.executionMode = childSig.colleagueReview.executionMode;
    }
    if (!sig.colleagueReview.routeReason && childSig.colleagueReview?.routeReason) {
      sig.colleagueReview.routeReason = childSig.colleagueReview.routeReason;
    }
    for (const pCmd of childSig.colleagueReview?.plannedCommands ?? []) {
      sig.colleagueReview.plannedCommands.add(pCmd);
    }
    for (const childTargetPr of childSig.colleagueReview?.targetPrs?.values() ?? []) {
      upsertPrEntry(sig.colleagueReview.targetPrs, childTargetPr);
    }
    for (const failedCmd of childSig.failedVerifyCmds ?? []) {
      sig.failedVerifyCmds.push({ ...failedCmd });
    }
  }
  return sig;
}

function readJsonSafe(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function readTimelineReviewSummary({ brainConvDir, workspaceDir, evidence, headSha }) {
  const convTrustDir = brainConvDir ? resolveTrustDir({ artifactDir: brainConvDir }) : null;
  const repoTrustDir = workspaceDir ? resolveTrustDir({ workspaceDir }) : null;
  const readAxisDoc = (fileName) =>
    (convTrustDir ? readJsonSafe(path.join(convTrustDir, fileName)) : null) ??
    (repoTrustDir && repoTrustDir !== convTrustDir ? readJsonSafe(path.join(repoTrustDir, fileName)) : null);

  const findingsDoc = readAxisDoc("findings.json");
  const critiqueDoc = readAxisDoc("critique.json");
  const securityDoc = readAxisDoc("security-findings.json");
  const isStale = (docHead, fallbackStale) => {
    if (docHead) return Boolean(headSha && docHead !== headSha);
    return Boolean(fallbackStale);
  };

  const verRaw = findingsDoc ?? (evidence?.verifier?.verdict ? evidence.verifier : null);
  const verAttached = Boolean(verRaw);
  const verVerdict = verAttached ? verRaw.verdict ?? null : null;
  const verStale = isStale(findingsDoc?.headSha?.trim() || null, evidence?.verifier?.stale);
  const verImportant = findingsDoc
    ? (Array.isArray(findingsDoc.findings) ? findingsDoc.findings.filter((f) => f.severity === "important").length : 0)
    : Number(evidence?.verifier?.importantCount ?? 0);
  const verTotal = findingsDoc
    ? (Array.isArray(findingsDoc.findings) ? findingsDoc.findings.length : 0)
    : verImportant;
  const verTone = !verAttached
    ? "neutral"
    : verVerdict === "FAIL" || verImportant > 0
      ? "err"
      : verStale
        ? "warn"
        : verVerdict === "PASS" || verVerdict === "PASS_WITH_NOTES"
          ? "ok"
          : "warn";

  const critRaw = critiqueDoc ?? (evidence?.critic?.attached ? evidence.critic : null);
  const critAttached = Boolean(critRaw);
  const critPos = critAttached ? critRaw.position ?? null : null;
  const critStale = isStale(critiqueDoc?.headSha?.trim() || null, evidence?.critic?.stale);
  const critSmells = Array.isArray(critRaw?.smells) ? critRaw.smells.length : Number(evidence?.critic?.smellsCount ?? 0);
  const critBlocking = critAttached && critPos === "oppose" ? Math.max(1, critSmells) : 0;
  const critTone = !critAttached
    ? "neutral"
    : critPos === "oppose"
      ? "err"
      : critStale
        ? "warn"
        : critPos === "no-objection"
          ? "ok"
          : "warn";

  const secRaw = securityDoc ?? (evidence?.security?.attached ? evidence.security : null);
  const secAttached = Boolean(secRaw);
  const secVerdict = secAttached ? secRaw.verdict ?? null : null;
  const secStale = isStale(securityDoc?.headSha?.trim() || null, evidence?.security?.stale);
  const secImportant = securityDoc
    ? (Array.isArray(securityDoc.findings) ? securityDoc.findings.filter((f) => f.severity === "important").length : 0)
    : Number(evidence?.security?.importantCount ?? 0);
  const secTotal = securityDoc
    ? (Array.isArray(securityDoc.findings) ? securityDoc.findings.length : 0)
    : Number(evidence?.security?.totalFindings ?? secImportant);
  const secTone = !secAttached
    ? "neutral"
    : secVerdict === "FAIL" || secImportant > 0
      ? "err"
      : secStale
        ? "warn"
        : secVerdict === "PASS" || secVerdict === "PASS_WITH_NOTES"
          ? "ok"
          : "warn";

  const axes = [
    { key: "verifier", label: "Verifier", attached: verAttached, status: verVerdict || "PENDING", tone: verTone, blockingCount: verImportant, totalCount: verTotal, stale: verStale },
    { key: "critic", label: "Critique", attached: critAttached, status: critPos || "PENDING", tone: critTone, blockingCount: critBlocking, totalCount: critSmells, stale: critStale },
    { key: "security", label: "Security", attached: secAttached, status: secVerdict || "OPTIONAL", tone: secTone, blockingCount: secImportant, totalCount: secTotal, stale: secStale },
  ];
  const attachedCount = axes.filter((a) => a.attached).length;
  if (attachedCount === 0) return null;
  const blockingCount = verImportant + critBlocking + secImportant;
  return { attachedCount, blockingCount, axes };
}

function loadConversationTrust(brainConvDir, workspaceDir, conversationId, childConvIds, headSha, sig) {
  const convTrustDir = brainConvDir ? resolveTrustDir({ artifactDir: brainConvDir }) : null;
  const repoTrustDir = workspaceDir ? resolveTrustDir({ workspaceDir }) : null;

  const actorIds = new Set(childConvIds);
  if (conversationId) actorIds.add(conversationId);

  const merged = [];
  const seen = new Set();
  const addReceipts = (list, filterActors) => {
    for (const r of list) {
      if (filterActors && actorIds.size > 0 && !actorIds.has(r.conversationId)) continue;
      const key = `${r.ts}|${r.conversationId}|${r.kind}|${r.summary}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(r);
    }
  };

  if (convTrustDir) addReceipts(readMergedReceipts(convTrustDir), false);
  if (repoTrustDir && repoTrustDir !== convTrustDir) {
    addReceipts(readMergedReceipts(repoTrustDir), Boolean(conversationId));
  }
  merged.sort((a, b) => String(a.ts ?? "").localeCompare(String(b.ts ?? "")));

  const convEvidence = convTrustDir ? readEvidenceSnapshot(convTrustDir) : null;
  const repoEvidence = repoTrustDir && repoTrustDir !== convTrustDir ? readEvidenceSnapshot(repoTrustDir) : null;
  let evidence = convEvidence;
  if (!evidence && repoEvidence) {
    const sameHead = !headSha || repoEvidence.headSha === headSha;
    const afterStart = !sig.startedAt || !repoEvidence.generatedAt || repoEvidence.generatedAt >= sig.startedAt;
    if (sameHead && (afterStart || Boolean(sig.reviewPrAt))) {
      evidence = repoEvidence;
    }
  }

  return { receipts: merged, evidence };
}

function buildArtifactRef(brainConvDir, filename) {
  const uri = resolveSafeArtifactUri(brainConvDir, filename);
  return uri ? { name: filename, uri } : null;
}

function buildSetupReadiness(setup, sig) {
  const ranInSession = Boolean(sig.setupAt);
  const ready = Boolean(setup.configured || ranInSession);
  const status = ready ? "ready" : setup.workspaceKnown ? "needs_setup" : "unknown";
  const parts = [];
  if (setup.verifySkills.length > 0) parts.push(`verify: ${setup.verifySkills.join(", ")}`);
  if (setup.policies.length > 0) parts.push(`policies: ${setup.policies.join(", ")}`);

  const detail = parts.length > 0
    ? parts.join(" · ")
    : ranInSession
      ? "Setup ran in this session."
      : setup.workspaceKnown
        ? "No verify-<app> skill or repo policy files detected yet."
        : "Open a workspace conversation to check setup readiness.";

  const summary = status === "ready"
    ? detail
    : status === "needs_setup"
      ? "Run /setup-astack once in this repo to scaffold verification skills and guardrails."
      : "Open a workspace conversation to inspect setup readiness.";

  const commands = status === "ready"
    ? [
        makeCommandItem("/setup-astack", "done"),
        makeCommandItem("/maintain-verification-skill", sig.detected.has("/maintain-verification-skill") ? "done" : "pending", true),
      ]
    : [makeCommandItem("/setup-astack", status === "needs_setup" ? "next" : "pending")];

  return {
    workspaceKnown: setup.workspaceKnown,
    configured: ready,
    ranInSession,
    status,
    summary,
    detail,
    verifySkills: setup.verifySkills,
    policies: setup.policies,
    commands,
  };
}

function planArtifactHasRootCause(brainConvDir, planArtifact) {
  if (!brainConvDir || !planArtifact) return false;
  try {
    const filePath = path.join(brainConvDir, "implementation_plan.md");
    const fd = fs.openSync(filePath, "r");
    try {
      const buf = Buffer.alloc(4096);
      const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
      return /^##\s+Root\s+Cause\b/im.test(buf.toString("utf8", 0, bytesRead));
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

function buildPlanStage({
  hasConv,
  setupState,
  sig,
  diagnosisArtifact,
  diagnosisWrittenMarker,
  planArtifact,
  planWrittenMarker,
  planHasRootCause,
  latestAnyWrite,
  planClearedByDownstream,
  downstreamProgressed,
  planLive,
}) {
  const editsAfterPlan = Boolean(planWrittenMarker && latestAnyWrite && isMarkerAfter(latestAnyWrite, planWrittenMarker));
  const intentAfterPlan = Boolean(
    planWrittenMarker && sig.intentDeclaredAt && isMarkerAfter(sig.intentDeclaredAt, planWrittenMarker),
  );
  const diskPlanApproved = Boolean(!sig.planWrittenAt && planArtifact && sig.approvalIntentAt);
  const explicitApproved = Boolean(
    (sig.planApprovedAt && (!planWrittenMarker || isMarkerAfter(sig.planApprovedAt, planWrittenMarker))) ||
      diskPlanApproved ||
      editsAfterPlan ||
      intentAfterPlan,
  );
  const planApproved = Boolean(explicitApproved || planClearedByDownstream);
  const grillMe = Boolean(sig.grillMeAt || (sig.planContractAt && sig.askQuestionAt));
  const investigateTriggered = Boolean(
    sig.investigateCmdAt || sig.investigateReadAt || diagnosisWrittenMarker || planHasRootCause,
  );
  const diagnosisApproved = Boolean(
    diagnosisWrittenMarker &&
      ((sig.diagnosisApprovedAt && isMarkerAfter(sig.diagnosisApprovedAt, diagnosisWrittenMarker)) ||
        (sig.planCmdAt && isMarkerAfter(sig.planCmdAt, diagnosisWrittenMarker)) ||
        (planWrittenMarker && isMarkerAfter(planWrittenMarker, diagnosisWrittenMarker)) ||
        (latestAnyWrite && isMarkerAfter(latestAnyWrite, diagnosisWrittenMarker)) ||
        planClearedByDownstream),
  );
  const diagnosisAcked = Boolean(
    diagnosisWrittenMarker &&
      !diagnosisApproved &&
      sig.diagnosisAckAt &&
      isMarkerAfter(sig.diagnosisAckAt, diagnosisWrittenMarker),
  );
  const waitingOnDiagnosis = Boolean(
    diagnosisWrittenMarker &&
      !planWrittenMarker &&
      !diagnosisApproved &&
      !diagnosisAcked &&
      !latestAnyWrite &&
      !downstreamProgressed,
  );
  const planTriggered = Boolean(sig.planCmdAt || sig.planContractAt || planWrittenMarker || (diagnosisApproved && !latestAnyWrite));
  const waitingOnPlan = Boolean(planWrittenMarker && !planApproved);
  const combinedGate = Boolean(
    planWrittenMarker && (planHasRootCause || sig.investigateCmdAt || sig.investigateReadAt || diagnosisWrittenMarker),
  );
  const investigateMovedToDirectEdits = Boolean(
    investigateTriggered && latestAnyWrite && !planWrittenMarker && !sig.planCmdAt && !sig.planContractAt && !grillMe,
  );
  const readOnlyInvestigationDone = Boolean(
    investigateTriggered &&
      !planWrittenMarker &&
      !sig.planCmdAt &&
      !sig.planContractAt &&
      !grillMe &&
      !diagnosisApproved &&
      !latestAnyWrite &&
      !downstreamProgressed &&
      !planLive &&
      (diagnosisAcked || (!diagnosisWrittenMarker && Boolean(sig.terminalDoneAt))),
  );

  let status = "pending";
  let skippedReason = null;
  let waitingArtifact = null;
  let readOnlyComplete = false;
  if (planWrittenMarker && planApproved) status = "done";
  else if (waitingOnPlan) {
    status = "waiting_gate";
    waitingArtifact = "plan";
  } else if (waitingOnDiagnosis) {
    status = "waiting_gate";
    waitingArtifact = "diagnosis";
  } else if (investigateMovedToDirectEdits) {
    status = "done";
  } else if (readOnlyInvestigationDone) {
    status = "done";
    readOnlyComplete = true;
  } else if ((Boolean(latestAnyWrite) || downstreamProgressed) && !planTriggered && !grillMe && !investigateTriggered) {
    status = "skipped";
    skippedReason = downstreamProgressed && !latestAnyWrite ? "earlier" : "direct";
  } else if (investigateTriggered || planTriggered || grillMe) status = "active";
  else if (!hasConv) status = setupState.status === "ready" ? "next" : "pending";
  else if (setupState.status !== "needs_setup") status = "next";

  const readOnlyActive = Boolean(
    investigateTriggered && !latestAnyWrite && !planWrittenMarker && !downstreamProgressed && (status === "active" || waitingOnDiagnosis),
  );

  const investigateDone = Boolean(
    investigateTriggered &&
      (Boolean(diagnosisWrittenMarker) ||
        Boolean(planWrittenMarker) ||
        readOnlyInvestigationDone ||
        investigateMovedToDirectEdits ||
        planApproved),
  );
  const investigateSubStatus = investigateDone
    ? "done"
    : investigateTriggered && status === "active"
      ? "run"
      : planTriggered || grillMe || status === "done"
        ? "optional"
        : "pending";
  const planSubStatus =
    planWrittenMarker && planApproved
      ? "done"
      : waitingOnPlan
        ? "pending"
        : (planTriggered || grillMe) && status === "active"
          ? "run"
          : readOnlyInvestigationDone || investigateMovedToDirectEdits
            ? "optional"
            : "pending";

  const subChecks = [
    {
      id: "investigate",
      label: "investigate",
      status: investigateSubStatus,
      detail: investigateSubStatus === "done"
        ? diagnosisWrittenMarker
          ? "Root-cause diagnosis captured read-only."
          : combinedGate
            ? "Root cause investigated before staging the combined plan."
            : "Read-only investigation completed."
        : investigateSubStatus === "run"
          ? "Investigating root cause and gathering empirical evidence read-only."
          : investigateSubStatus === "optional"
            ? "Skipped; moved directly to planning."
            : "Optional read-only root-cause investigation before planning.",
    },
    {
      id: "plan",
      label: "plan",
      status: planSubStatus,
      detail: planSubStatus === "done"
        ? "implementation_plan.md approved."
        : waitingOnPlan
          ? "implementation_plan.md staged for review."
          : planSubStatus === "run"
            ? "Drafting implementation_plan.md."
            : planSubStatus === "optional"
              ? "Optional after read-only investigation."
              : "Optional written plan before editing code.",
    },
  ];

  const detail = waitingOnDiagnosis
    ? "diagnosis.md staged. Review findings before planning a fix or closing read-only."
    : status === "waiting_gate"
      ? combinedGate
        ? "Combined diagnosis and implementation_plan.md staged. Review and click Proceed."
        : "implementation_plan.md staged. Review and click Proceed when ready, or continue directly."
      : status === "done"
        ? readOnlyComplete
          ? "Read-only investigation complete with zero repository edits."
          : investigateMovedToDirectEdits
            ? "Investigation completed; implementation edits started."
            : explicitApproved
              ? "Plan approved and execution started."
              : "Plan completed; work progressed to later stages."
        : status === "skipped"
          ? skippedReason === "earlier"
            ? "Optional — started directly on an existing PR."
            : "Skipped for direct edit flow."
          : status === "active"
            ? grillMe
              ? "Clarifying requirements via /grill-me."
              : readOnlyActive
                ? "Investigating read-only with zero production edits."
                : "Planning in progress — drafting implementation_plan.md."
            : "Investigate root cause or draft a plan before editing code.";

  return {
    ...TIMELINE_STEPS[0],
    status,
    ...(skippedReason ? { skippedReason } : {}),
    waitingArtifact,
    combinedGate,
    readOnlyActive,
    readOnlyComplete,
    commands: [
      makeCommandItem(
        "/investigate",
        investigateSubStatus === "done" ? "done" : investigateTriggered && status === "active" && !planTriggered ? "active" : "pending",
        true,
      ),
      makeCommandItem(
        "/plan",
        planWrittenMarker
          ? "done"
          : (planTriggered || grillMe) && status === "active"
            ? "active"
            : waitingOnDiagnosis || status === "next"
              ? "next"
              : "pending",
      ),
      makeCommandItem("/grill-me", grillMe ? "done" : "pending", true),
    ],
    subChecks,
    detail,
    artifact: planArtifact || diagnosisArtifact,
  };
}

function summarizeBuildProgress(subChecks = []) {
  const byId = new Map((subChecks || []).map((c) => [c.id, c]));
  const cleanSub = byId.get("clean");
  return {
    editsDone: byId.get("edits")?.status === "done",
    cleanStatus: cleanSub?.status || "pending",
    cleanOptional: Boolean(cleanSub?.optional),
    verifyStatus: byId.get("verify")?.status || "pending",
  };
}

function buildBuildStage({
  planStage,
  sig,
  planWrittenMarker,
  hasEdits,
  hasCodeEdits,
  cleanDone,
  cleanFresh,
  verifyDone,
  verifyFresh,
  reviewStarted,
  reviewFresh,
  walkthroughArtifact,
  shipped,
}) {
  const planStatus = planStage.status;
  const planningActive = planStatus === "waiting_gate" || (planStatus === "active" && !hasEdits);
  const readOnlyInvestigationOnly = Boolean((planStage.readOnlyActive || planStage.readOnlyComplete) && !hasEdits && !sig.buildPlaybookAt);
  const astackModeActive = !planningActive && !readOnlyInvestigationOnly && Boolean(sig.astackModeAt || hasEdits);
  const intentActive = Boolean(
    !readOnlyInvestigationOnly &&
      sig.intentDeclaredAt &&
      (!planWrittenMarker || isMarkerAfter(sig.intentDeclaredAt, planWrittenMarker)),
  );
  const walkthroughComplete = Boolean(walkthroughArtifact);
  const hasBuildableWork = Boolean(hasEdits || walkthroughComplete || (reviewStarted && reviewFresh));
  const shippedWalkthroughDone = Boolean(walkthroughComplete && shipped && !hasEdits);
  let status = "pending";
  let skippedReason = null;
  if (!planningActive) {
    if (verifyFresh && hasBuildableWork && (!hasCodeEdits || cleanFresh || walkthroughComplete || (reviewStarted && reviewFresh))) status = "done";
    else if (shippedWalkthroughDone) status = "done";
    else if (astackModeActive || Boolean(sig.interrogateAt) || intentActive || cleanDone || (verifyDone && hasEdits)) status = "active";
    else if (reviewStarted || shipped) {
      status = "skipped";
      skippedReason = "earlier";
    } else if ((planStatus === "done" && !planStage.readOnlyComplete) || planStatus === "skipped") status = "next";
  }

  const editsStatus = hasEdits ? "done" : "pending";
  const cleanStatus = !planningActive && cleanDone && cleanFresh ? "done" : "pending";
  const verifyStatus = !planningActive && hasBuildableWork && verifyFresh ? "done" : "pending";
  const subChecks = [
    {
      id: "edits",
      label: "edits",
      status: editsStatus,
      detail: hasEdits
        ? hasCodeEdits
          ? "Code and workspace edits recorded in this session."
          : "Documentation or non-code edits recorded in this session."
        : "No workspace file edits recorded yet.",
    },
    {
      id: "clean",
      label: "clean",
      status: cleanStatus,
      optional: !hasCodeEdits,
      detail: cleanStatus === "done"
        ? "Cleanup (/deslop or /no-comments) ran after the latest code edit."
        : hasCodeEdits
          ? "Waiting for /deslop or /no-comments on your code diff."
          : "Optional for doc-only changes; runs /deslop or /no-comments on code diffs.",
    },
    {
      id: "verify",
      label: "verify",
      status: verifyStatus,
      detail: verifyStatus === "done"
        ? "Tests, build, or validation passed after the latest edit."
        : "Waiting for tests, lint, build, or live verification after edits.",
    },
  ];
  const activeDetail =
    editsStatus === "done" && verifyStatus === "done" && cleanStatus === "pending"
      ? "Edits and verification passed. Still needed: clean the diff (/deslop or /no-comments), or skip straight to /pre-pr."
      : editsStatus === "done" && cleanStatus === "done" && verifyStatus === "pending"
        ? "Edits are cleaned. Still needed: run tests, lint, or live verification on HEAD."
        : editsStatus === "done" && cleanStatus === "pending" && verifyStatus === "pending"
          ? hasCodeEdits
            ? "Edits recorded. Still needed: clean the diff (/deslop) and run verification on HEAD."
            : "Edits recorded. Still needed: run tests, lint, or live verification on HEAD."
          : "Implement changes, clean the diff, and verify on HEAD.";
  const detail = status === "done"
    ? hasCodeEdits && cleanFresh
      ? "Code edits cleaned and verified on HEAD."
      : hasEdits && !hasCodeEdits
        ? "Documentation edits verified on HEAD."
        : shippedWalkthroughDone && !verifyFresh
          ? "Walkthrough recorded and PR already shipped."
          : walkthroughComplete
            ? "Edits verified on HEAD with walkthrough recorded."
            : "Changes verified on HEAD for PR review."
    : status === "skipped"
      ? "Optional — reviewing or iterating on an existing PR."
      : status === "active"
        ? activeDetail
        : "Run /astack-mode with your goal and done check.";

  return {
    ...TIMELINE_STEPS[1],
    status,
    ...(skippedReason ? { skippedReason } : {}),
    commands: [
      makeCommandItem(
        "/astack-mode",
        status === "done" ? "done" : astackModeActive ? "active" : status === "next" ? "next" : "pending",
      ),
      makeCommandItem("/interrogate", sig.interrogateAt ? "done" : "pending", true),
    ],
    subChecks,
    detail,
    artifact: walkthroughArtifact,
  };
}

function buildReviewStage({
  buildStatus,
  reviewStarted,
  staleFromReceipts,
  reviewFresh,
  reviewArtifact,
  evidence,
  maxReviewRounds,
  shipped,
  shipActive,
  prVerifierRunning,
  reviewAfterShip,
}) {
  const roundState = evidence?.roundState ?? "open";
  const reviewRound = evidence?.reviewRound ?? 0;
  const verdict = evidence?.verifier?.verdict ?? null;
  const reviewPass = verdict === "PASS" || verdict === "PASS_WITH_NOTES";

  let status = "pending";
  let skippedReason = null;
  if (roundState === "escalated") status = "error";
  else if (reviewStarted && staleFromReceipts) status = "stale";
  else if (reviewStarted && reviewFresh && (reviewArtifact || reviewPass)) {
    status = shipped || evidence?.autoMergeEligible ? "done" : "waiting_gate";
  } else if (reviewStarted && shipped && reviewFresh && !prVerifierRunning && !reviewAfterShip) {
    status = "done";
  } else if (reviewStarted) status = "active";
  else if (shipped || shipActive) {
    status = "skipped";
    skippedReason = "direct";
  } else if (buildStatus === "done") status = "next";

  const detail = roundState === "escalated"
    ? `Remediation hit ${reviewRound}/${maxReviewRounds} round cap. Human decision required.`
    : status === "stale"
      ? "New changes invalidated prior PR evidence. Re-run /pre-pr."
      : status === "waiting_gate"
        ? `Risk Tier ${evidence?.riskTier ?? 1} (${evidence?.riskLabel ?? "medium"}) · pr-verifier ${verdict ?? "pending"} (${reviewRound}/${maxReviewRounds}). Ready for your visual review.`
        : status === "done"
          ? reviewArtifact || reviewPass
            ? `Pre-PR check passed (Tier ${evidence?.riskTier ?? 1}).`
            : "Pre-PR check ran before push."
          : status === "skipped"
            ? "Skipped — moved directly to Ship."
            : "Compile pr-review.md and run isolated pr-verifier.";

  return {
    ...TIMELINE_STEPS[2],
    status,
    ...(skippedReason ? { skippedReason } : {}),
    commands: [
      makeCommandItem(
        "/pre-pr",
        status === "done" || status === "waiting_gate"
          ? "done"
          : status === "stale" || status === "error"
            ? "stale"
            : status === "active"
              ? "active"
              : status === "next"
                ? "next"
                : "pending",
      ),
    ],
    subChecks: [],
    detail,
    artifact: reviewArtifact,
  };
}

function buildShipStage({ reviewStatus, shipped, shipLive, openPrRequested = false, sig }) {
  let status = "pending";
  if (shipped) status = "done";
  else if (shipLive || openPrRequested) status = "active";
  else if (reviewStatus === "waiting_gate" || reviewStatus === "done") status = "next";

  const detail = shipped
    ? sig.babysitAt
      ? "PR opened or pushed; babysit tracking active."
      : "PR opened or pushed."
    : "Review local commits and open PR when ready.";

  return {
    ...TIMELINE_STEPS[3],
    status,
    commands: [
      makeCommandItem("/astack-mode open the pr", shipped ? "done" : status === "next" ? "next" : "pending"),
      makeCommandItem("/astack-mode babysit", sig.babysitAt ? "done" : "pending", true),
    ],
    subChecks: [],
    detail,
    artifact: null,
  };
}

function selectNextAction(
  stepViews,
  setupState,
  { changedFilesCount = 0, riskPresentation = null, reviewRound = 0, maxReviewRounds = 3 } = {},
) {
  const [plan, build, review, ship] = stepViews;
  const filePhrase =
    changedFilesCount > 0
      ? `${changedFilesCount} changed ${changedFilesCount === 1 ? "file" : "files"}`
      : "";
  const parallelReviewAlt =
    changedFilesCount >= 2
      ? {
          label: `Parallel review (${changedFilesCount} files)`,
          command: "/run-workflow",
          summary: `Review all ${changedFilesCount} changed files in parallel, then run pr-verifier`,
          prompt: `/run-workflow Review the ${changedFilesCount} changed files on this branch in parallel, one reviewer per file, then run pr-verifier once on HEAD and log a one-line verdict per file.`,
        }
      : null;

  if (review.status === "error") {
    return {
      stageId: "review",
      stageLabel: "Pre-PR Check",
      command: "/pre-pr",
      title: "Resolve escalated Pre-PR findings",
      hint: review.detail,
      instruction: `Pre-PR reached ${reviewRound}/${maxReviewRounds} rounds. Fix or decide on blocking findings, then re-run /pre-pr.`,
      prompt: "/pre-pr Review the escalated findings, resolve blocking issues, and re-verify on HEAD.",
    };
  }
  if (review.status === "stale") {
    return {
      stageId: "review",
      stageLabel: "Pre-PR Check",
      command: "/pre-pr",
      title: "Re-run Pre-PR Check on updated HEAD",
      hint: "Re-run PR dossier on updated HEAD.",
      instruction: "New edits invalidated the previous PR dossier. Re-compile pr-review.md and run pr-verifier on HEAD.",
      prompt: "/pre-pr Re-compile pr-review.md and run isolated pr-verifier on updated HEAD.",
      ...(parallelReviewAlt ? { alternative: parallelReviewAlt } : {}),
    };
  }
  if (plan.status === "waiting_gate") {
    if (plan.waitingArtifact === "diagnosis") {
      return {
        stageId: "plan",
        stageLabel: "Investigate & Plan",
        command: "/plan",
        title: "Review root-cause diagnosis",
        hint: "Review diagnosis.md, then run /plan to draft a fix or close read-only.",
        instruction: "Review diagnosis.md, then run /plan to design a fix or close read-only if no code edit is needed.",
        prompt: "/plan Draft implementation_plan.md from diagnosis.md.",
      };
    }
    return {
      stageId: "plan",
      stageLabel: "Investigate & Plan",
      command: "Proceed",
      title: plan.combinedGate ? "Approve combined diagnosis and plan" : "Approve implementation plan",
      hint: plan.combinedGate
        ? "Review root cause and implementation_plan.md, then click Proceed."
        : "Review implementation_plan.md and click Proceed.",
      instruction: plan.combinedGate
        ? "Review root cause evidence and implementation_plan.md, then click Proceed in chat to start implementation."
        : "Review implementation_plan.md, then click Proceed in chat to start implementation.",
      prompt: "Proceed",
    };
  }
  if (review.status === "waiting_gate") {
    const isHumanGate = riskPresentation?.mode === "human_gate";
    return {
      stageId: "ship",
      stageLabel: "Ship",
      command: "/astack-mode open the pr",
      title: isHumanGate
        ? `Review PR dossier (Risk ${riskPresentation.scorePct}%), then open PR`
        : "Inspect PR dossier, then open PR",
      hint: "Inspect pr-review.md, then open the PR when ready.",
      instruction: isHumanGate
        ? `Pre-PR Check passed on HEAD (Risk ${riskPresentation.scorePct}%). Inspect pr-review.md, then open the PR when satisfied.`
        : "Pre-PR Check passed on HEAD. Inspect pr-review.md, then open the PR when ready.",
      prompt: "/astack-mode open the pr",
    };
  }
  if (plan.readOnlyComplete && build.status === "pending" && review.status === "pending" && ship.status === "pending") {
    return null;
  }
  if (setupState.status === "needs_setup" && stepViews.every((s) => s.status === "pending")) {
    return {
      stageId: "setup",
      stageLabel: "First-time setup",
      command: "/setup-astack",
      title: "Set up AStack for this repository",
      hint: "Run once in this repo to scaffold verification skills and policies.",
      instruction: "Run once to scaffold verification skills and repo guardrails.",
      prompt: "/setup-astack",
    };
  }
  const current = stepViews.find((s) => s.status === "active") || stepViews.find((s) => s.status === "next");
  if (current) {
    if (current.id === "build" && current.status === "active") {
      const { editsDone, cleanStatus, cleanOptional, verifyStatus } = summarizeBuildProgress(current.subChecks);
      if (editsDone && verifyStatus === "done" && cleanStatus === "pending") {
        const riskNote =
          riskPresentation?.mode === "human_gate"
            ? ` (Risk ${riskPresentation.scorePct}% requires human review before shipping)`
            : "";
        return {
          stageId: "build",
          stageLabel: current.label,
          command: "/deslop",
          title: "1 step left in Build & Prove: clean diff",
          hint: filePhrase
            ? `Edits and verification passed on ${filePhrase}. Clean the diff, then run /pre-pr.`
            : "Edits and verification passed. Clean the diff, then run /pre-pr.",
          instruction: `Edits and verification passed${filePhrase ? ` on ${filePhrase}` : ""}. Clean the diff to finish Step 2, then compile PR proof${riskNote}.`,
          prompt: filePhrase
            ? `/deslop /no-comments Clean the ${filePhrase} on this branch, confirm tests stay green, then run /pre-pr on HEAD.`
            : "/deslop /no-comments Clean the changed files on this branch, confirm tests stay green, then run /pre-pr on HEAD.",
          inProgress: true,
          remaining: ["Clean diff"],
          alternative: {
            label: "Skip cleanup → /pre-pr",
            command: "/pre-pr",
            summary: "Skip diff cleanup and go straight to Pre-PR Check",
            prompt: "/pre-pr Compile pr-review.md and run isolated pr-verifier on HEAD.",
          },
        };
      }
      if (editsDone && verifyStatus === "pending" && (cleanStatus === "done" || (cleanStatus === "pending" && cleanOptional))) {
        return {
          stageId: "build",
          stageLabel: current.label,
          command: "/astack-mode",
          title: "1 step left in Build & Prove: verify on HEAD",
          hint: cleanOptional
            ? "Edits recorded. Run tests or live verification on HEAD."
            : "Edits are cleaned. Run tests or live verification on HEAD.",
          instruction: cleanOptional
            ? "Edits are recorded. Run tests, lint, or live verification on HEAD to finish Step 2."
            : "Edits and cleanup are done. Run tests, lint, or live verification on HEAD to finish Step 2.",
          prompt: filePhrase
            ? `/astack-mode Verify the ${filePhrase} on HEAD (run tests, lint, and live checks).`
            : "/astack-mode Verify the current changes on HEAD (run tests, lint, and live checks).",
          inProgress: true,
          remaining: ["Verify on HEAD"],
        };
      }
      if (editsDone && cleanStatus === "pending" && verifyStatus === "pending") {
        return {
          stageId: "build",
          stageLabel: current.label,
          command: "/astack-mode",
          title: "2 steps left in Build & Prove: clean & verify",
          hint: "Edits recorded. Clean the diff and verify on HEAD.",
          instruction: "Edits are recorded. Clean the diff (/deslop, /no-comments) and run verification on HEAD.",
          prompt: filePhrase
            ? `/astack-mode Clean the ${filePhrase} with /deslop and /no-comments, then run verification on HEAD.`
            : "/astack-mode Clean the diff with /deslop and /no-comments, then run verification on HEAD.",
          inProgress: true,
          remaining: ["Clean diff", "Verify on HEAD"],
        };
      }
      return {
        stageId: "build",
        stageLabel: current.label,
        command: "/astack-mode",
        title: "Implement changes in Build & Prove",
        hint: current.detail,
        instruction: "Implement the changes, clean the diff, and verify on HEAD.",
        prompt: "/astack-mode",
        inProgress: true,
        remaining: ["Edits", "Clean diff", "Verify on HEAD"],
      };
    }
    if (current.id === "build" && current.status === "next") {
      return {
        stageId: "build",
        stageLabel: current.label,
        command: "/astack-mode",
        title: "Start Build & Prove",
        hint: current.detail,
        instruction: "Implement the approved plan, clean the diff, and prove it works on HEAD.",
        prompt: "/astack-mode Implement the plan, clean the diff, and verify on HEAD.",
        inProgress: false,
      };
    }
    if (current.id === "review") {
      return {
        stageId: "review",
        stageLabel: current.label,
        command: "/pre-pr",
        title: current.status === "active" ? "Finish Pre-PR Check" : "Run Pre-PR Check",
        hint: current.detail,
        instruction:
          current.status === "active"
            ? "Finish compiling pr-review.md and run isolated pr-verifier on HEAD."
            : "Build & Prove is complete. Compile pr-review.md and run isolated pr-verifier before opening a PR.",
        prompt: "/pre-pr Compile pr-review.md and run isolated pr-verifier on HEAD.",
        inProgress: current.status === "active",
        ...(parallelReviewAlt ? { alternative: parallelReviewAlt } : {}),
      };
    }
    if (current.id === "ship") {
      return {
        stageId: "ship",
        stageLabel: current.label,
        command: "/astack-mode open the pr",
        title: "Open the pull request",
        hint: current.detail,
        instruction: review?.status === "skipped"
          ? "Commit clean changes and open the PR on GitHub."
          : "Pre-PR Check passed. Commit clean changes and open the PR on GitHub.",
        prompt: "/astack-mode open the pr",
        inProgress: current.status === "active",
      };
    }
    if (current.id === "plan" && current.readOnlyActive) {
      return {
        stageId: current.id,
        stageLabel: current.label,
        command: "/investigate",
        title: "Continue read-only investigation",
        hint: current.detail,
        instruction: "Finish gathering root-cause evidence before planning or editing code.",
        prompt: "/investigate",
        inProgress: true,
      };
    }
    return {
      stageId: current.id,
      stageLabel: current.label,
      command: current.primaryCommand,
      title: current.status === "active"
        ? "Continue planning"
        : current.id === "plan"
          ? "Investigate, plan, or start direct build"
          : "Start with a plan or direct build",
      hint: current.detail,
      instruction:
        current.status === "active"
          ? "Finish drafting implementation_plan.md before editing code."
          : "Investigate read-only with /investigate, draft a plan with /plan, or jump straight into /astack-mode.",
      prompt: current.primaryCommand,
      inProgress: current.status === "active",
    };
  }
  if (ship.status === "done" || stepViews.every((s) => s.status === "done" || s.status === "skipped")) {
    return null;
  }
  return {
    stageId: "plan",
    stageLabel: "Start",
    command: "/plan",
    title: "Start a task",
    hint: "Start a task with /plan or /astack-mode.",
    instruction: "Start read-only with /plan, or jump straight into /astack-mode.",
    prompt: "/plan",
  };
}

function computeLive(sig) {
  const agents = { plan: 0, build: 0, review: 0, ship: 0 };
  for (const sa of sig.subagents) {
    if (sa.status === "running" && sa.stageId in agents) agents[sa.stageId] += 1;
  }
  const working = sig.swarm.active
    ? sig.swarm.members.filter((m) => m.status === "working").length
    : 0;
  if (working) agents.build += working;
  const live = new Set(Object.keys(agents).filter((id) => agents[id] > 0));
  if (sig.workflow.active) live.add(sig.workflow.stageId ?? "build");
  return { liveStageIds: [...live], liveAgentsByStage: agents };
}

function resolveSuggestedStageId(nextAction, stepViews, liveSet) {
  if (!nextAction || nextAction.stageId === "setup") return null;
  if (!liveSet.has(nextAction.stageId)) return nextAction.stageId;
  const nextNonLive = stepViews.find((s) => s.status === "next" && !liveSet.has(s.id));
  if (nextNonLive) return nextNonLive.id;
  let lastProgIdx = -1;
  stepViews.forEach((s, i) => {
    if (s.status === "done" || s.status === "skipped" || liveSet.has(s.id)) lastProgIdx = i;
  });
  const afterProg = stepViews.find((s, i) => i > lastProgIdx && s.status === "pending");
  return afterProg ? afterProg.id : null;
}

function resolveMainTurnStageId(rawSteps, liveSet) {
  const activeOrStale = rawSteps.find((s) => s.status === "active" || s.status === "stale");
  if (activeOrStale) return activeOrStale.id;
  if (liveSet.size > 0) return null;
  const nextStage = rawSteps.find((s) => s.status === "next");
  return nextStage ? nextStage.id : null;
}

function computeRailState(stage, liveSet, suggestedStageId, { buildQueuedByPlan = false, shipQueuedByEarlier = false } = {}) {
  if (stage.status === "error") return "error";
  if (liveSet.has(stage.id)) return "running";
  switch (stage.status) {
    case "done": return "done";
    case "skipped": return "skipped";
    case "waiting_gate": return "yourturn";
    case "stale": return "stale";
    case "active": return "queued";
  }
  if (stage.id === "build" && buildQueuedByPlan) return "queued";
  if (stage.id === "ship" && shipQueuedByEarlier) return "queued";
  return stage.id === suggestedStageId ? "suggested" : "pending";
}

function buildStageStats(stage, {
  sig,
  activeSwarmMembers,
  workingSwarmCount,
  bgItems,
  unbackedSchedules,
  activeAutomations,
  openPrsCount,
  mergedPrsCount,
  closedPrsCount,
}) {
  const stageSubagents = sig.subagents.filter((a) => (a.stageId || "build") === stage.id);
  const swarmTotal = stage.id === "build" ? activeSwarmMembers.length : 0;
  const swarmRunning = stage.id === "build" ? workingSwarmCount : 0;
  const agents = {
    total: stageSubagents.length + swarmTotal,
    running: stageSubagents.filter((a) => a.status === "running").length + swarmRunning,
  };
  const prs = stage.id === "ship"
    ? { open: openPrsCount, merged: mergedPrsCount, closed: closedPrsCount }
    : { open: 0, merged: 0, closed: 0 };
  const fileArts = (stage.artifacts || []).filter((a) => a.kind !== "pr");
  const artifacts = {
    total: fileArts.length,
    updating: fileArts.filter((a) => a.status === "updating").length,
  };
  const stageBg = bgItems.filter((j) => (j.stageId || "build") === stage.id);
  const stageScheds = unbackedSchedules.filter((s) => (s.stageId || "build") === stage.id);
  const stageAutos = activeAutomations.filter((a) => (a.stageId || "build") === stage.id);
  const tasks = {
    total: stageBg.length + stageScheds.length + stageAutos.length,
    running: stageBg.filter((j) => j.status === "running").length + stageScheds.length + stageAutos.length,
  };
  return { agents, prs, artifacts, tasks };
}

function buildStageArtifacts(stage, { diagnosisArtifact, planArtifact, walkthroughArtifact, reviewArtifact, brainConvDir, cycleStart = null, pr, prs, shipped }) {
  if (stage.id === "plan") {
    const out = [];
    if (diagnosisArtifact) {
      out.push({
        id: "diagnosis",
        key: "diagnosis",
        name: diagnosisArtifact.name,
        label: "Diagnosis",
        uri: diagnosisArtifact.uri,
        status: stage.waitingArtifact === "diagnosis" ? "updating" : "done",
        badge: stage.waitingArtifact === "diagnosis" ? "review" : "done",
        kind: "file",
      });
    }
    if (planArtifact) {
      const badge = stage.status === "done" ? "approved" : stage.status === "waiting_gate" ? "review" : "";
      out.push({ id: "plan", key: "plan", name: planArtifact.name, label: "Implementation Plan", uri: planArtifact.uri, status: stage.status === "done" ? "done" : "updating", badge, kind: "file" });
    }
    return out;
  }
  if (stage.id === "build") {
    const out = [];
    if (walkthroughArtifact) {
      out.push({
        id: "walk",
        key: "walk",
        name: walkthroughArtifact.name,
        label: "Walkthrough",
        uri: walkthroughArtifact.uri,
        status: stage.status === "done" ? "done" : "updating",
        badge: stage.status === "done" ? "ready" : "updating",
        kind: "file",
      });
    }
    return [...out, ...collectExtraBrainArtifacts(brainConvDir, { cycleStart })];
  }
  if (stage.id === "review") {
    if (!reviewArtifact) return [];
    const status = stage.status === "stale" ? "stale" : stage.status === "done" ? "done" : "updating";
    const badge = stage.status === "stale" ? "stale" : stage.status === "waiting_gate" ? "review" : "";
    return [{ id: "review", key: "review", name: reviewArtifact.name, label: "PR review dossier", uri: reviewArtifact.uri, status, badge, kind: "file" }];
  }
  if (stage.id === "ship") {
    const prList = Array.isArray(prs) && prs.length > 0 ? prs : pr?.number ? [pr] : [];
    return prList.slice(0, 5).map((item) => {
      const state = item.state || (shipped ? "open" : "open");
      const status = state === "merged" ? "merged" : state === "closed" ? "stale" : "open";
      const badge = state === "merged" ? "merged" : state === "closed" ? "closed" : shipped ? "open" : "tracked";
      return {
        id: `pr-${item.number}`,
        key: `pr-${item.number}`,
        name: `PR #${item.number}`,
        label: `PR #${item.number}`,
        title: item.title || null,
        uri: item.url || null,
        status,
        badge,
        kind: "pr",
      };
    });
  }
  return [];
}

function buildStageCollapsedSummary(stage, pr, prs, shipped, { railState = null, liveAgents = 0 } = {}) {
  const withLiveAgents = (base) => {
    if (railState !== "running" || liveAgents <= 0) return base;
    const noun = liveAgents === 1 ? "subagent" : "subagents";
    return `${base.replace(/\.$/, "")} · ${liveAgents} ${noun}`;
  };
  if (stage.id === "plan") {
    if (railState === "running") {
      return withLiveAgents(
        stage.status === "done"
          ? stage.readOnlyComplete
            ? "Investigation complete."
            : "Plan completed."
          : stage.readOnlyActive
            ? "Investigating read-only."
            : "Drafting implementation plan.",
      );
    }
    if (stage.status === "done") {
      return stage.readOnlyComplete ? "Investigation complete (read-only)." : "Plan completed.";
    }
    if (stage.status === "waiting_gate") {
      if (stage.waitingArtifact === "diagnosis") return "diagnosis.md ready for review.";
      return stage.combinedGate ? "Diagnosis and plan ready for review." : "implementation_plan.md ready for review.";
    }
    if (stage.status === "skipped") {
      return stage.skippedReason === "earlier" ? "Not needed — started at PR review." : "Skipped for direct edit flow.";
    }
    if (stage.status === "active") {
      return withLiveAgents(stage.readOnlyActive ? "Investigating read-only." : "Drafting implementation plan.");
    }
    return withLiveAgents(stage.summary);
  }
  if (stage.id === "build") {
    if (railState === "running") return withLiveAgents("Running build, cleanup, and verification.");
    if (stage.status === "done") return "Cleaned and verified on HEAD.";
    if (stage.status === "skipped") return "Completed earlier or not needed for this flow.";
    if (stage.status === "active") {
      const { editsDone, cleanStatus, cleanOptional, verifyStatus } = summarizeBuildProgress(stage.subChecks);
      if (editsDone && verifyStatus === "done" && cleanStatus === "pending") {
        return "Edits & verify done · Still needed: clean diff (/deslop).";
      }
      if (editsDone && verifyStatus === "pending" && (cleanStatus === "done" || (cleanStatus === "pending" && cleanOptional))) {
        return cleanOptional
          ? "Edits done · Still needed: verify on HEAD."
          : "Edits & clean done · Still needed: verify on HEAD.";
      }
      if (editsDone && cleanStatus === "pending" && verifyStatus === "pending") {
        return "Edits done · Still needed: clean diff & verify.";
      }
      return "In progress · implement, clean, and verify.";
    }
    return stage.summary;
  }
  if (stage.id === "review") {
    if (railState === "running") {
      return liveAgents > 0 ? withLiveAgents("pr-verifier checking HEAD.") : "Compiling PR dossier and verifying HEAD.";
    }
    if (stage.status === "stale") return "Your latest edits came after the last Pre-PR check.";
    if (stage.status === "waiting_gate") return "Ready for your visual review.";
    if (stage.status === "error") return stage.detail;
    if (stage.status === "done") return "Pre-PR check passed.";
    if (stage.status === "skipped") return "Skipped — moved directly to Ship.";
    return stage.summary;
  }
  if (stage.id === "ship") {
    if (railState === "running") return withLiveAgents("Preparing PR and shipping checks.");
    if (Array.isArray(prs) && prs.length > 1 && shipped) {
      const openN = prs.filter((p) => p.state === "open").length;
      const mergedN = prs.filter((p) => p.state === "merged").length;
      const parts = [];
      if (openN > 0) parts.push(`${openN} open`);
      if (mergedN > 0) parts.push(`${mergedN} merged`);
      return parts.length > 0 ? `${prs.length} PRs (${parts.join(", ")}).` : `${prs.length} PRs tracked.`;
    }
    if (pr?.number && shipped) {
      return pr.state === "merged" ? `PR #${pr.number} merged.` : `PR #${pr.number} opened.`;
    }
    if (shipped) return "PR opened or pushed.";
    return stage.summary;
  }
  return stage.summary;
}

function buildSuggestedReview(reviewStage, changedFilesCount, { shipped = false } = {}) {
  if (reviewStage.status === "done" || reviewStage.status === "skipped") {
    return null;
  }
  if (shipped && reviewStage.status !== "stale" && reviewStage.status !== "active") {
    return null;
  }
  if (reviewStage.status !== "stale" && reviewStage.status !== "next" && changedFilesCount < 2) {
    return null;
  }
  const countPart = changedFilesCount > 0 ? `${changedFilesCount} ` : "";
  return {
    fileCount: changedFilesCount,
    summary: `review the ${countPart}changed files in parallel with`,
    command: "/run-workflow",
    prompt: `/run-workflow Review the ${countPart}changed files on this branch in parallel, one reviewer per file, then run pr-verifier once on HEAD and log a one-line verdict per file.`,
  };
}

const DEFECT_RISK_SIGNALS = new Set([
  "test_regression",
  "deletes_assertions",
  "bundled_sidecar_permissions",
  "scope_drift",
]);

const FILE_LIST_SIGNAL_PREFIXES = {
  scope_drift: /^outside intent scope:\s*/i,
  bundled_sidecar_permissions: /^permission keys added in\s+/i,
};

function parseSignalEvidenceFiles(id, evidence) {
  const raw = String(evidence ?? "").trim();
  if (!raw) return [];
  if (id === "deletes_assertions") {
    const idx = raw.lastIndexOf(" in ");
    if (idx < 0) return [];
    return raw
      .slice(idx + 4)
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && s !== "tests");
  }
  const directIds = new Set([
    "scope_drift",
    "bundled_sidecar_permissions",
    "touches_governance",
    "public_surface_changed",
    "dependency_changed",
    "new_path",
  ]);
  if (!directIds.has(id)) return [];
  const prefix = FILE_LIST_SIGNAL_PREFIXES[id];
  const body = prefix ? raw.replace(prefix, "") : raw;
  return body
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatShortFileGroup(files) {
  if (!Array.isArray(files) || files.length === 0) return "the flagged files";
  if (files.length === 1) {
    const parts = files[0].split("/").filter(Boolean);
    return parts[parts.length - 1] || files[0];
  }
  const dirLists = files.map((f) => {
    const parts = f.split("/").filter(Boolean);
    return parts.slice(0, Math.max(0, parts.length - 1));
  });
  let common = dirLists[0] || [];
  for (let i = 1; i < dirLists.length; i++) {
    const cur = dirLists[i];
    let len = 0;
    while (len < common.length && len < cur.length && common[len] === cur[len]) len++;
    common = common.slice(0, len);
  }
  const dirName = common[common.length - 1];
  if (dirName && dirName !== ".") {
    return `the ${files.length} ${dirName} files`;
  }
  return `these ${files.length} files`;
}

function describeRiskSignal(signal, { reviewStatus = null, hasDefect = false } = {}) {
  const id = String(signal?.id ?? "unknown");
  const weightPct = Math.round((signal?.weight ?? 0) * 100);
  const evidence = String(signal?.evidence ?? "").trim();
  const isDefect = DEFECT_RISK_SIGNALS.has(id);
  const isHard = id === "touches_governance" || isDefect;
  const files = parseSignalEvidenceFiles(id, evidence);
  const shortGroup = formatShortFileGroup(files);
  const fileListOrDefault = files.length > 0 ? files.join(", ") : "the flagged files";
  const detailSuffix = evidence ? ` (${evidence})` : "";

  let spec;
  switch (id) {
    case "test_regression":
      spec = {
        kind: "blocker",
        priority: 100,
        title: "Previously passing test now fails",
        command: "/investigate",
        summary: "Fix the failing test on HEAD, then re-run /pre-pr.",
        prompt: `/investigate fix the regressed test${detailSuffix} on HEAD and re-run /pre-pr`,
      };
      break;
    case "bundled_sidecar_permissions":
      spec = {
        kind: "blocker",
        priority: 95,
        title: "Sidecar manifest adds restricted permissions",
        command: "/astack-mode",
        summary: "Keep sidecar.json observe-only with zero permission keys, then re-run /pre-pr.",
        prompt: `/astack-mode remove permission-gated keys from ${fileListOrDefault} so sidecar.json stays observe-only, then re-run /pre-pr`,
      };
      break;
    case "deletes_assertions":
      spec = {
        kind: "blocker",
        priority: 90,
        title: "Test assertions were removed",
        command: "/tdd",
        summary: "Restore the weakened test assertions on HEAD, then re-run /pre-pr.",
        prompt: `/tdd restore the removed test assertions${detailSuffix} on HEAD and re-run /pre-pr`,
      };
      break;
    case "scope_drift":
      spec = {
        kind: "blocker",
        priority: 85,
        title:
          files.length > 0
            ? `${files.length} file${files.length === 1 ? "" : "s"} edited outside declared scope`
            : "Edits outside declared scope",
        command: "/astack-mode",
        summary: `Amend the Intent Card to cover ${shortGroup}, or revert them, then re-run /pre-pr.`,
        prompt: `/astack-mode amend the Intent Card to cover ${fileListOrDefault}, or revert the out-of-scope edits, then re-run /pre-pr`,
      };
      break;
    case "cross_zone_import":
      spec = {
        kind: "blocker",
        priority: 80,
        title: "Cross-boundary import detected",
        command: "/audit-architecture",
        summary: "Route the import through the public facade, then re-run /pre-pr.",
        prompt: `/audit-architecture fix the cross-zone import${detailSuffix} to use the public facade, then re-run /pre-pr`,
      };
      break;
    case "touches_governance": {
      const dossierReady = !hasDefect && (reviewStatus === "waiting_gate" || reviewStatus === "done");
      spec = {
        kind: "gate",
        priority: 70,
        title:
          files.length > 0
            ? `Governance files changed (${files.length} file${files.length === 1 ? "" : "s"})`
            : "Governance files changed",
        command: dossierReady ? "/astack-mode open the pr" : "/pre-pr",
        summary: dossierReady
          ? "PR dossier is ready. Inspect the governance changes, then open or merge the PR."
          : "Compile the PR dossier and highlight the governance changes for human review.",
        prompt: dossierReady
          ? "/astack-mode open the pr"
          : `/pre-pr compile the PR dossier and highlight the governance changes (${fileListOrDefault}) for human review`,
      };
      break;
    }
    case "untested_change":
      spec = {
        kind: "note",
        priority: 60,
        title: "Code changed without fresh test proof",
        command: "/tdd",
        summary: "Run targeted tests on HEAD to cover the changed code, then re-run /pre-pr.",
        prompt: "/tdd add or run targeted tests for the changed code on HEAD, then re-run /pre-pr",
      };
      break;
    case "public_surface_changed":
      spec = {
        kind: "note",
        priority: 55,
        title:
          files.length > 0
            ? `Public surface changed (${files.length} file${files.length === 1 ? "" : "s"})`
            : "Public surface changed",
        command: "/blast-radius",
        summary: `Verify callers of ${shortGroup} stay safe before merging.`,
        prompt: `/blast-radius verify callers of ${fileListOrDefault} before merging`,
      };
      break;
    case "dependency_changed":
      spec = {
        kind: "note",
        priority: 50,
        title:
          files.length > 0
            ? `Dependencies changed (${files.length} file${files.length === 1 ? "" : "s"})`
            : "Dependencies changed",
        command: "/security-audit",
        summary: `Audit dependency changes in ${shortGroup} and verify HEAD.`,
        prompt: `/security-audit audit the dependency changes in ${fileListOrDefault} and verify tests on HEAD`,
      };
      break;
    case "large_diff": {
      const m = evidence.match(/(\d+)\s+changed lines exceeds threshold\s+(\d+)/i);
      spec = {
        kind: "note",
        priority: 45,
        title: m ? `Large diff (${m[1]} lines, limit ${m[2]})` : "Large diff",
        command: "/deslop",
        summary: "Trim or split this large diff, then re-run /pre-pr.",
        prompt: `/deslop trim or split this large diff${detailSuffix}, then re-run /pre-pr`,
      };
      break;
    }
    case "wide_declared_scope":
      spec = {
        kind: "note",
        priority: 40,
        title: "Declared scope is broad",
        command: "/astack-mode",
        summary: "Narrow the Intent Card globs to the files actually touched.",
        prompt: "/astack-mode narrow the Intent Card globs to the files actually touched, then re-run /pre-pr",
      };
      break;
    case "new_path":
      spec = {
        kind: "note",
        priority: 30,
        title:
          files.length > 0
            ? `${files.length} new path${files.length === 1 ? "" : "s"} added`
            : "New path added",
        command: "/pre-pr",
        summary: "Verify the newly added paths in /pre-pr.",
        prompt: `/pre-pr verify the new paths (${fileListOrDefault}) and compile the PR dossier`,
      };
      break;
    default: {
      const plain = id.replace(/_/g, " ");
      spec = {
        kind: "note",
        priority: 10,
        title: plain ? plain.charAt(0).toUpperCase() + plain.slice(1) : "Risk finding",
        command: "/pre-pr",
        summary: "Inspect this finding and re-run /pre-pr on HEAD.",
        prompt: `/pre-pr inspect ${id} and re-run verification on HEAD`,
      };
      break;
    }
  }

  return {
    id,
    weightPct,
    evidence,
    isDefect,
    isHard,
    ...spec,
    files,
  };
}

function countRiskSignalKinds(items) {
  let blockers = 0;
  let gates = 0;
  let notes = 0;
  for (const item of items) {
    if (item.kind === "blocker") blockers++;
    else if (item.kind === "gate") gates++;
    else notes++;
  }
  return { blockers, gates, notes };
}

function buildRiskPresentation(riskAssessment, { prItems = [], reviewStage = null } = {}) {
  if (!riskAssessment) return null;
  const scoreNum = Number(riskAssessment.score ?? 0);
  const scorePct = Math.round(scoreNum * 100);
  const reviewStatus = reviewStage?.status ?? null;
  const rawSignals = riskAssessment.signals || [];
  const hasDefect =
    rawSignals.some((s) => DEFECT_RISK_SIGNALS.has(s?.id)) || reviewStage?.status === "error";
  const whyItems = rawSignals.map((s) =>
    describeRiskSignal(s, { reviewStatus, hasDefect }),
  );
  const orderedItems = [...whyItems].sort(
    (a, b) => b.priority - a.priority || b.weightPct - a.weightPct,
  );
  const counts = countRiskSignalKinds(orderedItems);
  const rollbackCommand =
    riskAssessment.rollback?.kind &&
    riskAssessment.rollback.kind !== "none" &&
    riskAssessment.rollback?.plan
      ? String(riskAssessment.rollback.plan).trim()
      : null;
  const mergedPrs = prItems.filter((p) => p.state === "merged");
  const allMerged =
    prItems.length > 0 &&
    mergedPrs.length === prItems.length &&
    reviewStage?.status === "done";

  if (allMerged) {
    return {
      mode: "resolved_merged",
      tone: "done",
      scorePct,
      headerBadge: `Merged · Risk ${scorePct}%`,
      headline:
        mergedPrs.length === 1
          ? `Reviewed & merged (PR #${mergedPrs[0].number})`
          : `Reviewed & merged (${mergedPrs.length} PRs)`,
      nextHint: "No action needed. Checks and human review finished before merge.",
      whyItems,
      primaryFix: null,
      secondaryItems: [],
      counts,
      secondaryCounts: { blockers: 0, gates: 0, notes: 0 },
      rollbackCommand,
    };
  }
  if (
    hasDefect ||
    (riskAssessment.residual === "blocked" && !whyItems.some((s) => s.id === "touches_governance"))
  ) {
    const primaryFix = orderedItems[0] || {
      id: "verification_failed",
      weightPct: 0,
      evidence: "",
      isDefect: true,
      isHard: true,
      kind: "blocker",
      priority: 100,
      title: "Pre-PR verification failed on HEAD",
      files: [],
      command: "/investigate",
      summary: "Diagnose the failed verification step on HEAD, fix it, then re-run /pre-pr.",
      prompt: "/investigate diagnose why Pre-PR verification failed on HEAD, fix the root cause, and re-run /pre-pr",
    };
    const secondaryItems = orderedItems.length > 0 ? orderedItems.slice(1) : [];
    return {
      mode: "defect_blocked",
      tone: "err",
      scorePct,
      headerBadge: null,
      headline: `Action needed · Risk ${scorePct}%`,
      nextHint: "Fix the flagged issue above and re-run verification on HEAD.",
      whyItems,
      primaryFix,
      secondaryItems,
      counts,
      secondaryCounts: countRiskSignalKinds(secondaryItems),
      rollbackCommand,
    };
  }
  if (
    riskAssessment.residual === "blocked" ||
    riskAssessment.residual === "high" ||
    riskAssessment.residual === "medium"
  ) {
    const nextHint =
      reviewStatus === "waiting_gate" || reviewStatus === "done"
        ? "PR dossier is ready. Inspect it, then open or merge the PR when satisfied."
        : reviewStatus === "stale"
          ? "New edits landed after the last dossier. Re-run /pre-pr before opening the PR."
          : "High-impact files changed. Run /pre-pr to compile the PR dossier and verify HEAD before opening a PR.";
    const primaryFix = orderedItems[0] || {
      id: "human_review",
      weightPct: 0,
      evidence: "",
      isDefect: false,
      isHard: false,
      kind: "gate",
      priority: 50,
      title:
        reviewStatus === "waiting_gate" || reviewStatus === "done"
          ? "PR dossier ready for review"
          : "High-impact files changed",
      files: [],
      command:
        reviewStatus === "waiting_gate" || reviewStatus === "done"
          ? "/astack-mode open the pr"
          : "/pre-pr",
      summary: nextHint,
      prompt:
        reviewStatus === "waiting_gate" || reviewStatus === "done"
          ? "/astack-mode open the pr"
          : "/pre-pr compile the PR dossier and verify HEAD before opening a PR",
    };
    const secondaryItems = orderedItems.length > 0 ? orderedItems.slice(1) : [];
    return {
      mode: "human_gate",
      tone: "warn",
      scorePct,
      headerBadge: Number(riskAssessment.tier ?? 0) >= 3 ? `Review gate · Risk ${scorePct}%` : null,
      headline: `Human review required · Risk ${scorePct}%`,
      nextHint,
      whyItems,
      primaryFix,
      secondaryItems,
      counts,
      secondaryCounts: countRiskSignalKinds(secondaryItems),
      rollbackCommand,
    };
  }
  return {
    mode: "low_ok",
    tone: "neutral",
    scorePct,
    headerBadge: null,
    headline: `Low risk · ${scorePct}%`,
    nextHint: null,
    whyItems,
    primaryFix: null,
    secondaryItems: orderedItems,
    counts,
    secondaryCounts: counts,
    rollbackCommand,
  };
}

function buildActivitySnapshot({
  sig,
  buildStage,
  reviewStage,
  artifactCount,
  liveInfo,
  suggestedStageId,
  prItems,
  sharedCounts,
  shipped,
}) {
  const {
    activeSubagentsCount,
    doneSubagentsCount,
    activeSwarmMembers,
    workingSwarmCount,
    activeSchedules,
    activeAutomations,
    bgItems,
    unbackedSchedules,
    runningBgCount,
    openPrsCount,
    mergedPrsCount,
    closedPrsCount,
  } = sharedCounts;
  const checksDone = buildStage.subChecks.filter((c) => c.status === "done").length;
  const checksTotal = buildStage.subChecks.length || 3;

  return {
    liveStageIds: liveInfo.liveStageIds,
    liveAgentsByStage: liveInfo.liveAgentsByStage,
    suggestedStageId,
    agentsWorkingCount: activeSubagentsCount + workingSwarmCount,
    agentsTotalCount: sig.subagents.length + activeSwarmMembers.length,
    scheduledCount: activeSchedules.length + activeAutomations.length,
    runningTasksCount: runningBgCount + unbackedSchedules.length + activeAutomations.length,
    tasksTotalCount: bgItems.length + unbackedSchedules.length + activeAutomations.length,
    artifactCount,
    goal: {
      ...sig.goal,
      checksDone,
      checksTotal,
      checkInNextAt: activeSchedules.find((s) => s.stageId === "build")?.nextAt ?? null,
    },
    boost: sig.boost,
    teamwork: sig.teamwork,
    swarm: {
      active: sig.swarm.active,
      title: sig.swarm.title,
      posts: sig.swarm.posts,
      workingCount: workingSwarmCount,
      totalCount: activeSwarmMembers.length,
      members: activeSwarmMembers,
      sparks: sig.swarm.sparks,
    },
    subagents: sig.subagents,
    runningSubagentsCount: activeSubagentsCount,
    totalSubagentsCount: sig.subagents.length,
    doneSubagentsCount,
    schedules: sig.schedules,
    automations: sig.automations,
    backgroundJobs: {
      count: bgItems.length,
      runningCount: runningBgCount,
      items: bgItems,
    },
    workflow: {
      active: sig.workflow.active,
      runsCount: sig.workflow.runsCount,
      stageId: sig.workflow.stageId ?? null,
      suggestedReview: buildSuggestedReview(reviewStage, sig.changedFiles.size, { shipped }),
    },
    sideQuestions: { count: sig.sideQuestionsCount },
    changedFilesCount: sig.changedFiles.size,
    pr: sig.pr,
    prs: {
      totalCount: prItems.length,
      openCount: openPrsCount,
      mergedCount: mergedPrsCount,
      closedCount: closedPrsCount,
      items: prItems,
    },
  };
}

function resolveArtifactMarker(existingMarker, brainConvDir, fileName) {
  if (existingMarker) return existingMarker;
  try {
    const mtime = fs.statSync(path.join(brainConvDir, fileName)).mtime.toISOString();
    return makeMarker(mtime, 0);
  } catch {
    return makeMarker(null, 0);
  }
}

function isArtifactInCurrentCycle(rawArtifact, transcriptMarker, priorSeen, brainConvDir, fileName, cycleStart) {
  if (!rawArtifact) return null;
  if (!cycleStart) return rawArtifact;
  if (transcriptMarker) return rawArtifact;
  if (priorSeen) return null;
  try {
    const mtimeIso = fs.statSync(path.join(brainConvDir, fileName)).mtime.toISOString();
    if (isTimestampBeforeCycle(mtimeIso, cycleStart)) return null;
  } catch {
    return null;
  }
  return rawArtifact;
}

/**
 * Projects workspace readiness, transcript signals, and trust ledger receipts into the 4-step AStack timeline.
 */
export function evaluateTimelineSnapshot({
  conversationId = "",
  brainDir = "",
  workspaceDir = "",
  prMetaByNumber = null,
  dataDir = null,
  nowMs = Date.now(),
} = {}) {
  const hasConv = Boolean(conversationId && brainDir);
  const brainConvDir = hasConv ? path.join(brainDir, conversationId) : "";
  const transcriptPath = hasConv
    ? path.join(brainConvDir, ".system_generated", "logs", "transcript.jsonl")
    : "";

  const setup = inspectSetupReadiness(workspaceDir);
  const { workspaceScope, policyResult } = resolveWorkspacePolicyCached(workspaceDir);
  const sig = mergeChildTranscriptSignals(
    analyzeTranscript(transcriptPath, brainConvDir, workspaceDir, brainDir),
    brainDir,
    workspaceDir,
    conversationId,
  );
  const { receipts: allReceipts, evidence: rawEvidence } = loadConversationTrust(
    brainConvDir,
    workspaceDir,
    conversationId,
    sig.childConvIds,
    setup.headSha,
    sig,
  );

  const cycleStart = sig.cycleStartMarker;
  const receipts = cycleStart
    ? allReceipts.filter((r) => !isTimestampBeforeCycle(r.ts, cycleStart))
    : allReceipts;

  let evidence = rawEvidence;
  if (evidence && cycleStart) {
    if (evidence.generatedAt && isTimestampBeforeCycle(evidence.generatedAt, cycleStart)) {
      evidence = null;
    } else if (sig.priorArtifacts?.review && !sig.reviewPrAt) {
      evidence = null;
    } else if (!evidence.generatedAt && !sig.reviewPrAt && receipts.length === 0 && !sig.latestWorkspaceWriteAt) {
      evidence = null;
    }
  }

  const diagnosisArtifact = isArtifactInCurrentCycle(
    buildArtifactRef(brainConvDir, "diagnosis.md"),
    sig.diagnosisWrittenAt,
    sig.priorArtifacts?.diagnosis,
    brainConvDir,
    "diagnosis.md",
    cycleStart,
  );
  const planArtifact = isArtifactInCurrentCycle(
    buildArtifactRef(brainConvDir, "implementation_plan.md"),
    sig.planWrittenAt,
    sig.priorArtifacts?.plan,
    brainConvDir,
    "implementation_plan.md",
    cycleStart,
  );
  const reviewArtifact = isArtifactInCurrentCycle(
    buildArtifactRef(brainConvDir, "pr-review.md"),
    sig.reviewPrAt,
    sig.priorArtifacts?.review,
    brainConvDir,
    "pr-review.md",
    cycleStart,
  );
  const walkthroughArtifact = isArtifactInCurrentCycle(
    buildArtifactRef(brainConvDir, "walkthrough.md"),
    sig.walkthroughWrittenAt,
    sig.priorArtifacts?.walkthrough,
    brainConvDir,
    "walkthrough.md",
    cycleStart,
  );

  const diagnosisWrittenMarker = diagnosisArtifact
    ? resolveArtifactMarker(sig.diagnosisWrittenAt, brainConvDir, "diagnosis.md")
    : sig.diagnosisWrittenAt;
  const planHasRootCause = planArtifactHasRootCause(brainConvDir, planArtifact);
  const planWrittenMarker = planArtifact
    ? resolveArtifactMarker(sig.planWrittenAt, brainConvDir, "implementation_plan.md")
    : sig.planWrittenAt;
  const walkthroughMarker = walkthroughArtifact
    ? resolveArtifactMarker(sig.walkthroughWrittenAt, brainConvDir, "walkthrough.md")
    : sig.walkthroughWrittenAt;

  let latestCodeWrite = sig.latestCodeWriteAt;
  let latestAnyWrite = sig.latestWorkspaceWriteAt;
  let earliestAnyWrite = sig.earliestWorkspaceWriteAt;
  let latestReceiptVerify = null;
  let latestReceiptClean = null;
  let hadReceiptWrite = false;
  let hasVerifyReceipt = false;
  let receiptPush = false;
  let receiptPushMarker = null;
  const allowedRepos = readWorkspaceGitHubReposFast(workspaceDir);

  const effectiveReceipts = receipts.filter((r) => !isFailedTranscriptVerifyReceipt(r, sig.failedVerifyCmds));

  for (const r of effectiveReceipts) {
    const m = makeMarker(r.ts, Number.MAX_SAFE_INTEGER);
    if (r.kind === "file_write") {
      const workspacePaths = Array.isArray(r.paths)
        ? r.paths.filter((p) => isWorkspaceFileTarget(p, workspaceDir, brainConvDir, brainDir))
        : [];
      if (Array.isArray(r.paths) && r.paths.length > 0 && workspacePaths.length === 0) continue;
      hadReceiptWrite = true;
      latestAnyWrite = latestMarker(latestAnyWrite, m);
      earliestAnyWrite = earliestMarker(earliestAnyWrite, m);
      for (const wp of workspacePaths) sig.changedFiles.add(normalizePosix(wp));
      const allDocs = workspacePaths.length > 0 && workspacePaths.every((p) => DOC_EXT_RE.test(p));
      if (!allDocs) latestCodeWrite = latestMarker(latestCodeWrite, m);
    } else if (isVerifyReceipt(r)) {
      hasVerifyReceipt = true;
      if (r.ok) latestReceiptVerify = latestMarker(latestReceiptVerify, m);
    } else if (r.kind === "command" && r.ok) {
      const prRefs = extractPrReferences(r.summary, {
        urlsOnly: !isPrCapableCommand(r.summary),
        allowedRepos,
      });
      for (const prRef of prRefs) {
        upsertPrEntry(sig.prs, prRef, { ts: r.ts });
      }
      if (/\b(?:gh\s+pr\s+create|git\s+push)\b/i.test(r.summary)) {
        receiptPush = true;
        receiptPushMarker = latestMarker(receiptPushMarker, m);
      }
    }
    if (r.kind === "command" && r.ok && /\barch-audit\.mjs\b/i.test(String(r.summary ?? ""))) {
      latestReceiptClean = latestMarker(latestReceiptClean, m);
    }
  }

  const hasEdits = Boolean(hadReceiptWrite || latestAnyWrite);
  const hasCodeEdits = Boolean(latestCodeWrite);
  const receiptFreshness = effectiveReceipts.length > 0
    ? computeFreshness({
        receipts: effectiveReceipts,
        headSha: setup.headSha,
        priorEvidence: evidence,
        requirePostEditVerify: hasEdits,
      })
    : evidence?.freshness ?? "missing_receipts";

  const effectiveCleanAt = latestMarker(sig.cleanAt, latestReceiptClean);
  const cleanDone = Boolean(effectiveCleanAt);
  const cleanFresh = cleanDone && (!latestCodeWrite || !isMarkerAfter(latestCodeWrite, effectiveCleanAt));
  const latestVerify = latestMarker(latestReceiptVerify, sig.verifyRunAt);
  const hasPostEditVerify = Boolean(latestVerify && (!earliestAnyWrite || isMarkerAfter(latestVerify, earliestAnyWrite)));
  const verifyDone = Boolean(latestVerify || (evidence && (evidence.freshness === "fresh" || evidence.freshness === "fresh_rebase_patch_id")));
  const verifyFreshFromReceipts = receiptFreshness === "fresh" || receiptFreshness === "fresh_rebase_patch_id";
  const verifyFreshFromTranscript = Boolean(sig.verifyRunAt && (!latestCodeWrite || !isMarkerAfter(latestCodeWrite, sig.verifyRunAt)));
  const verifyFresh = hasVerifyReceipt
    ? verifyFreshFromReceipts && (!latestCodeWrite || !isMarkerAfter(latestCodeWrite, latestVerify))
    : Boolean(verifyFreshFromTranscript || (evidence && verifyFreshFromReceipts));

  const staleFromReceipts = hasEdits && hasPostEditVerify && (receiptFreshness === "dirty_after_verify" || receiptFreshness === "stale_sha");
  const reviewStarted = Boolean(sig.reviewPrAt || reviewArtifact || evidence?.verifier?.verdict);
  const reviewRound = evidence?.reviewRound ?? 0;
  const maxReviewRounds = evidence?.maxReviewRounds ?? policyResult.policy.maxReviewRounds ?? 3;
  const reviewFresh = !staleFromReceipts && (!evidence?.freshness || evidence.freshness === "fresh" || evidence.freshness === "fresh_rebase_patch_id");
  const reviewPassFresh = Boolean(
    reviewFresh && (evidence?.verifier?.verdict === "PASS" || evidence?.verifier?.verdict === "PASS_WITH_NOTES"),
  );
  const effectiveCleanFresh = cleanDone && (cleanFresh || Boolean(verifyFresh && reviewPassFresh && !staleFromReceipts));
  const shipped = Boolean(sig.pushOrPrAt || receiptPush);
  const latestPushMarker = latestMarker(sig.pushOrPrAt, receiptPushMarker);
  const latestDownstreamMarker = latestMarker(latestMarker(walkthroughMarker, sig.reviewPrAt), latestPushMarker);
  const downstreamProgressed = Boolean(walkthroughArtifact || reviewStarted || shipped);
  const planClearedByDownstream = Boolean(
    downstreamProgressed &&
      (!sig.planWrittenAt || !latestDownstreamMarker || !isMarkerAfter(sig.planWrittenAt, latestDownstreamMarker)),
  );
  const prVerifierRunning = sig.subagents.some(
    (sa) =>
      (sa.type === "pr-verifier" || sa.type === "design-critic" || sa.type === "security-auditor") &&
      sa.status === "running",
  );
  const reviewAfterShip = Boolean(sig.reviewPrAt && latestPushMarker && isMarkerAfter(sig.reviewPrAt, latestPushMarker));

  const setupState = buildSetupReadiness(setup, sig);
  if (setup.verifySkills.some((s) => !s.endsWith("-formal"))) sig.detected.add("/create-verification-skill");
  if (setup.verifySkills.some((s) => s.endsWith("-formal"))) sig.detected.add("/create-formal-verification-skill");
  if (evidence) sig.detected.add("pr-dossier.mjs");
  if (evidence?.verifier?.verdict) sig.detected.add("pr-verifier");
  if (evidence?.proveTest?.attached) sig.detected.add("prove-test.mjs");
  if (evidence?.critic?.attached) sig.detected.add("design-critic");
  if (evidence?.security?.attached) sig.detected.add("security-auditor");
  Object.assign(
    setupState,
    buildStageSubCommands("setup", sig.detected, new Set((setupState.commands || []).map((c) => c.command))),
  );

  const liveInfo = computeLive(sig);
  const liveSet = new Set(liveInfo.liveStageIds);
  const planStage = buildPlanStage({
    hasConv,
    setupState,
    sig,
    diagnosisArtifact,
    diagnosisWrittenMarker,
    planArtifact,
    planWrittenMarker,
    planHasRootCause,
    latestAnyWrite,
    planClearedByDownstream,
    downstreamProgressed,
    planLive: liveSet.has("plan"),
  });
  const buildStage = buildBuildStage({
    planStage,
    sig,
    planWrittenMarker,
    hasEdits,
    hasCodeEdits,
    cleanDone,
    cleanFresh: effectiveCleanFresh,
    verifyDone,
    verifyFresh,
    reviewStarted,
    reviewFresh,
    walkthroughArtifact,
    shipped,
  });
  const buildInProgress = buildStage.status === "active" || buildStage.status === "stale";
  const reviewSummary = readTimelineReviewSummary({
    brainConvDir,
    workspaceDir,
    evidence,
    headSha: setup.headSha,
  });
  if (buildInProgress && reviewSummary && reviewSummary.blockingCount > 0) {
    buildStage.remediationBanner = {
      blockingCount: reviewSummary.blockingCount,
      label: `Fixing ${reviewSummary.blockingCount} Stage-5 ${reviewSummary.blockingCount === 1 ? "blocker" : "blockers"}`,
    };
  }
  const reviewStage = buildReviewStage({
    buildStatus: buildStage.status,
    reviewStarted,
    staleFromReceipts,
    reviewFresh,
    reviewArtifact,
    evidence,
    maxReviewRounds,
    shipped,
    shipActive: Boolean(liveSet.has("ship") || (sig.openPrAt && !buildInProgress)),
    prVerifierRunning,
    reviewAfterShip,
  });
  if (reviewSummary) {
    reviewStage.reviewSummary = reviewSummary;
  }
  const hasPriorPrs = sig.priorCycles.some((c) => c.prs.length > 0);
  const mergedPrNumbers = sig.prs.size > 0 || hasPriorPrs ? readMergedPrNumbersFast(workspaceDir) : new Set();
  const STATE_RANK = { open: 0, merged: 1, closed: 2 };
  const enrichPrList = (list) => {
    const enriched = list.map((item) => {
      const live = resolveMatchingLivePrMeta(item, prMetaByNumber);
      const liveState = typeof live?.state === "string" ? live.state.toLowerCase() : null;
      const state =
        liveState === "merged" || liveState === "open" || liveState === "closed"
          ? liveState
          : mergedPrNumbers.has(item.number)
            ? "merged"
            : item.state || "open";
      return {
        ...item,
        url: live?.url || item.url || null,
        title: live?.title ? summarizeText(live.title, 80) : item.title || null,
        state,
      };
    });
    enriched.sort((a, b) => (STATE_RANK[a.state] ?? 3) - (STATE_RANK[b.state] ?? 3) || b.number - a.number);
    return enriched;
  };
  const prItems = enrichPrList([...sig.prs.values()]);
  const priorCyclesEnriched = sig.priorCycles.map((c) => ({
    ...c,
    prs: enrichPrList(c.prs || []),
  }));
  sig.pr = prItems.length > 0 ? [...prItems].sort((a, b) => b.number - a.number)[0] : null;

  const closedOrMergedPrs = new Set(
    prItems.filter((p) => p.state === "merged" || p.state === "closed").map((p) => p.number),
  );
  const hasOpenPr = prItems.some((p) => p.state === "open");
  if (closedOrMergedPrs.size > 0) {
    const isWatchPrEnded = (text, prNums = []) => {
      if (!/\bwatch-pr\b/i.test(String(text ?? ""))) return false;
      if (Array.isArray(prNums) && prNums.length > 0) {
        return prNums.every((n) => closedOrMergedPrs.has(n));
      }
      return !hasOpenPr;
    };
    for (const sch of sig.schedules) {
      if (sch.active && !sch.cronExpression && isWatchPrEnded(`${sch.label} ${sch.prompt ?? ""}`, sch.prNumbers)) {
        sch.active = false;
      }
    }
    for (const job of sig.backgroundJobs) {
      if (
        job.status === "running" &&
        !job.isDaemon &&
        !job.isCron &&
        isWatchPrEnded(`${job.title} ${job.command}`, job.prNumbers)
      ) {
        job.status = "done";
        job.completedAt = job.completedAt || job.startedAt;
      }
    }
  }

  const reviewInProgress =
    reviewStage.status === "active" ||
    reviewStage.status === "stale" ||
    reviewStage.status === "waiting_gate";
  const shipStage = buildShipStage({
    reviewStatus: reviewStage.status,
    shipped,
    shipLive: liveSet.has("ship"),
    openPrRequested: Boolean(sig.openPrAt && !buildInProgress && !reviewInProgress),
    sig,
  });
  const rawSteps = [planStage, buildStage, reviewStage, shipStage];

  for (const job of sig.backgroundJobs) {
    if (job.kind !== "command" || job.status !== "running" || job.isDaemon || job.isCron || !job.stageId) continue;
    const targetStage = rawSteps.find((s) => s.id === job.stageId);
    if (
      targetStage &&
      targetStage.status !== "done" &&
      targetStage.status !== "skipped" &&
      targetStage.status !== "error" &&
      targetStage.status !== "waiting_gate"
    ) {
      liveSet.add(job.stageId);
    }
  }

  const mainTurnFresh =
    sig.mainTurn.active &&
    !sig.mainTurn.waitingOnUser &&
    sig.mainTurn.lastActivityMs > 0 &&
    nowMs - sig.mainTurn.lastActivityMs <= MAIN_TURN_STALE_MS;
  if (mainTurnFresh) {
    const mainStageId = resolveMainTurnStageId(rawSteps, liveSet);
    if (mainStageId) liveSet.add(mainStageId);
  }

  const effectiveLiveInfo = {
    liveStageIds: [...liveSet],
    liveAgentsByStage: liveInfo.liveAgentsByStage,
  };

  const riskTier = evidence?.riskTier ?? null;
  const riskAssessment = evidence?.riskAssessment ?? null;
  const riskPresentation = buildRiskPresentation(riskAssessment, { prItems, reviewStage });

  const nextAction = selectNextAction(rawSteps, setupState, {
    changedFilesCount: sig.changedFiles.size,
    riskPresentation,
    reviewRound,
    maxReviewRounds,
  });
  const suggestedStageId = resolveSuggestedStageId(nextAction, rawSteps, liveSet);
  const buildQueuedByPlan =
    Boolean(sig.astackModeAt) &&
    !planStage.readOnlyActive &&
    !planStage.readOnlyComplete &&
    (planStage.status === "active" || planStage.status === "waiting_gate") &&
    buildStage.status === "pending";
  const shipQueuedByEarlier =
    Boolean(sig.openPrAt) &&
    !shipped &&
    !liveSet.has("ship") &&
    shipStage.status === "pending" &&
    (buildInProgress || reviewInProgress);

  const activeSubagentsCount = sig.subagents.filter((a) => a.status === "running").length;
  const doneSubagentsCount = sig.subagents.filter((a) => a.status === "done").length;
  const activeSwarmMembers = sig.swarm.members.filter((m) => m.status !== "killed");
  const workingSwarmCount = sig.swarm.active
    ? activeSwarmMembers.filter((m) => m.status === "working").length
    : 0;
  const activeSchedules = sig.schedules.filter((s) => s.active);
  const activeAutomations = sig.automations.filter((a) => a.active);
  const bgItems = [...sig.backgroundJobs];
  const bgTaskIds = new Set(bgItems.map((j) => j.taskId).filter(Boolean));
  const unbackedSchedules = activeSchedules.filter((s) => !s.taskId || !bgTaskIds.has(s.taskId));
  const runningBgCount = bgItems.filter((j) => j.status === "running").length;
  const openPrsCount = prItems.filter((p) => p.state === "open").length;
  const mergedPrsCount = prItems.filter((p) => p.state === "merged").length;
  const closedPrsCount = prItems.filter((p) => p.state === "closed").length;

  const sharedCounts = {
    activeSubagentsCount,
    doneSubagentsCount,
    activeSwarmMembers,
    workingSwarmCount,
    activeSchedules,
    activeAutomations,
    bgItems,
    unbackedSchedules,
    runningBgCount,
    openPrsCount,
    mergedPrsCount,
    closedPrsCount,
  };

  const stepViews = rawSteps.map((stage) => {
    const railState = computeRailState(stage, liveSet, suggestedStageId, { buildQueuedByPlan, shipQueuedByEarlier });
    const artifacts = buildStageArtifacts(stage, {
      diagnosisArtifact,
      planArtifact,
      walkthroughArtifact,
      reviewArtifact,
      brainConvDir,
      cycleStart,
      pr: sig.pr,
      prs: prItems,
      shipped,
    });
    const stageWithArts = { ...stage, artifacts };
    return {
      ...stage,
      railState,
      collapsedSummary: buildStageCollapsedSummary(stage, sig.pr, prItems, shipped, {
        railState,
        liveAgents: effectiveLiveInfo.liveAgentsByStage[stage.id] ?? 0,
      }),
      artifacts,
      stats: buildStageStats(stageWithArts, { sig, ...sharedCounts }),
      ...buildStageSubCommands(stage.id, sig.detected),
    };
  });

  const artifactCount = stepViews.reduce((acc, s) => acc + s.artifacts.filter((a) => a.kind !== "pr").length, 0);
  const activity = buildActivitySnapshot({
    sig,
    buildStage,
    reviewStage,
    artifactCount,
    liveInfo: effectiveLiveInfo,
    suggestedStageId,
    prItems,
    sharedCounts,
    shipped,
  });

  let workflowMode = "standard";
  let workflowLabel = null;
  if (!hasConv) {
    workflowMode = "idle";
  } else if (
    shipped &&
    (buildStage.status === "active" ||
      reviewStage.status === "active" ||
      reviewStage.status === "stale" ||
      reviewStage.status === "error" ||
      (prItems.some((p) => p.state === "open") && (hasEdits || reviewStarted || Boolean(sig.babysitAt))))
  ) {
    workflowMode = "pr_iteration";
    workflowLabel = "PR iteration";
  } else if (
    !shipped &&
    reviewStarted &&
    planStage.status === "skipped" &&
    (buildStage.status === "skipped" || buildStage.status === "pending")
  ) {
    workflowMode = "pr_review";
    workflowLabel = "Pre-PR check";
  } else if (!shipped && !reviewStarted && !hasEdits && (planStage.readOnlyActive || planStage.readOnlyComplete)) {
    workflowMode = "investigation";
    workflowLabel = "Investigation";
  } else if (planStage.status === "skipped") {
    workflowMode = "direct_build";
    workflowLabel = "Direct flow";
  }

  let liveState = "ok";
  let liveLabel = hasConv ? "Live" : "Idle";
  if (reviewStage.status === "error") {
    liveState = "error";
    liveLabel = "Escalated";
  } else if (planStage.status === "waiting_gate" || reviewStage.status === "waiting_gate" || reviewStage.status === "stale") {
    liveState = "warn";
    liveLabel = "Review";
  }

  const riskDescription = riskTier !== null ? (policyResult.policy.tiers?.[String(riskTier)]?.description ?? null) : null;
  const riskMatchedGlobs = riskTier !== null && Array.isArray(evidence?.matchedRiskRules)
    ? [...new Set(evidence.matchedRiskRules.filter((r) => r.tier === riskTier && typeof r.glob === "string").map((r) => r.glob))].slice(0, 4)
    : [];

  const activeCategory =
    riskAssessment?.category ??
    (sig.changedFiles.size > 0 ? classifyDominantCategory([...sig.changedFiles]) : "ui");
  const repoTrust =
    workspaceScope.kind === "enrolled_repo"
      ? evaluateRepoTrust({
          repoId: workspaceScope.repoId,
          conversationId: conversationId || null,
          policy: policyResult.policy,
          dataDir,
        })
      : null;
  const activeCatState = repoTrust?.categories?.[activeCategory] ?? null;
  let promoBanner = null;
  if (repoTrust && !repoTrust.frozen) {
    if (repoTrust.lastAutoPromo) {
      promoBanner = { kind: "auto", ...repoTrust.lastAutoPromo };
    } else {
      const readyCat =
        (activeCatState?.promoReady ? activeCatState : null) ??
        repoTrust.categoryList.find((c) => c.promoReady);
      if (readyCat) {
        promoBanner = {
          kind: "manual",
          catId: readyCat.id,
          toLvl: readyCat.eligibleNextLevel,
          count: readyCat.clean + readyCat.edited,
          score: readyCat.score,
          brier: readyCat.brier,
        };
      }
    }
  }
  const trustState = {
    scopeKind: workspaceScope.kind,
    repoId: workspaceScope.repoId,
    baseRef: workspaceScope.baseRef ?? null,
    enrolled: workspaceScope.kind === "enrolled_repo",
    enrollment: workspaceScope.kind === "git_unregistered" ? (workspaceScope.enrollment ?? null) : null,
    activeCategory,
    beastOn: repoTrust?.beastOn ?? false,
    promotionMode: repoTrust?.promotionMode ?? "manual",
    promotionLockedByPolicy: repoTrust?.promotionLockedByPolicy ?? false,
    chainValid: repoTrust?.chainValid ?? true,
    frozen: repoTrust?.frozen ?? false,
    totalOutcomes: repoTrust?.totalOutcomes ?? 0,
    activeCatState,
    categories: repoTrust?.categoryList ?? [],
    promoBanner,
    riskAssessment,
    riskPresentation,
  };

  const colleagueCommands = [...(sig.colleagueReview?.commands ?? [])];
  const colleagueReviewDetected = Boolean(
    hasConv &&
      colleagueCommands.length > 0 &&
      !hasEdits &&
      !shipped &&
      !sig.planCmdAt &&
      !sig.planWrittenAt &&
      !sig.reviewPrAt &&
      !sig.astackModeAt,
  );
  const colleagueActiveIntent = !colleagueReviewDetected
    ? null
    : sig.colleagueReview.stackReview || (sig.swarm.active && sig.colleagueReview.commands.has("/swarm"))
      ? "stack"
      : sig.colleagueReview.queueReview || sig.colleagueReview.targetPrs.size >= 2
        ? "queue"
        : "single";
  const colleagueTargetPrs = [...(sig.colleagueReview?.targetPrs?.values() ?? [])]
    .map((item) => {
      const live = resolveMatchingLivePrMeta(item, prMetaByNumber);
      const liveState = typeof live?.state === "string" ? live.state.toLowerCase() : null;
      return {
        ...item,
        url: live?.url || item.url || null,
        title: live?.title ? summarizeText(live.title, 80) : item.title || null,
        state: liveState || item.state || "open",
      };
    })
    .sort((a, b) => b.number - a.number);
  const colleagueReview = {
    detected: colleagueReviewDetected,
    activeIntent: colleagueActiveIntent,
    detectedCommands: colleagueCommands,
    autoRouted: Boolean(sig.colleagueReview?.autoRouted),
    executionMode: sig.colleagueReview?.executionMode ?? null,
    routeReason: sig.colleagueReview?.routeReason ?? null,
    plannedCommands: [...(sig.colleagueReview?.plannedCommands ?? [])],
    running: Boolean(
      colleagueReviewDetected &&
        (effectiveLiveInfo.liveStageIds.length > 0 || mainTurnFresh || sig.swarm.active || sig.workflow.active),
    ),
    targetPrs: colleagueTargetPrs.length > 0 ? colleagueTargetPrs : prItems,
  };
  const panelDefaultMode = colleagueReview.detected ? "review_pr" : "build";

  const snapshot = {
    conversationId: conversationId || null,
    hasConversation: hasConv,
    workspace: workspaceDir || null,
    workspaceName: workspaceDir ? resolveWorkspaceRepoName(workspaceDir) : null,
    branch: setup.branch,
    headSha: setup.headSha ? setup.headSha.slice(0, 7) : null,
    fullHeadSha: setup.headSha ?? null,
    setup: setupState,
    trust: trustState,
    riskTier,
    riskLabel: evidence?.riskLabel ?? null,
    riskDescription,
    riskMatchedGlobs,
    freshness: receipts.length > 0 || evidence ? receiptFreshness : null,
    reviewRound,
    maxReviewRounds,
    workflowMode,
    workflowLabel,
    panelDefaultMode,
    colleagueReview,
    doneCount: stepViews.filter((s) => s.status === "done" || s.status === "skipped").length,
    totalCount: stepViews.length,
    liveState,
    liveLabel,
    nextAction,
    cycles: {
      currentNumber: sig.cycleNumber,
      priorCount: priorCyclesEnriched.length,
      prior: priorCyclesEnriched,
    },
    stages: stepViews,
    activity,
  };

  const etag = createHash("sha256").update(JSON.stringify(snapshot)).digest("hex").slice(0, 16);
  return { ...snapshot, etag };
}
