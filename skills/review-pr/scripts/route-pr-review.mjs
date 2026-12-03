#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  classifyFileCategory,
  isTestFilePath,
  matchesAnyGlob,
  resolveBaseRef,
} from "../../../scripts/trust/index.mjs";

const SHARED_CONTRACT_PATH_RE =
  /(?:^|\/)(?:index\.[cm]?[jt]sx?|package\.json|.*(?:schema|migration|proto|contract|serializ|types|api\/).*)$/i;
const SHARED_CONTRACT_GLOBS = ["scripts/trust/index.mjs", "scripts/mcp/tools.mjs"];
const EXPORT_HUNK_RE =
  /^[+-]\s*export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|type|interface|enum)\b/m;
const SECURITY_PATH_RE =
  /(?:auth|session|token|jwt|oauth|crypto|secret|password|permission|rbac|acl|security|sql|hook|sidecar\.json|mcp_config\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|requirements\.txt|Cargo\.lock)/i;
const SECURITY_SINK_RE =
  /^\+[^\n]*(?:\bchild_process\b|\bexecSync\b|\bexec\s*\(|\beval\s*\(|\bdangerouslySetInnerHTML\b)/m;
const DEFAULT_BASE_BRANCHES = new Set(["main", "master", "trunk", "develop"]);

function normalizeRepoPath(relPath) {
  return String(relPath ?? "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
}

function tryExec(cmd, args, cwd) {
  try {
    return execFileSync(cmd, args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 1024 * 1024 * 4,
    });
  } catch {
    return null;
  }
}

function validateGitRef(ref) {
  const clean = String(ref ?? "").trim();
  if (!clean || clean.startsWith("-") || !/^[A-Za-z0-9._/@~^+-]+$/.test(clean)) {
    throw new Error(`Invalid git ref: ${ref}`);
  }
  return clean;
}

/**
 * Extracts deduplicated PR numbers and routing hints from user prompt text.
 */
export function extractPrSelectors(promptText = "") {
  const text = String(promptText ?? "");
  const prNumbers = [];
  const seen = new Set();

  const addNumber = (raw) => {
    const num = Number.parseInt(raw, 10);
    if (Number.isFinite(num) && num > 0 && !seen.has(num)) {
      seen.add(num);
      prNumbers.push(num);
    }
  };

  for (const m of text.matchAll(/https?:\/\/[^\s/]+\/[^\s]+\/pull\/(\d+)\b/gi)) {
    addNumber(m[1]);
  }
  for (const m of text.matchAll(/(?:\bPRs?\s*#?|#)(\d+)\b/gi)) {
    addNumber(m[1]);
  }

  return {
    prNumbers,
    hints: {
      forceTeach: /\b(?:explain|understand|walk\s+me\s+through|\/teach|unfamiliar)\b/i.test(text),
      forceBlastRadius: /\b(?:blast[- ]radius|downstream|callers|breaking\s+change|wire\s+format|\/blast-radius)\b/i.test(
        text,
      ),
      forceSecurity: /\b(?:security|auth|crypto|secrets?|vulnerabilit|\/security-audit)\b/i.test(text),
      explicitStack: /\b(?:stack|stacked|chained|dependent\s+prs?)\b/i.test(text),
      discoverQueue:
        /\b(?:queue|all\s+open\s+prs?|open\s+prs?|requesting\s+my\s+review|my\s+review\s+queue|triage\s+(?:the\s+)?prs?)\b/i.test(
          text,
        ),
    },
  };
}

/**
 * Detects stacked PR chains via baseRefName -> headRefName edges and returns topological order.
 */
export function detectPrStackTopology(prs = [], defaultBranch = "main") {
  const validPrs = Array.isArray(prs) ? prs.filter((p) => p && typeof p === "object") : [];
  const byHead = new Map();
  for (const pr of validPrs) {
    const head = String(pr.headRefName ?? "").trim();
    if (head && !byHead.has(head)) {
      byHead.set(head, pr);
    }
  }

  const childrenByParent = new Map();
  const inDegree = new Map();
  for (const pr of validPrs) {
    childrenByParent.set(pr, []);
    inDegree.set(pr, 0);
  }

  const chainEdges = [];
  for (const child of validPrs) {
    const base = String(child.baseRefName ?? "").trim();
    if (!base || base === defaultBranch || DEFAULT_BASE_BRANCHES.has(base)) continue;
    const parent = byHead.get(base);
    if (parent && parent !== child) {
      childrenByParent.get(parent).push(child);
      inDegree.set(child, (inDegree.get(child) ?? 0) + 1);
      chainEdges.push({
        from: parent.number ?? parent.headRefName,
        to: child.number ?? child.headRefName,
        branch: base,
      });
    }
  }

  const isStack = validPrs.length >= 2 && chainEdges.length > 0;
  const orderedPrs = [];
  const visited = new Set();
  const queue = validPrs.filter((pr) => (inDegree.get(pr) ?? 0) === 0);

  while (queue.length > 0) {
    const current = queue.shift();
    if (visited.has(current)) continue;
    visited.add(current);
    orderedPrs.push(current);
    for (const next of childrenByParent.get(current) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg <= 0 && !visited.has(next)) {
        queue.push(next);
      }
    }
  }

  for (const pr of validPrs) {
    if (!visited.has(pr)) {
      visited.add(pr);
      orderedPrs.push(pr);
    }
  }

  return {
    isStack,
    orderedPrs,
    chainEdges,
  };
}

/**
 * Classifies diff size, shared contracts, and security boundaries from changed files and hunks.
 */
export function analyzeDiffSignals({ files = [], additions = 0, deletions = 0, diffText = "" } = {}) {
  const seen = new Set();
  const normalizedFiles = [];
  for (const entry of Array.isArray(files) ? files : []) {
    const rel = normalizeRepoPath(typeof entry === "string" ? entry : entry?.path);
    if (rel && !seen.has(rel)) {
      seen.add(rel);
      normalizedFiles.push(rel);
    }
  }

  const locChanged = Math.max(0, Number(additions || 0) + Number(deletions || 0));
  const nonTestFiles = normalizedFiles.filter((f) => !isTestFilePath(f));
  const topLevelDirs = new Set(normalizedFiles.map((f) => f.split("/")[0]).filter(Boolean));
  const diff = String(diffText ?? "");

  const largeReasons = [];
  if (locChanged >= 300) largeReasons.push(`${locChanged} lines changed (>= 300)`);
  if (nonTestFiles.length >= 8) largeReasons.push(`${nonTestFiles.length} non-test files changed (>= 8)`);
  if (topLevelDirs.size >= 4) largeReasons.push(`${topLevelDirs.size} top-level areas touched (>= 4)`);

  const contractReasons = [];
  for (const f of normalizedFiles) {
    if (SHARED_CONTRACT_PATH_RE.test(f) || matchesAnyGlob(f, SHARED_CONTRACT_GLOBS)) {
      contractReasons.push(`shared contract path: ${f}`);
    }
  }
  if (diff && EXPORT_HUNK_RE.test(diff)) {
    contractReasons.push("exported symbol modified in diff");
  }

  const securityReasons = [];
  for (const f of normalizedFiles) {
    const category = classifyFileCategory(f);
    if (category === "governance" || category === "core" || SECURITY_PATH_RE.test(f)) {
      securityReasons.push(`${category} or boundary path: ${f}`);
    }
  }
  if (diff && SECURITY_SINK_RE.test(diff)) {
    securityReasons.push("process/eval/HTML sink added in diff");
  }

  return {
    locChanged,
    fileCount: normalizedFiles.length,
    nonTestFileCount: nonTestFiles.length,
    topLevelDirCount: topLevelDirs.size,
    largeOrUnfamiliar: largeReasons.length > 0,
    touchesSharedContract: contractReasons.length > 0,
    touchesSecurityBoundary: securityReasons.length > 0,
    reasons: {
      largeOrUnfamiliar: largeReasons,
      touchesSharedContract: contractReasons,
      touchesSecurityBoundary: securityReasons,
    },
  };
}

function mergePrDiffSignals(prs, overrideSignals) {
  if (overrideSignals) return overrideSignals;
  const files = [];
  let additions = 0;
  let deletions = 0;
  const diffChunks = [];
  for (const pr of prs) {
    for (const f of Array.isArray(pr.files) ? pr.files : []) {
      files.push(f);
    }
    additions += Number(pr.additions || 0);
    deletions += Number(pr.deletions || 0);
    if (pr.diffText) diffChunks.push(String(pr.diffText));
  }
  return analyzeDiffSignals({ files, additions, deletions, diffText: diffChunks.join("\n") });
}

function formatTargetLabel(pr) {
  if (pr?.number) return `PR #${pr.number}`;
  if (pr?.headRefName) return `branch ${pr.headRefName}`;
  return "current PR";
}

/**
 * Computes the deterministic PR review execution plan from PR topology and diff facts.
 */
export function planPrReviewRoute({
  prs = [],
  diffSignals = null,
  defaultBranch = "main",
  hints = {},
  autoDiscovered = false,
} = {}) {
  const normalizedPrs = Array.isArray(prs) ? prs.filter(Boolean) : [];
  const prCount = normalizedPrs.length;

  if (prCount === 0) {
    return {
      schemaVersion: 1,
      topology: "empty",
      intent: "single",
      prCount: 0,
      executionMode: "needs_target",
      prs: [],
      stackOrder: [],
      sequence: [],
      skippedOptional: [],
      facts: {
        autoDiscovered: Boolean(autoDiscovered),
        isStack: false,
        locChanged: 0,
        fileCount: 0,
        largeOrUnfamiliar: false,
        touchesSharedContract: false,
        touchesSecurityBoundary: false,
      },
      summaryLine: "No open review PRs or local branch diff found; specify a PR number, URL, or branch.",
    };
  }

  const stack = detectPrStackTopology(normalizedPrs, defaultBranch);
  const signals = mergePrDiffSignals(normalizedPrs, diffSignals);
  const facts = {
    autoDiscovered: Boolean(autoDiscovered),
    isStack: stack.isStack,
    chainEdges: stack.chainEdges,
    locChanged: signals.locChanged,
    fileCount: signals.fileCount,
    largeOrUnfamiliar: signals.largeOrUnfamiliar,
    touchesSharedContract: signals.touchesSharedContract,
    touchesSecurityBoundary: signals.touchesSecurityBoundary,
  };

  if (prCount === 1) {
    const target = normalizedPrs[0];
    const sequence = [];
    const skippedOptional = [];

    if (signals.largeOrUnfamiliar || hints.forceTeach) {
      sequence.push({
        command: "/teach",
        when: "Triggered",
        reason: signals.reasons.largeOrUnfamiliar[0] || "Explicit explanation requested.",
      });
    } else {
      skippedOptional.push({
        command: "/teach",
        reason: `Compact diff (${signals.locChanged} LOC across ${signals.fileCount} file(s)).`,
      });
    }

    sequence.push({
      command: "/interrogate",
      when: "Always",
      reason: "Skeptical live bug reproduction across isolated adversaries.",
    });

    if (signals.touchesSharedContract || hints.forceBlastRadius) {
      sequence.push({
        command: "/blast-radius",
        when: "Triggered",
        reason: signals.reasons.touchesSharedContract[0] || "Explicit downstream check requested.",
      });
    } else {
      skippedOptional.push({
        command: "/blast-radius",
        reason: "No shared API, schema, or exported contract paths modified.",
      });
    }

    if (signals.touchesSecurityBoundary || hints.forceSecurity) {
      sequence.push({
        command: "/security-audit",
        when: "Triggered",
        reason: signals.reasons.touchesSecurityBoundary[0] || "Explicit security check requested.",
      });
    } else {
      skippedOptional.push({
        command: "/security-audit",
        reason: "No auth, secrets, governance, or boundary paths modified.",
      });
    }

    const cmdList = sequence.map((s) => s.command).join(" -> ");
    return {
      schemaVersion: 1,
      topology: "single",
      intent: "single",
      prCount: 1,
      executionMode: "direct",
      prs: normalizedPrs,
      stackOrder: target.number ? [target.number] : [],
      sequence,
      skippedOptional,
      facts,
      summaryLine: `Single PR (${formatTargetLabel(target)}): running ${cmdList}.`,
    };
  }

  if (stack.isStack || hints.explicitStack) {
    const stackOrder = stack.orderedPrs.map((p) => p.number).filter((n) => Number.isFinite(n));
    const sequence = [
      {
        command: "/swarm",
        when: "Always",
        reason: `Stacked PR dependency chain detected (${stackOrder.map((n) => `#${n}`).join(" -> ")}).`,
      },
    ];
    if (signals.touchesSharedContract) {
      sequence.push({
        command: "/blast-radius",
        when: "Triggered",
        reason: signals.reasons.touchesSharedContract[0],
      });
    }
    if (signals.touchesSecurityBoundary) {
      sequence.push({
        command: "/security-audit",
        when: "Triggered",
        reason: signals.reasons.touchesSecurityBoundary[0],
      });
    }
    return {
      schemaVersion: 1,
      topology: "stack",
      intent: "stack",
      prCount,
      executionMode: "swarm",
      prs: stack.orderedPrs,
      stackOrder,
      sequence,
      skippedOptional: [],
      facts,
      summaryLine: `PR stack (${prCount} PRs: ${stackOrder.map((n) => `#${n}`).join(" -> ")}): routing to /swarm with @verifier.`,
    };
  }

  if (prCount <= 9) {
    const sequence = [
      {
        command: "/fanout",
        when: "Always",
        reason: `${prCount} independent PRs fit parallel isolated subagent triage.`,
      },
      {
        command: "/interrogate",
        when: "Auto on ISSUES",
        reason: "Deep adversarial bug reproduction on any PR flagged ISSUES.",
      },
    ];
    if (signals.touchesSharedContract) {
      sequence.push({
        command: "/blast-radius",
        when: "Triggered",
        reason: signals.reasons.touchesSharedContract[0],
      });
    }
    if (signals.touchesSecurityBoundary) {
      sequence.push({
        command: "/security-audit",
        when: "Triggered",
        reason: signals.reasons.touchesSecurityBoundary[0],
      });
    }
    return {
      schemaVersion: 1,
      topology: "queue_small",
      intent: "queue",
      prCount,
      executionMode: "fanout",
      prs: normalizedPrs,
      stackOrder: [],
      sequence,
      skippedOptional: [],
      facts,
      summaryLine: `Independent queue (${prCount} PRs): running /fanout in branch workspaces then /interrogate on ISSUES.`,
    };
  }

  const sequence = [
    {
      command: "/run-workflow",
      script: "skills/review-pr/scripts/workflows/pr-queue-triage.py",
      when: "Always",
      reason: `${prCount} independent PRs (>= 10) route automatically to parallel Python pipeline triage.`,
    },
    {
      command: "/interrogate",
      when: "Auto on ISSUES",
      reason: "Deep adversarial bug reproduction on ranked ISSUES PRs.",
    },
  ];
  return {
    schemaVersion: 1,
    topology: "queue_large",
    intent: "queue",
    prCount,
    executionMode: "run_workflow",
    prs: normalizedPrs,
    stackOrder: [],
    sequence,
    skippedOptional: [],
    facts,
    summaryLine: `Large independent queue (${prCount} PRs): running /run-workflow (pr-queue-triage.py) for ranked triage.`,
  };
}

function parseNumstatTotals(numstatText) {
  const files = [];
  let additions = 0;
  let deletions = 0;
  for (const line of String(numstatText ?? "").split(/\r?\n/)) {
    const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
    if (!m) continue;
    additions += m[1] === "-" ? 0 : Number.parseInt(m[1], 10);
    deletions += m[2] === "-" ? 0 : Number.parseInt(m[2], 10);
    files.push(m[3].trim());
  }
  return { files, additions, deletions };
}

function fetchPrMetadataViaGh(prNumber, cwd) {
  const cleanNum = Number.parseInt(String(prNumber), 10);
  if (!Number.isFinite(cleanNum) || cleanNum <= 0) return null;
  const raw = tryExec(
    "gh",
    [
      "pr",
      "view",
      String(cleanNum),
      "--json",
      "number,title,url,baseRefName,headRefName,additions,deletions,files",
    ],
    cwd,
  );
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function discoverReviewQueueViaGh(cwd) {
  const raw = tryExec(
    "gh",
    [
      "pr",
      "list",
      "--search",
      "review-requested:@me",
      "--state",
      "open",
      "--limit",
      "50",
      "--json",
      "number,title,url,baseRefName,headRefName,additions,deletions,files",
    ],
    cwd,
  );
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return null;
  }
}

function inspectLocalBranchPr(cwd, explicitBase) {
  const gitRoot = tryExec("git", ["rev-parse", "--show-toplevel"], cwd)?.trim();
  if (!gitRoot) return null;
  const currentBranch = tryExec("git", ["rev-parse", "--abbrev-ref", "HEAD"], cwd)?.trim();
  const baseRef = resolveBaseRef(cwd, explicitBase ? validateGitRef(explicitBase) : null, {
    allowHeadFallback: false,
  });
  if (!baseRef) return null;

  const validBase = validateGitRef(baseRef);
  const shortBase = validBase.replace(/^origin\//, "");
  const hasAheadCommits =
    currentBranch &&
    currentBranch !== "HEAD" &&
    currentBranch !== validBase &&
    currentBranch !== shortBase &&
    Number.parseInt(tryExec("git", ["rev-list", "--count", `${validBase}..HEAD`], cwd)?.trim() || "0", 10) > 0;
  const dirtyStatus = tryExec("git", ["status", "--porcelain"], cwd)?.trim() || "";
  if (!hasAheadCommits && !dirtyStatus) return null;

  const diffRange = hasAheadCommits ? `${validBase}...HEAD` : "HEAD";
  const numstat = tryExec("git", ["diff", "--numstat", diffRange], cwd) || "";
  const { files, additions, deletions } = parseNumstatTotals(numstat);
  const diffText = tryExec("git", ["diff", "--unified=1", diffRange], cwd) || "";

  return {
    pr: {
      number: null,
      title: `Local branch ${currentBranch || "HEAD"}`,
      url: null,
      baseRefName: validBase,
      headRefName: currentBranch || "HEAD",
      additions,
      deletions,
      files: files.map((p) => ({ path: p })),
    },
    diffSignals: analyzeDiffSignals({ files, additions, deletions, diffText }),
  };
}

/**
 * Resolves live git/gh PR targets and returns a complete PrReviewPlan.
 */
export function resolvePrReviewRoute({
  cwd = process.cwd(),
  prsArg = "",
  prompt = "",
  base = "",
  discoverQueue = false,
  noGh = false,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const { prNumbers: promptPrs, hints } = extractPrSelectors(prompt);
  const explicitPrs = [];
  const seen = new Set();

  for (const token of String(prsArg ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (!/^\d+$/.test(token)) {
      throw new Error(`Invalid PR number: ${token}`);
    }
    const num = Number.parseInt(token, 10);
    if (!seen.has(num)) {
      seen.add(num);
      explicitPrs.push(num);
    }
  }
  for (const num of promptPrs) {
    if (!seen.has(num)) {
      seen.add(num);
      explicitPrs.push(num);
    }
  }

  let prs = [];
  let diffSignals = null;
  let autoDiscovered = false;

  if (explicitPrs.length > 0) {
    prs = explicitPrs.map((num) => {
      if (!noGh) {
        const meta = fetchPrMetadataViaGh(num, resolvedCwd);
        if (meta) return meta;
      }
      return { number: num, title: `PR #${num}`, url: null, baseRefName: "main", headRefName: `pr-${num}`, files: [] };
    });
  } else if (discoverQueue || hints.discoverQueue) {
    autoDiscovered = true;
    prs = noGh ? [] : discoverReviewQueueViaGh(resolvedCwd) ?? [];
  } else {
    const localBranch = fs.existsSync(resolvedCwd) ? inspectLocalBranchPr(resolvedCwd, base) : null;
    if (localBranch) {
      prs = [localBranch.pr];
      diffSignals = localBranch.diffSignals;
    } else if (!noGh) {
      autoDiscovered = true;
      prs = discoverReviewQueueViaGh(resolvedCwd) ?? [];
    }
  }

  return planPrReviewRoute({
    prs,
    diffSignals,
    defaultBranch: base ? base.replace(/^origin\//, "") : "main",
    hints,
    autoDiscovered,
  });
}

const USAGE = `Usage: node skills/review-pr/scripts/route-pr-review.mjs [options]

Options:
  --cwd <path>          Target git repository directory (defaults to current working directory)
  --prs <n1,n2,...>     Comma-separated PR numbers to route
  --prompt <text>       User prompt text to extract PR targets and hints
  --base <ref>          Explicit base git ref for local branch diff inspection
  --discover-queue      Force discovery of open review-requested PRs via gh
  --no-gh               Skip gh CLI calls (offline/local git mode)
  --json                Emit machine-readable JSON output
  -h, --help            Show this help text and exit 0`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      cwd: { type: "string", default: process.cwd() },
      prs: { type: "string", default: "" },
      prompt: { type: "string", default: "" },
      base: { type: "string", default: "" },
      "discover-queue": { type: "boolean", default: false },
      "no-gh": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }
  const plan = resolvePrReviewRoute({
    cwd: values.cwd,
    prsArg: values.prs,
    prompt: values.prompt,
    base: values.base,
    discoverQueue: values["discover-queue"],
    noGh: values["no-gh"],
  });
  if (values.json) {
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
  } else {
    process.stdout.write(`${plan.summaryLine}\n`);
    for (const step of plan.sequence) {
      process.stdout.write(`- ${step.command} (${step.when}): ${step.reason}\n`);
    }
  }
}
