import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  OUTCOME_SCORES,
  TRUST_CATEGORIES,
  applyTrustSettingsAction,
  buildAuditPayload,
  buildDossierPayload,
  evaluateIntentScope,
  evaluateRepoTrust,
  listEnrolledRepos,
  loadRiskPolicy,
  persistReviewReport,
  readHeadShaFast,
  readOutcomeLedger,
  readTrustSettings,
  recordIntentCard,
  recordOutcomeWithTrustSync,
  recordRollbackReceipt,
  resolveBaseRef,
  resolveConversationModePath,
  resolvePluginDataDir,
  resolveTrustDir,
  resolveTrustStoreDir,
  resolveWorkspaceScope,
  validateProofManifest,
} from "../trust/index.mjs";
import { attachControlTowerInsights } from "./control-tower-insights.mjs";
import { scaffoldRepoPolicies } from "../../skills/setup-astack/scripts/init-repo-policy.mjs";
import { runWorkspaceDoctor } from "../../skills/setup-astack/scripts/setup-banner.mjs";
import { buildUiResourcesFromViews } from "./views.mjs";
import {
  getTrustStatusSnapshot,
  getWorkbenchState,
  invalidateWorkbenchCache,
  resolveToolConversationId,
  statStamp,
} from "./workbench-state.mjs";

export { getWorkbenchState };

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PLUGIN_HOOKS_PATH = path.join(PLUGIN_ROOT, "hooks.json");
const PLUGIN_HOOKS_URI = pathToFileURL(PLUGIN_HOOKS_PATH).href;
const MAX_TEXT_CHARS = 120_000;

function truncateText(text, limit = MAX_TEXT_CHARS) {
  if (typeof text !== "string" || text.length <= limit) return text;
  return `${text.slice(0, limit)}\n\n...(truncated at ${limit} characters)`;
}

export const UI_RESOURCES = buildUiResourcesFromViews();

