import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_RISK_POLICY,
  assessChange,
  classifyDominantCategory,
  classifyFileCategory,
  computeNoisyOrScore,
  evaluateStageHandoff,
  evaluateTrustGate,
  resolveResidual,
} from "../trust/index.mjs";
import { runRiskBacktest, runRiskFixtureCases } from "../eval/risk-backtest.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(here, "../..");
const backtestCli = path.join(rootDir, "scripts", "eval", "risk-backtest.mjs");

test("assessChange computes noisy-OR score, category precedence, and all change signals deterministically", () => {
  assert.equal(computeNoisyOrScore([]), 0);
  const s1 = computeNoisyOrScore([{ id: "a", weight: 0.3 }]);
  const s2 = computeNoisyOrScore([
    { id: "a", weight: 0.3 },
    { id: "b", weight: 0.2 },
  ]);
  assert.equal(s1, 0.3);
  assert.equal(s2, 0.44);
  assert.ok(s2 > s1 && s2 <= 1);
  assert.equal(computeNoisyOrScore([{ id: "a", weight: 0.5 }], { a: 0.2 }), 0.1);

  assert.equal(classifyFileCategory("README.md"), "docs");
  assert.equal(classifyFileCategory("scripts/test/risk.test.mjs"), "tests");
  assert.equal(classifyFileCategory("sidecars/astack_timeline/app.js"), "ui");
  assert.equal(classifyFileCategory("sidecars/astack_timeline/sidecar.json"), "governance");
  assert.equal(classifyFileCategory("skills/pre-pr/SKILL.md"), "skills");
  assert.equal(classifyFileCategory("scripts/cli/statusline.mjs"), "tooling");
  assert.equal(classifyFileCategory("scripts/trust/index.mjs"), "governance");
  assert.equal(classifyFileCategory("scripts/mcp/tools.mjs"), "core");
  assert.equal(classifyFileCategory(".agents/risk-policy.json"), "governance");
  assert.equal(classifyDominantCategory(["README.md", "scripts/test/a.test.mjs", "sidecars/astack_timeline/app.js"]), "ui");
  assert.equal(classifyDominantCategory(["README.md", "hooks.json"]), "governance");

  const complexDiff = [
    "diff --git a/package.json b/package.json",
    "--- a/package.json",
    "+++ b/package.json",
    "@@ -1,2 +1,3 @@",
    "+  \"dep\": \"1.0.0\"",
    "diff --git a/scripts/consumer.mjs b/scripts/consumer.mjs",
    "new file mode 100644",
    "--- /dev/null",
    "+++ b/scripts/consumer.mjs",
    "@@ -0,0 +1,2 @@",
    "+import { x } from './trust/internal/ledger.mjs';",
    "+export const y = x;",
  ].join("\n");

  const assessed = assessChange({
    diffText: complexDiff,
    numstat: "500\t20\tscripts/consumer.mjs\n1\t0\tpackage.json\n",
    receipts: [
      { kind: "command", category: "test", ok: true, summary: "node --test", headSha: "a".repeat(40) },
      { kind: "command", category: "test", ok: false, summary: "node --test", headSha: "a".repeat(40) },
    ],
    intent: {
      affectedGlobs: ["docs/**"],
    },
    headSha: "a".repeat(40),
  });

  const ids = new Set(assessed.signals.map((s) => s.id));
  assert.ok(ids.has("dependency_changed"));
  assert.ok(ids.has("cross_zone_import"));
  assert.ok(ids.has("large_diff"));
  assert.ok(ids.has("new_path"));
  assert.ok(ids.has("scope_drift"));
  assert.ok(ids.has("test_regression"));
  assert.equal(assessed.residual, "blocked");
  assert.equal(assessed.inherent, "critical");
  assert.equal(assessed.tier, 3);
  assert.ok(assessed.score > 0.7 && assessed.score <= 1);
  assert.match(assessed.rollback.plan, /git revert aaaaaaa/);

  const wideIntent = assessChange({
    diffText: "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-a\n+b\n",
    intent: { affectedGlobs: ["**/*"] },
  });
  assert.ok(wideIntent.signals.some((s) => s.id === "wide_declared_scope"));
  assert.equal(wideIntent.signals.some((s) => s.id === "scope_drift"), false);

  const featureWithTestsAndDocs = assessChange({
    diffText: "diff --git a/sidecars/astack_timeline/app.js b/sidecars/astack_timeline/app.js\n--- a/sidecars/astack_timeline/app.js\n+++ b/sidecars/astack_timeline/app.js\n@@ -1 +1 @@\n-a\n+b\n",
    numstat: "500\t20\tscripts/test/big.test.mjs\n450\t0\tdocs/guide.md\n5\t1\tsidecars/astack_timeline/app.js\n",
    intent: { affectedGlobs: ["sidecars/astack_timeline/**", "scripts/test/**", "docs/**"] },
  });
  assert.equal(featureWithTestsAndDocs.signals.some((s) => s.id === "wide_declared_scope"), false);
  assert.equal(featureWithTestsAndDocs.signals.some((s) => s.id === "large_diff"), false);

  const head = "c".repeat(40);
  const wideReceipts = [
    { kind: "command", category: "test", ok: true, headSha: head, ts: "2026-11-24T10:00:00Z", summary: "node --test" },
    { kind: "command", category: "verify", ok: true, headSha: head, ts: "2026-11-24T10:01:00Z", summary: "control-ui" },
    { kind: "verifier", category: "verify", ok: true, verdict: "PASS", headSha: head, ts: "2026-11-24T10:02:00Z", summary: "pr-verifier PASS" },
  ];
  const threeCodeCategories = assessChange({
    diffText: "diff --git a/sidecars/astack_timeline/app.js b/sidecars/astack_timeline/app.js\n--- a/sidecars/astack_timeline/app.js\n+++ b/sidecars/astack_timeline/app.js\n@@ -1 +1 @@\n-a\n+b\n",
    numstat: "5\t1\tsidecars/astack_timeline/app.js\n",
    receipts: wideReceipts,
    headSha: head,
    intent: { affectedGlobs: ["sidecars/**", "scripts/cli/**", "skills/**"] },
  });
  assert.ok(threeCodeCategories.signals.some((s) => s.id === "wide_declared_scope"));
  const mitigatedWide = resolveResidual(
    { ...threeCodeCategories, action: "merge" },
    wideReceipts,
    { headSha: head, intent: { affectedGlobs: ["sidecars/**", "scripts/cli/**", "skills/**"], rollbackPlan: "git revert ccccccc" } },
  );
  assert.equal(mitigatedWide.residual, "low");
  assert.ok(mitigatedWide.score < 0.15);
});

