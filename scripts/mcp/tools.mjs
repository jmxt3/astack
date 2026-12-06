import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  buildAuditPayload,
  buildDossierPayload,
  computeFreshness,
  evaluateIntentScope,
  evaluateRepoTrust,
  formatPipelineRail,
  listEnrolledRepos,
  loadRiskPolicy,
  readEvidenceSnapshot,
  readHeadShaFast,
  readIntentCard,
  readMergedReceipts,
  recordIntentCard,
  recordRollbackReceipt,
  recordVerifierReceipt,
  resolveBaseRef,
  resolvePluginDataDir,
  resolveTrustDir,
  resolveTrustStoreDir,
  resolveWorkspaceScope,
  validateCritiqueDocument,
  validateFindingsDocument,
  validateProofManifest,
} from "../trust/index.mjs";
import { scaffoldRepoPolicies } from "../../skills/setup-astack/scripts/init-repo-policy.mjs";
import { runWorkspaceDoctor } from "../../skills/setup-astack/scripts/setup-banner.mjs";
import {
  buildCommandLauncherPayload,
  COMMAND_CATALOG_PATHS,
  mapWorkbenchStageToCatalogId,
} from "./command-dispatch.mjs";
import { buildUiResourcesFromViews } from "./views.mjs";

const MAX_TEXT_CHARS = 120_000;

function truncateText(text, limit = MAX_TEXT_CHARS) {
  if (typeof text !== "string" || text.length <= limit) return text;
  return `${text.slice(0, limit)}\n\n...(truncated at ${limit} characters)`;
}

const REVIEW_REPORT_TARGETS = Object.freeze({
  findings: { fileName: "findings.json", validate: validateFindingsDocument },
  critique: { fileName: "critique.json", validate: validateCritiqueDocument },
  security: { fileName: "security-findings.json", validate: validateFindingsDocument },
});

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
    description: "Open the full-page AStack Control Tower (read-only) across enrolled repositories.",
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
    description: "Open or update the AStack side-panel Workbench (Rail, Commands, PR Findings, Topology, Doctor & Trust).",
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
      "com.google.antigravity/ui": {
        entrypoints: [
          {
            type: "aux_pane",
            title: "AStack Workbench",
          },
        ],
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
];

