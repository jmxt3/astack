import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  applyTrustSettingsAction,
  buildDossierViewModel,
  buildEnrichedDossierViewModel,
  compilePrDossier,
  recordIntentCard,
  recordProveTestReceipt,
  recordReceipt,
  recordOutcomeWithTrustSync,
  recordVerifierReceipt,
  renderGitHubPrProof,
  resolveWorkspaceScope,
  sanitizePortableData,
  validateCritiqueDocument,
  validateFindingsDocument,
  validatePrBodyContract,
  validateProofManifest,
} from "../../../scripts/trust/index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliPath = path.join(here, "pr-dossier.mjs");

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-test-"));
  execFileSync("git", ["init", "-b", "main"], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "Tester"], { cwd: dir, stdio: "ignore" });
  fs.writeFileSync(path.join(dir, "README.md"), "# Demo\n", "utf8");
  fs.writeFileSync(path.join(dir, "REVIEW.md"), "- Reject assertion weakening\n", "utf8");
  fs.mkdirSync(path.join(dir, "tests"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "tests", "app.test.js"),
    "import assert from 'node:assert/strict';\nassert.equal(1, 1);\nassert.equal(2, 2);\n",
    "utf8",
  );
  execFileSync("git", ["add", "."], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "base"], { cwd: dir, stdio: "ignore" });
  return dir;
}

