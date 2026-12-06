#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  buildDossierPayload,
  compilePrDossier,
  createProofBundle,
  loadRiskPolicy,
  readHeadShaFast,
  recordVerifierReceipt,
  resolveBaseRef,
  resolveTrustDir,
  resolveWorkspaceScope,
  validateCritiqueDocument,
  validateFindingsDocument,
  validatePrBodyContract,
} from "../../../scripts/trust/index.mjs";
import { renderStaticHtml } from "../../../scripts/mcp/render-static.mjs";

const REPORT_TARGETS = Object.freeze({
  findings: { fileName: "findings.json", validate: validateFindingsDocument },
  critique: { fileName: "critique.json", validate: validateCritiqueDocument },
  security: { fileName: "security-findings.json", validate: validateFindingsDocument },
});

const USAGE = `Usage: node skills/pre-pr/scripts/pr-dossier.mjs [options]

Options:
  --base <ref>                  Base git ref (defaults to origin/main, main, or HEAD~1)
  --head <ref>                  Head git ref (defaults to HEAD)
  --cwd <dir>                   Repository working directory (defaults to cwd)
  --data-dir <dir>              Optional trust plugin data directory override
  --conversation <id>           Optional conversation ID for per-chat Auto Mode lookup
  --artifact-dir <dir>          Conversation artifact directory for receipts & evidence.json
  --findings <path>             Optional path to pr-verifier findings.json
  --critique <path>             Optional path to design-critic critique.json
  --security-findings <path>    Optional path to security-auditor security-findings.json
  --unattended                  Treat run as unattended factory execution
  --pending-human-reviews <n>   Pending human-gated PR count for back-pressure check
  --record-report <kind>        Validate and save findings|critique|security JSON into astack-trust/
  --input <path|->              Input JSON file (or '-' for stdin) used with --record-report
  --record-verifier             Append a verifier receipt from --findings before compiling evidence.json
  --screenshots <paths>         Comma-separated screenshot paths to embed in carousel (antigravity mode)
  --format <mode>               Output format: antigravity (default), github, or html
  --export-proof <path>         Export portable .astack-proof JSON with relative paths and SHA-256 digest
  --proof-manifest <path>       Optional path to proof-manifest.json
  --statechart <path>           Optional path to Mermaid stateDiagram-v2 (.mmd)
  --feature-map <dir>           Optional path to verify-<app>/features directory
  --repo-url <url>              Optional GitHub repository URL override
  --merge-body <path>           Optional existing PR body Markdown file for idempotent updates
  --check-pr-body <path>        Validate a PR body file (or '-' for stdin) and exit 0/1
  --out <path>                  Output path for compiled dossier, HTML artifact, or PR body
  --json                        Emit machine-readable JSON output
  -h, --help                    Show this help text and exit 0`;

