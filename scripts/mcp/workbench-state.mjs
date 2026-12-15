import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  buildAuditPayload,
  buildDossierPayload,
  computeFreshness,
  evaluateRepoTrust,
  formatPipelineRail,
  loadRiskPolicy,
  readEvidenceSnapshot,
  readHeadShaFast,
  readIntentCard,
  readMergedReceipts,
  resolveBaseRef,
  resolveConversationModePath,
  resolvePluginDataDir,
  resolveTrustDir,
  resolveTrustStoreDir,
  resolveWorkspaceScope,
} from "../trust/index.mjs";
import { runWorkspaceDoctor } from "../../skills/setup-astack/scripts/setup-banner.mjs";
import {
  buildCommandLauncherPayload,
  COMMAND_CATALOG_PATHS,
  mapWorkbenchStageToCatalogId,
} from "./command-dispatch.mjs";

const workbenchCache = new Map();
const WORKBENCH_TABS = new Set(["rail", "commands", "findings", "topology", "doctor"]);

export function statStamp(filePath) {
  if (!filePath) return "none";
  try {
    const st = fs.statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return "missing";
  }
}

export function resolveToolConversationId(args = {}) {
  const raw = args.conversationId ?? process.env.ANTIGRAVITY_CONVERSATION_ID ?? "";
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

export function invalidateWorkbenchCache() {
  workbenchCache.clear();
}

/**
 * Computes a read-only trust status snapshot and summary text for MCP tools and Workbench assembly.
 */
export function getTrustStatusSnapshot(args = {}, { dataDir = null } = {}) {
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const artifactDir = args.artifactDir || null;
  const conversationId = resolveToolConversationId(args);
  const scope = resolveWorkspaceScope(workspaceDir);
  const trustDir = resolveTrustDir({ workspaceDir, artifactDir });
  const receipts = trustDir ? readMergedReceipts(trustDir) : [];
  const evidence = trustDir ? readEvidenceSnapshot(trustDir) : null;
  const headSha = readHeadShaFast(workspaceDir);
  const freshness = computeFreshness({ receipts, headSha, priorEvidence: evidence });
  const baseRef = scope.kind === "enrolled_repo" ? scope.baseRef : resolveBaseRef(workspaceDir);
  const { present: policyPresent, policy } = loadRiskPolicy(workspaceDir, { baseRef });
  const rail = formatPipelineRail({ playbook: args.playbook || "feature", policy });
  const trust =
    scope.kind !== "non_repo"
      ? evaluateRepoTrust({
          repoId: scope.repoId,
          conversationId,
          policy,
          dataDir,
        })
      : null;

  const calibration = trust
    ? {
        chainValid: trust.chainValid,
        frozen: trust.frozen,
        totalOutcomes: trust.totalOutcomes,
        maxBrierScore: trust.maxBrierScore,
        byCategory: Object.fromEntries(
          trust.categoryList.map((c) => [
            c.id,
            {
              level: c.level,
              ceiling: c.ceiling,
              score: c.score,
              brier: c.brier,
              clean: c.clean,
              edited: c.edited,
              reverted: c.reverted,
              promoReady: c.promoReady,
            },
          ]),
        ),
      }
    : null;

  const trustLine =
    scope.kind === "non_repo"
      ? "Scope: non_repo (AStack trust inactive)"
      : scope.kind === "git_unregistered"
        ? `Scope: git_unregistered (repoId=${scope.repoId}, Trust OFF)${scope.enrollment?.hint ? ` — ${scope.enrollment.hint}` : ""}`
        : `Scope: enrolled_repo (repoId=${scope.repoId}, autoMode=${trust.beastOn ? "on" : "off"}, promotion=${trust.promotionMode}, chain=${trust.chainValid ? "valid" : "BROKEN"})`;

  const text = [
    `HEAD: ${headSha ?? "none"} | Freshness: ${freshness} | Receipts: ${receipts.length} | TrustDir: ${trustDir ?? "none"}`,
    trustLine,
    "",
    rail,
  ].join("\n");

  return {
    text,
    structuredContent: {
      workspaceDir,
      scope,
      trustDir,
      headSha,
      freshness,
      receiptCount: receipts.length,
      policyPresent,
      evidence,
      trust,
      calibration,
      recentReceipts: receipts.slice(-20),
    },
  };
}

function getDirtyHash(workspaceDir) {
  try {
    const out = execFileSync(
      "git",
      ["--no-optional-locks", "-c", "core.quotepath=false", "status", "--porcelain", "-uall"],
      {
        cwd: workspaceDir,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    const stamps = [out];
    if (out.trim()) {
      try {
        const cachedRaw = execFileSync(
          "git",
          ["--no-optional-locks", "diff", "--cached", "--raw"],
          {
            cwd: workspaceDir,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
          },
        );
        stamps.push(`cached:${cachedRaw}`);
      } catch {
        stamps.push("cached:unavailable");
      }
      for (const line of out.split(/\r?\n/)) {
        if (!line || line.length < 4) continue;
        let rel = line.slice(3).trim();
        const arrowIdx = rel.indexOf(" -> ");
        if (arrowIdx !== -1) rel = rel.slice(arrowIdx + 4).trim();
        if (rel.startsWith('"') && rel.endsWith('"')) rel = rel.slice(1, -1);
        if (rel) stamps.push(`${rel}:${statStamp(path.resolve(workspaceDir, rel))}`);
      }
    }
    return crypto.createHash("sha256").update(stamps.join("\n"), "utf8").digest("hex").slice(0, 16);
  } catch {
    return "no-git";
  }
}

function collectTrustDirStamps(trustDir) {
  if (!trustDir || !fs.existsSync(trustDir)) return "no-trust-dir";
  const parts = [];
  for (const fixed of ["findings.json", "critique.json", "security-findings.json", "proof-manifest.json"]) {
    parts.push(`${fixed}:${statStamp(path.join(trustDir, fixed))}`);
  }
  try {
    const entries = fs.readdirSync(trustDir).filter((n) => /^(?:intent\..*\.json|receipts\..*\.jsonl)$/i.test(n)).sort();
    for (const name of entries) {
      parts.push(`${name}:${statStamp(path.join(trustDir, name))}`);
    }
  } catch {
    parts.push("err-readdir");
  }
  return parts.join("|");
}

/**
 * Builds or returns the cached read-only AStack Workbench payload for MCP and embedded sidecar callers.
 */
export function getWorkbenchState(args = {}, { dataDir = null, logStderr = false } = {}) {
  const t0 = performance.now();
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const artifactDir = args.artifactDir || null;
  const conversationId = resolveToolConversationId(args);
  const resolvedDataDir = resolvePluginDataDir({ dataDir });
  const stage = typeof args.stage === "string" && args.stage.trim() ? args.stage.trim() : null;
  const tab = typeof args.tab === "string" && WORKBENCH_TABS.has(args.tab.trim()) ? args.tab.trim() : null;

  const scope = resolveWorkspaceScope(workspaceDir);
  const repoRoot = scope.repoRoot || workspaceDir;
  const trustDir = resolveTrustDir({ workspaceDir, artifactDir });
  const storeDir = scope.repoId ? resolveTrustStoreDir(scope.repoId, { dataDir }) : null;
  const sessionPath = scope.repoId
    ? resolveConversationModePath(scope.repoId, conversationId || "default", { dataDir })?.modePath
    : null;
  const headSha = readHeadShaFast(workspaceDir) || "no-head";
  const dirtyHash = getDirtyHash(workspaceDir);
  const trustStamps = collectTrustDirStamps(trustDir);
  const storeStamps = storeDir
    ? ["settings.json", "ledger.jsonl", "settings-audit.jsonl"].map((f) => `${f}:${statStamp(path.join(storeDir, f))}`).join("|")
    : "no-store";
  const catalogStamps = COMMAND_CATALOG_PATHS.map((p) => `${path.basename(p)}:${statStamp(p)}`).join("|");
  const cacheKey = `${resolvedDataDir}::${repoRoot}::${artifactDir || "no-artifact"}::${trustDir || "no-trust-dir"}::${headSha}::${dirtyHash}::${trustStamps}::${storeStamps}::${statStamp(sessionPath)}::${catalogStamps}::${conversationId || "default"}`;

  let cached = workbenchCache.get(cacheKey);
  const cacheHit = Boolean(cached);
  if (!cached) {
    const isGitRepo = scope.kind !== "non_repo";
    const dossier = isGitRepo
      ? buildDossierPayload({ cwd: workspaceDir, artifactDir, dataDir, conversationId, writeEvidence: false }).payload
      : { evidence: null, viewModel: null };
    const audit = buildAuditPayload({ cwd: workspaceDir, includeUris: true }).payload;
    const doctor = runWorkspaceDoctor({ cwd: workspaceDir });
    const trustStatus = getTrustStatusSnapshot({ cwd: workspaceDir, artifactDir, conversationId }, { dataDir }).structuredContent;
    const intent = trustDir ? readIntentCard(trustDir, conversationId || "default") : null;
    const commands = buildCommandLauncherPayload({ stage: null });
    cached = {
      workspaceDir,
      artifactDir,
      conversationId,
      dossier,
      audit,
      doctor,
      trustStatus,
      intent: intent ? { intent } : {},
      commands,
    };
    if (workbenchCache.size > 16) {
      const oldest = workbenchCache.keys().next().value;
      workbenchCache.delete(oldest);
    }
    workbenchCache.set(cacheKey, cached);
  }

  const latencyMs = Number((performance.now() - t0).toFixed(2));
  if (logStderr) {
    process.stderr.write(
      `[astack-mcp] get_workbench_state cache=${cacheHit ? "warm" : "cold"} latencyMs=${latencyMs} stage=${stage || "none"}\n`,
    );
  }

  return {
    ...cached,
    commands: {
      ...cached.commands,
      activeStageId: mapWorkbenchStageToCatalogId(stage),
    },
    stage,
    tab,
    cacheHit,
    latencyMs,
  };
}