function resolveToolConversationId(args = {}) {
  const raw = args.conversationId ?? process.env.ANTIGRAVITY_CONVERSATION_ID ?? "";
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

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
    dataDir: args.dataDir ?? context.dataDir ?? null,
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
          dataDir: args.dataDir ?? context.dataDir ?? null,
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
        ? `Scope: git_unregistered (repoId=${scope.repoId}, Trust OFF)`
        : `Scope: enrolled_repo (repoId=${scope.repoId}, beast=${trust.beastOn ? "on" : "off"}, promotion=${trust.promotionMode}, chain=${trust.chainValid ? "valid" : "BROKEN"})`;

  const text = [
    `HEAD: ${headSha ?? "none"} | Freshness: ${freshness} | Receipts: ${receipts.length} | TrustDir: ${trustDir ?? "none"}`,
    trustLine,
    "",
    rail,
  ].join("\n");

  return {
    content: [{ type: "text", text }],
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

function handleRecordProofManifest(args = {}) {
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
  const rawConv = args.conversationId === undefined || args.conversationId === null ? "" : String(args.conversationId).trim();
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
  const scope = resolveWorkspaceScope(workspaceDir, { checkEnrollment: false });
  if (scope.kind === "non_repo") {
    throw new Error("record_review_report requires an active git repository");
  }
  const spec = REVIEW_REPORT_TARGETS[args.kind];
  if (!spec) {
    throw new Error(`Invalid review report kind "${args.kind}": expected findings, critique, or security`);
  }
  const errors = spec.validate(args.report);
  if (errors.length > 0) {
    throw new Error(`Invalid ${spec.fileName}: ${errors.join("; ")}`);
  }
  const trustDir = resolveTrustDir({ workspaceDir, artifactDir: args.artifactDir || null });
  if (!trustDir) {
    throw new Error("Could not resolve active trust directory");
  }
  fs.mkdirSync(trustDir, { recursive: true });
  const targetPath = path.join(trustDir, spec.fileName);
  const tmpPath = path.join(
    trustDir,
    `${spec.fileName}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
  );
  fs.writeFileSync(tmpPath, `${JSON.stringify(args.report, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, targetPath);

  if (args.kind === "findings" && args.recordReceipt !== false) {
    recordVerifierReceipt({
      trustDir,
      conversationId: "pr-verifier",
      headSha: args.report.headSha?.trim() || readHeadShaFast(workspaceDir),
      verdict: args.report.verdict,
      findingsPath: targetPath,
    });
  }

  const status = args.kind === "critique" ? args.report.position : args.report.verdict;
  const blockingCount =
    args.kind === "critique"
      ? args.report.position === "oppose"
        ? Math.max(1, args.report.smells.length)
        : 0
      : args.report.findings.filter((f) => f.severity === "important").length;

  return {
    content: [
      {
        type: "text",
        text: `Recorded ${spec.fileName} (${status}, ${blockingCount} blocking) at ${targetPath}`,
      },
    ],
    structuredContent: {
      ok: true,
      kind: args.kind,
      status,
      blockingCount,
      targetPath,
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

function statStamp(filePath) {
  if (!filePath) return "none";
  try {
    const st = fs.statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return "missing";
  }
}

function handleGetControlTowerState(args = {}, context = {}) {
  const t0 = performance.now();
  const dataDir = args.dataDir ?? context.dataDir ?? null;
  const conversationId = resolveToolConversationId(args);
  const resolvedDataDir = resolvePluginDataDir({ dataDir });
  const rawRepos = listEnrolledRepos({ dataDir });
  let allWarm = rawRepos.length > 0;

  const repos = rawRepos.map((repo) => {
    const storeDir = resolveTrustStoreDir(repo.repoId, { dataDir });
    const policyPath = repo.activeRoot ? path.join(repo.activeRoot, ".agents", "risk-policy.json") : null;
    const cacheKey = `${resolvedDataDir}::${repo.repoId}::${conversationId || "default"}::${statStamp(path.join(storeDir || "", "settings.json"))}::${statStamp(path.join(storeDir || "", "ledger.jsonl"))}::${statStamp(path.join(storeDir || "", "settings-audit.jsonl"))}::${statStamp(policyPath)}`;
    let evaluation = controlTowerEvalCache.get(cacheKey);
    if (!evaluation) {
      allWarm = false;
      const { policy } = repo.activeRoot
        ? loadRiskPolicy(repo.activeRoot, { baseRef: repo.baseRef || "main" })
        : { policy: undefined };
      evaluation = evaluateRepoTrust({
        repoId: repo.repoId,
        conversationId,
        policy,
        dataDir,
      });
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
      repos,
    },
  };
}

const workbenchCache = new Map();

function getDirtyHash(workspaceDir) {
  try {
    const out = execFileSync("git", ["status", "--porcelain"], {
      cwd: workspaceDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return crypto.createHash("sha256").update(out, "utf8").digest("hex").slice(0, 16);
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

const WORKBENCH_TABS = new Set(["rail", "commands", "findings", "topology", "doctor"]);

function handleGetWorkbenchState(args = {}, context = {}) {
  const t0 = performance.now();
  const workspaceDir = path.resolve(args.cwd || process.cwd());
  const artifactDir = args.artifactDir || null;
  const conversationId = resolveToolConversationId(args);
  const dataDir = args.dataDir ?? context.dataDir ?? null;
  const stage = typeof args.stage === "string" && args.stage.trim() ? args.stage.trim() : null;
  const tab = typeof args.tab === "string" && WORKBENCH_TABS.has(args.tab.trim()) ? args.tab.trim() : null;

  const scope = resolveWorkspaceScope(workspaceDir);
  const repoRoot = scope.repoRoot || workspaceDir;
  const trustDir = resolveTrustDir({ workspaceDir, artifactDir });
  const storeDir = scope.repoId ? resolveTrustStoreDir(scope.repoId, { dataDir }) : null;
  const headSha = readHeadShaFast(workspaceDir) || "no-head";
  const dirtyHash = getDirtyHash(workspaceDir);
  const trustStamps = collectTrustDirStamps(trustDir);
  const storeStamps = storeDir
    ? ["settings.json", "ledger.jsonl", "settings-audit.jsonl"].map((f) => `${f}:${statStamp(path.join(storeDir, f))}`).join("|")
    : "no-store";
  const catalogStamps = COMMAND_CATALOG_PATHS.map((p) => `${path.basename(p)}:${statStamp(p)}`).join("|");
  const cacheKey = `${repoRoot}::${headSha}::${dirtyHash}::${trustStamps}::${storeStamps}::${catalogStamps}::${conversationId || "default"}`;

  let cached = workbenchCache.get(cacheKey);
  const cacheHit = Boolean(cached);
  if (!cached) {
    const isGitRepo = scope.kind !== "non_repo";
    const dossier = isGitRepo
      ? buildDossierPayload({ cwd: workspaceDir, artifactDir, dataDir, conversationId, writeEvidence: false }).payload
      : { evidence: null, viewModel: null };
    const audit = buildAuditPayload({ cwd: workspaceDir, includeUris: true }).payload;
    const doctor = runWorkspaceDoctor({ cwd: workspaceDir });
    const trustStatus = handleGetTrustStatus({ cwd: workspaceDir, artifactDir, conversationId, dataDir }, context).structuredContent;
    const intent = trustDir ? readIntentCard(trustDir, conversationId || "default") : null;
    const commands = buildCommandLauncherPayload({ stage: null });
    cached = {
      workspaceDir,
      artifactDir,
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
  process.stderr.write(
    `[astack-mcp] get_workbench_state cache=${cacheHit ? "warm" : "cold"} latencyMs=${latencyMs} stage=${stage || "none"}\n`,
  );

  return {
    content: [
      {
        type: "text",
        text: `AStack Workbench (${cacheHit ? "warm" : "cold"} ${latencyMs} ms)${stage ? ` · Stage: ${stage}` : ""}`,
      },
    ],
    structuredContent: {
      ...cached,
      commands: {
        ...cached.commands,
        activeStageId: mapWorkbenchStageToCatalogId(stage),
      },
      stage,
      tab,
      cacheHit,
      latencyMs,
    },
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
  const dataDir = args.dataDir ?? context.dataDir ?? null;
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
        return handleRecordProofManifest({ ...args, dataDir: context.dataDir });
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
