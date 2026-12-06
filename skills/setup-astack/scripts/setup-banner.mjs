#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { parseWorktreeList } from "../../astack-mode/scripts/worktree-audit.mjs";
import { loadRiskPolicy, readOutcomeLedger, resolveWorkspaceScope } from "../../../scripts/trust/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PLUGIN_ROOT = path.resolve(__dirname, "..", "..", "..");

export const ASTACK_ASCII_LOGO = [
  "                    ▄▄                      ██",
  "  ▄▄▄▄     ▄▄▄▄   ▄▄██▄▄   ▄▄▄▄     ▄▄▄▄    ██     ▄▄",
  " ██▀ ▀██ ▄█▀  ▀█▄ ▀▀██▀▀  ██▀ ▀██ ▄█▀  ▀█▄  ██   ▄█▀",
  "  ▄▄▄▄██ ▀█▄▄▄▄     ██     ▄▄▄▄██ ██        ██ ▄█▀",
  "▄█▀▀  ██    ▀▀▀█▄   ██   ▄█▀▀  ██ ██        ██▀██▄",
  "██   ▄██ ██    ██   ██   ██   ▄██ ██    ██  ██  ▀██▄",
  " ▀███▀██  ▀█▄▄█▀    ▀███  ▀███▀██  ▀█▄▄█▀   ██    ▀██",
].join("\n");

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  ".tmp",
  ".next",
  "dist",
  "build",
  "coverage",
  "vendor",
  "target",
]);

function findTlaFiles(dir, baseDir = dir, depth = 0, out = []) {
  if (depth > 4 || out.length >= 20 || !fs.existsSync(dir)) return out;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (out.length >= 20 || entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full).split(path.sep).join("/");
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || rel === "skills/statechart/scripts/test") continue;
      findTlaFiles(full, baseDir, depth + 1, out);
    } else if (entry.isFile() && entry.name.endsWith(".tla")) {
      out.push(rel);
    }
  }
  return out;
}

export function inspectWorkspace({
  cwd = process.cwd(),
  homeDir = os.homedir(),
  pluginRoot = DEFAULT_PLUGIN_ROOT,
} = {}) {
  const resolvedCwd = path.resolve(cwd);
  const workspace = path.basename(resolvedCwd) || "workspace";

  const verifySkills = [];
  const formalSkills = [];
  const skillsDir = path.join(resolvedCwd, ".agents", "skills");
  if (fs.existsSync(skillsDir)) {
    for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (!fs.existsSync(path.join(skillsDir, entry.name, "SKILL.md"))) continue;
      if (entry.name.startsWith("verify-") && entry.name.endsWith("-formal")) {
        formalSkills.push(entry.name);
      } else if (entry.name.startsWith("verify-")) {
        verifySkills.push(entry.name);
      }
    }
  }
  verifySkills.sort();
  formalSkills.sort();

  const tlaFiles = findTlaFiles(resolvedCwd).sort();

  let totalHooks = 0;
  let enabledHooks = 0;
  let passiveEnabled = 0;
  let passiveTotal = 0;
  let blockingEnabled = 0;
  let blockingTotal = 0;
  const disabledBlockingHooks = [];
  let hooksError = null;
  const hooksPath = path.join(pluginRoot, "hooks.json");
  if (fs.existsSync(hooksPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(hooksPath, "utf8"));
      for (const [hookName, value] of Object.entries(parsed)) {
        if (value && typeof value === "object" && !Array.isArray(value)) {
          totalHooks++;
          const isEnabled = value.enabled === true;
          if (isEnabled) enabledHooks++;
          const isPassive =
            (Array.isArray(value.PostToolUse) ||
              Array.isArray(value.SessionStart) ||
              Array.isArray(value.PreInvocation)) &&
            !Array.isArray(value.PreToolUse) &&
            !Array.isArray(value.Stop);
          if (isPassive) {
            passiveTotal++;
            if (isEnabled) passiveEnabled++;
          } else {
            blockingTotal++;
            if (isEnabled) blockingEnabled++;
            else disabledBlockingHooks.push(hookName);
          }
        }
      }
    } catch (err) {
      hooksError = err.message;
    }
  }

  const policies = {
    riskPolicy: fs.existsSync(path.join(resolvedCwd, ".agents", "risk-policy.json")),
    boundaries: fs.existsSync(path.join(resolvedCwd, ".agents", "boundaries.json")),
    reviewMd: fs.existsSync(path.join(resolvedCwd, "REVIEW.md")),
    glossaryMd: fs.existsSync(path.join(resolvedCwd, "GLOSSARY.md")),
  };

  const modelRules = [];
  const globalRule = path.join(homeDir, ".gemini", "config", "rules", "astack-models.md");
  const repoRule = path.join(resolvedCwd, ".agents", "rules", "astack-models.md");
  if (fs.existsSync(globalRule)) modelRules.push("~/.gemini/config/rules/astack-models.md");
  if (fs.existsSync(repoRule)) modelRules.push(".agents/rules/astack-models.md");

  let trustEnrollment = {
    kind: "non_repo",
    baseRef: null,
    reason: null,
    hint: null,
  };
  try {
    const scope = resolveWorkspaceScope(resolvedCwd);
    trustEnrollment = {
      kind: scope.kind,
      baseRef: scope.baseRef ?? null,
      reason: scope.kind === "git_unregistered" ? (scope.enrollment?.reason ?? "missing_policy") : null,
      hint: scope.kind === "git_unregistered" ? (scope.enrollment?.hint ?? null) : null,
    };
  } catch {
    trustEnrollment = {
      kind: "non_repo",
      baseRef: null,
      reason: null,
      hint: null,
    };
  }

  return {
    workspace,
    cwd: resolvedCwd,
    verifySkills,
    formalSkills,
    tlaFiles,
    hooks: { enabled: enabledHooks, total: totalHooks },
    hookBreakdown: { passiveEnabled, passiveTotal, blockingEnabled, blockingTotal, disabledBlockingHooks },
    policies,
    ...(hooksError ? { hooksError } : {}),
    modelRules,
    trustEnrollment,
  };
}

