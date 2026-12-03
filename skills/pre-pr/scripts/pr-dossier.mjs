#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  compilePrDossier,
  loadRiskPolicy,
  readHeadShaFast,
  recordVerifierReceipt,
  resolveBaseRef,
  resolveTrustDir,
  validateFindingsDocument,
  validatePrBodyContract,
} from "../../../scripts/trust/index.mjs";

const USAGE = `Usage: node skills/pre-pr/scripts/pr-dossier.mjs [options]

Options:
  --base <ref>             Base git ref (defaults to origin/main, main, or HEAD~1)
  --head <ref>             Head git ref (defaults to HEAD)
  --cwd <dir>              Repository working directory (defaults to cwd)
  --data-dir <dir>         Optional trust plugin data directory override
  --artifact-dir <dir>     Conversation artifact directory for receipts & evidence.json
  --findings <path>        Optional path to pr-verifier findings.json
  --critique <path>        Optional path to design-critic critique.json
  --security-findings <p>  Optional path to security-auditor security-findings.json
  --unattended             Treat run as unattended factory execution
  --pending-human-reviews <n>  Pending human-gated PR count for back-pressure check
  --record-verifier        Append a verifier receipt from --findings before compiling evidence.json
  --screenshots <paths>    Comma-separated screenshot paths to embed in carousel (antigravity mode)
  --format <mode>          Output format: antigravity (default) or github
  --proof-manifest <path>  Optional path to proof-manifest.json
  --statechart <path>      Optional path to Mermaid stateDiagram-v2 (.mmd)
  --feature-map <dir>      Optional path to verify-<app>/features directory
  --repo-url <url>         Optional GitHub repository URL override
  --merge-body <path>      Optional existing PR body Markdown file for idempotent updates
  --check-pr-body <path>   Validate a PR body file (or '-' for stdin) and exit 0/1
  --out <path>             Output Markdown path for compiled dossier or PR body
  --json                   Emit machine-readable JSON output
  -h, --help               Show this help text and exit 0`;

function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string" },
      head: { type: "string", default: "HEAD" },
      cwd: { type: "string" },
      "data-dir": { type: "string" },
      "artifact-dir": { type: "string" },
      findings: { type: "string" },
      critique: { type: "string" },
      "security-findings": { type: "string" },
      unattended: { type: "boolean" },
      "pending-human-reviews": { type: "string" },
      "record-verifier": { type: "boolean", default: false },
      screenshots: { type: "string" },
      format: { type: "string", default: "antigravity" },
      "proof-manifest": { type: "string" },
      statechart: { type: "string" },
      "feature-map": { type: "string" },
      "repo-url": { type: "string" },
      "merge-body": { type: "string" },
      "check-pr-body": { type: "string" },
      out: { type: "string" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }

  if (values["check-pr-body"] !== undefined) {
    const target = values["check-pr-body"];
    const baseDir = values.cwd ?? process.cwd();
    const rawBody =
      target === "-"
        ? fs.readFileSync(0, "utf8")
        : fs.readFileSync(path.resolve(baseDir, target), "utf8");
    const baseRef = resolveBaseRef(baseDir, values.base);
    const { policy } = loadRiskPolicy(baseDir, { baseRef });
    const check = validatePrBodyContract(rawBody, policy?.prDescriptionContract);
    if (values.json) {
      process.stdout.write(`${JSON.stringify(check, null, 2)}\n`);
    } else if (check.ok) {
      process.stdout.write("PR body contract valid.\n");
    } else {
      for (const v of check.violations) {
        process.stderr.write(`PR body violation: ${v}\n`);
      }
    }
    process.exit(check.ok ? 0 : 1);
  }

  const screenshots = values.screenshots
    ? values.screenshots.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const cwd = values.cwd ?? process.cwd();
  if (values["record-verifier"] && values.findings) {
    const absFindings = path.resolve(cwd, values.findings);
    const findingsDoc = JSON.parse(fs.readFileSync(absFindings, "utf8"));
    const errs = validateFindingsDocument(findingsDoc);
    if (errs.length > 0) {
      throw new Error(`Invalid findings.json (${absFindings}): ${errs.join("; ")}`);
    }
    const trustDir = resolveTrustDir({ workspaceDir: cwd, artifactDir: values["artifact-dir"] ?? null });
    if (trustDir) {
      recordVerifierReceipt({
        trustDir,
        conversationId: "pr-verifier",
        headSha: findingsDoc.headSha?.trim() || readHeadShaFast(cwd),
        verdict: findingsDoc.verdict,
        findingsPath: absFindings,
      });
    }
  }

  const rawPendingReviews = values["pending-human-reviews"];
  const pendingHumanReviews =
    typeof rawPendingReviews === "string" && rawPendingReviews.trim() !== ""
      ? Number(rawPendingReviews)
      : null;
  if (
    pendingHumanReviews !== null &&
    (!Number.isInteger(pendingHumanReviews) || pendingHumanReviews < 0)
  ) {
    throw new Error(`Invalid --pending-human-reviews "${rawPendingReviews}": expected non-negative integer`);
  }

  const result = compilePrDossier({
    cwd,
    baseRef: values.base,
    headRef: values.head,
    artifactDir: values["artifact-dir"] ?? null,
    findingsPath: values.findings ?? null,
    critiquePath: values.critique ?? null,
    securityFindingsPath: values["security-findings"] ?? null,
    unattended: typeof values.unattended === "boolean" ? values.unattended : undefined,
    pendingHumanReviews,
    screenshots,
    outPath: values.out ?? null,
    format: values.format,
    proofManifestPath: values["proof-manifest"] ?? null,
    statechartPath: values.statechart ?? null,
    featureMapDir: values["feature-map"] ?? null,
    repoUrl: values["repo-url"] ?? null,
    mergeBodyPath: values["merge-body"] ?? null,
    dataDir: values["data-dir"] ?? null,
  });

  if (values.json) {
    process.stdout.write(
      `${JSON.stringify(
        {
          evidencePath: result.evidencePath,
          outPath: result.outPath,
          evidence: result.evidence,
        },
        null,
        2,
      )}\n`,
    );
    return;
  }

  process.stdout.write(result.markdown);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