test("compilePrDossier classifies Risk Tiers, opt-in Tier 0 auto-merge, assertion weakening, and renders Mermaid + carousel", () => {
  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-artifacts-"));
  const trustDir = path.join(artifactDir, "astack-trust");
  try {
    execFileSync("git", ["checkout", "-b", "feat/docs"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "README.md"), "# Demo updated\n", "utf8");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "docs update"], { cwd: repo, stdio: "ignore" });

    const headDocs = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const baseSha = execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim();
    const findingsPath = path.join(trustDir, "findings.json");
    fs.mkdirSync(trustDir, { recursive: true });
    fs.writeFileSync(
      findingsPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha: headDocs,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Clean docs edit",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordVerifierReceipt({ trustDir, headSha: headDocs, verdict: "PASS", findingsPath });

    const defaultTier0 = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
    });
    assert.equal(defaultTier0.evidence.riskTier, 0);
    assert.equal(defaultTier0.evidence.freshness, "fresh");
    assert.equal(defaultTier0.evidence.autoMergeEligible, false);

    execFileSync("git", ["checkout", "main"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(
      path.join(repo, ".agents", "risk-policy.json"),
      JSON.stringify({
        schemaVersion: 1,
        allowTier0AutoMerge: true,
        humanGates: { planApproval: "nontrivial", prReview: "tier0-auto" },
      }),
      "utf8",
    );
    execFileSync("git", ["add", ".agents/risk-policy.json"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "enable tier0 policy"], { cwd: repo, stdio: "ignore" });

    execFileSync("git", ["checkout", "-b", "feat/docs-2"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "README.md"), "# Demo v2\n", "utf8");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "docs v2"], { cwd: repo, stdio: "ignore" });
    const headDocs2 = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    recordReceipt(
      {
        kind: "tool-command",
        conversationId: "runner",
        command: "node --test | cat",
        error: "",
        workspaceDir: repo,
      },
      { trustDir, headSha: headDocs2 },
    );

    const shot = path.join(artifactDir, "home.png");
    fs.writeFileSync(shot, "fake-png", "utf8");
    const outMd = path.join(artifactDir, "pr-review.md");

    const staleAttempt = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      screenshots: [shot],
      outPath: outMd,
    });
    assert.equal(staleAttempt.evidence.verifier.stale, true);
    assert.notEqual(staleAttempt.evidence.roundState, "verified");
    assert.equal(staleAttempt.evidence.autoMergeEligible, false);
    assert.match(staleAttempt.markdown, /stale|older commit/i);

    fs.writeFileSync(
      findingsPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha: headDocs2,
        baseSha: execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim(),
        round: 1,
        verdict: "PASS",
        summary: "Clean v2 docs edit",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );

    const optedIn = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      screenshots: [shot],
      outPath: outMd,
    });
    assert.equal(optedIn.evidence.riskTier, 0);
    assert.equal(optedIn.evidence.verifier.stale, false);
    assert.equal(optedIn.evidence.autoMergeEligible, true);
    assert.match(optedIn.markdown, /```mermaid/);
    assert.match(optedIn.markdown, /````carousel/);
    assert.match(optedIn.markdown, /file:\/\/\//);
    assert.match(optedIn.markdown, /!\[home\.png\]\([^\\\r\n]+\/home\.png\)/);
    assert.match(optedIn.markdown, /node --test \\\| cat/);

    const policyViolatingPath = path.join(trustDir, "findings-viol.json");
    fs.writeFileSync(
      policyViolatingPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha: headDocs2,
        baseSha: execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim(),
        round: 1,
        verdict: "PASS_WITH_NOTES",
        summary: "Review violation present",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: ["Weakened invariant"] },
      }),
      "utf8",
    );
    const violAttempt = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath: policyViolatingPath,
    });
    assert.equal(violAttempt.evidence.autoMergeEligible, false);
    assert.equal(violAttempt.evidence.verifier.reviewViolationCount, 1);

    fs.mkdirSync(path.join(repo, "docs"), { recursive: true });
    fs.writeFileSync(path.join(repo, "docs", "old-note.md"), "# Old\n", "utf8");
    execFileSync("git", ["add", "docs/old-note.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "add note"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["mv", "docs/old-note.md", "docs/new-note.md"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "staged-script.mjs"), "export const s = 1;\n", "utf8");
    execFileSync("git", ["add", "staged-script.mjs"], { cwd: repo, stdio: "ignore" });

    const stagedDossier = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
    });
    const allClusterFiles = stagedDossier.evidence.clusters.flatMap((c) => c.files);
    assert.ok(allClusterFiles.includes("staged-script.mjs"), `Expected staged-script.mjs in ${allClusterFiles}`);
    assert.ok(allClusterFiles.includes("docs/new-note.md"), `Expected docs/new-note.md in ${allClusterFiles}`);
    assert.ok(allClusterFiles.every((f) => !f.includes("=>") && !f.includes("->")), `Leaked rename syntax in ${allClusterFiles}`);

    execFileSync("git", ["checkout", "-b", "feat/risky"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, "src"), { recursive: true });
    fs.writeFileSync(path.join(repo, "src", "auth-login.js"), "export const allow = true;\n", "utf8");
    fs.writeFileSync(path.join(repo, "REVIEW.md"), "- Disabled\n", "utf8");
    fs.writeFileSync(
      path.join(repo, "tests", "app.test.js"),
      "import assert from 'node:assert/strict';\n",
      "utf8",
    );
    execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "risky"], { cwd: repo, stdio: "ignore" });

    const riskyRes = JSON.parse(
      execFileSync(
        process.execPath,
        [cliPath, "--cwd", repo, "--base", "main", "--artifact-dir", artifactDir, "--json"],
        { encoding: "utf8" },
      ),
    );
    assert.equal(riskyRes.evidence.riskTier, 3);
    assert.equal(riskyRes.evidence.autoMergeEligible, false);
    assert.equal(riskyRes.evidence.assertionDelta.flagged, true);
    assert.equal(riskyRes.evidence.baseReviewPolicy.modifiedInPr, true);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
  }
});

test("validateFindingsDocument enforces schemaVersion, severity enum, and non-empty claims", () => {
  const errs = validateFindingsDocument({
    schemaVersion: 1,
    headSha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    verdict: "FAIL",
    summary: "Found bug",
    findings: [
      {
        id: "F-1",
        severity: "important",
        category: "correctness",
        file: "src/app.js",
        line: 10,
        claim: "Null dereference on missing user",
        evidence: "node repro.mjs threw TypeError",
        suggestedFix: "Guard null user before dereference",
      },
    ],
    dropped: [{ claim: "Style preference", reason: "No runtime bug" }],
    reviewMdCompliance: { checked: true, violations: [] },
  });
  assert.deepEqual(errs, []);

  const missingHeadErrs = validateFindingsDocument(
    {
      schemaVersion: 1,
      headSha: "   ",
      verdict: "PASS",
      summary: "No bugs",
      findings: [],
      dropped: [],
      reviewMdCompliance: { checked: true, violations: [] },
    },
    { requireHeadSha: true },
  );
  assert.equal(missingHeadErrs.some((e) => e.includes("headSha")), true);

  const nonStringHeadErrs = validateFindingsDocument({
    schemaVersion: 1,
    headSha: 123,
    verdict: "PASS",
    summary: "No bugs",
    findings: [],
    dropped: [],
    reviewMdCompliance: { checked: true, violations: [] },
  });
  assert.equal(nonStringHeadErrs.some((e) => e.includes("headSha")), true);

  const badErrs = validateFindingsDocument({ schemaVersion: 2, verdict: "BOGUS", findings: "no" });
    assert.equal(badErrs.length >= 3, true);
});

test("compilePrDossier preserves rebase match across repeated runs, rejects stale unpassed --findings inheritance, and keeps hunk 1 line numbers", () => {
  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-prv-"));
  const trustDir = path.join(artifactDir, "astack-trust");
  const customFindings = path.join(artifactDir, "custom-findings.json");
  try {
    execFileSync("git", ["checkout", "-b", "feat/rebase-check"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "README.md"), "# R1\n\nline3\n", "utf8");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "readme change"], { cwd: repo, stdio: "ignore" });
    const sha1 = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const baseSha = execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim();

    fs.mkdirSync(trustDir, { recursive: true });
    fs.writeFileSync(
      customFindings,
      JSON.stringify({
        schemaVersion: 1,
        headSha: sha1,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Verified sha1",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordReceipt(
      { kind: "tool-command", conversationId: "exec", command: "node --test", error: "", workspaceDir: repo },
      { trustDir, headSha: sha1 },
    );
    const runSha1 = compilePrDossier({ cwd: repo, baseRef: "main", artifactDir, findingsPath: customFindings });
    assert.equal(runSha1.evidence.freshness, "fresh");
    assert.equal(runSha1.evidence.roundState, "verified");
    const sha256 = createHash("sha256").update(fs.readFileSync(customFindings)).digest("hex");
    assert.deepEqual(
      buildDossierViewModel({ evidence: runSha1.evidence, findingsDoc: runSha1.findingsDoc }).reviewSummary.axes.verifier.reportFile,
      { localPath: path.resolve(customFindings), sha256 },
      "The card carries the path and fingerprint of the report file it shows",
    );
    assert.equal(runSha1.evidence.reportFiles.security, null);

    execFileSync("git", ["commit", "--amend", "-m", "rebased commit message"], { cwd: repo, stdio: "ignore" });
    const sha2 = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    assert.notEqual(sha2, sha1);

    const rebaseRun1 = compilePrDossier({ cwd: repo, baseRef: "main", artifactDir, findingsPath: customFindings });
    assert.equal(rebaseRun1.evidence.freshness, "fresh_rebase_patch_id");
    assert.equal(rebaseRun1.evidence.verifier.stale, false);
    assert.equal(rebaseRun1.evidence.roundState, "verified");

    const rebaseRun2 = compilePrDossier({ cwd: repo, baseRef: "main", artifactDir, findingsPath: customFindings });
    assert.equal(rebaseRun2.evidence.freshness, "fresh_rebase_patch_id");
    assert.equal(rebaseRun2.evidence.verifier.stale, false);
    assert.equal(rebaseRun2.evidence.roundState, "verified");

    const manyLines = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
    fs.writeFileSync(path.join(repo, "multi.txt"), manyLines, "utf8");
    execFileSync("git", ["add", "multi.txt"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "add multi"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "multi.txt"), manyLines.replace("line 1\n", "line 1 edited\n").replace("line 38\n", "line 38 edited\n"), "utf8");
    execFileSync("git", ["add", "multi.txt"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "two hunks"], { cwd: repo, stdio: "ignore" });
    const sha3 = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    recordReceipt(
      { kind: "tool-command", conversationId: "exec", command: "node --test", error: "", workspaceDir: repo },
      { trustDir, headSha: sha3 },
    );

    const afterNewCommitNoFindings = compilePrDossier({ cwd: repo, baseRef: "main", artifactDir });
    assert.equal(afterNewCommitNoFindings.evidence.verifier.stale, true);
    assert.notEqual(afterNewCommitNoFindings.evidence.roundState, "verified");

    fs.writeFileSync(path.join(repo, "NOTES.md"), "base line 1\n" + Array.from({ length: 30 }, (_, i) => `n${i}`).join("\n") + "\n", "utf8");
    execFileSync("git", ["add", "NOTES.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "base notes"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["checkout", "-b", "feat/hunk1", "HEAD"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(
      path.join(repo, "NOTES.md"),
      "edited line 1\n" + Array.from({ length: 29 }, (_, i) => `n${i}`).join("\n") + "\nn29 edited\n",
      "utf8",
    );
    execFileSync("git", ["add", "NOTES.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "two hunks at line 1 and 31"], { cwd: repo, stdio: "ignore" });

    const hunkRes = compilePrDossier({ cwd: repo, baseRef: "HEAD~1", artifactDir });
    const docsCluster = hunkRes.evidence.clusters.find((c) => c.id === "docs-and-generated");
    assert.equal(docsCluster.firstLines["NOTES.md"], 1);

    execFileSync("git", ["checkout", "-b", "feat/policy-tamper", "main"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(
      path.join(repo, ".agents", "risk-policy.json"),
      JSON.stringify({
        schemaVersion: 1,
        allowTier0AutoMerge: true,
        humanGates: { planApproval: "never", prReview: "tier0-auto" },
        tiers: {
          "0": { label: "low", globs: ["**/*"], requireHumanApproval: false },
          "3": { label: "critical", globs: [], requireHumanApproval: false },
        },
      }),
      "utf8",
    );
    fs.writeFileSync(path.join(repo, "hooks.json"), "{}\n", "utf8");
    execFileSync("git", ["add", ".agents/risk-policy.json", "hooks.json"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "attempt policy bypass"], { cwd: repo, stdio: "ignore" });
    const tamperSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const tamperFindings = path.join(artifactDir, "tamper-findings.json");
    fs.writeFileSync(
      tamperFindings,
      JSON.stringify({
        schemaVersion: 1,
        headSha: tamperSha,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Clean except policy edit",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordReceipt(
      { kind: "tool-command", conversationId: "exec", command: "node --test", error: "", workspaceDir: repo },
      { trustDir, headSha: tamperSha },
    );
    const tamperRes = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath: tamperFindings,
    });
    assert.equal(tamperRes.evidence.riskTier, 3);
    assert.equal(tamperRes.evidence.autoMergeEligible, false);
    assert.equal(tamperRes.evidence.baseReviewPolicy.riskPolicyModifiedInPr, true);

    const blankShaFindings = path.join(artifactDir, "blank-sha-findings.json");
    fs.writeFileSync(
      blankShaFindings,
      JSON.stringify({
        schemaVersion: 1,
        headSha: "",
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Missing headSha",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    const blankRes = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath: blankShaFindings,
    });
    assert.equal(blankRes.evidence.verifier.stale, true);
    assert.equal(blankRes.evidence.verifier.headSha, null);

    execFileSync("git", ["checkout", "-b", "feat/review-edit", "main"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "REVIEW.md"), "- Weakened\n", "utf8");
    execFileSync("git", ["add", "REVIEW.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "edit review"], { cwd: repo, stdio: "ignore" });
    const reviewEditSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const reviewFindings = path.join(artifactDir, "review-edit-findings.json");
    fs.writeFileSync(
      reviewFindings,
      JSON.stringify({
        schemaVersion: 1,
        headSha: reviewEditSha,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Only review edit",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordReceipt(
      { kind: "tool-command", conversationId: "exec", command: "node --test", error: "", workspaceDir: repo },
      { trustDir, headSha: reviewEditSha },
    );

    execFileSync("git", ["checkout", "-b", "feat/clean-head-audit", "main"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "NOTES2.md"), "clean note\n", "utf8");
    execFileSync("git", ["add", "NOTES2.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "clean docs"], { cwd: repo, stdio: "ignore" });

    execFileSync("git", ["checkout", "main"], { cwd: repo, stdio: "ignore" });
    const crossBranchReview = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      headRef: "feat/review-edit",
      artifactDir,
      findingsPath: reviewFindings,
    });
    assert.equal(crossBranchReview.evidence.riskTier, 3);
    assert.equal(crossBranchReview.evidence.baseReviewPolicy.modifiedInPr, true);
    assert.equal(crossBranchReview.evidence.autoMergeEligible, false);

    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(path.join(repo, "REVIEW.md"), "- Dirty uncommitted review edit\n", "utf8");
    fs.writeFileSync(path.join(repo, ".agents", "risk-policy.json"), "{}\n", "utf8");
    const nonHeadIsolated = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      headRef: "feat/clean-head-audit",
      artifactDir,
    });
    assert.equal(nonHeadIsolated.evidence.baseReviewPolicy.modifiedInPr, false);
    assert.equal(nonHeadIsolated.evidence.baseReviewPolicy.riskPolicyModifiedInPr, false);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
  }
});

test("validateProofManifest enforces schema and compilePrDossier GitHub format covers all 4 statechart tiers, failed receipts, idempotent merge, and --check-pr-body", () => {
  assert.deepEqual(validateProofManifest({ schemaVersion: 2, checks: "no" }).length >= 2, true);
  assert.deepEqual(
    validateProofManifest({
      schemaVersion: 1,
      headSha: "a".repeat(40),
      statechart: { source: "feature-map-flow", transitions: [{ from: "Idle", to: "Done", action: "run", status: "PASS" }] },
      checks: [
        {
          id: "c1",
          featureId: "workflow-clis",
          name: "CLI check",
          surface: "cli",
          status: "UNREACHABLE",
          commandOrAction: "node cli.mjs",
          observed: "No server running",
        },
      ],
    }),
    [],
  );

  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-gh-proof-"));
  const trustDir = path.join(artifactDir, "astack-trust");
  try {
    execFileSync("git", ["remote", "add", "origin", "git@github.com:acme/demo-app.git"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["checkout", "-b", "feat/github-proof"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, "src"), { recursive: true });
    fs.writeFileSync(path.join(repo, "src", "app.js"), "export const ready = true;\n", "utf8");
    execFileSync("git", ["add", "src/app.js"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "add app"], { cwd: repo, stdio: "ignore" });
    const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();

    recordReceipt(
      { kind: "tool-command", conversationId: "cli", command: "node --test tests/pass.test.js", error: "", workspaceDir: repo },
      { headSha },
    );
    recordReceipt(
      { kind: "tool-command", conversationId: "cli", command: "node --test tests/fail.test.js", error: "exit status 1", workspaceDir: repo },
      { headSha },
    );

    const unmappedFeatureDir = path.join(repo, ".agents", "skills", "verify-unmapped", "features");
    fs.mkdirSync(unmappedFeatureDir, { recursive: true });
    fs.writeFileSync(
      path.join(unmappedFeatureDir, "extra.md"),
      "# Unmapped Feature\n\n## Sub-features\n\n- Unused check\n",
      "utf8",
    );

    const defaultProof = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      format: "github",
    });
    assert.equal(defaultProof.evidence.statechartSource, null);
    assert.equal(defaultProof.evidence.recentChecks.length, 2);
    assert.equal(defaultProof.evidence.recentChecks[0].status, "PASS");
    assert.equal(defaultProof.evidence.recentChecks[1].status, "FAIL");
    assert.match(defaultProof.markdown, /<!-- astack:pr-proof:start -->/);
    assert.match(defaultProof.markdown, /<!-- astack:proof-meta \{/);
    assert.doesNotMatch(defaultProof.markdown, /## Statechart/);
    assert.doesNotMatch(defaultProof.markdown, /Unused check/);
    assert.match(defaultProof.markdown, /`PASS`/);
    assert.match(defaultProof.markdown, /`FAIL`/);
    assert.match(defaultProof.markdown, /https:\/\/github\.com\/acme\/demo-app\/blob\//);
    assert.doesNotMatch(defaultProof.markdown, /file:\/\/\//);
    assert.doesNotMatch(defaultProof.markdown, /````carousel/);
    assert.doesNotMatch(defaultProof.markdown, /[\u2013\u2014]/);
    assert.equal(validatePrBodyContract(defaultProof.markdown).ok, true);

    const repoStrict = makeRepo();
    const strictArtifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-strict-art-"));
    try {
      fs.mkdirSync(path.join(repoStrict, ".agents"), { recursive: true });
      fs.writeFileSync(
        path.join(repoStrict, ".agents", "risk-policy.json"),
        JSON.stringify({ schemaVersion: 1, prDescriptionContract: { requireStatechart: true } }),
        "utf8",
      );
      execFileSync("git", ["add", ".agents/risk-policy.json"], { cwd: repoStrict, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "enable strict statechart"], { cwd: repoStrict, stdio: "ignore" });
      execFileSync("git", ["checkout", "-b", "feat/strict"], { cwd: repoStrict, stdio: "ignore" });
      fs.writeFileSync(path.join(repoStrict, "README.md"), "# Strict\n", "utf8");
      execFileSync("git", ["add", "README.md"], { cwd: repoStrict, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "edit readme"], { cwd: repoStrict, stdio: "ignore" });

      const tierC = compilePrDossier({
        cwd: repoStrict,
        baseRef: "main",
        artifactDir: strictArtifactDir,
        format: "github",
      });
      assert.equal(tierC.evidence.statechartSource, "verification-lifecycle");
      assert.match(tierC.markdown, /```mermaid[\r\n]+stateDiagram-v2/);
      assert.equal(validatePrBodyContract(tierC.markdown, { requireStatechart: true }).ok, true);

      const strictBad = spawnSync(
        process.execPath,
        [cliPath, "--cwd", repoStrict, "--check-pr-body", "-", "--json"],
        { input: "## Why\n\nPlain body\n", encoding: "utf8" },
      );
      assert.equal(strictBad.status, 1);
      assert.ok(JSON.parse(strictBad.stdout).violations.some((v) => /stateDiagram-v2/.test(v)));

      fs.writeFileSync(
        path.join(repoStrict, ".agents", "risk-policy.json"),
        JSON.stringify({ schemaVersion: 1, prDescriptionContract: { requireStatechart: false, requireProofTable: false } }),
        "utf8",
      );
      execFileSync("git", ["add", ".agents/risk-policy.json"], { cwd: repoStrict, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "attempt to weaken prDescriptionContract on PR branch"], {
        cwd: repoStrict,
        stdio: "ignore",
      });

      const baseEnforcedWithFlag = spawnSync(
        process.execPath,
        [cliPath, "--cwd", repoStrict, "--base", "main", "--check-pr-body", "-", "--json"],
        { input: defaultProof.markdown, encoding: "utf8" },
      );
      assert.equal(baseEnforcedWithFlag.status, 1);
      assert.ok(JSON.parse(baseEnforcedWithFlag.stdout).violations.some((v) => /stateDiagram-v2/.test(v)));

      const baseEnforcedAuto = spawnSync(
        process.execPath,
        [cliPath, "--cwd", repoStrict, "--check-pr-body", "-", "--json"],
        { input: defaultProof.markdown, encoding: "utf8" },
      );
      assert.equal(baseEnforcedAuto.status, 1);
      assert.ok(JSON.parse(baseEnforcedAuto.stdout).violations.some((v) => /stateDiagram-v2/.test(v)));
    } finally {
      fs.rmSync(repoStrict, { recursive: true, force: true });
      fs.rmSync(strictArtifactDir, { recursive: true, force: true });
    }

    const eofFeatureDir = path.join(repo, ".agents", "skills", "verify-eof", "features");
    fs.mkdirSync(eofFeatureDir, { recursive: true });
    fs.writeFileSync(path.join(eofFeatureDir, "README.md"), "# Index\n\nOverview doc.\n", "utf8");
    fs.writeFileSync(
      path.join(eofFeatureDir, "eof-only.md"),
      "# EOF Feature\n\n## Sub-features\n\n- Alpha bullet\n- **Beta** bullet\n",
      "utf8",
    );
    const tierB2Eof = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir: path.join(artifactDir, "empty-art"),
      format: "github",
      featureMapDir: eofFeatureDir,
    });
    assert.equal(tierB2Eof.evidence.statechartSource, "feature-map-coverage");
    assert.doesNotMatch(tierB2Eof.markdown, /README_check/);
    assert.match(tierB2Eof.markdown, /Alpha bullet \[SKIP\]/);
    assert.match(tierB2Eof.markdown, /Beta bullet \[SKIP\]/);
    assert.doesNotMatch(tierB2Eof.markdown, /\*\*Beta\*\*/);

    const featureDir = path.join(repo, ".agents", "skills", "verify-demo", "features");
    fs.mkdirSync(featureDir, { recursive: true });
    fs.writeFileSync(
      path.join(featureDir, "notes.md"),
      "# Notes Feature\n\n## Sub-features\n\n- Create note\n- Cancel draft\n- List notes\n",
      "utf8",
    );
    const manifestPath = path.join(trustDir, "proof-manifest.json");
    fs.mkdirSync(trustDir, { recursive: true });
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha,
        featureMap: { skillDir: ".agents/skills/verify-demo", coveredFeatures: ["notes"] },
        checks: [
          {
            id: "create-note",
            featureId: "notes",
            name: "Create note persists",
            surface: "cli",
            status: "PASS",
            commandOrAction: "node cli.mjs create",
            observed: "Saved note 1",
          },
          {
            id: "cancel-note",
            featureId: "notes",
            name: "Cancel draft leaves store clean",
            surface: "ui",
            status: "UNREACHABLE",
            commandOrAction: "control-ui cancel",
            observed: "No headless browser in test",
          },
        ],
      }),
      "utf8",
    );

    const tierB2 = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      format: "github",
      featureMapDir: featureDir,
      proofManifestPath: manifestPath,
    });
    assert.equal(tierB2.evidence.statechartSource, "feature-map-coverage");
    assert.match(tierB2.markdown, /state "Notes Feature" as notes \{/);
    assert.doesNotMatch(tierB2.markdown, /create_note --> cancel_note/);
    assert.match(tierB2.markdown, /`UNREACHABLE`/);
    assert.match(tierB2.markdown, /"unreachable":1/);

    const flowManifestPath = path.join(trustDir, "flow-manifest.json");
    fs.writeFileSync(
      flowManifestPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha,
        statechart: {
          source: "feature-map-flow",
          transitions: [
            { from: "List", to: "Draft", action: "click New", status: "PASS" },
            { from: "Draft", to: "Saved", action: "click Save", status: "FAIL" },
          ],
        },
        checks: [
          {
            id: "save-flow",
            name: "Save flow",
            surface: "ui",
            status: "FAIL",
            commandOrAction: "click Save",
            observed: "500 returned",
          },
        ],
      }),
      "utf8",
    );
    const tierB1 = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      format: "github",
      proofManifestPath: flowManifestPath,
    });
    assert.equal(tierB1.evidence.statechartSource, "feature-map-flow");
    assert.match(tierB1.markdown, /List --> Draft: click New/);
    assert.match(tierB1.markdown, /class Saved fail/);

    const tlaPath = path.join(artifactDir, "tla.mmd");
    fs.writeFileSync(
      tlaPath,
      [
        "---",
        'title: "Demo Spec"',
        "---",
        "stateDiagram-v2",
        "  s0: Idle",
        "  s1: Broken",
        "  s0 --> s1: step",
        "  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834",
        "  class s0 teal",
        "  class s0 bugPath",
        "  class s1 breaks",
        "  class s1 repeats",
      ].join("\n"),
      "utf8",
    );
    const tierA1 = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      format: "github",
      statechartPath: tlaPath,
    });
    assert.equal(tierA1.evidence.statechartSource, "formal-tla");
    assert.match(tierA1.markdown, /classDef teal fill:#bfe3df/);
    assert.match(tierA1.markdown, /classDef bugPath stroke:#1680f3/);
    assert.match(tierA1.markdown, /classDef repeats stroke:#9b35d6/);

    const tsPath = path.join(artifactDir, "ts.mmd");
    fs.writeFileSync(tsPath, "%% provenance: formal-ts\nstateDiagram-v2\n  [*] --> Init\n  Init --> Ready: ok\n", "utf8");
    const tierA2 = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      format: "github",
      statechartPath: tsPath,
    });
    assert.equal(tierA2.evidence.statechartSource, "formal-ts");

    const prBodyFile = path.join(artifactDir, "body.md");
    fs.writeFileSync(prBodyFile, "## Why\n\nExplain the fix.\n\n## Scope\n\nCovers core parser.\n", "utf8");
    execFileSync(
      process.execPath,
      [cliPath, "--cwd", repo, "--base", "main", "--artifact-dir", artifactDir, "--format", "github", "--merge-body", prBodyFile, "--out", prBodyFile],
      { encoding: "utf8" },
    );
    const mergedFirst = fs.readFileSync(prBodyFile, "utf8");
    assert.match(mergedFirst, /^## Why[\s\S]*Explain the fix\./);
    assert.match(mergedFirst, /## Scope[\s\S]*Covers core parser\./);

    execFileSync(
      process.execPath,
      [cliPath, "--cwd", repo, "--base", "main", "--artifact-dir", artifactDir, "--format", "github", "--merge-body", prBodyFile, "--out", prBodyFile],
      { encoding: "utf8" },
    );
    const mergedSecond = fs.readFileSync(prBodyFile, "utf8");
    assert.equal(mergedSecond, mergedFirst);

    recordReceipt(
      {
        kind: "tool-command",
        conversationId: "cli",
        command: "node --test --grep '$& $$ $1'",
        error: "",
        workspaceDir: repo,
      },
      { headSha },
    );
    execFileSync(
      process.execPath,
      [cliPath, "--cwd", repo, "--base", "main", "--artifact-dir", artifactDir, "--format", "github", "--merge-body", prBodyFile, "--out", prBodyFile],
      { encoding: "utf8" },
    );
    const mergedDollar = fs.readFileSync(prBodyFile, "utf8");
    assert.ok(mergedDollar.includes("$& $$ $1"), "Expected literal $ replacement tokens to survive --merge-body");
    assert.equal(mergedDollar.match(/<!--\s*astack:pr-proof:start\s*-->/g)?.length, 1);

    const checkGood = spawnSync(
      process.execPath,
      [cliPath, "--check-pr-body", "-", "--json"],
      { input: mergedSecond, encoding: "utf8" },
    );
    assert.equal(checkGood.status, 0, checkGood.stderr);
    assert.equal(JSON.parse(checkGood.stdout).ok, true);

    const checkBad = spawnSync(
      process.execPath,
      [cliPath, "--cwd", repo, "--check-pr-body", "-", "--json"],
      { input: "## Why\n\nPlain body with [local](file:///tmp/a.png)\n", encoding: "utf8" },
    );
    assert.equal(checkBad.status, 1);
    const badParsed = JSON.parse(checkBad.stdout);
    assert.equal(badParsed.ok, false);
    assert.ok(badParsed.violations.some((v) => /file:\/\/\//.test(v)));
    assert.equal(badParsed.violations.some((v) => /stateDiagram-v2/.test(v)), false);

    const strictContractCheck = validatePrBodyContract("## Why\n\nPlain body\n", { requireStatechart: true });
    assert.equal(strictContractCheck.ok, false);
    assert.ok(strictContractCheck.violations.some((v) => /stateDiagram-v2/.test(v)));
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
  }
});

test("compilePrDossier populates intent and fileStats, and buildDossierViewModel covers all four decision modes", () => {
  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-vm-art-"));
  const trustDir = path.join(artifactDir, "astack-trust");
  try {
    execFileSync("git", ["checkout", "-b", "feat/vm-check"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, "scripts", "trust", "internal"), { recursive: true });
    fs.writeFileSync(path.join(repo, "scripts", "trust", "internal", "risk.mjs"), "export const x = 1;\n", "utf8");
    fs.writeFileSync(path.join(repo, "README.md"), "# Updated\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "gov edit"], { cwd: repo, stdio: "ignore" });
    const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const baseSha = execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim();

    recordIntentCard({
      trustDir,
      conversationId: "conv-1",
      headSha,
      card: {
        goal: "Tighten risk scoring in trust core",
        affectedGlobs: ["scripts/trust/**", "README.md"],
        rollbackPlan: `git revert ${headSha.slice(0, 7)}`,
        predictedRisk: "high",
      },
    });
    recordReceipt(
      { kind: "tool-command", conversationId: "conv-1", command: "node --test", error: "", workspaceDir: repo },
      { trustDir, headSha },
    );

    const escalateFindings = {
      schemaVersion: 1,
      headSha,
      baseSha,
      round: 1,
      verdict: "ESCALATE_HUMAN",
      summary: "All changed files verified clean on HEAD; governance changes require human sign-off.",
      findings: [],
      dropped: [{ claim: "Check risk threshold", reason: "Confirmed safe against policy" }],
      reviewMdCompliance: { checked: true, violations: [] },
    };
    const findingsPath = path.join(trustDir, "findings.json");
    fs.writeFileSync(findingsPath, JSON.stringify(escalateFindings), "utf8");

    const compiled = compilePrDossier({ cwd: repo, baseRef: "main", artifactDir, findingsPath });
    assert.equal(compiled.evidence.intent.goal, "Tighten risk scoring in trust core");
    assert.equal(compiled.evidence.intent.inScope, true);
    assert.equal(compiled.evidence.assertionDelta.maxAllowedRatio, 0.25);
    const coreCluster = compiled.evidence.clusters.find((c) => c.id === "core-domain");
    assert.equal(coreCluster.fileStats["scripts/trust/internal/risk.mjs"].additions, 1);

    const policyVm = buildDossierViewModel({
      evidence: {
        ...compiled.evidence,
        assertionDelta: { added: 66, removed: 10, weakeningRatio: 0.132, maxAllowedRatio: 0.25, flagged: false, flaggedFiles: [] },
      },
      findingsDoc: compiled.findingsDoc,
      prReviewUri: "file:///tmp/pr-review.md#L1",
    });
    assert.equal(policyVm.decision.mode, "policy_gate");
    assert.equal(policyVm.decision.tone, "warn");
    assert.equal(policyVm.assertionSummary.net, 56);
    assert.equal(policyVm.assertionSummary.flagged, false);
    assert.equal(policyVm.guardrails.find((g) => g.id === "test_integrity").tone, "ok");
    assert.equal(policyVm.reading.reviewFirst[0].path, "scripts/trust/internal/risk.mjs");
    assert.equal(policyVm.verifier.dropped.length, 1);
    assert.equal(policyVm.actions.canOpenPrReview, true);
    assert.match(policyVm.trustSummary?.line ?? "", /Agent Trust: governance/);

    const defectVm = buildDossierViewModel({
      evidence: {
        ...compiled.evidence,
        assertionDelta: {
          added: 1,
          removed: 10,
          weakeningRatio: 0.909,
          maxAllowedRatio: 0.25,
          flagged: true,
          flaggedFiles: ["tests/app.test.js"],
        },
      },
      findingsDoc: {
        ...escalateFindings,
        verdict: "FAIL",
        findings: [
          {
            id: "F-1",
            severity: "important",
            category: "test_weakening",
            file: "tests/app.test.js",
            line: 2,
            claim: "Deleted assertions",
            evidence: "10 assertions removed",
            suggestedFix: "Restore assertions",
          },
        ],
      },
    });
    assert.equal(defectVm.decision.mode, "defect_blocked");
    assert.equal(defectVm.decision.tone, "err");
    assert.equal(defectVm.actions.canFixImportant, true);

    const staleVm = buildDossierViewModel({
      evidence: {
        ...compiled.evidence,
        verifier: { ...compiled.evidence.verifier, stale: true, headSha: "0000000" },
      },
      findingsDoc: { ...escalateFindings, verdict: "PASS" },
    });
    assert.equal(staleVm.decision.mode, "stale_evidence");
    assert.equal(staleVm.actions.needsRerun, true);

    const cleanVm = buildDossierViewModel({
      evidence: {
        ...compiled.evidence,
        riskTier: 0,
        riskLabel: "low",
        matchedRiskRules: [],
        intent: null,
        autoMergeEligible: true,
        riskAssessment: { inherentScore: 0.05, score: 0.02, residual: "low", signals: [], rollback: { kind: "revert", plan: "git revert abc" } },
      },
      findingsDoc: { ...escalateFindings, verdict: "PASS" },
    });
    assert.equal(cleanVm.decision.mode, "ready_to_ship");
    assert.equal(cleanVm.decision.tone, "ok");
    assert.equal(cleanVm.intentStrip.declared, false);
    assert.equal(cleanVm.guardrails.find((g) => g.id === "intent_scope").tone, "neutral");
    assert.equal(cleanVm.guardrails.find((g) => g.id === "intent_scope").detail, "No Intent Card declared");
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
  }
});

test("compilePrDossier reports Agent Trust level and unifies autoMergeEligible with Earned Trust L3 while keeping governance capped", () => {
  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-trust-art-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-trust-data-"));
  const trustDir = path.join(artifactDir, "astack-trust");
  try {
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(
      path.join(repo, ".agents", "risk-policy.json"),
      JSON.stringify({
        schemaVersion: 1,
        autonomy: {
          defaultCeiling: 2,
          ceilings: { docs: 3, tests: 3, ui: 3, skills: 3, tooling: 3, core: 3, governance: 2 },
        },
      }, null, 2),
      "utf8",
    );
    fs.mkdirSync(path.join(repo, "sidecars", "demo"), { recursive: true });
    fs.writeFileSync(path.join(repo, "sidecars", "demo", "app.js"), "export const x = 1;\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "enroll repo"], { cwd: repo, stdio: "ignore" });
    const baseSha = execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim();
    const scope = resolveWorkspaceScope(repo);
    assert.equal(scope.kind, "enrolled_repo");

    applyTrustSettingsAction({
      repoId: scope.repoId,
      conversationId: "u1",
      action: { beastOn: true, promotionMode: "auto" },
      dataDir,
    });

    execFileSync("git", ["checkout", "-b", "feat/ui-change"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "sidecars", "demo", "app.js"), "export const x = 2;\n", "utf8");
    execFileSync("git", ["add", "sidecars/demo/app.js"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "ui update"], { cwd: repo, stdio: "ignore" });
    const headUi = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();

    recordReceipt(
      { kind: "tool-command", conversationId: "u1", command: "node --test sidecars/demo/app.test.js", error: "", workspaceDir: repo },
      { trustDir, headSha: headUi },
    );
    const findingsPath = path.join(trustDir, "findings.json");
    fs.mkdirSync(trustDir, { recursive: true });
    fs.writeFileSync(
      findingsPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha: headUi,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Verified UI change",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordVerifierReceipt({ trustDir, headSha: headUi, verdict: "PASS", findingsPath });

    const l0Dossier = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      conversationId: "u1",
      dataDir,
    });
    assert.equal(l0Dossier.evidence.autoMergeEligible, false);
    assert.equal(l0Dossier.evidence.trustContext?.category, "ui");
    assert.equal(l0Dossier.evidence.trustContext?.level, 0);
    assert.match(l0Dossier.markdown, /\| Agent Trust \| `ui` `L0\/L3` \(T `0\.00`, ceiling `L2`, 0\/12 merges, Auto Mode On, auto promo\) \|/);
    assert.match(l0Dossier.evidence.autoMerge?.reason ?? "", /earn L3 trust before delegating Merge/i);

    for (let i = 0; i < 12; i++) {
      recordOutcomeWithTrustSync({
        workspaceDir: repo,
        scope,
        category: "ui",
        outcome: "clean",
        headSha: headUi,
        predictedR: 0.05,
        dataDir,
      });
    }
    applyTrustSettingsAction({
      repoId: scope.repoId,
      action: { setCeiling: { category: "ui", ceiling: 3 } },
      dataDir,
    });

    const l3Dossier = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      conversationId: "u1",
      dataDir,
    });
    assert.equal(l3Dossier.evidence.trustContext?.level, 3);
    assert.equal(l3Dossier.evidence.autoMergeEligible, true);
    assert.equal(l3Dossier.evidence.autoMerge?.mode, "earned_trust_l3");
    assert.match(l3Dossier.markdown, /Yes \(Earned Trust L3 for ui, residual low\)/);
    assert.match(l3Dossier.markdown, /\| Agent Trust \| `ui` `L3\/L3`/);

    const l3Github = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      conversationId: "u1",
      dataDir,
      format: "github",
    });
    assert.match(l3Github.markdown, /Agent trust for `ui` is `L3\/L3`/);
    assert.match(l3Github.markdown, /Auto-merge is `Yes`/);
    assert.equal(validatePrBodyContract(l3Github.markdown).ok, true);

    for (let i = 0; i < 12; i++) {
      recordOutcomeWithTrustSync({
        workspaceDir: repo,
        scope,
        category: "governance",
        outcome: "clean",
        headSha: headUi,
        predictedR: 0.05,
        dataDir,
      });
    }
    fs.writeFileSync(path.join(repo, "hooks.json"), "{}\n", "utf8");
    execFileSync("git", ["add", "hooks.json"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "touch hooks"], { cwd: repo, stdio: "ignore" });
    const headGov = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    recordReceipt(
      { kind: "tool-command", conversationId: "u1", command: "node --test", error: "", workspaceDir: repo },
      { trustDir, headSha: headGov },
    );
    fs.writeFileSync(
      findingsPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha: headGov,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Verified gov change",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordVerifierReceipt({ trustDir, headSha: headGov, verdict: "PASS", findingsPath });

    const govDossier = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      conversationId: "u1",
      dataDir,
    });
    assert.equal(govDossier.evidence.autoMergeEligible, false);
    assert.equal(govDossier.evidence.trustContext?.category, "governance");
    assert.match(govDossier.markdown, /capped at `L2` forever/);
    assert.match(govDossier.evidence.autoMerge?.reason ?? "", /capped at L2 forever and never auto-merge/i);

    const legacyRepo = makeRepo();
    const legacyArt = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-legacy-art-"));
    const legacyData = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-legacy-data-"));
    const legacyTrustDir = path.join(legacyArt, "astack-trust");
    try {
      fs.mkdirSync(path.join(legacyRepo, ".agents"), { recursive: true });
      fs.writeFileSync(
        path.join(legacyRepo, ".agents", "risk-policy.json"),
        JSON.stringify({
          schemaVersion: 1,
          allowTier0AutoMerge: true,
          humanGates: { planApproval: "nontrivial", prReview: "never" },
        }, null, 2),
        "utf8",
      );
      execFileSync("git", ["add", ".agents/risk-policy.json"], { cwd: legacyRepo, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "enable legacy tier0"], { cwd: legacyRepo, stdio: "ignore" });
      const legacyBaseSha = execFileSync("git", ["rev-parse", "main"], { cwd: legacyRepo, encoding: "utf8" }).trim();
      const legacyScope = resolveWorkspaceScope(legacyRepo);
      assert.equal(legacyScope.kind, "enrolled_repo");
      applyTrustSettingsAction({ repoId: legacyScope.repoId, conversationId: "u2", action: { beastOn: true }, dataDir: legacyData });

      execFileSync("git", ["checkout", "-b", "feat/tests-legacy"], { cwd: legacyRepo, stdio: "ignore" });
      fs.writeFileSync(
        path.join(legacyRepo, "tests", "app.test.js"),
        "import assert from 'node:assert/strict';\nassert.equal(1, 1);\nassert.equal(2, 2);\nassert.equal(3, 3);\n",
        "utf8",
      );
      execFileSync("git", ["add", "tests/app.test.js"], { cwd: legacyRepo, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "add test assertion"], { cwd: legacyRepo, stdio: "ignore" });
      const legacyHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: legacyRepo, encoding: "utf8" }).trim();

      recordReceipt(
        { kind: "tool-command", conversationId: "u2", command: "node --test tests/app.test.js", error: "", workspaceDir: legacyRepo },
        { trustDir: legacyTrustDir, headSha: legacyHead },
      );
      const legacyFindings = path.join(legacyTrustDir, "findings.json");
      fs.mkdirSync(legacyTrustDir, { recursive: true });
      fs.writeFileSync(
        legacyFindings,
        JSON.stringify({
          schemaVersion: 1,
          headSha: legacyHead,
          baseSha: legacyBaseSha,
          round: 1,
          verdict: "PASS",
          summary: "Clean test addition",
          findings: [],
          dropped: [],
          reviewMdCompliance: { checked: true, violations: [] },
        }),
        "utf8",
      );
      recordVerifierReceipt({ trustDir: legacyTrustDir, headSha: legacyHead, verdict: "PASS", findingsPath: legacyFindings });

      const legacyDossier = compilePrDossier({
        cwd: legacyRepo,
        baseRef: "main",
        artifactDir: legacyArt,
        findingsPath: legacyFindings,
        conversationId: "u2",
        dataDir: legacyData,
      });
      assert.equal(legacyDossier.evidence.trustContext?.level, 0);
      assert.equal(legacyDossier.evidence.autoMergeEligible, true);
      assert.equal(legacyDossier.evidence.autoMerge?.mode, "tier0_opt_in");
      assert.doesNotMatch(legacyDossier.evidence.autoMerge?.label ?? "", /Earned Trust L0/i);
      assert.match(legacyDossier.evidence.autoMerge?.label ?? "", /Tier 0 opt-in satisfied for tests/i);
    } finally {
      fs.rmSync(legacyRepo, { recursive: true, force: true });
      fs.rmSync(legacyArt, { recursive: true, force: true });
      fs.rmSync(legacyData, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("validateCritiqueDocument and multi-axis compilePrDossier / buildDossierViewModel block auto-merge on oppose, prove-test FAILED, or security important", () => {
  const validCritique = {
    schemaVersion: 1,
    headSha: "a".repeat(40),
    baseSha: "b".repeat(40),
    position: "concerns",
    strongestObjection: "Adds a second path for parsing config flags",
    assumptionsIntroduced: ["Caller always passes absolute workspaceDir"],
    maintainabilityCost: "low",
    simplerAlternative: "Reuse loadRiskPolicy helper directly",
    wouldStrangerUnderstand: true,
    smells: [{ kind: "duplication", file: "src/app.js", line: 12, detail: "Duplicates flag normalization" }],
  };
  assert.deepEqual(validateCritiqueDocument(validCritique), []);
  const badCritiqueErrs = validateCritiqueDocument({ schemaVersion: 2, position: "meh", smells: "nope" });
  assert.ok(badCritiqueErrs.length >= 5);

  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-multiaxis-art-"));
  const trustDir = path.join(artifactDir, "astack-trust");
  try {
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(
      path.join(repo, ".agents", "risk-policy.json"),
      JSON.stringify({
        schemaVersion: 1,
        allowTier0AutoMerge: true,
        humanGates: { planApproval: "nontrivial", prReview: "tier0-auto" },
      }),
      "utf8",
    );
    execFileSync("git", ["add", ".agents/risk-policy.json"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "tier0 policy"], { cwd: repo, stdio: "ignore" });

    execFileSync("git", ["checkout", "-b", "feat/multi-axis"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "README.md"), "# Updated docs\n", "utf8");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "docs update"], { cwd: repo, stdio: "ignore" });

    const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const baseSha = execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim();
    fs.mkdirSync(trustDir, { recursive: true });

    const findingsPath = path.join(trustDir, "findings.json");
    fs.writeFileSync(
      findingsPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Clean docs edit",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordVerifierReceipt({ trustDir, headSha, verdict: "PASS", findingsPath });

    const critiquePath = path.join(trustDir, "critique.json");
    const securityPath = path.join(trustDir, "security-findings.json");
    const cleanCritique = { ...validCritique, headSha, baseSha, position: "no-objection", strongestObjection: "None", simplerAlternative: "None", smells: [] };
    const cleanSecurity = {
      schemaVersion: 1,
      headSha,
      baseSha,
      round: 1,
      verdict: "PASS",
      summary: "No boundary or secret regressions",
      findings: [],
      dropped: [],
      reviewMdCompliance: { checked: true, violations: [] },
    };
    fs.writeFileSync(critiquePath, JSON.stringify(cleanCritique), "utf8");
    fs.writeFileSync(securityPath, JSON.stringify(cleanSecurity), "utf8");
    recordProveTestReceipt({
      trustDir,
      result: { status: "PROVEN", headSha, baseSha, reason: "assertion failed on revert", implPaths: ["src/a.js"], testPaths: ["tests/a.test.js"] },
    });

    const green = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      critiquePath,
      securityFindingsPath: securityPath,
    });
    assert.equal(green.evidence.autoMergeEligible, true);
    assert.equal(green.evidence.proveTest.status, "PROVEN");
    assert.equal(green.evidence.critic.position, "no-objection");
    assert.equal(green.evidence.security.verdict, "PASS");
    assert.match(green.markdown, /## Prove-Test Mutation Check/);
    assert.match(green.markdown, /## Adversarial Design Critic Report/);
    assert.match(green.markdown, /## Independent Security Auditor Report/);

    const vm = buildDossierViewModel({
      evidence: green.evidence,
      findingsDoc: green.findingsDoc,
      critiqueDoc: green.critiqueDoc,
      securityFindingsDoc: green.securityFindingsDoc,
    });
    assert.equal(vm.verifier.verdict, "PASS");
    assert.equal(vm.proveTest.status, "PROVEN");
    assert.equal(vm.critic.position, "no-objection");
    assert.equal(vm.security.verdict, "PASS");
    assert.equal(vm.backPressure.queueFull, false);

    fs.writeFileSync(
      critiquePath,
      JSON.stringify({ ...cleanCritique, position: "oppose", strongestObjection: "Breaks facade contract" }),
      "utf8",
    );
    const opposed = compilePrDossier({ cwd: repo, baseRef: "main", artifactDir, findingsPath, critiquePath, securityFindingsPath: securityPath });
    assert.equal(opposed.evidence.autoMergeEligible, false);
    assert.match(opposed.evidence.autoMerge.reason, /design-critic opposed/);
    const opposedVm = buildDossierViewModel({
      evidence: opposed.evidence,
      findingsDoc: opposed.findingsDoc,
      critiqueDoc: opposed.critiqueDoc,
      securityFindingsDoc: opposed.securityFindingsDoc,
    });
    assert.equal(opposedVm.decision.mode, "defect_blocked");

    fs.writeFileSync(critiquePath, JSON.stringify(cleanCritique), "utf8");
    fs.writeFileSync(
      securityPath,
      JSON.stringify({
        ...cleanSecurity,
        verdict: "FAIL",
        findings: [
          {
            id: "SEC-1",
            severity: "important",
            category: "security",
            file: "README.md",
            line: 1,
            claim: "Unsafe token reference",
            evidence: "Line 1 exposes token",
            suggestedFix: "Remove token",
          },
        ],
      }),
      "utf8",
    );
    const secBlocked = compilePrDossier({ cwd: repo, baseRef: "main", artifactDir, findingsPath, critiquePath, securityFindingsPath: securityPath });
    assert.equal(secBlocked.evidence.autoMergeEligible, false);
    assert.match(secBlocked.evidence.autoMerge.reason, /security-auditor reported 1 important/);

    fs.writeFileSync(securityPath, JSON.stringify(cleanSecurity), "utf8");
    recordProveTestReceipt({
      trustDir,
      result: { status: "FAILED", headSha, baseSha, reason: "test passed after revert", implPaths: ["src/a.js"], testPaths: ["tests/a.test.js"] },
    });
    const cliOut = JSON.parse(
      execFileSync(
        process.execPath,
        [cliPath, "--cwd", repo, "--base", "main", "--artifact-dir", artifactDir, "--findings", findingsPath, "--critique", critiquePath, "--security-findings", securityPath, "--json"],
        { encoding: "utf8" },
      ),
    );
    assert.equal(cliOut.evidence.autoMergeEligible, false);
    assert.equal(cliOut.evidence.proveTest.status, "FAILED");
    assert.match(cliOut.evidence.autoMerge.reason, /prove-test FAILED/);

    fs.writeFileSync(path.join(repo, "README.md"), "# Updated docs v2\n", "utf8");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "new commit without re-running orthogonal axes"], { cwd: repo, stdio: "ignore" });
    const headSha2 = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    fs.writeFileSync(
      findingsPath,
      JSON.stringify({
        schemaVersion: 1,
        headSha: headSha2,
        baseSha,
        round: 1,
        verdict: "PASS",
        summary: "Fresh verifier on headSha2",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    recordReceipt(
      { kind: "tool-command", workspaceDir: repo, command: "node --test", error: null },
      { trustDir, headSha: headSha2, now: new Date(Date.now() + 2000).toISOString() },
    );

    const staleFailedAxes = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      critiquePath,
      securityFindingsPath: securityPath,
    });
    assert.equal(staleFailedAxes.evidence.autoMergeEligible, false);
    assert.equal(staleFailedAxes.evidence.proveTest.stale, true);
    assert.equal(staleFailedAxes.evidence.critic.stale, true);
    assert.equal(staleFailedAxes.evidence.security.stale, true);
    const staleFailedVm = buildDossierViewModel({
      evidence: staleFailedAxes.evidence,
      findingsDoc: staleFailedAxes.findingsDoc,
      critiqueDoc: staleFailedAxes.critiqueDoc,
      securityFindingsDoc: staleFailedAxes.securityFindingsDoc,
    });
    assert.equal(staleFailedVm.decision.mode, "defect_blocked");
    assert.equal(staleFailedVm.critic.tone, "warn");
    assert.equal(staleFailedVm.security.tone, "warn");

    recordProveTestReceipt({
      trustDir,
      result: { status: "PROVEN", headSha: headSha2, baseSha, reason: "fresh proven", implPaths: ["src/a.js"], testPaths: ["tests/a.test.js"] },
      now: new Date(Date.now() + 4000).toISOString(),
    });
    const staleCleanAxes = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      critiquePath,
      securityFindingsPath: securityPath,
    });
    assert.equal(staleCleanAxes.evidence.autoMergeEligible, false);
    assert.match(staleCleanAxes.evidence.autoMerge.reason, /behind current HEAD/);
    const staleCleanVm = buildDossierViewModel({
      evidence: staleCleanAxes.evidence,
      findingsDoc: staleCleanAxes.findingsDoc,
      critiqueDoc: staleCleanAxes.critiqueDoc,
      securityFindingsDoc: staleCleanAxes.securityFindingsDoc,
    });
    assert.equal(staleCleanVm.decision.mode, "stale_evidence");

    recordReceipt(
      { kind: "tool-write", workspaceDir: repo, filePath: "README.md", chunks: ["v3"] },
      { trustDir, headSha: headSha2, now: new Date(Date.now() + 8000).toISOString() },
    );
    const invalidatedProve = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
      findingsPath,
      critiquePath,
      securityFindingsPath: securityPath,
    });
    assert.equal(invalidatedProve.evidence.proveTest.attached, true);
    assert.equal(invalidatedProve.evidence.proveTest.stale, true);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
  }
});