export function formatSetupBanner(status) {
  const verifyText = status.verifySkills.length > 0 ? status.verifySkills.join(", ") : "none";
  const formalParts = [
    ...status.formalSkills,
    ...(status.tlaFiles.length > 0 ? [`${status.tlaFiles.length} .tla spec(s)`] : []),
  ];
  const formalText = formalParts.length > 0 ? formalParts.join(", ") : "none";
  const hooksText =
    status.hooks.total > 0
      ? `opt-in (${status.hooks.enabled}/${status.hooks.total} enabled; passive ${status.hookBreakdown?.passiveEnabled ?? 0}/${status.hookBreakdown?.passiveTotal ?? 0}, blocking ${status.hookBreakdown?.blockingEnabled ?? 0}/${status.hookBreakdown?.blockingTotal ?? 0})`
      : "none";
  const modelText =
    status.modelRules.length > 0
      ? `custom override (${status.modelRules.join(", ")})`
      : "native UI / Orchestrator (zero-config)";
  const activePolicies = Object.entries(status.policies ?? {})
    .filter(([, present]) => present)
    .map(([key]) => key);
  const policiesText = activePolicies.length > 0 ? activePolicies.join(", ") : "defaults (unconfigured)";
  const te = status.trustEnrollment;
  const trustText =
    te?.kind === "enrolled_repo"
      ? `enrolled (${te.baseRef})`
      : te?.kind === "git_unregistered"
        ? `off (${te.reason || "unenrolled"} — ${te.hint || "commit .agents/risk-policy.json on base branch"})`
        : "inactive (non-git workspace)";

  return [
    ASTACK_ASCII_LOGO,
    "GOOGLE ANTIGRAVITY · PLAN · BUILD · PROVE IT WORKS",
    `> /setup-astack initiated · workspace: ${status.workspace}`,
    `  verify skills : ${verifyText}`,
    `  formal verify : ${formalText}`,
    `  safety hooks  : ${hooksText}`,
    `  repo policies : ${policiesText}`,
    `  trust / auto  : ${trustText}`,
    `  model routing : ${modelText}`,
  ].join("\n");
}