export const TOOL_DEFINITIONS = [
  {
    name: "compile_pr_dossier",
    title: "Compile PR Review Dossier",
    description:
      "Compile a Blast-Radius Risk Tier evidence snapshot, Guided Reading clusters, recent verification checks, and optional PR verifier findings for a git repository.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string", description: "Target git repository directory (defaults to current working directory)." },
        baseRef: { type: "string", description: "Base git ref to compare against (auto-detected if omitted)." },
        headRef: { type: "string", description: "Head git ref (defaults to HEAD)." },
        artifactDir: { type: "string", description: "Optional conversation artifact directory containing receipts and findings.json." },
        conversationId: { type: "string", description: "Optional conversation identifier for per-chat Auto Mode lookup." },
        findingsPath: { type: "string", description: "Optional path to pr-verifier findings.json." },
        critiquePath: { type: "string", description: "Optional path to design-critic critique.json." },
        securityFindingsPath: { type: "string", description: "Optional path to security-auditor security-findings.json." },
        unattended: { type: "boolean", description: "Treat the run as an unattended factory run for load-bearing test checks." },
        pendingHumanReviews: { type: "integer", minimum: 0, description: "Number of open human-gated PRs for back-pressure assessment." },
        format: { type: "string", enum: ["antigravity", "github"], description: "Rendered dossier format." },
        screenshots: { type: "array", items: { type: "string" }, description: "Optional screenshot paths to embed." },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/pr-dossier.html",
        visibility: ["model", "app"],
      },
    },
  },
  {
    name: "audit_architecture",
    title: "Audit Repository Architecture",
    description:
      "Scan the repository against .agents/boundaries.json import rules, banned patterns, Ousterhout shallow module thresholds, and workaround comments.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string", description: "Target repository directory (defaults to current working directory)." },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/arch-audit.html",
        visibility: ["model", "app"],
      },
    },
  },
  {
    name: "doctor_workspace",
    title: "Doctor AStack Workspace",
    description:
      "Run read-only AStack environment and repository health diagnostics (Node version, verify-* skill freshness, hooks.json split defaults, policies, model routing, and git worktrees).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string", description: "Target repository directory (defaults to current working directory)." },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/doctor.html",
        visibility: ["model", "app"],
      },
    },
  },
  {
    name: "get_trust_status",
    title: "Get Trust & Pipeline Status",
    description:
      "Read merged execution receipts, HEAD SHA, verification freshness, risk policy gates, and deterministic 6-stage AStack pipeline rail.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string", description: "Target repository directory (defaults to current working directory)." },
        artifactDir: { type: "string", description: "Optional artifact directory containing astack-trust/." },
        conversationId: { type: "string", description: "Optional conversation identifier for per-chat Auto Mode lookup." },
        playbook: { type: "string", description: "Playbook label shown in the pipeline rail (defaults to feature)." },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/trust.html",
        visibility: ["model", "app"],
      },
    },
  },
  {
    name: "record_proof_manifest",
    title: "Record Proof Manifest",
    description:
      "Validate and atomically write proof-manifest.json into the active session trust directory.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["manifest"],
      properties: {
        cwd: { type: "string", description: "Target repository directory (defaults to current working directory)." },
        artifactDir: { type: "string", description: "Optional artifact directory containing astack-trust/." },
        manifest: { type: "object", description: "Validated proof-manifest.json object matching proof-manifest-schema." },
      },
    },
  },
  {
    name: "declare_intent",
    title: "Declare Pre-Write Intent Card",
    description:
      "Record a structured pre-write Intent Card (goal, affected globs, assumptions, edge cases, rollback plan, and predicted risk) in the active trust directory before modifying code.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["goal", "affectedGlobs", "rollbackPlan"],
      properties: {
        cwd: { type: "string", description: "Target git repository directory (defaults to current working directory)." },
        artifactDir: { type: "string", description: "Optional artifact directory containing astack-trust/." },
        conversationId: { type: "string", description: "Conversation identifier (defaults to 'default')." },
        goal: { type: "string", description: "Concise statement of the intended change." },
        affectedGlobs: { type: "array", items: { type: "string" }, description: "Repo-relative globs bounding allowed edits." },
        assumptions: { type: "array", items: { type: "string" }, description: "Key assumptions checked before editing." },
        edgeCases: { type: "array", items: { type: "string" }, description: "Boundary conditions and failure paths to test." },
        rollbackPlan: { type: "string", description: "Concrete undo command or rollback procedure." },
        predictedRisk: { description: "Predicted risk score in [0, 1] or label (low, medium, high, critical)." },
        category: { type: "string", enum: ["docs", "tests", "ui", "skills", "tooling", "core", "governance"] },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/intent.html",
        visibility: ["model", "app"],
      },
    },
  },
  {
    name: "open_tla_viewer",
    title: "AStack TLA+ Viewer",
    description: "Open a .tla formal specification in AStack's interactive TLA+ outline and editor view.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        file: {
          type: "object",
          properties: {
            name: { type: "string" },
            resourceUri: { type: "string" },
          },
        },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/tla-viewer.html",
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          {
            type: "file",
            title: "AStack TLA+ Viewer",
            extensions: [".tla"],
          },
        ],
      },
    },
  },
  {
    name: "get_dossier_detail",
    title: "Get Full PR Dossier Detail",
    description: "App-only helper returning full dossier clusters and verifier findings for inline card expansion.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string" },
        baseRef: { type: "string" },
        headRef: { type: "string" },
        artifactDir: { type: "string" },
        findingsPath: { type: "string" },
        critiquePath: { type: "string" },
        securityFindingsPath: { type: "string" },
        unattended: { type: "boolean" },
        pendingHumanReviews: { type: "integer", minimum: 0 },
        format: { type: "string", enum: ["antigravity", "github"] },
        screenshots: { type: "array", items: { type: "string" } },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  {
    name: "record_review_report",
    title: "Record Pre-PR Review Report",
    description:
      "Validate and atomically persist findings.json, critique.json, or security-findings.json inside astack-trust/ without emitting raw JSON chat artifact cards.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "report"],
      properties: {
        cwd: { type: "string", description: "Target git repository directory (defaults to current working directory)." },
        artifactDir: { type: "string", description: "Optional conversation artifact directory containing astack-trust/." },
        kind: { type: "string", enum: ["findings", "critique", "security"] },
        report: { type: "object", description: "Validated Stage 5 evaluator JSON report." },
        recordReceipt: {
          type: "boolean",
          description: "When kind is 'findings', sync a verifier receipt (default true).",
        },
      },
    },
  },
  {
    name: "scaffold_repo_policies",
    title: "Scaffold Repo Trust Policies",
    description: "App-only helper to idempotently scaffold .agents/risk-policy.json, boundaries.json, REVIEW.md, and GLOSSARY.md.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string" },
        dryRun: { type: "boolean" },
        targets: { type: "array", items: { type: "string" } },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  {
    name: "open_proof_viewer",
    title: "AStack Proof Viewer",
    description: "Verify SHA-256 integrity and open a portable .astack-proof snapshot in AStack's dossier viewer.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        file: {
          type: "object",
          properties: {
            name: { type: "string" },
            resourceUri: { type: "string" },
          },
        },
        cwd: { type: "string" },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/proof-viewer.html",
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          {
            type: "file",
            title: "AStack Proof Viewer",
            extensions: [".astack-proof"],
          },
        ],
      },
    },
  },
  {
    name: "open_astack_control_tower",
    title: "AStack Control Tower",
    description: "Open the full-page interactive AStack Control Tower across enrolled repositories.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        repoId: { type: "string", description: "Optional repository ID to focus." },
        conversationId: { type: "string" },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/control-tower.html",
        visibility: ["model", "app"],
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          {
            type: "global",
            title: "AStack Control Tower",
          },
        ],
      },
    },
  },
  {
    name: "get_control_tower_state",
    title: "Get Control Tower State",
    description: "App-only read-only snapshot of enrolled repositories, trust matrices, and hash-chain health.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        repoId: { type: "string" },
        conversationId: { type: "string" },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  {
    name: "open_astack_workbench",
    title: "AStack Workbench",
    description: "Open or update the AStack Workbench (Rail, Commands, PR Findings, Topology, Doctor & Trust).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string" },
        artifactDir: { type: "string" },
        conversationId: { type: "string" },
        stage: { type: "string", description: "Active pipeline stage label (e.g. '3. Build & Guard')." },
        tab: {
          type: "string",
          enum: ["rail", "commands", "findings", "topology", "doctor"],
          description: "Optional initial Workbench tab to focus.",
        },
      },
    },
    _meta: {
      ui: {
        resourceUri: "ui://astack/workbench.html",
        visibility: ["model", "app"],
      },
    },
  },
  {
    name: "get_workbench_state",
    title: "Get AStack Workbench State",
    description: "App-only cached aggregator returning dossier, architecture topology, intent, doctor, trust status, and command launcher.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cwd: { type: "string" },
        artifactDir: { type: "string" },
        conversationId: { type: "string" },
        stage: { type: "string" },
        tab: {
          type: "string",
          enum: ["rail", "commands", "findings", "topology", "doctor"],
          description: "Optional Workbench tab to focus.",
        },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  {
    name: "save_tla_draft",
    title: "Save Keyed TLA+ Studio Draft",
    description: "App-only helper storing debounced .tla edits keyed by fileName and SHA-256 of loaded source.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["fileName", "sourceHash"],
      properties: {
        fileName: { type: "string" },
        sourceHash: { type: "string" },
        draftContent: { type: ["string", "null"] },
        clear: { type: "boolean" },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  {
    name: "load_tla_draft",
    title: "Load Keyed TLA+ Studio Draft",
    description: "App-only helper retrieving a cached .tla draft matching fileName and loaded source SHA-256.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["fileName", "sourceHash"],
      properties: {
        fileName: { type: "string" },
        sourceHash: { type: "string" },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  {
    name: "apply_trust_settings",
    title: "Apply Control Tower Trust Settings",
    description:
      "App-only mutation tool updating human trust settings (promotion mode, category ceilings, manual promotions, auto undo, or per-conversation Auto Mode) with settings-audit logging.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoId"],
      properties: {
        repoId: { type: "string", description: "Enrolled repository ID." },
        conversationId: { type: "string", description: "Optional conversation identifier for Auto Mode toggles." },
        promotionMode: { type: "string", enum: ["manual", "auto"] },
        setCeiling: {
          type: "object",
          additionalProperties: false,
          required: ["category", "ceiling"],
          properties: {
            category: { type: "string", enum: [...TRUST_CATEGORIES] },
            ceiling: { type: "integer", minimum: 1, maximum: 3 },
          },
        },
        promoteCategory: { type: "string", enum: [...TRUST_CATEGORIES] },
        undoAutoPromo: { type: "boolean" },
        beastOn: { type: "boolean" },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  {
    name: "record_trust_outcome",
    title: "Record Control Tower Trust Outcome",
    description:
      "App-only mutation tool appending a verified outcome into the repository hash chain and syncing Earned Trust settings.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoId", "category", "outcome"],
      properties: {
        repoId: { type: "string", description: "Enrolled repository ID." },
        category: { type: "string", enum: [...TRUST_CATEGORIES] },
        outcome: { type: "string", enum: Object.keys(OUTCOME_SCORES) },
        headSha: { type: "string", description: "Optional 40-hex commit SHA (defaults to current HEAD of activeRoot)." },
        predictedR: { type: "number", minimum: 0, maximum: 1 },
        prNumber: { type: "integer", minimum: 1 },
        note: { type: "string" },
        conversationId: { type: "string" },
      },
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
];

function handleCompilePrDossier(args = {}, context = {}) {
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const conversationId = resolveToolConversationId(args);
  const { markdown, payload } = buildDossierPayload({
    cwd: workspaceDir,
    baseRef: args.baseRef,
    headRef: args.headRef || "HEAD",
    artifactDir: args.artifactDir || null,
    findingsPath: args.findingsPath || null,
    critiquePath: args.critiquePath || null,
    securityFindingsPath: args.securityFindingsPath || null,
    unattended: typeof args.unattended === "boolean" ? args.unattended : undefined,
    pendingHumanReviews:
      typeof args.pendingHumanReviews === "number" && Number.isFinite(args.pendingHumanReviews)
        ? args.pendingHumanReviews
        : undefined,
    format: args.format || "antigravity",
    screenshots: Array.isArray(args.screenshots) ? args.screenshots : [],
    dataDir: context.dataDir ?? null,
    conversationId,
  });

  return {
    content: [{ type: "text", text: truncateText(markdown) }],
    structuredContent: payload,
  };
}

function handleAuditArchitecture(args = {}) {
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const { markdown, payload } = buildAuditPayload({ cwd: workspaceDir, includeUris: true });
  return {
    content: [{ type: "text", text: truncateText(markdown) }],
    structuredContent: payload,
  };
}

function handleDoctorWorkspace(args = {}) {
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const report = runWorkspaceDoctor({ cwd: workspaceDir });
  const lines = [
    `# AStack Workspace Doctor (${report.ok ? "OK" : "WARNINGS"})`,
    "",
    `- Workspace: ${report.workspace} (${report.cwd})`,
    "",
    "| Check | Status | Detail |",
    "|---|---|---|",
    ...report.checks.map((c) => `| \`${c.id}\` | \`${c.status}\` | ${c.detail} |`),
  ];
  return {
    content: [{ type: "text", text: lines.join("\n") }],
    structuredContent: report,
  };
}

function handleGetTrustStatus(args = {}, context = {}) {
  const { text, structuredContent } = getTrustStatusSnapshot(args, { dataDir: context.dataDir ?? null });
  return {
    content: [{ type: "text", text }],
    structuredContent,
  };
}

function handleRecordProofManifest(args = {}, _context = {}) {
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const manifest = args.manifest;
  const errors = validateProofManifest(manifest);
  if (errors.length > 0) {
    throw new Error(`Invalid proof-manifest.json: ${errors.join("; ")}`);
  }
  const trustDir = resolveTrustDir({ workspaceDir, artifactDir: args.artifactDir || null });
  if (!trustDir) {
    throw new Error("Could not resolve active trust directory");
  }
  fs.mkdirSync(trustDir, { recursive: true });
  const targetPath = path.join(trustDir, "proof-manifest.json");
  const tmpPath = path.join(
    trustDir,
    `proof-manifest.json.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
  );
  fs.writeFileSync(tmpPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, targetPath);

  return {
    content: [{ type: "text", text: `Recorded valid proof-manifest.json at ${targetPath}` }],
    structuredContent: {
      ok: true,
      targetPath,
      schemaVersion: manifest.schemaVersion,
    },
  };
}

function handleDeclareIntent(args = {}) {
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const scope = resolveWorkspaceScope(workspaceDir, { checkEnrollment: false });
  if (scope.kind === "non_repo") {
    throw new Error("declare_intent requires an active git repository");
  }
  const trustDir = resolveTrustDir({ workspaceDir, artifactDir: args.artifactDir || null });
  if (!trustDir) {
    throw new Error("Could not resolve active trust directory");
  }
  const rawConv = resolveToolConversationId(args) ?? "";
  if (rawConv && (/[\\/\0]/.test(rawConv) || rawConv.includes("..") || rawConv === ".")) {
    throw new Error("Invalid conversationId: path separators and traversal segments are forbidden");
  }
  const conversationId = rawConv || "default";
  const headSha = readHeadShaFast(workspaceDir);
  const { intent, targetPath } = recordIntentCard({
    trustDir,
    conversationId,
    headSha,
    card: {
      goal: args.goal,
      affectedGlobs: args.affectedGlobs,
      assumptions: args.assumptions,
      edgeCases: args.edgeCases,
      rollbackPlan: args.rollbackPlan,
      predictedRisk: args.predictedRisk,
      category: args.category,
    },
  });
  recordRollbackReceipt({
    trustDir,
    conversationId,
    headSha,
    plan: intent.rollbackPlan,
  });
  const scopeCheck = evaluateIntentScope(intent, []);
  return {
    content: [
      {
        type: "text",
        text: `Recorded Intent Card (${intent.category}, ${intent.affectedGlobs.length} glob(s), wideScope=${scopeCheck.wideScope}) at ${targetPath}. Rollback: ${intent.rollbackPlan}`,
      },
    ],
    structuredContent: {
      ok: true,
      targetPath,
      intent,
      wideScope: scopeCheck.wideScope,
      wideScopeReason: scopeCheck.wideScopeReason,
    },
  };
}

function handleRecordReviewReport(args = {}) {
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const saved = persistReviewReport({
    kind: args.kind,
    report: args.report,
    workspaceDir,
    artifactDir: args.artifactDir || null,
    recordReceipt: args.recordReceipt !== false,
  });

  return {
    content: [
      {
        type: "text",
        text: `Recorded ${saved.fileName} (${saved.status}, ${saved.blockingCount} blocking) at ${saved.targetPath}`,
      },
    ],
    structuredContent: {
      ok: true,
      kind: saved.kind,
      status: saved.status,
      blockingCount: saved.blockingCount,
      targetPath: saved.targetPath,
    },
  };
}

function handleOpenTlaViewer(args = {}) {
  const fileInfo = args?.file && typeof args.file === "object" ? args.file : {};
  const name = typeof fileInfo.name === "string" && fileInfo.name ? fileInfo.name : "Specification.tla";
  const resourceUri = typeof fileInfo.resourceUri === "string" ? fileInfo.resourceUri : null;
  const text = resourceUri
    ? `Opened TLA+ specification ${name} (${resourceUri})`
    : "Opened AStack TLA+ Viewer with empty selection.";
  return {
    content: [{ type: "text", text }],
    structuredContent: {
      file: { name, resourceUri },
    },
  };
}

function handleOpenProofViewer(args = {}) {
  const fileInfo = args?.file && typeof args.file === "object" ? args.file : {};
  const name = typeof fileInfo.name === "string" && fileInfo.name ? fileInfo.name : "snapshot.astack-proof";
  const resourceUri = typeof fileInfo.resourceUri === "string" ? fileInfo.resourceUri : null;
  let localHeadSha = null;
  if (typeof args?.cwd === "string" && args.cwd.trim()) {
    localHeadSha = readHeadShaFast(path.resolve(args.cwd));
  }
  const text = resourceUri
    ? `Opened AStack Proof Viewer for ${name} (${resourceUri})`
    : "Opened AStack Proof Viewer.";
  return {
    content: [{ type: "text", text }],
    structuredContent: {
      file: { name, resourceUri },
      localHeadSha,
    },
  };
}

const controlTowerEvalCache = new Map();

function readTrustGateEnabled() {
  try {
    const parsed = JSON.parse(fs.readFileSync(PLUGIN_HOOKS_PATH, "utf8"));
    return parsed?.["astack-trust-gate"]?.enabled === true;
  } catch {
    return false;
  }
}

function handleGetControlTowerState(args = {}, context = {}) {
  const t0 = performance.now();
  const dataDir = context.dataDir ?? null;
  const conversationId = resolveToolConversationId(args);
  const resolvedDataDir = resolvePluginDataDir({ dataDir });
  const trustGateEnabled = readTrustGateEnabled();
  const rawRepos = listEnrolledRepos({ dataDir });
  let allWarm = rawRepos.length > 0;

  const utcDay = new Date().toISOString().slice(0, 10);
  const repos = rawRepos.map((repo) => {
    const storeDir = resolveTrustStoreDir(repo.repoId, { dataDir });
    const policyPath = repo.activeRoot ? path.join(repo.activeRoot, ".agents", "risk-policy.json") : null;
    const sessionPath = resolveConversationModePath(repo.repoId, conversationId || "default", { dataDir })?.modePath;
    const repoHead = repo.activeRoot ? readHeadShaFast(repo.activeRoot) || "no-head" : "no-root";
    const cacheKey = `${utcDay}::${resolvedDataDir}::${repo.repoId}::${conversationId || "default"}::${repoHead}::${statStamp(path.join(storeDir || "", "settings.json"))}::${statStamp(path.join(storeDir || "", "ledger.jsonl"))}::${statStamp(path.join(storeDir || "", "settings-audit.jsonl"))}::${statStamp(sessionPath)}::${statStamp(policyPath)}`;
    let evaluation = controlTowerEvalCache.get(cacheKey);
    if (!evaluation) {
      allWarm = false;
      const baseRef = repo.baseRef || (repo.activeRoot ? resolveBaseRef(repo.activeRoot) : null) || "main";
      const { policy } = repo.activeRoot
        ? loadRiskPolicy(repo.activeRoot, { baseRef })
        : { policy: undefined };
      const nowMs = Date.now();
      const baseEval = evaluateRepoTrust({
        repoId: repo.repoId,
        conversationId,
        policy,
        dataDir,
        includeHistory: true,
        nowMs,
      });
      const ledger = readOutcomeLedger(repo.repoId, { dataDir });
      const settingsRes = readTrustSettings(repo.repoId, { dataDir });
      evaluation = attachControlTowerInsights(baseEval, ledger.entries, settingsRes.settings, nowMs);
      if (controlTowerEvalCache.size > 64) {
        const firstKey = controlTowerEvalCache.keys().next().value;
        controlTowerEvalCache.delete(firstKey);
      }
      controlTowerEvalCache.set(cacheKey, evaluation);
    }
    return {
      ...repo,
      evaluation,
    };
  });

  const selectedRepoId =
    typeof args.repoId === "string" && repos.some((r) => r.repoId === args.repoId)
      ? args.repoId
      : repos[0]?.repoId || null;
  const latencyMs = Number((performance.now() - t0).toFixed(2));
  process.stderr.write(
    `[astack-mcp] get_control_tower_state cache=${allWarm ? "warm" : "cold"} latencyMs=${latencyMs} repos=${repos.length}\n`,
  );

  const summaryText = repos.length
    ? `Control Tower: ${repos.length} enrolled repo(s), chains=${repos.filter((r) => r.chainValid).length}/${repos.length} valid (${latencyMs} ms).`
    : `Control Tower: 0 enrolled repositories found under ${resolvedDataDir}.`;

  return {
    content: [{ type: "text", text: summaryText }],
    structuredContent: {
      selectedRepoId,
      latencyMs,
      cacheHit: allWarm,
      trustGateEnabled,
      hooksPath: PLUGIN_HOOKS_PATH,
      hooksUri: PLUGIN_HOOKS_URI,
      repos,
    },
  };
}

function resolveEnrolledRepoStrict(repoId, { dataDir = null } = {}) {
  if (typeof repoId !== "string" || !repoId.trim()) {
    throw new Error("repoId is required");
  }
  const normalizedId = repoId.trim().toLowerCase();
  const repo = listEnrolledRepos({ dataDir }).find((r) => r.repoId === normalizedId);
  if (!repo) {
    throw new Error(`Enrolled repository "${normalizedId}" not found in trust store.`);
  }
  if (!repo.activeRoot) {
    throw new Error(`Enrolled repository "${normalizedId}" has no accessible activeRoot; refusing mutation.`);
  }
  const baseRef = repo.baseRef || resolveBaseRef(repo.activeRoot);
  const policyRes = loadRiskPolicy(repo.activeRoot, { baseRef });
  if (!policyRes.present || policyRes.error) {
    throw new Error(
      `Failed to load base-branch .agents/risk-policy.json for "${normalizedId}": ${policyRes.error || "policy absent on base ref"}`,
    );
  }
  const scope = resolveWorkspaceScope(repo.activeRoot, { baseRef });
  if (scope.kind !== "enrolled_repo") {
    throw new Error(`Repository "${normalizedId}" is not currently enrolled on base branch "${baseRef || "unknown"}".`);
  }
  return { repo, scope, policy: policyRes.policy, baseRef };
}

function invalidateTrustAndWorkbenchCaches() {
  controlTowerEvalCache.clear();
  invalidateWorkbenchCache();
}

function handleApplyTrustSettings(args = {}, context = {}) {
  const dataDir = context.dataDir ?? null;
  const conversationId = resolveToolConversationId(args);
  const { repo, policy } = resolveEnrolledRepoStrict(args.repoId, { dataDir });

  const action = {};
  if (args.promotionMode !== undefined) {
    action.promotionMode = args.promotionMode;
  }
  if (args.setCeiling !== undefined) {
    if (!args.setCeiling || typeof args.setCeiling !== "object" || Array.isArray(args.setCeiling)) {
      throw new Error("setCeiling must be an object with { category, ceiling }");
    }
    const extraKeys = Object.keys(args.setCeiling).filter((k) => k !== "category" && k !== "ceiling");
    if (extraKeys.length > 0) {
      throw new Error(`Unexpected setCeiling field(s): ${extraKeys.join(", ")}`);
    }
    const { category, ceiling } = args.setCeiling;
    if (typeof category !== "string" || !TRUST_CATEGORIES.includes(category)) {
      throw new Error(`Invalid setCeiling.category: ${String(category)}`);
    }
    if (typeof ceiling !== "number" || !Number.isInteger(ceiling) || ceiling < 1 || ceiling > 3) {
      throw new Error("setCeiling.ceiling must be an integer 1, 2, or 3");
    }
    if (category === "governance" && ceiling > 2) {
      throw new Error("governance ceiling cannot exceed L2");
    }
    action.setCeiling = { category, ceiling };
  }
  if (args.promoteCategory !== undefined) {
    if (typeof args.promoteCategory !== "string" || !TRUST_CATEGORIES.includes(args.promoteCategory)) {
      throw new Error(`Invalid promoteCategory: ${String(args.promoteCategory)}`);
    }
    action.promoteCategory = args.promoteCategory;
  }
  if (args.undoAutoPromo === true) {
    action.undoAutoPromo = true;
  }
  if (typeof args.beastOn === "boolean") {
    action.beastOn = args.beastOn;
  }
  if (Object.keys(action).length === 0) {
    throw new Error("At least one trust settings mutation field is required.");
  }

  const res = applyTrustSettingsAction({
    repoId: repo.repoId,
    conversationId,
    policy,
    action,
    source: "control_tower",
    dataDir,
  });
  invalidateTrustAndWorkbenchCaches();

  const refreshed = handleGetControlTowerState({ repoId: repo.repoId, conversationId: conversationId ?? undefined }, context);
  return {
    content: [{ type: "text", text: `Applied Control Tower trust settings for ${repo.name} (${repo.repoId}).` }],
    structuredContent: {
      ok: true,
      repoId: repo.repoId,
      source: "control_tower",
      settings: res.settings,
      trust: res.trust,
      controlTower: refreshed.structuredContent,
    },
  };
}

function handleRecordTrustOutcome(args = {}, context = {}) {
  const dataDir = context.dataDir ?? null;
  const conversationId = resolveToolConversationId(args);
  const { repo, scope, policy, baseRef } = resolveEnrolledRepoStrict(args.repoId, { dataDir });

  if (typeof args.category !== "string" || !TRUST_CATEGORIES.includes(args.category)) {
    throw new Error(`Invalid category: ${String(args.category)}`);
  }
  if (typeof args.outcome !== "string" || !Object.hasOwn(OUTCOME_SCORES, args.outcome)) {
    throw new Error(`Invalid outcome: ${String(args.outcome)}`);
  }
  const headSha =
    (typeof args.headSha === "string" && args.headSha.trim()) || readHeadShaFast(repo.activeRoot);
  if (!headSha) {
    throw new Error(`Cannot record outcome for "${repo.repoId}": unable to resolve commit headSha.`);
  }
  const predictedR = args.predictedR === undefined ? 0 : Number(args.predictedR);
  if (!Number.isFinite(predictedR) || predictedR < 0 || predictedR > 1) {
    throw new Error("predictedR must be a number in [0, 1]");
  }
  let prNumber = null;
  if (args.prNumber !== undefined) {
    if (typeof args.prNumber !== "number" || !Number.isInteger(args.prNumber) || args.prNumber < 1) {
      throw new Error("prNumber must be a positive integer");
    }
    prNumber = args.prNumber;
  }

  const res = recordOutcomeWithTrustSync({
    workspaceDir: repo.activeRoot,
    scope,
    policy,
    category: args.category,
    outcome: args.outcome,
    headSha,
    predictedR,
    prNumber,
    source: "control_tower",
    note: typeof args.note === "string" ? args.note : "",
    dataDir,
    baseRef,
    conversationId,
  });
  invalidateTrustAndWorkbenchCaches();

  const refreshed = handleGetControlTowerState({ repoId: repo.repoId, conversationId: conversationId ?? undefined }, context);
  return {
    content: [
      {
        type: "text",
        text: `Recorded ${args.outcome} for ${repo.name} (${args.category}) via Control Tower.`,
      },
    ],
    structuredContent: {
      ok: true,
      repoId: repo.repoId,
      source: "control_tower",
      duplicate: Boolean(res.duplicate),
      entry: res.entry,
      trust: res.trust,
      controlTower: refreshed.structuredContent,
    },
  };
}

function handleGetWorkbenchState(args = {}, context = {}) {
  const structuredContent = getWorkbenchState(args, { dataDir: context.dataDir ?? null, logStderr: true });
  return {
    content: [
      {
        type: "text",
        text: `AStack Workbench (${structuredContent.cacheHit ? "warm" : "cold"} ${structuredContent.latencyMs} ms)${structuredContent.stage ? ` · Stage: ${structuredContent.stage}` : ""}`,
      },
    ],
    structuredContent,
  };
}

function resolveTlaDraftPath(args = {}, context = {}) {
  const rawName = typeof args.fileName === "string" ? args.fileName.trim() : "";
  if (!rawName || /[\\/\0]/.test(rawName) || rawName.includes("..") || rawName === ".") {
    throw new Error("Invalid fileName for TLA+ draft (basename only; separators and traversal forbidden)");
  }
  const sourceHash = typeof args.sourceHash === "string" ? args.sourceHash.trim().toLowerCase() : "";
  if (!/^[0-9a-f]{64}$/.test(sourceHash)) {
    throw new Error("Invalid sourceHash for TLA+ draft (expected 64-hex SHA-256 digest)");
  }
  const dataDir = context.dataDir ?? null;
  const baseDir = resolvePluginDataDir({ dataDir });
  const draftsDir = path.join(baseDir, "tla-drafts");
  const safeName = rawName.replace(/[^A-Za-z0-9._-]/g, "_");
  return {
    fileName: rawName,
    sourceHash,
    draftsDir,
    draftPath: path.join(draftsDir, `${safeName}.${sourceHash}.json`),
  };
}

function handleSaveTlaDraft(args = {}, context = {}) {
  const { fileName, sourceHash, draftsDir, draftPath } = resolveTlaDraftPath(args, context);
  if (args.clear === true || args.draftContent === null || args.draftContent === undefined) {
    if (fs.existsSync(draftPath)) {
      fs.unlinkSync(draftPath);
    }
    return {
      content: [{ type: "text", text: `Cleared TLA+ draft for ${fileName} (${sourceHash.slice(0, 8)})` }],
      structuredContent: { ok: true, cleared: true, fileName, sourceHash },
    };
  }
  if (typeof args.draftContent !== "string") {
    throw new Error("draftContent must be a string or null");
  }
  fs.mkdirSync(draftsDir, { recursive: true });
  const record = {
    schemaVersion: 1,
    fileName,
    sourceHash,
    draftContent: args.draftContent,
    updatedAt: new Date().toISOString(),
  };
  const tmpPath = `${draftPath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(record, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, draftPath);
  return {
    content: [{ type: "text", text: `Saved TLA+ draft for ${fileName} (${sourceHash.slice(0, 8)})` }],
    structuredContent: { ok: true, fileName, sourceHash, draftPath },
  };
}

function handleLoadTlaDraft(args = {}, context = {}) {
  const { fileName, sourceHash, draftPath } = resolveTlaDraftPath(args, context);
  if (!fs.existsSync(draftPath)) {
    return {
      content: [{ type: "text", text: `No draft for ${fileName} (${sourceHash.slice(0, 8)})` }],
      structuredContent: { found: false, fileName, sourceHash },
    };
  }
  const parsed = JSON.parse(fs.readFileSync(draftPath, "utf8"));
  return {
    content: [{ type: "text", text: `Loaded TLA+ draft for ${fileName} (${sourceHash.slice(0, 8)})` }],
    structuredContent: {
      found: true,
      fileName,
      sourceHash,
      draftContent: parsed.draftContent,
      updatedAt: parsed.updatedAt ?? null,
    },
  };
}

/**
 * Returns true if a tool is restricted to MCP App UI clients (`visibility: ["app"]` without `"model"`, or `type: "file"` entrypoint).
 */
export function isUiOnlyTool(def) {
  const visibility = def?._meta?.ui?.visibility;
  if (Array.isArray(visibility) && visibility.includes("app") && !visibility.includes("model")) {
    return true;
  }
  const entrypoints = [
    ...(Array.isArray(def?._meta?.["com.google.antigravity/ui"]?.entrypoints)
      ? def._meta["com.google.antigravity/ui"].entrypoints
      : []),
    ...(Array.isArray(def?._meta?.ui?.entrypoints) ? def._meta.ui.entrypoints : []),
  ];
  return entrypoints.some((ep) => ep?.type === "file");
}

/**
 * Returns tool definitions visible to the current MCP client context (`uiSupported` fail-closed).
 */
export function listToolsForContext(context = {}) {
  if (context?.uiSupported === true) {
    return TOOL_DEFINITIONS;
  }
  return TOOL_DEFINITIONS.filter((def) => !isUiOnlyTool(def));
}

/**
 * Dispatches an MCP `tools/call` invocation to AStack's pure-ESM domain facade.
 */
export function dispatchToolCall(name, args = {}, context = {}) {
  try {
    switch (name) {
      case "compile_pr_dossier":
      case "get_dossier_detail":
        return handleCompilePrDossier(args, context);
      case "audit_architecture":
        return handleAuditArchitecture(args);
      case "doctor_workspace":
        return handleDoctorWorkspace(args);
      case "get_trust_status":
        return handleGetTrustStatus(args, context);
      case "record_proof_manifest":
        return handleRecordProofManifest(args, context);
      case "record_review_report":
        return handleRecordReviewReport(args);
      case "declare_intent":
        return handleDeclareIntent(args);
      case "open_tla_viewer":
        return handleOpenTlaViewer(args);
      case "open_proof_viewer":
        return handleOpenProofViewer(args);
      case "open_astack_control_tower":
      case "get_control_tower_state":
        return handleGetControlTowerState(args, context);
      case "apply_trust_settings":
        return handleApplyTrustSettings(args, context);
      case "record_trust_outcome":
        return handleRecordTrustOutcome(args, context);
      case "open_astack_workbench":
      case "get_workbench_state":
        return handleGetWorkbenchState(args, context);
      case "save_tla_draft":
        return handleSaveTlaDraft(args, context);
      case "load_tla_draft":
        return handleLoadTlaDraft(args, context);
      case "scaffold_repo_policies": {
        const res = scaffoldRepoPolicies({
          cwd: args.cwd || process.cwd(),
          dryRun: Boolean(args.dryRun),
          targets: Array.isArray(args.targets) ? args.targets : undefined,
        });
        return {
          content: [{ type: "text", text: JSON.stringify(res, null, 2) }],
          structuredContent: res,
        };
      }
      default:
        return {
          isError: true,
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
        };
    }
  } catch (err) {
    return {
      isError: true,
      content: [{ type: "text", text: `Error in ${name}: ${err.message}` }],
    };
  }
}