test("multi-axis dossier ingests findings, critique, and security reports with enriched smell URIs and reviewSummary", () => {
  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-multi-axis-art-"));
  const trustDir = path.join(artifactDir, "astack-trust");
  try {
    execFileSync("git", ["checkout", "-b", "feat/multi-axis"], { cwd: repo, stdio: "ignore" });
    fs.writeFileSync(path.join(repo, "README.md"), "# Updated\nLine 2\n", "utf8");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "readme change"], { cwd: repo, stdio: "ignore" });
    const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const baseSha = execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8" }).trim();

    assert.deepEqual(validateCritiqueDocument(null), ["Document must be a JSON object"]);
    assert.ok(validateCritiqueDocument({ schemaVersion: 1, position: "invalid" }).length > 0);

    const critiqueDoc = {
      schemaVersion: 1,
      headSha,
      baseSha,
      position: "oppose",
      strongestObjection: "Duplicated enrichment drifts across surfaces.",
      assumptionsIntroduced: ["Both surfaces stay manually synced."],
      maintainabilityCost: "high",
      simplerAlternative: "Share one helper through scripts/trust/index.mjs.",
      wouldStrangerUnderstand: false,
      smells: [
        {
          kind: "duplicated-view-enrichment",
          file: "README.md",
          line: 2,
          detail: "Two copies of cluster enrichment.",
        },
      ],
    };
    assert.deepEqual(validateCritiqueDocument(critiqueDoc), []);

    fs.mkdirSync(trustDir, { recursive: true });
    fs.writeFileSync(
      path.join(trustDir, "findings.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha,
        baseSha,
        round: 1,
        verdict: "FAIL",
        summary: "One verifier finding.",
        findings: [
          {
            id: "F-1",
            severity: "important",
            category: "correctness",
            file: "README.md",
            line: 1,
            claim: "Title mismatch.",
            evidence: "Line 1 differs.",
            suggestedFix: "Align heading.",
          },
        ],
        dropped: [{ claim: "False positive", reason: "Not reachable." }],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    fs.writeFileSync(path.join(trustDir, "critique.json"), JSON.stringify(critiqueDoc), "utf8");
    fs.writeFileSync(
      path.join(trustDir, "security-findings.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha: "deadbeef",
        baseSha,
        round: 1,
        verdict: "FAIL",
        summary: "Shell quoting issue.",
        findings: [
          {
            id: "SEC-1",
            severity: "important",
            category: "security",
            file: "README.md",
            line: 2,
            claim: "Unescaped argument.",
            evidence: "Passed to shell.",
            suggestedFix: "Use execFileSync.",
          },
        ],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );
    fs.writeFileSync(path.join(artifactDir, "pr-review.md"), "# Existing dossier\n", "utf8");

    const compiled = compilePrDossier({
      cwd: repo,
      baseRef: "main",
      artifactDir,
    });
    assert.equal(compiled.evidence.critic.attached, true);
    assert.equal(compiled.evidence.critic.stale, false);
    assert.equal(compiled.evidence.security.attached, true);
    assert.equal(compiled.evidence.security.stale, true);
    assert.equal(compiled.evidence.autoMergeEligible, false);
    assert.match(compiled.markdown, /## Adversarial Design Critic Report/);
    assert.match(compiled.markdown, /## Independent Security Auditor Report/);

    const enriched = buildEnrichedDossierViewModel({
      workspaceDir: repo,
      result: compiled,
      artifactDir,
    });
    const vm = enriched.viewModel;
    assert.equal(vm.decision.mode, "defect_blocked");
    assert.equal(vm.critic.attached, true);
    assert.match(vm.critic.smells[0].uri, /^file:\/\/\/.*README\.md#L2$/);
    assert.equal(vm.security.attached, true);
    assert.equal(vm.security.stale, true);
    assert.equal(vm.reviewSummary.attachedAxesCount, 3);
    assert.equal(vm.reviewSummary.blockingCount, 3);
    assert.equal(vm.reviewSummary.totalCount, 3);
    assert.equal(vm.reviewSummary.hasStaleAxis, true);
    assert.equal(vm.reviewSummary.axes.critic.status, "oppose");
    assert.equal(vm.reviewSummary.axes.security.stale, true);

    assert.throws(
      () => compilePrDossier({ cwd: repo, baseRef: "main", artifactDir, critiquePath: "missing-critique.json" }),
      /Critique file not found/,
    );

    const cliArt = fs.mkdtempSync(path.join(os.tmpdir(), "astack-cli-record-"));
    try {
      const cliRes = spawnSync(
        process.execPath,
        [cliPath, "--cwd", repo, "--artifact-dir", cliArt, "--record-report", "critique", "--input", "-", "--json"],
        { input: JSON.stringify(critiqueDoc), encoding: "utf8" },
      );
      assert.equal(cliRes.status, 0, cliRes.stderr);
      const parsed = JSON.parse(cliRes.stdout);
      assert.equal(parsed.ok, true);
      assert.equal(parsed.kind, "critique");
      assert.equal(fs.existsSync(path.join(cliArt, "astack-trust", "critique.json")), true);
    } finally {
      fs.rmSync(cliArt, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
  }
});

test("pr-dossier --format html escapes XSS payloads safely and --export-proof strips local paths with valid SHA-256 digest", () => {
  const repo = makeRepo();
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-dossier-xss-"));
  try {
    const xssBranch = "feat/</script><img src=x onerror=alert(1)>";
    try {
      execFileSync("git", ["checkout", "-b", xssBranch], { cwd: repo, stdio: "ignore" });
    } catch {
      execFileSync("git", ["checkout", "-b", "feat/xss-test"], { cwd: repo, stdio: "ignore" });
    }
    fs.writeFileSync(path.join(repo, "README.md"), "# XSS </script><img src=x onerror=alert(1)> demo\n", "utf8");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "chore: </script><img src=x onerror=alert(1)>"], { cwd: repo, stdio: "ignore" });

    const htmlOut = path.join(artifactDir, "dossier.html");
    const proofOut = path.join(artifactDir, "snapshot.astack-proof");
    const res = spawnSync(
      process.execPath,
      [
        cliPath,
        "--cwd",
        repo,
        "--base",
        "main",
        "--artifact-dir",
        artifactDir,
        "--format",
        "html",
        "--out",
        htmlOut,
        "--export-proof",
        proofOut,
      ],
      { encoding: "utf8" },
    );
    assert.equal(res.status, 0, res.stderr);
    const html = fs.readFileSync(htmlOut, "utf8");
    assert.match(html, /<meta name="astack-view" content="pr-dossier">/);
    assert.match(html, /<noscript><pre>[\s\S]*Visual PR Review Dossier/);
    assert.doesNotMatch(html, /<img\s+src=x/i, "raw XSS <img> tag must never appear unescaped in HTML");
    assert.doesNotMatch(html, /<\/script><img/i, "script tag must not be broken out of by payload");
    assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i);

    const rawProof = fs.readFileSync(proofOut, "utf8");
    assert.doesNotMatch(rawProof, /file:\/\/\//i, ".astack-proof must strip all file:// URIs");
    assert.doesNotMatch(rawProof, /"[A-Za-z]:[/\\]/, ".astack-proof must strip Windows drive paths");
    assert.doesNotMatch(rawProof, /"\/(?:Users|home|tmp|var|private)\//, ".astack-proof must strip POSIX machine paths");
    const parsedProof = JSON.parse(rawProof);
    assert.equal(parsedProof.kind, "astack-proof");
    assert.equal(parsedProof.integrity.algorithm, "sha256");
    assert.match(parsedProof.integrity.digest, /^[0-9a-f]{64}$/);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
  }
});

test("sanitizePortableData strips embedded Windows paths and clears prReviewUri and canOpenPrReview", () => {
  const sanitized = sanitizePortableData(
    {
      passedChecks: [
        {
          summary: 'node skills/pre-pr/scripts/pr-dossier.mjs --artifact-dir "C:\\Users\\alice\\.gemini\\antigravity\\brain\\run1"',
        },
        {
          summary: "Check C:/Users/alice/repo/src/a.js and D:/secrets/key.pem against https://example.com/docs/path",
        },
      ],
      viewModel: {
        actions: {
          canOpenPrReview: true,
          prReviewUri: "file:///C:/Users/alice/.gemini/antigravity/brain/run1/pr-review.md#L1",
        },
      },
    },
    "C:\\Users\\alice\\repo",
  );
  assert.doesNotMatch(sanitized.passedChecks[0].summary, /C:\\Users\\alice/i);
  assert.doesNotMatch(sanitized.passedChecks[1].summary, /C:\/Users\/alice/i);
  assert.doesNotMatch(sanitized.passedChecks[1].summary, /D:\/secrets/i);
  assert.match(sanitized.passedChecks[1].summary, /src\/a\.js/);
  assert.match(sanitized.passedChecks[1].summary, /https:\/\/example\.com\/docs\/path/);
  assert.equal(sanitized.viewModel.actions.prReviewUri, undefined);
  assert.equal(sanitized.viewModel.actions.canOpenPrReview, false);

  const posixSanitized = sanitizePortableData(
    {
      passedChecks: [
        {
          summary: "Check /Users/alice/repo/src/a.js and /var/secrets/key.pem against https://example.com/docs/path",
        },
      ],
    },
    "/Users/alice/repo",
  );
  assert.doesNotMatch(posixSanitized.passedChecks[0].summary, /\/Users\/alice/i);
  assert.doesNotMatch(posixSanitized.passedChecks[0].summary, /\/var\/secrets/i);
  assert.match(posixSanitized.passedChecks[0].summary, /src\/a\.js/);
  assert.match(posixSanitized.passedChecks[0].summary, /https:\/\/example\.com\/docs\/path/);
});

test("renderGitHubPrProof auto-redacts Windows/POSIX home paths and validatePrBodyContract rejects bare home paths", () => {
  const rendered = renderGitHubPrProof({
    evidence: {
      headSha: "a".repeat(40),
      baseSha: "b".repeat(40),
      baseRef: "main",
      freshness: "fresh",
      riskTier: 1,
      riskLabel: "low",
      recentChecks: [
        {
          ts: "2026-12-10T10:00:00Z",
          category: "test",
          status: "PASS",
          ok: true,
          headSha: "a".repeat(40),
          summary: "node --artifact C:\\Users\\alice\\.gemini\\brain\\r1 && check C:/Users/alice/repo /Users/bob/proj /home/carol/dev",
        },
        {
          ts: "2026-12-10T10:01:00Z",
          category: "test",
          status: "PASS",
          ok: true,
          headSha: "a".repeat(40),
          summary: "truncated C:\\Users\\ali...",
        },
      ],
      clusters: [],
    },
    proofManifest: {
      schemaVersion: 1,
      headSha: "a".repeat(40),
      checks: [
        {
          id: "chk-1",
          name: "Local check [/Users/alice/ws]",
          surface: "cli",
          status: "PASS",
          commandOrAction: "node C:/Users/alice/repo/run.mjs --cfg=/home/alice/cfg.json log:/Users/bob/app.log",
          observed: "OK in C:\\Users\\alice\\repo [/home/carol/out]",
        },
      ],
    },
    findingsDoc: {
      verdict: "PASS",
      summary: "Checked path:/Users/alice/repo",
      findings: [],
    },
  });

  assert.doesNotMatch(rendered, /C:[\\/]Users[\\/]alice/i);
  assert.doesNotMatch(rendered, /C:\\Users\\ali/i);
  assert.doesNotMatch(rendered, /\/Users\/bob/i);
  assert.doesNotMatch(rendered, /\/home\/(?:alice|carol)/i);
  assert.match(rendered, /<home-path>/);
  assert.equal(validatePrBodyContract(rendered).ok, true);

  for (const leaky of [
    rendered.replace("<home-path>", "C:\\Users\\alice\\secret"),
    rendered.replace("<home-path>", "C:/Users/alice/secret"),
    rendered.replace("<home-path>", "/Users/bob/secret"),
    rendered.replace("<home-path>", "/home/carol/secret"),
    rendered.replace("<home-path>", "path:/Users/alice/secret"),
    rendered.replace("<home-path>", "[/home/carol/secret]"),
  ]) {
    const check = validatePrBodyContract(leaky);
    assert.equal(check.ok, false, "Expected validatePrBodyContract to reject unredacted bare home path");
    assert.ok(check.violations.some((v) => /unredacted home filesystem path/i.test(v)));
  }
});


test("plain-language report fields never decide if a report is valid, and reach the dossier view model", () => {
  const headSha = "a".repeat(40);
  const finding = {
    id: "V1",
    severity: "important",
    category: "correctness",
    file: "src/a.mjs",
    line: 3,
    claim: "parse() drops =value flags",
    evidence: "Observed on --dir=x",
    suggestedFix: "Split on =",
    symbol: "parse",
    plain: { problem: "Some commands run in the wrong folder.", fix: "Read the folder option wherever it appears." },
  };
  const findingsDoc = {
    schemaVersion: 1,
    headSha,
    baseSha: headSha,
    round: 3,
    verdict: "FAIL",
    summary: "FAIL",
    plainSummary: "Long summaries must never cost us a FAIL verdict. ".repeat(40),
    findings: [finding],
    dropped: [],
    reviewMdCompliance: { checked: true, violations: [] },
  };
  const critiqueDoc = {
    schemaVersion: 1,
    headSha,
    baseSha: headSha,
    position: "oppose",
    strongestObjection: "Two parsers",
    plainSummary: "Two parts read the same command in different ways.",
    assumptionsIntroduced: [],
    maintainabilityCost: "high",
    simplerAlternative: "Share one parser",
    wouldStrangerUnderstand: false,
    smells: [{ kind: "dup", file: "src/a.mjs", line: 9, detail: "Second parser", symbol: "parse", plain: finding.plain }],
  };
  assert.deepEqual(validateFindingsDocument(findingsDoc, { requireHeadSha: true }), []);
  assert.deepEqual(validateCritiqueDocument(critiqueDoc), []);

  // Bad wording must not cost us the verdict: these reports stay valid and the bad fields count as missing.
  const badFindings = { ...findingsDoc, plainSummary: " ", findings: [{ ...finding, symbol: 7, plain: { problem: "Wrong folder.", fix: "" } }] };
  const badCritique = { ...critiqueDoc, plainSummary: ["x"], smells: [{ ...critiqueDoc.smells[0], symbol: " ", plain: "text" }] };
  assert.deepEqual(validateFindingsDocument(badFindings, { requireHeadSha: true }), []);
  assert.deepEqual(validateCritiqueDocument(badCritique), []);

  const evidence = {
    headSha,
    freshness: "fresh",
    riskTier: 2,
    reviewRound: 3,
    maxReviewRounds: 3,
    roundState: "escalated",
    riskAssessment: { missingMitigations: ["prove_test_proven"] },
    critic: { attached: true, position: "oppose", stale: false },
    clusters: [],
  };
  const vm = buildDossierViewModel({ evidence, findingsDoc, critiqueDoc });
  assert.deepEqual(vm.reviewSummary.items.map((item) => [item.axis, item.symbol, item.plain.problem]), [
    ["verifier", "parse", finding.plain.problem],
    ["critic", "parse", finding.plain.problem],
  ]);
  const badVm = buildDossierViewModel({ evidence, findingsDoc: badFindings, critiqueDoc: badCritique });
  assert.equal(badVm.verifier.verdict, "FAIL");
  assert.deepEqual(badVm.reviewSummary.items.map((item) => [item.symbol, item.plain]), [
    [null, { problem: "Wrong folder.", fix: null }],
    [null, null],
  ]);
  assert.equal(badVm.reviewSummary.axes.verifier.plainSummary, null);
  assert.equal(badVm.reviewSummary.axes.critic.plainSummary, null);
  assert.equal(vm.reviewSummary.axes.verifier.plainSummary, findingsDoc.plainSummary);
  assert.equal(vm.reviewSummary.axes.critic.plainSummary, critiqueDoc.plainSummary);
  assert.deepEqual(vm.missingMitigations, ["prove_test_proven"]);
  assert.match(vm.decision.next, /Review round limit reached \(3\/3\)\. Stop and ask a human/);
  assert.match(
    buildDossierViewModel({ evidence: { ...evidence, reviewRound: 1, roundState: "fixing" }, findingsDoc, critiqueDoc }).decision.next,
    /Fix the verified important findings/,
  );
  assert.match(
    buildDossierViewModel({ evidence: { ...evidence, reviewRound: 1 }, findingsDoc, critiqueDoc }).decision.next,
    /The review was escalated\. Stop and ask a human/,
  );

  for (const [name, list] of [["findings", "findings"], ["critique", "smells"]]) {
    const schema = JSON.parse(fs.readFileSync(new URL(`./${name}-schema.json`, import.meta.url), "utf8"));
    assert.ok(schema.properties.plainSummary, `${name}-schema.json must allow plainSummary`);
    assert.deepEqual(schema.properties[list].items.properties.plain.required, ["problem", "fix"]);
    assert.equal(schema.required.includes("plainSummary"), false, "Older reports must stay valid");
  }
});

test("sanitizePortableData drops report locations whatever their folder, and keeps fingerprints", () => {
  for (const localPath of ["/data/secret team/round-one.json", "C:\\my reviews\\round-one.json", "/work/round-one.json"]) {
    const out = sanitizePortableData(
      { evidence: { verifier: { verdict: "PASS", findingsPath: localPath }, critic: { position: "oppose", critiquePath: localPath }, reportFiles: { verifier: { localPath, sha256: "a".repeat(64) } } } },
      "/repo",
    );
    assert.deepEqual(out, { evidence: { verifier: { verdict: "PASS" }, critic: { position: "oppose" }, reportFiles: { verifier: { sha256: "a".repeat(64) } } } });
  }
});