const SETUP_BANNER_USAGE = `Usage: node setup-banner.mjs [options]

Options:
  --cwd <dir>  Workspace directory to inspect (defaults to current working directory)
  --doctor     Run extended AStack workspace health diagnostics
  --json       Emit machine-readable JSON output
  -h, --help   Show this help text and exit 0`;

const COMPETING_PLUGIN_NAMES = new Set(["agent-skills"]);

function isPluginDirEntry(dir, entry) {
  if (entry.isDirectory()) return true;
  if (!entry.isSymbolicLink()) return false;
  try {
    return fs.statSync(path.join(dir, entry.name)).isDirectory();
  } catch {
    return false;
  }
}

function findCompetingPlugins(cwd, homeDir) {
  const roots = [
    { dir: path.join(homeDir, ".gemini", "config", "plugins"), prefix: "~/.gemini/config/plugins" },
    { dir: path.join(cwd, ".agents", "plugins"), prefix: ".agents/plugins" },
  ];
  const detected = [];
  for (const { dir, prefix } of roots) {
    if (!fs.existsSync(dir)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!isPluginDirEntry(dir, entry)) continue;
      let pluginName = entry.name.toLowerCase();
      const manifestPath = path.join(dir, entry.name, "plugin.json");
      if (fs.existsSync(manifestPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
          if (typeof parsed?.name === "string" && parsed.name.trim()) {
            pluginName = parsed.name.trim().toLowerCase();
          }
        } catch {
          pluginName = entry.name.toLowerCase();
        }
      }
      if (COMPETING_PLUGIN_NAMES.has(entry.name.toLowerCase()) || COMPETING_PLUGIN_NAMES.has(pluginName)) {
        detected.push(`${prefix}/${entry.name}`);
      }
    }
  }
  return detected.sort();
}

function checkCompetingPlugins(cwd, homeDir) {
  const found = findCompetingPlugins(cwd, homeDir);
  if (found.length === 0) {
    return {
      id: "competing-plugins",
      status: "pass",
      detail: "No competing engineering-workflow plugin packs detected (complementary plugins allowed).",
    };
  }
  return {
    id: "competing-plugins",
    status: "warn",
    detail: `Competing engineering-workflow plugin detected (${found.join(", ")}). Disable or uninstall agent-skills in Antigravity Settings -> Plugins so overlapping skills do not crowd AStack's context budget (complementary plugins like chrome-devtools-plugin and playwright remain welcome).`,
  };
}

function checkFactoryReadiness(status) {
  const loaded = loadRiskPolicy(status.cwd);
  if (loaded.error) {
    return {
      id: "factory-readiness",
      status: "warn",
      detail: `Could not parse .agents/risk-policy.json (${loaded.error}).`,
    };
  }
  const factoryEnabled = Boolean(loaded.policy?.factory?.enabled);
  if (!factoryEnabled) {
    return {
      id: "factory-readiness",
      status: "info",
      detail: "Factory preset off (interactive defaults active; opt in with init-repo-policy.mjs --preset factory).",
    };
  }
  if (status.hooksError) {
    return {
      id: "factory-readiness",
      status: "warn",
      detail: `Repo enables factory.enabled: true, but plugin hooks.json is invalid (${status.hooksError}).`,
    };
  }
  const disabled = status.hookBreakdown?.disabledBlockingHooks ?? [];
  const totalBlocking = status.hookBreakdown?.blockingTotal ?? 0;
  const enabledBlocking = status.hookBreakdown?.blockingEnabled ?? 0;
  if (totalBlocking === 0) {
    return {
      id: "factory-readiness",
      status: "warn",
      detail: "Repo enables factory.enabled: true, but no global blocking hooks were found in plugin hooks.json.",
    };
  }
  if (disabled.length > 0) {
    return {
      id: "factory-readiness",
      status: "warn",
      detail: `Repo enables factory.enabled: true, but ${disabled.length}/${totalBlocking} global blocking hooks in plugin hooks.json are disabled (${disabled.join(", ")}). Enable them in hooks.json or /hooks so deterministic brakes fire.`,
    };
  }
  return {
    id: "factory-readiness",
    status: "pass",
    detail: `Factory mode enabled with ${enabledBlocking}/${totalBlocking} global blocking hooks active.`,
  };
}