function main() {
  const { values } = parseArgs({
    options: {
      base: { type: "string" },
      head: { type: "string", default: "HEAD" },
      cwd: { type: "string" },
      "data-dir": { type: "string" },
      conversation: { type: "string" },
      "artifact-dir": { type: "string" },
      findings: { type: "string" },
      critique: { type: "string" },
      "security-findings": { type: "string" },
      unattended: { type: "boolean" },
      "pending-human-reviews": { type: "string" },
      "record-report": { type: "string" },
      input: { type: "string" },
      "record-verifier": { type: "boolean", default: false },
      screenshots: { type: "string" },
      format: { type: "string", default: "antigravity" },
      "export-proof": { type: "string" },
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
  if (values["record-report"] !== undefined) {
    const kind = String(values["record-report"]).trim();
    const spec = REPORT_TARGETS[kind];
    if (!spec) {
      throw new Error(`Invalid --record-report kind "${kind}": expected findings, critique, or security`);
    }
    const workspaceDir = path.resolve(cwd);
    const scope = resolveWorkspaceScope(workspaceDir, { checkEnrollment: false });
    if (scope.kind === "non_repo") {
      throw new Error("--record-report requires an active git repository");
    }
    const src = values.input ?? "-";
    const rawJson =
      src === "-"
        ? fs.readFileSync(0, "utf8")
        : fs.readFileSync(path.resolve(workspaceDir, src), "utf8");
    const doc = JSON.parse(rawJson);
    const errs = spec.validate(doc);
    if (errs.length > 0) {
      throw new Error(`Invalid ${spec.fileName}: ${errs.join("; ")}`);
    }
    const trustDir = resolveTrustDir({ workspaceDir, artifactDir: values["artifact-dir"] ?? null });
    if (!trustDir) {
      throw new Error("Could not resolve active trust directory");
    }
    fs.mkdirSync(trustDir, { recursive: true });
    const targetPath = path.join(trustDir, spec.fileName);
    const tmpPath = path.join(
      trustDir,
      `${spec.fileName}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
    );
    fs.writeFileSync(tmpPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
    fs.renameSync(tmpPath, targetPath);
    if (kind === "findings") {
      recordVerifierReceipt({
        trustDir,
        conversationId: "pr-verifier",
        headSha: doc.headSha?.trim() || readHeadShaFast(workspaceDir),
        verdict: doc.verdict,
        findingsPath: targetPath,
      });
    }
    const status = kind === "critique" ? doc.position : doc.verdict;
    if (values.json) {
      process.stdout.write(`${JSON.stringify({ ok: true, kind, status, targetPath }, null, 2)}\n`);
    } else {
      process.stdout.write(`Recorded ${spec.fileName} (${status}) at ${targetPath}\n`);
    }
    return;
  }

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

  const conversationId = String(values.conversation ?? process.env.ANTIGRAVITY_CONVERSATION_ID ?? "").trim() || null;

  if (values.format === "html" || values["export-proof"] !== undefined) {
    const isHtml = values.format === "html";
    const dossierOut = !isHtml && !values["export-proof"] ? values.out ?? null : null;
    const { markdown, evidencePath, outPath, payload } = buildDossierPayload({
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
      outPath: dossierOut,
      format: isHtml ? "antigravity" : values.format,
      proofManifestPath: values["proof-manifest"] ?? null,
      statechartPath: values.statechart ?? null,
      featureMapDir: values["feature-map"] ?? null,
      repoUrl: values["repo-url"] ?? null,
      mergeBodyPath: values["merge-body"] ?? null,
      dataDir: values["data-dir"] ?? null,
      conversationId,
    });

    let proofInfo = null;
    if (values["export-proof"] !== undefined) {
      const targetProofPath = path.resolve(cwd, values["export-proof"]);
      const bundle = createProofBundle(payload, { workspaceDir: cwd });
      fs.mkdirSync(path.dirname(targetProofPath), { recursive: true });
      fs.writeFileSync(targetProofPath, `${JSON.stringify(bundle, null, 2)}\n`, "utf8");
      proofInfo = {
        proofPath: targetProofPath,
        digest: bundle.integrity.digest,
        headSha: bundle.headSha,
      };
    }

    if (isHtml) {
      const html = renderStaticHtml({
        viewId: "pr-dossier",
        payload,
        markdownFallback: markdown,
        title: "AStack PR Dossier",
      });
      if (values.out) {
        const htmlOut = path.resolve(cwd, values.out);
        fs.mkdirSync(path.dirname(htmlOut), { recursive: true });
        fs.writeFileSync(htmlOut, html, "utf8");
        if (values.json) {
          process.stdout.write(`${JSON.stringify({ evidencePath, outPath: htmlOut, ...proofInfo }, null, 2)}\n`);
        } else {
          process.stdout.write(`Wrote static PR dossier HTML to ${htmlOut}\n`);
        }
      } else {
        process.stdout.write(html);
      }
      return;
    }

    if (values.json) {
      process.stdout.write(`${JSON.stringify({ evidencePath, outPath, ...proofInfo }, null, 2)}\n`);
    } else if (proofInfo) {
      process.stdout.write(`Exported portable .astack-proof (${proofInfo.digest.slice(0, 12)}) to ${proofInfo.proofPath}\n`);
    }
    return;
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
    conversationId,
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

function isDirectCliRun(metaUrl) {
  if (!process.argv[1]) {
    return false;
  }
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(metaUrl));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(metaUrl);
  }
}

if (isDirectCliRun(import.meta.url)) {
  main();
}
