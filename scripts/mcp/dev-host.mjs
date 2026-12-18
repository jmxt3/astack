#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  OUTCOME_SCORES,
  TRUST_CATEGORIES,
  buildDossierViewModel,
  evaluateCategoryState,
} from "../trust/index.mjs";
import { attachControlTowerInsights } from "./control-tower-insights.mjs";
import { renderStaticHtml } from "./render-static.mjs";
import { VIEWS, getViewById } from "./views.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../..");
const FIXTURES_DIR = path.join(ROOT_DIR, "scripts", "test", "fixtures", "views");
const UI_DIR = path.join(__dirname, "ui");

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function readFixture(viewId) {
  const safeId = path.basename(String(viewId || ""));
  const candidate = path.join(FIXTURES_DIR, `${safeId}.json`);
  if (fs.existsSync(candidate)) {
    return JSON.parse(fs.readFileSync(candidate, "utf8"));
  }
  return {};
}

function buildDossierScenario(scenario) {
  if (!scenario || scenario === "default") return readFixture("pr-dossier");
  const headSha = "6ca4751000000000000000000000000000000000";
  const makeClusters = (files) => [
    {
      id: "core-domain",
      title: "2. Core State and Domain",
      files: files.map((f) => f.path),
      additions: files.reduce((s, f) => s + f.additions, 0),
      deletions: files.reduce((s, f) => s + f.deletions, 0),
      firstLines: Object.fromEntries(files.map((f) => [f.path, f.line || 1])),
      fileStats: Object.fromEntries(files.map((f) => [f.path, { additions: f.additions, deletions: f.deletions, firstLine: f.line || 1 }])),
      fileLinks: files.map((f) => ({ path: f.path, line: f.line || 1, additions: f.additions, deletions: f.deletions, uri: null })),
    },
  ];

  if (scenario === "ready") {
    const files = [{ path: "README.md", line: 42, additions: 14, deletions: 18 }];
    const evidence = {
      schemaVersion: 1,
      baseRef: "origin/main",
      headSha,
      branchName: "docs/readme-flowchart",
      freshness: "fresh",
      riskTier: 0,
      riskLabel: "docs",
      matchedRiskRules: [{ tier: 0, glob: "**/*.md", files: ["README.md"] }],
      riskAssessment: { action: "merge", category: "docs", tier: 0, signals: [], inherentScore: 0.04, score: 0.02, inherent: "low", residual: "low", rollback: { kind: "revert", plan: "git revert 6ca4751" }, missingMitigations: [] },
      intent: { goal: "README flowchart replaces a dense table", inScope: true, driftedFiles: [], rollbackPlan: "git revert 6ca4751" },
      trustContext: { category: "docs", level: 2, ceiling: 2, score: 0.91, merges: 8, minMergesForL3: 12 },
      autoMerge: { eligible: true, mode: "tier0_opt_in", reason: "Tier 0 docs opt-in satisfied" },
      autoMergeEligible: true,
      reviewRound: 1,
      maxReviewRounds: 3,
      roundState: "closed",
      assertionDelta: { added: 0, removed: 0, weakeningRatio: 0, flagged: false, flaggedFiles: [], maxAllowedRatio: 0.25 },
      baseReviewPolicy: { present: true, modifiedInPr: false, riskPolicyModifiedInPr: false },
      verifier: { verdict: "PASS", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
      proveTest: { attached: false },
      critic: { attached: true, position: "no-objection", headSha, stale: false, strongestObjection: "No structural objections", assumptionsIntroduced: [], maintainabilityCost: "low", simplerAlternative: "Keep as is", wouldStrangerUnderstand: true, smells: [] },
      security: { attached: false },
      clusters: makeClusters(files),
    };
    const findingsDoc = { schemaVersion: 1, headSha, baseSha: headSha, round: 1, verdict: "PASS", summary: "PASS: docs-only diff, 0 findings.", plainSummary: "This makes the README easier to follow. A diagram replaces a table, and no code changed.", findings: [], dropped: [], reviewMdCompliance: { checked: true, violations: [] } };
    return { workspaceDir: ".", evidence, findingsDoc, critiqueDoc: evidence.critic, securityFindingsDoc: null, viewModel: buildDossierViewModel({ evidence, findingsDoc, critiqueDoc: evidence.critic }) };
  }

  if (scenario === "stale") {
    const files = [
      { path: "scripts/mcp/src/views/control-tower.js", line: 12, additions: 140, deletions: 45 },
      { path: "scripts/trust/internal/trust-level.mjs", line: 80, additions: 24, deletions: 4 },
    ];
    const evidence = {
      schemaVersion: 1,
      baseRef: "origin/main",
      headSha,
      branchName: "feat/control-tower-trust",
      freshness: "stale_head",
      riskTier: 3,
      riskLabel: "critical",
      matchedRiskRules: [{ tier: 3, glob: "scripts/trust/**", files: files.map((f) => f.path) }],
      riskAssessment: { action: "open_pr", category: "core", tier: 3, signals: [], inherentScore: 0.62, score: 0.45, inherent: "high", residual: "high", rollback: { kind: "revert", plan: "git revert 6ca4751" }, missingMitigations: [] },
      intent: { goal: "Control Tower trust controls", inScope: true, driftedFiles: [], rollbackPlan: "git revert 6ca4751" },
      trustContext: { category: "core", level: 1, ceiling: 2, score: 0.58, merges: 4, minMergesForL3: 12 },
      autoMerge: { eligible: false, mode: "human_review", reason: "Proof is behind current HEAD" },
      autoMergeEligible: false,
      reviewRound: 1,
      maxReviewRounds: 3,
      roundState: "open",
      assertionDelta: { added: 8, removed: 0, weakeningRatio: 0, flagged: false, flaggedFiles: [], maxAllowedRatio: 0.25 },
      baseReviewPolicy: { present: true, modifiedInPr: false, riskPolicyModifiedInPr: false },
      verifier: { verdict: "PASS", headSha: "5a11f00", stale: true, importantCount: 0, reviewViolationCount: 0 },
      proveTest: { attached: true, status: "PROVEN", headSha: "5a11f00", stale: true, reason: "Verified on 5a11f00" },
      critic: { attached: true, position: "no-objection", headSha: "5a11f00", stale: true, strongestObjection: "None", assumptionsIntroduced: [], maintainabilityCost: "low", simplerAlternative: "None", wouldStrangerUnderstand: true, smells: [] },
      security: { attached: true, verdict: "PASS", headSha: "5a11f00", stale: true, importantCount: 0, totalFindings: 0 },
      clusters: makeClusters(files),
    };
    const findingsDoc = { schemaVersion: 1, headSha: "5a11f00", baseSha: headSha, round: 1, verdict: "PASS", summary: "Clean on earlier commit.", findings: [], dropped: [], reviewMdCompliance: { checked: true, violations: [] } };
    const securityFindingsDoc = { schemaVersion: 1, headSha: "5a11f00", baseSha: headSha, round: 1, verdict: "PASS", summary: "Clean on earlier commit.", findings: [], dropped: [], reviewMdCompliance: { checked: true, violations: [] } };
    return { workspaceDir: ".", evidence, findingsDoc, critiqueDoc: evidence.critic, securityFindingsDoc, viewModel: buildDossierViewModel({ evidence, findingsDoc, critiqueDoc: evidence.critic, securityFindingsDoc }) };
  }

  if (scenario === "your-turn" || scenario === "unchecked") {
    const files = [
      { path: "scripts/trust/internal/trust-level.mjs", line: 10, additions: 50, deletions: 8 },
      { path: "scripts/trust/index.d.mts", line: 1, additions: 24, deletions: 0 },
      { path: "scripts/mcp/src/views/control-tower.js", line: 1, additions: 120, deletions: 30 },
    ];
    const evidence = {
      schemaVersion: 1,
      baseRef: "origin/main",
      headSha,
      branchName: "feat/control-tower-redesign",
      freshness: "fresh",
      riskTier: 3,
      riskLabel: "critical",
      matchedRiskRules: [
        { tier: 3, glob: "scripts/trust/**", files: ["scripts/trust/internal/trust-level.mjs", "scripts/trust/index.d.mts"] },
        { tier: 1, glob: "scripts/**", files: ["scripts/mcp/src/views/control-tower.js"] },
      ],
      riskAssessment: {
        action: "merge",
        category: "governance",
        tier: 3,
        signals: [{ id: "touches_governance", severity: 3, weight: 0.55, evidence: "scripts/trust/internal/trust-level.mjs, scripts/trust/index.d.mts" }],
        inherentScore: 0.55,
        score: 0.22,
        inherent: "high",
        residual: "medium",
        rollback: { kind: "revert", plan: "git revert 6ca4751" },
        missingMitigations: ["human_governance_review"],
      },
      intent: { goal: "Redesign the Control Tower", inScope: true, driftedFiles: [], rollbackPlan: "git revert 6ca4751" },
      trustContext: { category: "governance", level: 1, ceiling: 2, score: 0.68, merges: 4, minMergesForL3: 12 },
      autoMerge: { eligible: false, mode: "human_review", reason: "governance changes are capped at L2 forever and never auto-merge" },
      autoMergeEligible: false,
      reviewRound: 1,
      maxReviewRounds: 3,
      roundState: "closed",
      assertionDelta: { added: 18, removed: 0, weakeningRatio: 0, flagged: false, flaggedFiles: [], maxAllowedRatio: 0.25 },
      baseReviewPolicy: { present: true, modifiedInPr: false, riskPolicyModifiedInPr: false },
      verifier: { verdict: "PASS", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
      proveTest: { attached: true, status: "PROVEN", headSha, stale: false, reason: "Tests catch implementation revert" },
      critic: { attached: true, position: "no-objection", headSha, stale: false, strongestObjection: "Clean modular split", assumptionsIntroduced: [], maintainabilityCost: "low", simplerAlternative: "Keep as is", wouldStrangerUnderstand: true, smells: [] },
      security: { attached: true, verdict: "PASS", headSha, stale: false, importantCount: 0, totalFindings: 0 },
      clusters: makeClusters(files),
    };
    if (scenario === "unchecked") {
      const unreviewed = {
        ...evidence,
        reviewRound: 0,
        roundState: "open",
        verifier: { verdict: null, headSha: null, stale: false, importantCount: 0, reviewViolationCount: 0 },
        proveTest: { attached: false },
        critic: { attached: false },
        security: { attached: false },
      };
      return { workspaceDir: ".", evidence: unreviewed, findingsDoc: null, critiqueDoc: null, securityFindingsDoc: null, viewModel: buildDossierViewModel({ evidence: unreviewed }) };
    }
    const findingsDoc = { schemaVersion: 1, headSha, baseSha: headSha, round: 1, verdict: "PASS", summary: "PASS: 0 blocking findings.", plainSummary: "This change gives the Control Tower a clearer layout.", findings: [], dropped: [], reviewMdCompliance: { checked: true, violations: [] } };
    const securityFindingsDoc = { schemaVersion: 1, headSha, baseSha: headSha, round: 1, verdict: "PASS", summary: "All trust boundaries intact.", findings: [], dropped: [], reviewMdCompliance: { checked: true, violations: [] } };
    return { workspaceDir: ".", evidence, findingsDoc, critiqueDoc: evidence.critic, securityFindingsDoc, viewModel: buildDossierViewModel({ evidence, findingsDoc, critiqueDoc: evidence.critic, securityFindingsDoc }) };
  }

  if (scenario === "empty") {
    const evidence = {
      schemaVersion: 1,
      baseRef: "origin/main",
      headSha,
      branchName: "main",
      freshness: "missing_receipts",
      riskTier: 0,
      riskLabel: "docs",
      matchedRiskRules: [],
      riskAssessment: { action: "open_pr", category: "docs", tier: 0, signals: [], inherentScore: 0, score: 0, inherent: "low", residual: "low", rollback: { kind: "revert", plan: "git revert HEAD" }, missingMitigations: [] },
      intent: null,
      trustContext: { category: "docs", level: 0, ceiling: 2, score: 0, merges: 0, minMergesForL3: 12 },
      autoMerge: { eligible: false, mode: "human_review", reason: "No verification receipts yet" },
      autoMergeEligible: false,
      reviewRound: 0,
      maxReviewRounds: 3,
      roundState: "open",
      assertionDelta: { added: 0, removed: 0, weakeningRatio: 0, flagged: false, flaggedFiles: [], maxAllowedRatio: 0.25 },
      baseReviewPolicy: { present: true, modifiedInPr: false, riskPolicyModifiedInPr: false },
      verifier: { verdict: null, headSha: null, stale: false, importantCount: 0, reviewViolationCount: 0 },
      proveTest: { attached: false },
      critic: { attached: false },
      security: { attached: false },
      clusters: [],
    };
    return { workspaceDir: ".", evidence, findingsDoc: null, critiqueDoc: null, securityFindingsDoc: null, viewModel: buildDossierViewModel({ evidence }) };
  }

  // Default "blocked" scenario matching Main.dc.html / Problems.dc.html / Light.dc.html
  const files = [
    { path: "scripts/trust/internal/handoff.mjs", line: 572, additions: 436, deletions: 48 },
    { path: "scripts/trust/internal/command-allowlist.mjs", line: 1, additions: 1456, deletions: 0 },
    { path: ".agents/skills/verify-trust-boundary-formal/scripts/verify-trust-boundary.ts", line: 1382, additions: 1036, deletions: 1 },
    { path: "scripts/trust/index.mjs", line: 153, additions: 2, deletions: 0 },
    { path: "scripts/test/hooks.test.mjs", line: 10, additions: 18, deletions: 0 },
  ];
  const evidence = {
    schemaVersion: 1,
    baseRef: "origin/main",
    headSha,
    branchName: "feat/wave3-pretooluse-speedup",
    freshness: "fresh",
    riskTier: 3,
    riskLabel: "critical",
    matchedRiskRules: [
      { tier: 3, glob: "scripts/trust/**", files: ["scripts/trust/internal/handoff.mjs", "scripts/trust/internal/command-allowlist.mjs", "scripts/trust/index.mjs"] },
      { tier: 3, glob: ".agents/**", files: [".agents/skills/verify-trust-boundary-formal/scripts/verify-trust-boundary.ts"] },
      { tier: 1, glob: "scripts/test/**", files: ["scripts/test/hooks.test.mjs"] },
    ],
    riskAssessment: {
      action: "open_pr",
      category: "governance",
      tier: 3,
      signals: [
        { id: "touches_governance", severity: 3, weight: 0.55, evidence: "scripts/trust/internal/handoff.mjs" },
        { id: "new_path", severity: 1, weight: 0.12, evidence: "scripts/trust/internal/command-allowlist.mjs" },
        { id: "critic_opposed", severity: 3, weight: 0.65, evidence: "Allowlisted L2+ reads fall through to evaluateDecisionTable" },
        { id: "security_failed", severity: 3, weight: 0.7, evidence: "2 important security findings on 6ca4751" },
      ],
      inherentScore: 0.96,
      score: 0.92,
      inherent: "critical",
      residual: "blocked",
      rollback: { kind: "revert", plan: "git revert 6ca4751 0535313 b2a009b 6ba266e" },
      missingMitigations: ["human_governance_review"],
    },
    intent: { goal: "Enforce canonical PreToolUse wire contract and hardened single-leaf command allowlist", inScope: true, driftedFiles: [], rollbackPlan: "git revert 6ca4751 0535313 b2a009b 6ba266e" },
    trustContext: { category: "governance", level: 0, ceiling: 2, score: 0, merges: 0, minMergesForL3: 12 },
    autoMerge: { eligible: false, mode: "human_review", reason: "governance changes are capped at L2 forever and never auto-merge" },
    autoMergeEligible: false,
    reviewRound: 3,
    maxReviewRounds: 3,
    roundState: "escalated",
    assertionDelta: { added: 70, removed: 6, weakeningRatio: 0.08, flagged: false, flaggedFiles: [], maxAllowedRatio: 0.25 },
    baseReviewPolicy: { present: true, modifiedInPr: false, riskPolicyModifiedInPr: false },
    verifier: { verdict: "FAIL", headSha, stale: false, importantCount: 3, reviewViolationCount: 2 },
    proveTest: { attached: true, status: "PROVEN", headSha, stale: false, reason: "Tests fail when implementation is reverted" },
    critic: {
      attached: true,
      position: "oppose",
      headSha,
      stale: false,
      strongestObjection: "Allowlisted L2+ reads fall through to evaluateDecisionTable and are denied when residual risk is blocked.",
      assumptionsIntroduced: ["Callers normalize paths before calling isCoreAncestorDir"],
      maintainabilityCost: "high",
      simplerAlternative: "Let read-only commands skip evaluateDecisionTable.",
      wouldStrangerUnderstand: false,
      smells: [
        { kind: "asymmetric-parser", file: "scripts/trust/internal/handoff.mjs", line: 529, symbol: "extractInvokedPackageScript", detail: "extractInvokedPackageScript misses post-run =value and trailing folder flags.", plain: { problem: "Commands that name a folder in an unusual way are read wrong.", fix: "Read folder options the same way everywhere." } },
        { kind: "partial-denylist", file: "scripts/trust/internal/handoff.mjs", line: 520, symbol: "touchesCdPluginTrust", detail: "PROTECTED_DIR_DANGEROUS_VERBS omits bun, deno, find, and tar instead of denying by default.", plain: { problem: "The list of dangerous commands will always miss one.", fix: "List what is safe instead of what is dangerous." } },
        { kind: "entry-only-hash", file: "scripts/trust/internal/command-allowlist.mjs", line: 354, symbol: "verifyCanonicalFileMatchesBase", detail: "verifyCanonicalFileMatchesBase checks only the entry file, not its local imports.", plain: { problem: "A script counts as trusted even when the code it loads changed.", fix: "Check everything the script loads." } },
        { kind: "hidden-behavior-change", file: "scripts/trust/internal/handoff.mjs", line: 1823, symbol: "evaluateTrustGate", detail: "Allowlisted L2+ reads fall through to evaluateDecisionTable and are denied when residual risk is blocked.", plain: { problem: "Safe read-only commands are blocked for the most trusted agents.", fix: "Let read-only commands skip this decision." } },
        { kind: "weak-proof-spec", file: ".agents/skills/verify-trust-boundary-formal/scripts/verify-trust-boundary.ts", line: 1382, symbol: "VALID_WIRE_DECISIONS", detail: "verify-trust-boundary.ts accepts any valid decision on read specs and never asserts that it is allow.", plain: { problem: "The safety proof does not notice when a safe command is blocked.", fix: "Make the proof fail when a read-only command is denied." } },
      ],
    },
    security: { attached: true, verdict: "FAIL", headSha, stale: false, importantCount: 6, totalFindings: 6 },
    clusters: makeClusters(files),
  };
  const findingsDoc = {
    schemaVersion: 1,
    headSha,
    baseSha: headSha,
    round: 3,
    verdict: "FAIL",
    summary: "Round 3 reached maxReviewRounds cap with 3 important findings.",
    plainSummary: "This change decides what agents can do without asking you. Right now, a risky change could merge with nobody approving it.",
    findings: [
      { id: "VER-R3-001", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 1711, symbol: "resolveActiveGateState", ruleRef: "Invariant 2", claim: "resolveActiveGateState returns the lowest-level category instead of the highest-risk one", evidence: "docs or tests at L0 downgrade a core or governance merge to legacy.tier0AutoMerge.", suggestedFix: "Pass the dominant category to evaluateDecisionTable.", plain: { problem: "A risky change can merge by itself if it also touches docs or tests.", fix: "Judge a mixed change by its riskiest part." } },
      { id: "VER-R3-002", severity: "important", category: "correctness", file: "scripts/trust/internal/handoff.mjs", line: 572, symbol: "extractInvokedPackageScript", claim: "extractInvokedPackageScript misses =value folder flags after run and trailing folder flags", evidence: "npm run --prefix=sub test inspects the root package.json instead of sub/package.json.", suggestedFix: "Parse PKG_MANAGER_DIR_FLAGS across all arguments before --.", plain: { problem: "Some npm commands are checked against the wrong folder.", fix: "Read the folder option wherever it appears in the command." } },
      { id: "VER-R3-003", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 1060, symbol: "touchesCdPluginTrust", ruleRef: "Invariant 5", claim: "touchesCdPluginTrust uses a partial verb denylist inside PLUGIN_DATA", evidence: "find . -mindepth 1 -delete returns allow.", suggestedFix: "Deny every command there except pure navigation verbs.", plain: { problem: "Commands like find and bun can delete files in a protected folder.", fix: "Block everything there except a short list of safe commands." } },
    ],
    dropped: [{ claim: "Shell subshell expansion bypass", reason: "Verified quoted heredoc parser rejects unescaped command substitution." }],
    reviewMdCompliance: { checked: true, violations: ["Invariant 2: governance downgrade", "Invariant 5: partial denylist"] },
  };
  const securityFindingsDoc = {
    schemaVersion: 1,
    headSha,
    baseSha: headSha,
    round: 3,
    verdict: "FAIL",
    summary: "6 security findings found.",
    findings: [
      { id: "SEC-R3-001", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 1709, symbol: "resolveActiveGateState", claim: "Mixed-category PRs can downgrade the governance gate", evidence: "governance L2 with docs L0 yields the docs category.", suggestedFix: "Pass the highest-risk category.", plain: { problem: "A change to core code can merge itself when docs are part of it.", fix: "Use the riskiest part of the change to decide." } },
      { id: "SEC-R3-002", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 531, symbol: "extractInvokedPackageScript", claim: "Backslash escapes, late folder flags, and workspace flags bypass package script inspection", evidence: "node --r\\un test:nested bypasses isProtectedTrustShellCommand.", suggestedFix: "Unescape first, then fail closed on workspace flags.", plain: { problem: "Some npm commands can hide which script they really run.", fix: "Read every way npm can name a script or folder." } },
      { id: "SEC-R3-003", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 520, symbol: "touchesCdPluginTrust", claim: "PROTECTED_DIR_DANGEROUS_VERBS omits bun, deno, find, sed, awk, and tar", evidence: "bun -e with the working directory set to the data folder returns allow.", suggestedFix: "Deny by default inside PLUGIN_DATA.", plain: { problem: "Some commands can still change files in a protected folder.", fix: "Block everything there except moving between folders." } },
      { id: "SEC-R3-004", severity: "important", category: "security", file: "scripts/trust/internal/command-allowlist.mjs", line: 354, symbol: "verifyCanonicalFileMatchesBase", claim: "verifyCanonicalFileMatchesBase skips the static import closure", evidence: "A modified scripts/catalog.mjs runs under permissionOverrides.", suggestedFix: "Compare every static local import with the base ref.", plain: { problem: "A trusted script can load changed code that nobody checked.", fix: "Check the files a script loads, not only the script." } },
      { id: "SEC-R3-005", severity: "important", category: "security", file: "scripts/trust/internal/command-allowlist.mjs", line: 1223, symbol: "validateDirectVerifyRunner", claim: "validateDirectVerifyRunner allows flag-like values after -t", evidence: "vitest run -t --config=/tmp/evil.mjs returns allowed.", suggestedFix: "Reject values that start with a dash.", plain: { problem: "A test command can sneak in its own config file.", fix: "Reject a test filter that starts with a dash." } },
      { id: "SEC-R3-006", severity: "important", category: "security", file: "scripts/trust/internal/command-allowlist.mjs", line: 183, symbol: "isCoreAncestorDir", claim: "isCoreAncestorDir misses parents such as skills, which contains skills/security-audit", evidence: "rg -n fixture skills searches skills/security-audit under the lower category.", suggestedFix: "Classify a parent folder by its most protected child.", plain: { problem: "Searching a parent folder can reach protected files inside it.", fix: "Treat a folder as protected if anything inside it is." } },
    ],
    dropped: [],
    reviewMdCompliance: { checked: true, violations: [] },
  };
  return { workspaceDir: ".", evidence, findingsDoc, critiqueDoc: evidence.critic, securityFindingsDoc, viewModel: buildDossierViewModel({ evidence, findingsDoc, critiqueDoc: evidence.critic, securityFindingsDoc }) };
}

export function startDevHost({ port = 4173, host = "127.0.0.1" } = {}) {
  let mockControlTowerState = null;
  const mockLedgerByRepo = new Map();

  const recomputeMockRepo = (repo) => {
    const entries = mockLedgerByRepo.get(repo.repoId) || [];
    const nowMs = Date.now();
    const promotionMode = repo.evaluation?.promotionLockedByPolicy
      ? "manual"
      : repo.promotionMode === "auto"
        ? "auto"
        : "manual";
    const categories = {};
    const categoryList = [];
    for (const catId of TRUST_CATEGORIES) {
      const prev = repo.evaluation?.categories?.[catId];
      const ceiling = Number(repo.ceilings?.[catId] ?? prev?.ceiling ?? 2);
      const maxCeiling = catId === "governance" ? 2 : Number(prev?.maxCeiling ?? 3);
      const confirmedLevel = Number(repo.confirmedLevels?.[catId] ?? prev?.level ?? 0);
      const st = evaluateCategoryState({
        category: catId,
        entries,
        ceiling,
        maxCeiling,
        promotionMode,
        confirmedLevel,
        maxBrierScore: Number(repo.evaluation?.maxBrierScore ?? 0.12),
        chainValid: repo.ledgerChainValid !== false,
        includeHistory: true,
        nowMs,
      });
      if (promotionMode === "auto" && catId !== "governance") {
        repo.confirmedLevels[catId] = st.level;
      }
      categories[catId] = st;
      categoryList.push(st);
    }
    const baseEval = {
      ...(repo.evaluation || {}),
      promotionMode,
      totalOutcomes: entries.length,
      categories,
      categoryList,
    };
    repo.evaluation = attachControlTowerInsights(
      baseEval,
      entries,
      { confirmedLevels: repo.confirmedLevels },
      nowMs,
    );
    repo.outcomeCount = entries.length;
  };

  const ensureMockControlTower = () => {
    if (!mockControlTowerState) {
      mockControlTowerState = structuredClone(readFixture("control-tower"));
      if (typeof mockControlTowerState.trustGateEnabled !== "boolean") {
        mockControlTowerState.trustGateEnabled = false;
      }
      if (typeof mockControlTowerState.hooksPath !== "string") {
        mockControlTowerState.hooksPath = "~/.gemini/config/plugins/astack/hooks.json";
      }
      for (const repo of mockControlTowerState.repos || []) {
        const seeded = [];
        for (const catId of TRUST_CATEGORIES) {
          const hist = repo.evaluation?.categories?.[catId]?.history;
          if (Array.isArray(hist)) {
            for (const item of hist) {
              seeded.push({
                ts: item.ts,
                category: catId,
                outcome: item.outcome,
                y: Number(item.y ?? OUTCOME_SCORES[item.outcome] ?? 1),
                predictedR: 0.08,
                note: typeof item.note === "string" ? item.note.slice(0, 200) : "",
                prNumber: item.prNumber ?? null,
              });
            }
          }
        }
        mockLedgerByRepo.set(repo.repoId, seeded);
      }
    }
    return mockControlTowerState;
  };

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || host}`);
      const pathname = url.pathname;

      if (pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }

      if (pathname === "/" || pathname === "/dev-host.html") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(fs.readFileSync(path.join(__dirname, "dev-host.html"), "utf8"));
        return;
      }

      if (pathname === "/api/views") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ views: VIEWS }));
        return;
      }

      if (pathname.startsWith("/api/fixture/")) {
        const viewId = decodeURIComponent(pathname.slice("/api/fixture/".length));
        const scenario = url.searchParams.get("scenario");
        const fixture =
          viewId === "control-tower"
            ? ensureMockControlTower()
            : viewId === "pr-dossier" && scenario
              ? buildDossierScenario(scenario)
              : readFixture(viewId);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(fixture));
        return;
      }

      if (pathname === "/api/mock-tool" && req.method === "POST") {
        const raw = await readBody(req);
        const body = raw ? JSON.parse(raw) : {};
        const toolName = body.name;
        let result;
        if (toolName === "scaffold_repo_policies") {
          result = {
            content: [{ type: "text", text: "Scaffolded .agents/risk-policy.json" }],
            structuredContent: {
              ok: true,
              dryRun: false,
              created: [".agents/risk-policy.json", ".agents/boundaries.json"],
              skipped: ["REVIEW.md", "GLOSSARY.md"],
            },
          };
        } else if (toolName === "get_control_tower_state") {
          const ct = ensureMockControlTower();
          result = {
            content: [{ type: "text", text: "Refreshed Control Tower" }],
            structuredContent: {
              ...ct,
              selectedRepoId: body.arguments?.repoId || ct.selectedRepoId,
              cacheHit: true,
              latencyMs: 1.2,
            },
          };
        } else if (toolName === "apply_trust_settings") {
          const ct = ensureMockControlTower();
          const args = body.arguments || {};
          const repo = ct.repos.find((r) => r.repoId === args.repoId) || ct.repos[0];
          if (!repo) {
            result = { isError: true, content: [{ type: "text", text: "Unknown repository" }] };
          } else {
            if (args.setCeiling?.category === "governance" && Number(args.setCeiling?.ceiling) > 2) {
              result = {
                isError: true,
                content: [{ type: "text", text: "governance ceiling cannot exceed L2" }],
              };
            } else {
              if (args.promotionMode === "manual" || args.promotionMode === "auto") {
                repo.promotionMode = args.promotionMode;
              }
              if (
                args.setCeiling &&
                typeof args.setCeiling === "object" &&
                TRUST_CATEGORIES.includes(args.setCeiling.category) &&
                Number.isInteger(args.setCeiling.ceiling)
              ) {
                const cat = args.setCeiling.category;
                const val = Math.max(1, Math.min(cat === "governance" ? 2 : 3, args.setCeiling.ceiling));
                repo.ceilings[cat] = val;
                if (repo.confirmedLevels[cat] > val) {
                  repo.confirmedLevels[cat] = val;
                }
              }
              if (typeof args.promoteCategory === "string" && TRUST_CATEGORIES.includes(args.promoteCategory)) {
                const cat = args.promoteCategory;
                const cur = repo.evaluation?.categories?.[cat];
                if (cur?.promoReady && cur.eligibleNextLevel !== null) {
                  repo.confirmedLevels[cat] = Math.min(cur.ceiling, cur.eligibleNextLevel);
                }
              }
              if (args.undoAutoPromo === true) {
                repo.promotionMode = "manual";
                if (repo.evaluation) repo.evaluation.lastAutoPromo = null;
              }
              recomputeMockRepo(repo);
              repo.settingsAuditPresent = true;
              repo.settingsAuditChainValid = true;
              repo.chainValid = Boolean(repo.ledgerChainValid && repo.settingsAuditChainValid);
              result = {
                content: [{ type: "text", text: `Updated settings for ${repo.name}` }],
                structuredContent: { ok: true, repoId: repo.repoId, source: "control_tower", controlTower: ct },
              };
            }
          }
        } else if (toolName === "record_trust_outcome") {
          const ct = ensureMockControlTower();
          const args = body.arguments || {};
          const repo = ct.repos.find((r) => r.repoId === args.repoId) || ct.repos[0];
          const catId = typeof args.category === "string" ? args.category : "";
          const outcome = typeof args.outcome === "string" ? args.outcome : "";
          if (!repo) {
            result = { isError: true, content: [{ type: "text", text: "Unknown repository" }] };
          } else if (!TRUST_CATEGORIES.includes(catId) || !Object.hasOwn(OUTCOME_SCORES, outcome)) {
            result = { isError: true, content: [{ type: "text", text: "Invalid category or outcome" }] };
          } else {
            const entries = mockLedgerByRepo.get(repo.repoId) || [];
            const note = typeof args.note === "string" ? args.note.trim().slice(0, 200) : "";
            entries.push({
              ts: new Date().toISOString(),
              category: catId,
              outcome,
              y: OUTCOME_SCORES[outcome],
              predictedR: 0,
              note,
              prNumber: null,
            });
            mockLedgerByRepo.set(repo.repoId, entries);
            recomputeMockRepo(repo);
            repo.ledgerChainValid = true;
            repo.chainValid = Boolean(repo.ledgerChainValid && repo.settingsAuditChainValid !== false);
            result = {
              content: [{ type: "text", text: `Recorded ${outcome} for ${catId}` }],
              structuredContent: {
                ok: true,
                repoId: repo.repoId,
                entry: { category: catId, outcome, source: "control_tower" },
                controlTower: ct,
              },
            };
          }
        } else if (toolName === "get_workbench_state") {
          result = {
            content: [{ type: "text", text: "Refreshed Workbench" }],
            structuredContent: readFixture("workbench"),
          };
        } else {
          result = {
            content: [{ type: "text", text: `Mocked ${toolName}` }],
            structuredContent: { ok: true, toolName, args: body.arguments || {} },
          };
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(result));
        return;
      }

      if (pathname.startsWith("/view/")) {
        const viewId = decodeURIComponent(pathname.slice("/view/".length));
        const view = getViewById(viewId);
        if (!view) {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end(`Unknown view: ${viewId}`);
          return;
        }
        const sharedPath = path.join(UI_DIR, "astack-app.html");
        const html = fs.readFileSync(sharedPath, "utf8").replace('content="__ASTACK_VIEW__"', `content="${view.id}"`);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (pathname.startsWith("/static/")) {
        const viewId = decodeURIComponent(pathname.slice("/static/".length));
        if (viewId !== "pr-dossier" && viewId !== "arch-audit") {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end(`Static export unsupported for view: ${viewId}`);
          return;
        }
        const payload = readFixture(viewId);
        const html = renderStaticHtml({
          viewId,
          payload,
          markdownFallback: `# Static ${viewId} Fallback\n\nOffline fixture snapshot.`,
          title: `AStack ${viewId} (Static Fixture)`,
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end(err?.message || "Internal error");
    }
  });

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({
        server,
        port: addr.port,
        url: `http://${host}:${addr.port}/`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      port: { type: "string", default: "4173" },
    },
  });
  const started = await startDevHost({ port: Number.parseInt(values.port, 10) || 4173 });
  process.stdout.write(`[dev-host] listening at ${started.url}\n`);
}