function checkNodeVersion(versionString = process.versions.node) {
  const [major = 0, minor = 0] = versionString.split(".").map((n) => Number.parseInt(n, 10));
  const ok = major > 22 || (major === 22 && minor >= 6);
  return {
    id: "node-version",
    status: ok ? "pass" : "warn",
    detail: `Node ${versionString} (${ok ? "meets >= 22.6.0" : "upgrade to >= 22.6.0 required"})`,
  };
}

function checkVerifyFreshness(cwd, verifySkills) {
  if (verifySkills.length === 0) {
    return {
      id: "verify-freshness",
      status: "warn",
      detail: "No .agents/skills/verify-*/SKILL.md found. Run /create-verification-skill.",
    };
  }
  let latestCodeTs = 0;
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%ct", "--", ".", ":!*.md", ":!.agents/skills"],
      { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ).trim();
    latestCodeTs = out ? Number.parseInt(out, 10) : 0;
  } catch (err) {
    const stderr = err.stderr?.toString?.() ?? "";
    if (/not a git repository/i.test(stderr)) {
      return {
        id: "verify-freshness",
        status: "pass",
        detail: `${verifySkills.join(", ")} present (non-git workspace).`,
      };
    }
    return {
      id: "verify-freshness",
      status: "warn",
      detail: `${verifySkills.join(", ")} present, but git history check failed (${err.message}).`,
    };
  }
  let latestSkillTs = 0;
  for (const name of verifySkills) {
    const skillPath = path.join(cwd, ".agents", "skills", name, "SKILL.md");
    try {
      const mtimeSec = Math.floor(fs.statSync(skillPath).mtimeMs / 1000);
      if (mtimeSec > latestSkillTs) latestSkillTs = mtimeSec;
    } catch (err) {
      return {
        id: "verify-freshness",
        status: "warn",
        detail: `Could not inspect ${name}/SKILL.md (${err.code ?? err.message}).`,
      };
    }
  }
  const stale = latestCodeTs > 0 && latestSkillTs > 0 && latestCodeTs - latestSkillTs > 7 * 86400;
  return {
    id: "verify-freshness",
    status: stale ? "warn" : "pass",
    detail: stale
      ? `${verifySkills.join(", ")} older than recent code commits (>7d). Consider /maintain-verification-skill.`
      : `${verifySkills.join(", ")} active and up to date.`,
  };
}