test("risk-cases.json regression fixtures pass including PR #13 sidecar permissions and PR #15 cleanup", () => {
  const report = runRiskFixtureCases();
  assert.equal(report.ok, true, JSON.stringify(report.results.filter((r) => !r.pass), null, 2));
  assert.ok(report.total >= 5);
});

test("risk-backtest.mjs replays origin/main history and flags PR #13 with follow_up_fix from PR #15", () => {
  for (const flag of ["--help", "-h"]) {
    const h = spawnSync(process.execPath, [backtestCli, flag], { encoding: "utf8" });
    assert.equal(h.status, 0);
    assert.match(h.stdout, /Usage: node scripts\/eval\/risk-backtest\.mjs/);
  }

  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-backtest-"));
  try {
    const commitFile = (relPath, content, subject) => {
      const abs = path.join(tmpRepo, relPath);
      if (content === null) {
        fs.rmSync(abs, { force: true });
      } else {
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, content, "utf8");
      }
      execFileSync("git", ["add", "-A"], { cwd: tmpRepo, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", subject], { cwd: tmpRepo, stdio: "ignore" });
    };

    execFileSync("git", ["init", "-b", "main"], { cwd: tmpRepo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: tmpRepo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "T"], { cwd: tmpRepo, stdio: "ignore" });
    commitFile("README.md", "# Demo\n", "docs: init (#12)");
    commitFile(
      "sidecars/demo/sidecar.json",
      `${JSON.stringify({ workspace_uris: ["."], access_grants: ["run_command"] }, null, 2)}\n`,
      "feat(sidecars): add interactive demo (#13)",
    );
    commitFile("sidecars/demo/app.js", "export const ok = 1;\n", "feat(ui): render demo panel (#14)");
    commitFile(
      "sidecars/demo/sidecar.json",
      null,
      "fix(sidecars): remove permission-gated sidecar (#15)",
    );
    commitFile("scripts/tool.mjs", "export const tool = 1;\n", "chore: add helper tool (#16)");

    const synRun = spawnSync(process.execPath, [backtestCli, "--cwd", tmpRepo, "--base", "main", "--json"], {
      cwd: rootDir,
      encoding: "utf8",
    });
    assert.equal(synRun.status, 0, synRun.stderr);
    const synParsed = JSON.parse(synRun.stdout);
    assert.equal(synParsed.count, 5);
    assert.equal(typeof synParsed.brierScore, "number");
    assert.ok(synParsed.brierScore >= 0 && synParsed.brierScore <= 1);

    const synPr13 = synParsed.rows.find((r) => r.prNumber === 13);
    assert.ok(synPr13, "Expected synthetic PR #13 in backtest");
    assert.ok(synPr13.signals.includes("bundled_sidecar_permissions"));
    assert.ok(synPr13.signals.includes("touches_governance"));
    assert.equal(synPr13.residual, "blocked");
    assert.equal(synPr13.outcome, "follow_up_fix");
    assert.match(synPr13.matchedBy ?? "", /#15/);

    const synPr15 = synParsed.rows.find((r) => r.prNumber === 15);
    assert.ok(synPr15, "Expected synthetic PR #15 in backtest");
    assert.equal(synPr15.signals.includes("bundled_sidecar_permissions"), false);

    const synDirect = runRiskBacktest({ cwd: tmpRepo, baseRef: "main", limit: 15 });
    assert.equal(synDirect.count, synParsed.count);
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }

  const shallow = spawnSync("git", ["rev-parse", "--is-shallow-repository"], {
    cwd: rootDir,
    encoding: "utf8",
  });
  const hasOriginMain = spawnSync("git", ["rev-parse", "--verify", "origin/main"], {
    cwd: rootDir,
    encoding: "utf8",
  });
  if (shallow.status === 0 && shallow.stdout.trim() === "false" && hasOriginMain.status === 0) {
    const run = spawnSync(process.execPath, [backtestCli, "--base", "origin/main", "--limit", "100", "--json"], {
      cwd: rootDir,
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
    const parsed = JSON.parse(run.stdout);
    assert.ok(parsed.count >= 5, `Expected historical PR commits, got ${parsed.count}`);
    const pr13 = parsed.rows.find((r) => r.prNumber === 13);
    assert.ok(pr13, "Expected PR #13 in origin/main backtest");
    assert.equal(pr13.residual, "blocked");
    assert.equal(pr13.outcome, "follow_up_fix");
    assert.match(pr13.matchedBy ?? "", /#15/);
  }
});

test("assessChange still fires untested_change when a newer file_write invalidates an earlier passing test receipt", () => {
  const headSha = "1111111111111111111111111111111111111111";
  const diffText = [
    "diff --git a/scripts/app.mjs b/scripts/app.mjs",
    "--- a/scripts/app.mjs",
    "+++ b/scripts/app.mjs",
    "@@ -1 +1,2 @@",
    " export const a = 1;",
    "+export const b = 2;",
    "",
  ].join("\n");
  const stale = assessChange({
    diffText,
    headSha,
    receipts: [
      { kind: "command", category: "test", ok: true, headSha, ts: "2026-11-24T10:00:00Z", summary: "node --test" },
      { kind: "file_write", ok: true, headSha, ts: "2026-11-24T10:05:00Z", paths: ["scripts/app.mjs"] },
    ],
  });
  assert.ok(stale.signals.some((s) => s.id === "untested_change"));

  const fresh = assessChange({
    diffText,
    headSha,
    receipts: [
      { kind: "file_write", ok: true, headSha, ts: "2026-11-24T10:00:00Z", paths: ["scripts/app.mjs"] },
      { kind: "command", category: "test", ok: true, headSha, ts: "2026-11-24T10:05:00Z", summary: "node --test" },
    ],
  });
  assert.equal(fresh.signals.some((s) => s.id === "untested_change"), false);
});

test("factory policy preserves backward compatibility when disabled and enforces unattended caps, load-bearing tests, and orthogonal signals when enabled", () => {
  const head = "d".repeat(40);
  const existingTestDiff = [
    "diff --git a/tests/app.test.mjs b/tests/app.test.mjs",
    "--- a/tests/app.test.mjs",
    "+++ b/tests/app.test.mjs",
    "@@ -1,2 +1,2 @@",
    "-assert.equal(a, 1);",
    "+assert.equal(a, 1); // comment",
    "diff --git a/src/app.mjs b/src/app.mjs",
    "--- a/src/app.mjs",
    "+++ b/src/app.mjs",
    "@@ -1 +1,2 @@",
    " export const x = 1;",
    "+export const y = 2;",
  ].join("\n");

  const defaultOff = assessChange({
    diffText: existingTestDiff,
    numstat: "200\t10\tsrc/app.mjs\n1\t1\ttests/app.test.mjs\n",
    policy: DEFAULT_RISK_POLICY,
    unattended: true,
    pendingHumanReviews: 5,
    headSha: head,
  });
  assert.equal(defaultOff.signals.some((s) => s.id === "large_diff"), false);
  assert.equal(defaultOff.signals.some((s) => s.id === "deletes_assertions"), false);
  assert.equal(defaultOff.signals.some((s) => s.id === "review_queue_full"), false);

  const factoryPolicy = {
    ...DEFAULT_RISK_POLICY,
    factory: {
      ...DEFAULT_RISK_POLICY.factory,
      enabled: true,
      maxUnattendedChangedLines: 150,
      maxPendingHumanReviews: 3,
      testsAreLoadBearing: true,
      requireProveTest: true,
    },
  };
  const factoryOn = assessChange({
    diffText: existingTestDiff,
    numstat: "200\t10\tsrc/app.mjs\n1\t1\ttests/app.test.mjs\n",
    policy: factoryPolicy,
    unattended: true,
    pendingHumanReviews: 3,
    headSha: head,
    receipts: [
      { kind: "prove_test", status: "FAILED", ok: false, headSha: head, ts: "2026-12-01T10:00:00Z", reason: "test passed after revert" },
    ],
    critique: {
      schemaVersion: 1,
      headSha: head,
      position: "oppose",
      strongestObjection: "Silently drops fallback behavior",
    },
  });
  const sigIds = new Set(factoryOn.signals.map((s) => s.id));
  assert.ok(sigIds.has("large_diff"));
  assert.ok(sigIds.has("deletes_assertions"));
  assert.ok(sigIds.has("review_queue_full"));
  assert.ok(sigIds.has("prove_test_failed"));
  assert.ok(sigIds.has("critic_opposed"));
  assert.equal(factoryOn.residual, "blocked");

  const cleanChange = assessChange({
    diffText: "diff --git a/src/app.mjs b/src/app.mjs\n--- a/src/app.mjs\n+++ b/src/app.mjs\n@@ -1 +1,2 @@\n export const x = 1;\n+export const y = 2;\n",
    numstat: "2\t0\tsrc/app.mjs\n",
    policy: factoryPolicy,
    headSha: head,
    receipts: [
      { kind: "command", category: "test", ok: true, headSha: head, ts: "2026-12-01T10:00:00Z", summary: "node --test" },
      { kind: "prove_test", status: "PROVEN", ok: true, headSha: head, ts: "2026-12-01T10:01:00Z", summary: "prove-test PROVEN" },
    ],
  });
  const resolved = resolveResidual(
    cleanChange,
    [
      { kind: "command", category: "test", ok: true, headSha: head, ts: "2026-12-01T10:00:00Z", summary: "node --test" },
      { kind: "prove_test", status: "PROVEN", ok: true, headSha: head, ts: "2026-12-01T10:01:00Z", summary: "prove-test PROVEN" },
    ],
    {
      headSha: head,
      policy: factoryPolicy,
      critique: { headSha: head, position: "no-objection" },
      securityFindings: { headSha: head, verdict: "PASS", findings: [] },
    },
  );
  const satIds = new Set(resolved.satisfied.map((s) => s.id));
  assert.ok(satIds.has("prove_test_proven"));
  assert.ok(satIds.has("critic_cleared"));
  assert.ok(satIds.has("security_cleared"));

  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-factory-gate-"));
  try {
    fs.mkdirSync(path.join(tmpRepo, "tests"), { recursive: true });
    fs.writeFileSync(path.join(tmpRepo, "tests", "existing.test.mjs"), "assert.equal(1, 1);\n", "utf8");
    const enrolledScope = {
      kind: "enrolled_repo",
      repoRoot: tmpRepo,
      gitDir: path.join(tmpRepo, ".git"),
      commonDir: path.join(tmpRepo, ".git"),
      repoId: "demo-repo",
      baseRef: "main",
    };
    const fakeTrust = {
      chainValid: true,
      frozen: false,
      beastOn: false,
      promotionMode: "manual",
      categories: { tests: { level: 2, score: 0.9 }, core: { level: 2, score: 0.9 } },
    };

    const queueBlocked = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr create --title x", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: fakeTrust,
        pendingHumanReviews: 3,
        headless: true,
      },
    );
    assert.equal(queueBlocked.decision, "deny");
    assert.match(queueBlocked.reason, /STOP_IF back-pressure/);

    const testWriteBlocked = evaluateTrustGate(
      { kind: "tool-write", filePath: path.join(tmpRepo, "tests", "existing.test.mjs"), chunks: ["// edited"], workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: fakeTrust,
        unattended: true,
        headless: true,
      },
    );
    assert.equal(testWriteBlocked.decision, "deny");
    assert.match(testWriteBlocked.reason, /TESTS_ARE_LOAD_BEARING/);

    const nonRepoAllowed = evaluateTrustGate(
      { kind: "tool-write", filePath: path.join(tmpRepo, "tests", "existing.test.mjs"), chunks: ["// edited"], workspaceDir: tmpRepo },
      {
        scope: { kind: "non_repo", repoRoot: null, gitDir: null, commonDir: null, repoId: null },
        policy: factoryPolicy,
        unattended: true,
        pendingHumanReviews: 99,
        headless: true,
      },
    );
    assert.equal(nonRepoAllowed.decision, "allow");

    const supersededProveReceipts = [
      { kind: "prove_test", status: "PROVEN", ok: true, headSha: head, ts: "2026-12-01T10:00:00Z", summary: "prove-test PROVEN" },
      { kind: "prove_test", status: "FAILED", ok: false, headSha: head, ts: "2026-12-01T10:01:00Z", summary: "prove-test FAILED" },
    ];
    const supersededRes = resolveResidual(
      assessChange({
        diffText: "diff --git a/src/app.mjs b/src/app.mjs\n--- a/src/app.mjs\n+++ b/src/app.mjs\n@@ -1 +1 @@\n-a\n+b\n",
        receipts: supersededProveReceipts,
        headSha: head,
      }),
      supersededProveReceipts,
      { headSha: head, policy: factoryPolicy },
    );
    assert.equal(supersededRes.satisfied.some((s) => s.id === "prove_test_proven"), false);
    assert.equal(supersededRes.missingMitigations.includes("prove_test_proven"), true);

    const headlessAxisRes = resolveResidual(
      assessChange({
        diffText: "diff --git a/src/app.mjs b/src/app.mjs\n--- a/src/app.mjs\n+++ b/src/app.mjs\n@@ -1 +1 @@\n-a\n+b\n",
        action: "merge",
        headSha: head,
        policy: factoryPolicy,
      }),
      [{ kind: "verifier", verdict: "PASS", ok: true, headSha: head, ts: "2026-12-01T10:00:00Z", summary: "pr-verifier PASS" }],
      {
        headSha: head,
        policy: factoryPolicy,
        critique: { position: "no-objection" },
        securityFindings: { verdict: "PASS", findings: [] },
      },
    );
    assert.equal(headlessAxisRes.satisfied.some((s) => s.id === "critic_cleared"), false);
    assert.equal(headlessAxisRes.satisfied.some((s) => s.id === "security_cleared"), false);
    assert.equal(headlessAxisRes.residual, "high");

    const l3Trust = {
      chainValid: true,
      frozen: false,
      beastOn: true,
      promotionMode: "auto",
      categories: { skills: { level: 3, score: 0.96 } },
    };
    const trustDir = path.join(tmpRepo, ".trust-axis");
    fs.mkdirSync(trustDir, { recursive: true });
    const baseEvidence = {
      headSha: head,
      generatedAt: "2026-12-01T10:00:00Z",
      freshness: "fresh",
      verifier: { verdict: "PASS", headSha: head, stale: false, importantCount: 0, reviewViolationCount: 0 },
      riskAssessment: {
        action: "merge",
        category: "skills",
        tier: 1,
        signals: [],
        inherentScore: 0,
        score: 0,
        inherent: "low",
        residual: "low",
        rollback: { kind: "revert", plan: "git revert abc1234" },
        headSha: head,
      },
    };
    const okReceipts = [
      { kind: "command", category: "test", ok: true, headSha: head, ts: "2026-12-01T09:59:00Z", summary: "npm test" },
      { kind: "verifier", verdict: "PASS", ok: true, headSha: head, ts: "2026-12-01T09:59:30Z", summary: "pr-verifier PASS" },
      { kind: "prove_test", status: "PROVEN", ok: true, headSha: head, ts: "2026-12-01T09:59:40Z", summary: "prove-test PROVEN" },
    ];
    fs.writeFileSync(
      path.join(trustDir, "security-findings.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha: head,
        baseSha: head,
        round: 1,
        verdict: "FAIL",
        summary: "Important security issue",
        findings: [{ id: "SEC-1", severity: "important", category: "security", file: "skills/x/SKILL.md", line: 1, claim: "c", evidence: "e", suggestedFix: "f" }],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    const secGate = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr merge 1 --squash", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: l3Trust,
        trustDir,
        evidence: baseEvidence,
        receipts: okReceipts,
        headSha: head,
        headless: true,
      },
    );
    assert.notEqual(secGate.decision, "auto_approve");
    fs.unlinkSync(path.join(trustDir, "security-findings.json"));

    const postEvidenceFailReceipts = [
      ...okReceipts,
      { kind: "prove_test", status: "FAILED", ok: false, headSha: head, ts: "2026-12-01T10:02:00Z", summary: "prove-test FAILED", reason: "reverted test passed" },
    ];
    const proveGate = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr merge 1 --squash", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: l3Trust,
        trustDir,
        evidence: baseEvidence,
        receipts: postEvidenceFailReceipts,
        headSha: head,
        headless: true,
      },
    );
    assert.equal(proveGate.decision, "deny");

    // 1. security_failed hard-blocks open_pr and push_branch
    const secAssess = assessChange({
      diffText: "diff --git a/src/app.mjs b/src/app.mjs\n--- a/src/app.mjs\n+++ b/src/app.mjs\n@@ -1 +1 @@\n-a\n+b\n",
      action: "open_pr",
      headSha: head,
      policy: factoryPolicy,
      securityFindings: {
        verdict: "FAIL",
        headSha: head,
        summary: "SEC-001 command injection",
        findings: [{ severity: "important", summary: "SEC-001 command injection" }],
      },
    });
    assert.equal(secAssess.inherent, "critical");
    assert.equal(secAssess.signals.some((s) => s.id === "security_failed"), true);
    const secResidual = resolveResidual(secAssess, okReceipts, {
      headSha: head,
      policy: factoryPolicy,
      securityFindings: { verdict: "FAIL", headSha: head, findings: [{ severity: "important" }] },
    });
    assert.equal(secResidual.residual, "blocked");

    fs.writeFileSync(
      path.join(trustDir, "security-findings.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha: head,
        baseSha: head,
        round: 1,
        verdict: "FAIL",
        summary: "Critical security flaw",
        findings: [{ id: "SEC-1", severity: "important", category: "security", file: "skills/x/SKILL.md", line: 1, claim: "c", evidence: "e", suggestedFix: "f" }],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    for (const cmd of ["gh pr create --title test --body x", "git push -u origin feat/sec"]) {
      const blockedGate = evaluateTrustGate(
        { kind: "tool-command", command: cmd, workspaceDir: tmpRepo },
        {
          scope: enrolledScope,
          policy: factoryPolicy,
          trust: l3Trust,
          trustDir,
          evidence: {
            ...baseEvidence,
            security: { attached: true, verdict: "PASS", importantCount: 0, headSha: head, stale: false },
          },
          receipts: okReceipts,
          headSha: head,
          headless: true,
        },
      );
      assert.equal(blockedGate.decision, "deny", `Expected deny for ${cmd}, got ${JSON.stringify(blockedGate)}`);
      assert.match(blockedGate.reason, /security_failed/);
    }

    // 2. F-1: readAxisDocs prefers disk critique.json + security-findings.json over stale cached evidence.json
    fs.writeFileSync(
      path.join(trustDir, "critique.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha: head,
        baseSha: head,
        round: 1,
        position: "oppose",
        strongestObjection: "Fresh disk critique opposes cached PASS",
        assumptionsIntroduced: [],
        maintainabilityCost: "high",
        simplerAlternative: "simplify",
        wouldStrangerUnderstand: false,
        smells: [],
      }),
      "utf8",
    );
    const staleCacheShadowGate = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr merge 1 --squash", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: l3Trust,
        trustDir,
        evidence: {
          ...baseEvidence,
          critic: { attached: true, position: "no-objection", headSha: head, stale: false },
          security: { attached: true, verdict: "PASS", importantCount: 0, headSha: head, stale: false },
        },
        receipts: okReceipts,
        headSha: head,
        headless: true,
      },
    );
    assert.equal(staleCacheShadowGate.decision, "deny");

    fs.unlinkSync(path.join(trustDir, "security-findings.json"));
    fs.unlinkSync(path.join(trustDir, "critique.json"));

    // 2b. Fresh disk PASS + no-objection clears stale cached security_failed/critic_opposed in evidence.riskAssessment
    fs.writeFileSync(
      path.join(trustDir, "security-findings.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha: head,
        baseSha: head,
        round: 2,
        verdict: "PASS",
        summary: "Cleared security check on HEAD",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    fs.writeFileSync(
      path.join(trustDir, "critique.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha: head,
        baseSha: head,
        round: 2,
        position: "no-objection",
        strongestObjection: "None",
        assumptionsIntroduced: [],
        maintainabilityCost: "low",
        simplerAlternative: "None",
        wouldStrangerUnderstand: true,
        smells: [],
      }),
      "utf8",
    );
    const clearedMergeGate = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr merge 1 --squash", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: l3Trust,
        trustDir,
        evidence: {
          ...baseEvidence,
          riskAssessment: {
            ...baseEvidence.riskAssessment,
            residual: "blocked",
            signals: [
              { id: "security_failed", severity: 3, weight: 0.7, evidence: "stale security fail" },
              { id: "critic_opposed", severity: 3, weight: 0.65, evidence: "stale critic oppose" },
            ],
          },
          critic: { attached: true, position: "oppose", headSha: head, stale: false },
          security: { attached: true, verdict: "FAIL", importantCount: 1, headSha: head, stale: false },
        },
        receipts: okReceipts,
        headSha: head,
        headless: true,
      },
    );
    assert.equal(clearedMergeGate.decision, "auto_approve", JSON.stringify(clearedMergeGate));
    fs.unlinkSync(path.join(trustDir, "security-findings.json"));
    fs.unlinkSync(path.join(trustDir, "critique.json"));

    // 3. evaluateTrustGate derives unattended=true automatically from trust.beastOn or headless
    const derivedUnattendedGate = evaluateTrustGate(
      { kind: "tool-write", filePath: path.join(tmpRepo, "tests", "existing.test.mjs"), chunks: ["// edited"], workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: { ...fakeTrust, beastOn: true },
        headless: false,
      },
    );
    assert.equal(derivedUnattendedGate.decision, "force_ask");
    assert.match(derivedUnattendedGate.reason, /TESTS_ARE_LOAD_BEARING/);

    // 4. evaluateStageHandoff ignores stale evidence.proveTest when fresh HEAD prove_test PROVEN receipt exists
    const staleHandoffBlocked = evaluateStageHandoff(
      { kind: "stop", workspaceDir: tmpRepo, conversationId: "test-conv", fullyIdle: true, terminationReason: "model_stop" },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: l3Trust,
        trustDir,
        intent: null,
        evidence: {
          ...baseEvidence,
          proveTest: { attached: true, status: "FAILED", stale: true, headSha: "0000000" },
        },
        receipts: okReceipts.filter((r) => r.kind !== "prove_test"),
        headSha: head,
        headless: false,
      },
    );
    assert.equal(staleHandoffBlocked.decision, "allow");

    const handoffRes = evaluateStageHandoff(
      { kind: "stop", workspaceDir: tmpRepo, conversationId: "test-conv", fullyIdle: true, terminationReason: "model_stop" },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: l3Trust,
        trustDir,
        intent: null,
        evidence: {
          ...baseEvidence,
          proveTest: { attached: true, status: "FAILED", stale: true, headSha: "0000000" },
        },
        receipts: [
          ...okReceipts,
          { kind: "file_write", path: "skills/x/SKILL.md", ts: "2026-12-01T09:50:00Z" },
        ],
        headSha: head,
        headless: false,
      },
    );
    assert.equal(handoffRes.decision, "continue", JSON.stringify(handoffRes));
    assert.match(handoffRes.reason, /Stage 3 -> Stage 4/);

    // 5. Malformed JSON in critique.json / security-findings.json hard-blocks open_pr and push_branch
    fs.writeFileSync(path.join(trustDir, "security-findings.json"), "{broken json", "utf8");
    for (const cmd of ["gh pr create --title malformed --body x", "git push -u origin feat/malformed"]) {
      const malformedSecGate = evaluateTrustGate(
        { kind: "tool-command", command: cmd, workspaceDir: tmpRepo },
        { scope: enrolledScope, policy: factoryPolicy, trust: l3Trust, trustDir, evidence: baseEvidence, receipts: okReceipts, headSha: head, headless: true },
      );
      assert.equal(malformedSecGate.decision, "deny");
      assert.match(malformedSecGate.reason, /security_failed/);
    }
    fs.unlinkSync(path.join(trustDir, "security-findings.json"));

    fs.writeFileSync(path.join(trustDir, "critique.json"), "{broken json", "utf8");
    for (const cmd of ["gh pr create --title malformed --body x", "git push -u origin feat/malformed"]) {
      const malformedCritGate = evaluateTrustGate(
        { kind: "tool-command", command: cmd, workspaceDir: tmpRepo },
        { scope: enrolledScope, policy: factoryPolicy, trust: l3Trust, trustDir, evidence: baseEvidence, receipts: okReceipts, headSha: head, headless: true },
      );
      assert.equal(malformedCritGate.decision, "deny");
      assert.match(malformedCritGate.reason, /critic_opposed/);
    }
    fs.unlinkSync(path.join(trustDir, "critique.json"));

    // 6. Cached review_queue_full clears when pendingHumanReviews drops below cap
    const drainedQueueGate = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr merge 1 --squash", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: l3Trust,
        trustDir,
        pendingHumanReviews: 1,
        evidence: {
          ...baseEvidence,
          riskAssessment: {
            ...baseEvidence.riskAssessment,
            residual: "blocked",
            signals: [{ id: "review_queue_full", severity: 3, weight: 0.55, evidence: "stale queue full" }],
          },
        },
        receipts: okReceipts,
        headSha: head,
        headless: true,
      },
    );
    assert.equal(drainedQueueGate.decision, "auto_approve", JSON.stringify(drainedQueueGate));

    // 7. Cached interactive evidence (unattended: false) does not shadow unattended: true brakes
    const interactiveEvidence = {
      ...baseEvidence,
      riskAssessment: {
        ...baseEvidence.riskAssessment,
        unattended: false,
        residual: "low",
        signals: [],
      },
    };
    const shadowedTestGate = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr create --title x", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: fakeTrust,
        trustDir,
        evidence: interactiveEvidence,
        receipts: [
          ...okReceipts,
          { kind: "file_write", paths: ["tests/existing.test.mjs"], ts: "2026-12-01T09:49:00Z" },
        ],
        headSha: head,
        unattended: true,
        headless: true,
      },
    );
    assert.equal(shadowedTestGate.decision, "deny");
    assert.match(shadowedTestGate.reason, /deletes_assertions/);

    // 8. evaluateStageHandoff stops stage1_to_stage2 when pendingHumanReviews >= maxPendingHumanReviews
    const backpressureStage1 = evaluateStageHandoff(
      { kind: "stop", workspaceDir: tmpRepo, conversationId: "test-conv-s1", fullyIdle: true, terminationReason: "model_stop" },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: { ...l3Trust, categories: { core: { level: 3, score: 0.96 } } },
        trustDir,
        intent: { approved: true, goal: "small change", affectedGlobs: ["src/**"], rollbackPlan: "git revert HEAD", category: "core" },
        evidence: null,
        receipts: [],
        headSha: head,
        pendingHumanReviews: 3,
        headless: false,
      },
    );
    assert.equal(backpressureStage1.decision, "allow");

    // 9. Unified isTestFilePath handles Go/Python/Rust tests and excludes tests/README.md
    assert.equal(classifyFileCategory("pkg/foo_test.go"), "tests");
    assert.equal(classifyFileCategory("tests/README.md"), "docs");

    // 10. SEC-R3-001: unattended overlay preserves cached diff-derived hard blocks even with zero file_write receipts
    const cachedHardBlockEvidence = {
      ...baseEvidence,
      riskAssessment: {
        ...baseEvidence.riskAssessment,
        category: "core",
        unattended: false,
        residual: "blocked",
        signals: [
          { id: "bundled_sidecar_permissions", severity: 3, weight: 0.75, evidence: "permission keys added in sidecars/a/sidecar.json" },
          { id: "touches_governance", severity: 3, weight: 0.55, evidence: "REVIEW.md" },
        ],
      },
    };
    const coreL3Trust = { ...l3Trust, categories: { core: { level: 3, score: 0.96 } } };
    const preservedHardGate = evaluateTrustGate(
      { kind: "tool-command", command: "gh pr merge 1 --squash", workspaceDir: tmpRepo },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: coreL3Trust,
        trustDir,
        intent: null,
        evidence: cachedHardBlockEvidence,
        receipts: okReceipts,
        headSha: head,
        unattended: true,
        headless: true,
      },
    );
    assert.equal(preservedHardGate.decision, "deny", JSON.stringify(preservedHardGate));
    assert.match(preservedHardGate.reason, /bundled_sidecar_permissions/);
    const preservedHandoff = evaluateStageHandoff(
      { kind: "stop", workspaceDir: tmpRepo, conversationId: "test-conv-r3", fullyIdle: true, terminationReason: "model_stop" },
      {
        scope: enrolledScope,
        policy: factoryPolicy,
        trust: coreL3Trust,
        trustDir,
        intent: null,
        evidence: cachedHardBlockEvidence,
        receipts: okReceipts,
        headSha: head,
        unattended: true,
        headless: false,
      },
    );
    assert.equal(preservedHandoff.decision, "allow");

    // 11. SEC-R3-002: schema-invalid parseable JSON ("{}" and "null") in axis docs fails closed
    for (const payload of ["{}", "null"]) {
      fs.writeFileSync(path.join(trustDir, "security-findings.json"), payload, "utf8");
      for (const cmd of ["gh pr create --title schema --body x", "git push -u origin feat/schema"]) {
        const schemaSecGate = evaluateTrustGate(
          { kind: "tool-command", command: cmd, workspaceDir: tmpRepo },
          { scope: enrolledScope, policy: factoryPolicy, trust: l3Trust, trustDir, evidence: baseEvidence, receipts: okReceipts, headSha: head, headless: true },
        );
        assert.equal(schemaSecGate.decision, "deny", `Expected deny for security payload ${payload} on ${cmd}`);
        assert.match(schemaSecGate.reason, /security_failed/);
      }
      const schemaSecHandoff = evaluateStageHandoff(
        { kind: "stop", workspaceDir: tmpRepo, conversationId: "test-conv-sec-schema", fullyIdle: true, terminationReason: "model_stop" },
        { scope: enrolledScope, policy: factoryPolicy, trust: l3Trust, trustDir, intent: null, evidence: baseEvidence, receipts: okReceipts, headSha: head, headless: false },
      );
      assert.equal(schemaSecHandoff.decision, "allow");
      fs.unlinkSync(path.join(trustDir, "security-findings.json"));

      fs.writeFileSync(path.join(trustDir, "critique.json"), payload, "utf8");
      for (const cmd of ["gh pr create --title schema --body x", "git push -u origin feat/schema"]) {
        const schemaCritGate = evaluateTrustGate(
          { kind: "tool-command", command: cmd, workspaceDir: tmpRepo },
          { scope: enrolledScope, policy: factoryPolicy, trust: l3Trust, trustDir, evidence: baseEvidence, receipts: okReceipts, headSha: head, headless: true },
        );
        assert.equal(schemaCritGate.decision, "deny", `Expected deny for critique payload ${payload} on ${cmd}`);
        assert.match(schemaCritGate.reason, /critic_opposed/);
      }
      const schemaCritHandoff = evaluateStageHandoff(
        { kind: "stop", workspaceDir: tmpRepo, conversationId: "test-conv-crit-schema", fullyIdle: true, terminationReason: "model_stop" },
        { scope: enrolledScope, policy: factoryPolicy, trust: l3Trust, trustDir, intent: null, evidence: baseEvidence, receipts: okReceipts, headSha: head, headless: false },
      );
      assert.equal(schemaCritHandoff.decision, "allow");
      fs.unlinkSync(path.join(trustDir, "critique.json"));
    }

    // 12. Invalid direct pendingHumanReviews (-1, 1.5) is ignored cleanly
    for (const invalidCount of [-1, 1.5]) {
      const invalidQueueRes = evaluateTrustGate(
        { kind: "tool-command", command: "gh pr merge 1 --squash", workspaceDir: tmpRepo },
        {
          scope: enrolledScope,
          policy: factoryPolicy,
          trust: l3Trust,
          trustDir,
          pendingHumanReviews: invalidCount,
          evidence: baseEvidence,
          receipts: okReceipts,
          headSha: head,
          headless: true,
        },
      );
      assert.equal(invalidQueueRes.decision, "auto_approve", JSON.stringify(invalidQueueRes));
    }
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});