export function runWorkspaceDoctor({
  cwd = process.cwd(),
  homeDir = os.homedir(),
  pluginRoot = DEFAULT_PLUGIN_ROOT,
} = {}) {
  const status = inspectWorkspace({ cwd, homeDir, pluginRoot });
  const hooksCheck = status.hooksError
    ? { id: "safety-hooks", status: "warn", detail: `Invalid hooks.json: ${status.hooksError}` }
    : {
        id: "safety-hooks",
        status: status.hooks.enabled > 0 ? "pass" : "info",
        detail:
          status.hooks.total > 0
            ? `passive ${status.hookBreakdown.passiveEnabled}/${status.hookBreakdown.passiveTotal} enabled, blocking ${status.hookBreakdown.blockingEnabled}/${status.hookBreakdown.blockingTotal} opt-in (${status.hooks.enabled}/${status.hooks.total} total)`
            : "No hooks.json found",
      };
  const activePolicies = Object.entries(status.policies ?? {})
    .filter(([, present]) => present)
    .map(([key]) => key);
  const checks = [
    checkNodeVersion(),
    checkCompetingPlugins(status.cwd, homeDir),
    checkVerifyFreshness(status.cwd, status.verifySkills),
    hooksCheck,
    checkFactoryReadiness(status),
    {
      id: "repo-policies",
      status: activePolicies.length > 0 ? "pass" : "info",
      detail:
        activePolicies.length > 0
          ? `Configured (${activePolicies.join(", ")})`
          : "Using built-in defaults; run init-repo-policy.mjs to customize .agents/risk-policy.json, .agents/boundaries.json, REVIEW.md, or GLOSSARY.md.",
    },
    {
      id: "model-routing",
      status: status.modelRules.length > 0 ? "warn" : "pass",
      detail:
        status.modelRules.length > 0
          ? `Override active (${status.modelRules.join(", ")}); remove to inherit UI/Orchestrator cleanly.`
          : "Zero-config UI / Orchestrator inheritance active.",
    },
  ];

  let staleWorktrees = 0;
  try {
    const out = execFileSync("git", ["worktree", "list", "--porcelain"], {
      cwd: status.cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    staleWorktrees = Math.max(0, parseWorktreeList(out).length - 1);
    checks.push({
      id: "worktrees",
      status: staleWorktrees > 0 ? "info" : "pass",
      detail:
        staleWorktrees > 0
          ? `${staleWorktrees} extra git worktree(s) detected; run worktree-audit.mjs to review.`
          : "No extra git worktrees.",
    });
  } catch {
    checks.push({
      id: "worktrees",
      status: "info",
      detail: "Not a git repository; skipped worktree audit.",
    });
  }

  try {
    const scope = resolveWorkspaceScope(status.cwd);
    if (scope.kind === "enrolled_repo" && scope.repoId) {
      const ledger = readOutcomeLedger(scope.repoId);
      checks.push({
        id: "trust-ledger",
        status: ledger.chainValid ? "pass" : "warn",
        detail: ledger.chainValid
          ? `Outcome ledger hash chain valid (${ledger.entries.length} outcome(s), repoId ${scope.repoId}).`
          : `Outcome ledger hash chain broken at line ${ledger.brokenAtLine} (${ledger.reason}). Repo autonomy is frozen at L0 until repaired (${ledger.ledgerPath}).`,
      });
    } else {
      checks.push({
        id: "trust-ledger",
        status: scope.kind === "git_unregistered" && scope.enrollment?.reason === "invalid_base_policy" ? "warn" : "info",
        detail:
          scope.kind === "non_repo"
            ? "Non-git workspace (trust ledger inactive)."
            : scope.enrollment?.hint || "Unenrolled git repo (commit .agents/risk-policy.json on base branch to enroll).",
      });
    }
  } catch {
    checks.push({
      id: "trust-ledger",
      status: "info",
      detail: "Skipped trust ledger check.",
    });
  }

  const cloudEnvPath = path.join(status.cwd, ".agents", "environment.json");
  if (fs.existsSync(cloudEnvPath)) {
    try {
      JSON.parse(fs.readFileSync(cloudEnvPath, "utf8"));
      checks.push({
        id: "cloud-env",
        status: "pass",
        detail: ".agents/environment.json valid for Remote Agents (personal Pro/Ultra).",
      });
    } catch (err) {
      checks.push({
        id: "cloud-env",
        status: "warn",
        detail: `Invalid JSON in .agents/environment.json (${err.message}); re-run /env-setup in a Remote chat.`,
      });
    }
  } else {
    checks.push({
      id: "cloud-env",
      status: "info",
      detail: "Optional for Remote Agents (personal Pro/Ultra): run /env-setup in a Remote chat and store API keys in Network Secrets.",
    });
  }

  return {
    ok: checks.every((c) => c.status !== "warn"),
    workspace: status.workspace,
    cwd: status.cwd,
    staleWorktrees,
    checks,
  };
}

export function formatDoctorReport(report) {
  const lines = [
    `> /setup-astack --doctor · workspace: ${report.workspace}`,
    ...report.checks.map((c) => `  [${c.status.toUpperCase()}] ${c.id}: ${c.detail}`),
  ];
  return lines.join("\n");
}

function main() {
  const { values } = parseArgs({
    options: {
      cwd: { type: "string" },
      doctor: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    process.stdout.write(`${SETUP_BANNER_USAGE}\n`);
    process.exit(0);
  }

  if (values.doctor) {
    const report = runWorkspaceDoctor({ cwd: values.cwd ?? process.cwd() });
    process.stdout.write(
      values.json ? `${JSON.stringify(report, null, 2)}\n` : `${formatDoctorReport(report)}\n`,
    );
    process.exit(0);
  }

  const status = inspectWorkspace({ cwd: values.cwd ?? process.cwd() });
  if (values.json) {
    process.stdout.write(`${JSON.stringify(status, null, 2)}\n`);
  } else {
    process.stdout.write(`${formatSetupBanner(status)}\n`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
