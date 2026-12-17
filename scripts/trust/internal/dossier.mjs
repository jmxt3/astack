import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  computeFreshness,
  evaluateRoundState,
  findLatestFreshProveTestReceipt,
  readEvidenceSnapshot,
  readHeadShaFast,
  readMergedReceipts,
  recordVerifierReceipt,
  resolveTrustDir,
  writeEvidenceSnapshotAtomic,
} from "./ledger.mjs";
import {
  computeAssertionDelta,
  evaluateDecisionTable,
  isTestFilePath,
  loadBoundaries,
  loadRiskPolicy,
  matchesAnyGlob,
  parsePorcelainPaths,
  readBaseReviewContext,
  resolveBaseRef,
  resolveEnrolledWorkspaceScope,
  resolvePendingHumanReviews,
  resolveUnattended,
} from "./policy.mjs";
import { assessChange } from "./risk.mjs";
import { resolveResidual } from "./mitigation.mjs";
import { evaluateIntentScope, readIntentCard } from "./intent.mjs";
import { LEVEL_THRESHOLDS, evaluateRepoTrust } from "./trust-level.mjs";
import {
  renderGitHubPrProof,
  resolvePrStatechart,
  validateProofManifest,
} from "./pr-proof.mjs";

const VALID_VERDICTS = new Set(["PASS", "PASS_WITH_NOTES", "FAIL", "ESCALATE_HUMAN"]);
const VALID_CRITIC_POSITIONS = new Set(["no-objection", "concerns", "oppose"]);
const VALID_MAINTAINABILITY_COSTS = new Set(["low", "medium", "high"]);
const VALID_SEVERITIES = new Set(["important", "nit", "pre_existing"]);
const VALID_CATEGORIES = new Set([
  "correctness",
  "security",
  "boundary",
  "test_weakening",
  "review_md",
  "regression",
  "architecture",
]);

function tryGitText(cwd, args) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return "";
  }
}

function computePatchId(diffText, cwd) {
  if (!diffText || !diffText.trim()) return null;
  const res = spawnSync("git", ["patch-id", "--stable"], {
    cwd,
    input: diffText,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (res.status !== 0 || !res.stdout) return null;
  const sha = res.stdout.trim().split(/\s+/)[0];
  return /^[0-9a-f]{40}$/i.test(sha) ? sha : null;
}

/**
 * Classifies changed files into Blast-Radius Risk Tiers 0..3 using `.agents/risk-policy.json`.
 */
export function classifyRiskTier(files, policy) {
  const tiers = policy?.tiers ?? {};
  const matchedMap = new Map();
  let highest = 0;

  for (const file of files) {
    const clean = String(file).replace(/\\/g, "/").replace(/^\.\//, "");
    let assigned = null;
    for (const tierNum of [3, 2, 1, 0]) {
      const cfg = tiers[String(tierNum)];
      if (!cfg || !Array.isArray(cfg.globs) || cfg.globs.length === 0) continue;
      for (const glob of cfg.globs) {
        if (matchesAnyGlob(clean, [glob])) {
          assigned = { tier: tierNum, glob };
          break;
        }
      }
      if (assigned) break;
    }
    if (!assigned) {
      assigned = { tier: Number(policy?.defaultTier ?? 1), glob: "<default>" };
    }
    if (assigned.tier > highest) highest = assigned.tier;
    const key = `${assigned.tier}:${assigned.glob}`;
    const existing = matchedMap.get(key) ?? { tier: assigned.tier, glob: assigned.glob, files: [] };
    existing.files.push(clean);
    matchedMap.set(key, existing);
  }

  return {
    tier: files.length === 0 ? 0 : highest,
    matchedRules: [...matchedMap.values()].sort((a, b) => b.tier - a.tier),
  };
}

function classifyClusterId(filePath) {
  const clean = filePath.replace(/\\/g, "/");
  if (
    isTestFilePath(clean) ||
    /(?:^|\/)(?:fixtures?|mocks?)(?:\/|$)/i.test(clean) ||
    /(?:schema|types|contract)\b|^REVIEW\.md$|^GLOSSARY\.md$/i.test(path.posix.basename(clean))
  ) {
    return "contracts-and-tests";
  }
  if (/\.md$|\.txt$|^docs\//i.test(clean)) {
    return "docs-and-generated";
  }
  if (
    /^(?:scripts\/trust|scripts\/hooks|src\/core|lib|domain)\//i.test(clean)
  ) {
    return "core-domain";
  }
  return "plumbing-and-wiring";
}

const CLUSTER_TITLES = {
  "contracts-and-tests": "1. Contracts and Tests",
  "core-domain": "2. Core State and Domain",
  "plumbing-and-wiring": "3. Plumbing and Wiring",
  "docs-and-generated": "4. Docs and Generated",
};

/**
 * Groups changed files into guided human review reading order.
 */
export function clusterChangedFiles(fileEntries) {
  const buckets = new Map([
    ["contracts-and-tests", []],
    ["core-domain", []],
    ["plumbing-and-wiring", []],
    ["docs-and-generated", []],
  ]);
  for (const entry of fileEntries) {
    const id = classifyClusterId(entry.file);
    buckets.get(id).push(entry);
  }
  const out = [];
  for (const [id, items] of buckets.entries()) {
    if (items.length === 0) continue;
    out.push({
      id,
      title: CLUSTER_TITLES[id],
      files: items.map((i) => i.file),
      additions: items.reduce((s, i) => s + i.additions, 0),
      deletions: items.reduce((s, i) => s + i.deletions, 0),
      firstLines: Object.fromEntries(items.map((i) => [i.file, i.firstLine ?? 1])),
      fileStats: Object.fromEntries(
        items.map((i) => [
          i.file,
          { additions: i.additions, deletions: i.deletions, firstLine: i.firstLine ?? 1 },
        ]),
      ),
    });
  }
  return out;
}

function parseNumstatAndFirstLines(numstatText, diffText) {
  const stats = new Map();
  for (const line of String(numstatText ?? "").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    if (parts.length < 3) continue;
    const additions = parts[0] === "-" ? 0 : Number.parseInt(parts[0], 10) || 0;
    const deletions = parts[1] === "-" ? 0 : Number.parseInt(parts[1], 10) || 0;
    const file = parts.slice(2).join("\t").replace(/\\/g, "/");
    stats.set(file, { file, additions, deletions, firstLine: null });
  }

  let currentFile = "";
  let inHeader = false;
  let headerSrc = "";
  for (const line of String(diffText ?? "").split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      inHeader = true;
      const m = line.match(/^diff --git a\/.+ b\/(.+)$/);
      currentFile = m ? m[1].replace(/\\/g, "/") : "";
      headerSrc = currentFile;
      continue;
    }
    if (inHeader) {
      if (line.startsWith("--- a/")) {
        headerSrc = line.slice(6).replace(/\\/g, "/");
        continue;
      }
      if (line === "+++ /dev/null") {
        currentFile = headerSrc;
        continue;
      }
      if (line.startsWith("+++ b/")) {
        currentFile = line.slice(6).replace(/\\/g, "/");
        continue;
      }
      if (line.startsWith("@@ ")) {
        inHeader = false;
      }
    }
    if (currentFile && line.startsWith("@@ ")) {
      const hunk = line.match(/\+(\d+)/);
      if (hunk && stats.has(currentFile) && stats.get(currentFile).firstLine === null) {
        stats.get(currentFile).firstLine = Math.max(1, Number.parseInt(hunk[1], 10) || 1);
      }
    }
  }
  return [...stats.values()].map((entry) => ({ ...entry, firstLine: entry.firstLine ?? 1 }));
}

function readDisplayText(value) {
  return typeof value === "string" && value.trim() ? value : null;
}

/**
 * Reads the optional display fields of a finding or smell. A malformed one counts as missing: the validators
 * ignore these fields on purpose, because bad wording must never cost us a report or its verdict.
 */
function readDisplayFields(item) {
  const problem = readDisplayText(item.plain?.problem);
  const fix = readDisplayText(item.plain?.fix);
  return {
    symbol: readDisplayText(item.symbol),
    plain: problem || fix ? { problem, fix } : null,
  };
}

/**
 * Validates a `findings.json` document emitted by `pr-verifier` or incident-replay evals.
 */
export function validateFindingsDocument(doc, { requireHeadSha = false } = {}) {
  const errors = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    return ["Document must be a JSON object"];
  }
  if (doc.schemaVersion !== 1) errors.push("schemaVersion must equal 1");
  if (requireHeadSha) {
    if (typeof doc.headSha !== "string" || !doc.headSha.trim()) {
      errors.push("headSha must be a non-empty string");
    }
  } else if (doc.headSha !== undefined && typeof doc.headSha !== "string") {
    errors.push("headSha must be a string");
  }
  if (!VALID_VERDICTS.has(doc.verdict)) {
    errors.push(`verdict must be one of ${[...VALID_VERDICTS].join(", ")}`);
  }
  if (typeof doc.summary !== "string" || !doc.summary.trim()) {
    errors.push("summary must be a non-empty string");
  }
  if (!Array.isArray(doc.findings)) {
    errors.push("findings must be an array");
  } else {
    doc.findings.forEach((f, idx) => {
      if (!f || typeof f !== "object") {
        errors.push(`findings[${idx}] must be an object`);
        return;
      }
      if (!VALID_SEVERITIES.has(f.severity)) {
        errors.push(`findings[${idx}].severity invalid: ${f.severity}`);
      }
      if (!VALID_CATEGORIES.has(f.category)) {
        errors.push(`findings[${idx}].category invalid: ${f.category}`);
      }
      for (const req of ["id", "file", "claim", "evidence", "suggestedFix"]) {
        if (typeof f[req] !== "string" || !f[req].trim()) {
          errors.push(`findings[${idx}].${req} must be a non-empty string`);
        }
      }
      if (!Number.isInteger(f.line) || f.line < 1) {
        errors.push(`findings[${idx}].line must be integer >= 1`);
      }
    });
  }
  if (!Array.isArray(doc.dropped)) {
    errors.push("dropped must be an array");
  }
  if (!doc.reviewMdCompliance || typeof doc.reviewMdCompliance.checked !== "boolean" || !Array.isArray(doc.reviewMdCompliance.violations)) {
    errors.push("reviewMdCompliance must include boolean checked and array violations");
  }
  return errors;
}

/**
 * Validates an adversarial `critique.json` document emitted by `design-critic`.
 */
export function validateCritiqueDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    return ["Document must be a JSON object"];
  }
  if (doc.schemaVersion !== 1) errors.push("schemaVersion must equal 1");
  if (typeof doc.headSha !== "string" || !doc.headSha.trim()) {
    errors.push("headSha must be a non-empty string");
  }
  if (typeof doc.baseSha !== "string" || !doc.baseSha.trim()) {
    errors.push("baseSha must be a non-empty string");
  }
  if (!VALID_CRITIC_POSITIONS.has(doc.position)) {
    errors.push(`position must be one of ${[...VALID_CRITIC_POSITIONS].join(", ")}`);
  }
  if (typeof doc.strongestObjection !== "string" || !doc.strongestObjection.trim()) {
    errors.push("strongestObjection must be a non-empty string");
  }
  if (!Array.isArray(doc.assumptionsIntroduced)) {
    errors.push("assumptionsIntroduced must be an array");
  } else {
    doc.assumptionsIntroduced.forEach((item, idx) => {
      if (typeof item !== "string" || !item.trim()) {
        errors.push(`assumptionsIntroduced[${idx}] must be a non-empty string`);
      }
    });
  }
  if (!VALID_MAINTAINABILITY_COSTS.has(doc.maintainabilityCost)) {
    errors.push(`maintainabilityCost must be one of ${[...VALID_MAINTAINABILITY_COSTS].join(", ")}`);
  }
  if (typeof doc.simplerAlternative !== "string" || !doc.simplerAlternative.trim()) {
    errors.push("simplerAlternative must be a non-empty string");
  }
  if (typeof doc.wouldStrangerUnderstand !== "boolean") {
    errors.push("wouldStrangerUnderstand must be a boolean");
  }
  if (!Array.isArray(doc.smells)) {
    errors.push("smells must be an array");
  } else {
    doc.smells.forEach((s, idx) => {
      if (!s || typeof s !== "object") {
        errors.push(`smells[${idx}] must be an object`);
        return;
      }
      for (const req of ["kind", "file", "detail"]) {
        if (typeof s[req] !== "string" || !s[req].trim()) {
          errors.push(`smells[${idx}].${req} must be a non-empty string`);
        }
      }
      if (s.line !== undefined && (!Number.isInteger(s.line) || s.line < 1)) {
        errors.push(`smells[${idx}].line must be integer >= 1 when present`);
      }
    });
  }
  return errors;
}

function escapeMarkdownCell(text) {
  return String(text ?? "").replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ");
}

function toFileUrl(absPath, line = 1) {
  const normalized = path.resolve(absPath).replace(/\\/g, "/");
  const prefix = normalized.startsWith("/") ? "file://" : "file:///";
  return `${prefix}${normalized}#L${line}`;
}

/**
 * Renders the visual Markdown + Mermaid + carousel PR review dossier for Antigravity App, CLI, IDE, and GitHub.
 */
export function renderDossierMarkdown({
  workspaceDir,
  evidence,
  findingsDoc = null,
  critiqueDoc = null,
  securityFindingsDoc = null,
}) {
  const lines = [
    `# Visual PR Review Dossier`,
    "",
    `| Signal | Value |`,
    `|---|---|`,
    `| Risk Tier | Tier ${evidence.riskTier} (${evidence.riskLabel}) |`,
    `| Freshness | \`${evidence.freshness}\` (HEAD \`${(evidence.headSha ?? "none").slice(0, 7)}\`) |`,
    `| Review Round | ${evidence.reviewRound}/${evidence.maxReviewRounds} (\`${evidence.roundState}\`) |`,
    `| Base REVIEW.md | ${evidence.baseReviewPolicy.present ? (evidence.baseReviewPolicy.modifiedInPr ? "Present (MODIFIED IN PR)" : "Present (unchanged)") : "Not present on base"}${evidence.baseReviewPolicy.riskPolicyModifiedInPr ? " (risk-policy.json MODIFIED IN PR)" : ""} |`,
    `| Test Assertions | +${evidence.assertionDelta.added} / -${evidence.assertionDelta.removed} (ratio ${evidence.assertionDelta.weakeningRatio}${evidence.assertionDelta.flagged ? ", FLAGGED" : ""}) |`,
  ];

  if (evidence.trustContext) {
    const tc = evidence.trustContext;
    const trustRow =
      tc.category === "governance"
        ? `| Agent Trust | \`governance\` \`L${tc.level}\` (T \`${Number(tc.score ?? 0).toFixed(2)}\`, capped at \`L2\` forever, ${tc.merges} merges, Auto Mode ${tc.beastOn ? "On" : "Off"}) |`
        : `| Agent Trust | \`${tc.category}\` \`L${tc.level}/L3\` (T \`${Number(tc.score ?? 0).toFixed(2)}\`, ceiling \`L${tc.ceiling}\`, ${tc.merges}/${tc.minMergesForL3} merges, Auto Mode ${tc.beastOn ? "On" : "Off"}, ${tc.promotionMode} promo) |`;
    lines.push(trustRow);
  }

  if (evidence.proveTest?.attached) {
    lines.push(
      `| Prove-Test | \`${evidence.proveTest.status}\`${evidence.proveTest.stale ? " (STALE)" : ""} (${escapeMarkdownCell(evidence.proveTest.reason || "worktree revert check")}) |`,
    );
  }
  if (evidence.critic?.attached) {
    lines.push(
      `| Design Critic | \`${evidence.critic.position}\`${evidence.critic.stale ? " (STALE)" : ""} (cost \`${evidence.critic.maintainabilityCost}\`, stranger-ready \`${evidence.critic.wouldStrangerUnderstand ? "yes" : "no"}\`) |`,
    );
  }
  if (evidence.security?.attached) {
    lines.push(
      `| Security Auditor | \`${evidence.security.verdict}\`${evidence.security.stale ? " (STALE)" : ""} (${evidence.security.importantCount} important) |`,
    );
  }

  lines.push(
    `| Auto-Merge Eligible | ${evidence.autoMerge?.label ?? (evidence.autoMergeEligible ? "Yes (Tier 0 opt-in satisfied)" : "No (Human review required)")} |`,
    "",
  );

  if (evidence.riskAssessment) {
    const ra = evidence.riskAssessment;
    lines.push("## Risk Card", "");
    lines.push(ra.summary, "");
    lines.push(
      `| Field | Value |`,
      `|---|---|`,
      `| Category | \`${ra.category}\` |`,
      `| Risk Score (R) | \`${ra.score.toFixed(2)}\` (inherent \`${ra.inherent}\`, residual \`${ra.residual}\`) |`,
      `| Rollback | \`${ra.rollback.kind}\`: ${escapeMarkdownCell(ra.rollback.plan)} |`,
      `| Signals | ${ra.signals.length > 0 ? ra.signals.map((s) => `\`${s.id}\``).join(", ") : "none"} |`,
      "",
    );
  }

  lines.push("## Blast Radius Map", "", "```mermaid", "flowchart LR");
  const baseLabel = `Base ${(evidence.baseRef ?? "trunk").replace(/"/g, "'")}`;
  lines.push(`  Base["${baseLabel}"]`);
  if (evidence.clusters.length === 0) {
    lines.push(`  NoDiff["No changed files"]`);
    lines.push("  Base --> NoDiff");
  } else {
    for (const cluster of evidence.clusters) {
      const nodeId = cluster.id.replace(/[^a-zA-Z0-9]/g, "_");
      const label = `${cluster.title} (${cluster.files.length} files, +${cluster.additions}/-${cluster.deletions})`;
      lines.push(`  ${nodeId}["${label.replace(/"/g, "'")}"]`);
      lines.push(`  Base --> ${nodeId}`);
    }
  }
  lines.push(`  Gate["Risk Tier ${evidence.riskTier} Gate"]`);
  for (const cluster of evidence.clusters) {
    const nodeId = cluster.id.replace(/[^a-zA-Z0-9]/g, "_");
    lines.push(`  ${nodeId} --> Gate`);
  }
  lines.push("```", "");

  if (evidence.screenshots.length > 0) {
    lines.push("## Visual UI Proof", "", "````carousel");
    evidence.screenshots.forEach((imgPath, idx) => {
      if (idx > 0) lines.push("<!-- slide -->");
      const absImg = (path.isAbsolute(imgPath) ? imgPath : path.resolve(workspaceDir, imgPath)).replace(/\\/g, "/");
      const caption = path.basename(imgPath);
      lines.push(`![${caption}](${absImg})`);
    });
    lines.push("````", "");
  }

  lines.push("## Guided Reading Order", "");
  if (evidence.clusters.length === 0) {
    lines.push("No changed files against base.", "");
  } else {
    for (const cluster of evidence.clusters) {
      lines.push(`### ${cluster.title} (+${cluster.additions} / -${cluster.deletions})`, "");
      for (const relFile of cluster.files) {
        const lineNo = cluster.firstLines?.[relFile] ?? 1;
        const absFile = path.resolve(workspaceDir, relFile);
        lines.push(`- [${relFile}](${toFileUrl(absFile, lineNo)})`);
      }
      lines.push("");
    }
  }

  lines.push("## Verification Receipts", "");
  const antigravityChecks = evidence.recentChecks ?? evidence.passedChecks ?? [];
  if (antigravityChecks.length === 0) {
    lines.push("No passing command or verifier receipts recorded for this session.", "");
  } else {
    lines.push("| Time | Category | Status | Model | Summary | HEAD |", "|---|---|---|---|---|---|");
    for (const chk of antigravityChecks.slice(-10)) {
      const status = chk.status ?? (chk.ok === false ? "FAIL" : "PASS");
      const model = chk.modelName ? `\`${escapeMarkdownCell(chk.modelName)}\`` : "session";
      lines.push(
        `| ${chk.ts} | \`${chk.category}\` | \`${status}\` | ${model} | ${escapeMarkdownCell(chk.summary)} | \`${(chk.headSha ?? "none").slice(0, 7)}\` |`,
      );
    }
    lines.push("");
  }

  lines.push("## Independent PR Verifier Report", "");
  if (!findingsDoc) {
    lines.push("No `findings.json` attached yet. Run `pr-verifier` via `/pre-pr`.", "");
  } else {
    if (evidence.verifier?.stale) {
      lines.push(
        `> **Warning.** Attached \`findings.json\` is stale: it verified an older commit (\`${findingsDoc.headSha}\`) instead of HEAD (\`${evidence.headSha}\`). Re-run \`pr-verifier\`.`,
        "",
      );
    }
    lines.push(`**Verdict.** \`${findingsDoc.verdict}\` (${findingsDoc.summary})`, "");
    const important = findingsDoc.findings.filter((f) => f.severity === "important");
    const nits = findingsDoc.findings.filter((f) => f.severity === "nit");
    const preExisting = findingsDoc.findings.filter((f) => f.severity === "pre_existing");

    const renderGroup = (heading, items) => {
      lines.push(`### ${heading} (${items.length})`, "");
      if (items.length === 0) {
        lines.push("None.", "");
        return;
      }
      for (const item of items) {
        const abs = path.resolve(workspaceDir, item.file);
        lines.push(
          `- **${item.id} [${item.category}]** [${item.file}#L${item.line}](${toFileUrl(abs, item.line)}): ${item.claim}`,
          `  Evidence: ${item.evidence}`,
          `  Suggested fix: ${item.suggestedFix}`,
        );
      }
      lines.push("");
    };

    renderGroup("Important", important);
    renderGroup("Nit", nits);
    renderGroup("Pre-existing", preExisting);

    if (findingsDoc.dropped.length > 0) {
      lines.push(`<details>`, `<summary>Dropped unverified claims (${findingsDoc.dropped.length})</summary>`, "");
      for (const d of findingsDoc.dropped) {
        lines.push(`- ${d.claim} (reason: ${d.reason})`);
      }
      lines.push("", `</details>`, "");
    }
  }

  if (evidence.proveTest?.attached) {
    lines.push("## Prove-Test Mutation Check", "");
    if (evidence.proveTest.stale) {
      lines.push(
        `> **Warning.** Latest \`prove-test\` receipt verified \`${evidence.proveTest.headSha ?? "an older commit"}\` instead of HEAD \`${evidence.headSha}\`.`,
        "",
      );
    }
    lines.push(
      `**Status.** \`${evidence.proveTest.status}\` (${evidence.proveTest.reason || "disposable-worktree check"})`,
      "",
    );
  }

  const effectiveCritic = critiqueDoc ?? (evidence.critic?.attached ? evidence.critic : null);
  if (effectiveCritic) {
    lines.push("## Adversarial Design Critic Report", "");
    if (evidence.critic?.stale) {
      lines.push(
        `> **Warning.** Attached \`critique.json\` is stale (\`${effectiveCritic.headSha}\` vs HEAD \`${evidence.headSha}\`).`,
        "",
      );
    }
    lines.push(
      `**Position.** \`${effectiveCritic.position}\` (maintainability cost \`${effectiveCritic.maintainabilityCost}\`, stranger understandable: \`${effectiveCritic.wouldStrangerUnderstand ? "yes" : "no"}\`)`,
      "",
      `- **Strongest objection:** ${effectiveCritic.strongestObjection}`,
      `- **Simpler alternative:** ${effectiveCritic.simplerAlternative}`,
    );
    const assumptions = effectiveCritic.assumptionsIntroduced ?? [];
    if (assumptions.length > 0) {
      lines.push(`- **Assumptions introduced:** ${assumptions.join("; ")}`);
    }
    const smells = effectiveCritic.smells ?? [];
    if (smells.length > 0) {
      lines.push("", `### Structural Smells (${smells.length})`, "");
      for (const smell of smells) {
        const loc = smell.line ? `${smell.file}#L${smell.line}` : smell.file;
        lines.push(`- **${smell.kind}** (\`${loc}\`): ${smell.detail}`);
      }
    }
    lines.push("");
  }

  const effectiveSecurity = securityFindingsDoc ?? (evidence.security?.attached ? evidence.security : null);
  if (effectiveSecurity) {
    lines.push("## Independent Security Auditor Report", "");
    if (evidence.security?.stale) {
      lines.push(
        `> **Warning.** Attached \`security-findings.json\` is stale (\`${effectiveSecurity.headSha}\` vs HEAD \`${evidence.headSha}\`).`,
        "",
      );
    }
    lines.push(
      `**Verdict.** \`${effectiveSecurity.verdict}\`${effectiveSecurity.summary ? ` (${effectiveSecurity.summary})` : ""}`,
      "",
    );
    const secFindings = Array.isArray(securityFindingsDoc?.findings) ? securityFindingsDoc.findings : [];
    const secImportant = secFindings.filter((f) => f.severity === "important");
    const secImportantCount = securityFindingsDoc ? secImportant.length : Number(evidence.security?.importantCount ?? 0);
    if (secImportantCount === 0) {
      lines.push("Important security findings: 0.", "");
    } else if (secImportant.length === 0) {
      lines.push(`Important security findings: ${secImportantCount}.`, "");
    } else {
      lines.push(`### Security Important (${secImportant.length})`, "");
      for (const item of secImportant) {
        const abs = path.resolve(workspaceDir, item.file);
        lines.push(
          `- **${item.id} [${item.category}]** [${item.file}#L${item.line}](${toFileUrl(abs, item.line)}): ${item.claim}`,
          `  Evidence: ${item.evidence}`,
          `  Suggested fix: ${item.suggestedFix}`,
        );
      }
      lines.push("");
    }
  }

  return `${lines.join("\n")}\n`;
}

function evaluateAutoMergeEligibility({
  policy,
  riskTier,
  freshness,
  isFresh,
  assertionDelta,
  baseCtx,
  findingsDoc,
  verifierMatchesHead,
  reviewViolationCount,
  importantCount,
  hasFreshVerifierPass,
  critic,
  proveTest,
  security,
  backPressure,
  mergeAssessment,
  trustContext,
  scope,
  repoTrust,
}) {
  const criticOpposed = Boolean(critic?.attached && critic.position === "oppose");
  const proveTestFailed = Boolean(proveTest?.attached && proveTest.status === "FAILED");
  const securityBlocked = Boolean(
    security?.attached && (security.importantCount > 0 || security.verdict === "FAIL"),
  );
  const criticStale = Boolean(critic?.attached && critic.stale);
  const proveTestStale = Boolean(proveTest?.attached && proveTest.stale);
  const securityStale = Boolean(security?.attached && security.stale);
  const proveTestRequiredMissing = Boolean(
    policy?.factory?.enabled &&
      policy?.factory?.requireProveTest &&
      mergeAssessment.category !== "docs" &&
      !(proveTest?.attached && !proveTest.stale && proveTest.status === "PROVEN"),
  );
  const queueFull = Boolean(backPressure?.queueFull);

  const proofOk = Boolean(
    isFresh &&
      !assertionDelta.flagged &&
      !baseCtx.reviewMd.modifiedInPr &&
      !baseCtx.riskPolicy.modifiedInPr &&
      hasFreshVerifierPass &&
      !criticOpposed &&
      !proveTestFailed &&
      !securityBlocked &&
      !criticStale &&
      !proveTestStale &&
      !securityStale &&
      !proveTestRequiredMissing &&
      !queueFull,
  );

  if (
    proofOk &&
    policy.allowTier0AutoMerge === true &&
    policy.humanGates?.prReview === "tier0-auto" &&
    riskTier === 0
  ) {
    return {
      eligible: true,
      mode: "tier0_opt_in",
      label: "Yes (Tier 0 opt-in satisfied)",
      reason: "Tier 0 docs opt-in satisfied with fresh verified proof.",
    };
  }

  const category = mergeAssessment.category;
  const mergeDecision = evaluateDecisionTable({
    action: "merge",
    residual: mergeAssessment.residual,
    trustLevel: trustContext?.level ?? 0,
    category,
    trustScore: trustContext?.score ?? 0,
    riskScore: mergeAssessment.score,
    signals: mergeAssessment.signals,
    beastOn: Boolean(repoTrust?.beastOn),
    policy,
    headless: false,
  });

  if (
    proofOk &&
    scope?.kind === "enrolled_repo" &&
    repoTrust &&
    !repoTrust.frozen &&
    repoTrust.chainValid &&
    mergeDecision.decision === "auto_approve"
  ) {
    if (mergeDecision.viaLegacyShim) {
      return {
        eligible: true,
        mode: "tier0_opt_in",
        label: `Yes (Tier 0 opt-in satisfied for ${category})`,
        reason: `Legacy Tier 0 auto-merge policy satisfied for ${category} with Auto Mode On and low residual risk (R ${mergeAssessment.score.toFixed(2)}).`,
      };
    }
    return {
      eligible: true,
      mode: "earned_trust_l3",
      label: `Yes (Earned Trust L${trustContext.level} for ${category}, residual low)`,
      reason: `Earned Trust L${trustContext.level} (T ${trustContext.score.toFixed(2)}) with Auto Mode On and low residual risk (R ${mergeAssessment.score.toFixed(2)}).`,
    };
  }

  let reason;
  if (
    category === "governance" ||
    mergeAssessment.signals.some((s) => s.id === "touches_governance")
  ) {
    reason = "governance changes are capped at L2 forever and never auto-merge";
  } else if (repoTrust && (repoTrust.frozen || !repoTrust.chainValid)) {
    reason = "trust ledger hash chain is frozen at L0";
  } else if (!proofOk) {
    if (baseCtx.reviewMd.modifiedInPr) {
      reason = "base REVIEW.md was modified in this PR";
    } else if (baseCtx.riskPolicy.modifiedInPr) {
      reason = "base .agents/risk-policy.json was modified in this PR";
    } else if (assertionDelta.flagged) {
      reason = "test assertion weakening was flagged";
    } else if (proveTestFailed) {
      reason = proveTestStale
        ? "prove-test FAILED on an earlier commit and has not been re-proven on HEAD"
        : "prove-test FAILED: targeted test still passed after reverting implementation changes";
    } else if (criticOpposed) {
      reason = criticStale
        ? `design-critic opposed an earlier commit and has not been re-run on HEAD (${critic.strongestObjection || "structural objection"})`
        : `design-critic opposed this PR (${critic.strongestObjection || "structural objection"})`;
    } else if (securityBlocked) {
      reason = securityStale
        ? `security-auditor reported ${security.importantCount} important finding(s) on an earlier commit and has not been re-run on HEAD (${security.verdict ?? "FAIL"})`
        : `security-auditor reported ${security.importantCount} important finding(s) (${security.verdict ?? "FAIL"})`;
    } else if (proveTestStale) {
      reason = "latest prove-test receipt is behind current HEAD (re-run prove-test.mjs)";
    } else if (criticStale) {
      reason = "attached critique.json is behind current HEAD (re-run design-critic)";
    } else if (securityStale) {
      reason = "attached security-findings.json is behind current HEAD (re-run security-auditor)";
    } else if (proveTestRequiredMissing) {
      reason = "factory.requireProveTest requires a fresh HEAD prove-test PROVEN receipt";
    } else if (queueFull) {
      reason = `STOP_IF review queue full (${backPressure.pendingHumanReviews}/${backPressure.maxPendingHumanReviews} pending human reviews)`;
    } else if (!isFresh) {
      reason = `verification receipts are ${freshness} (require fresh HEAD receipts)`;
    } else if (!findingsDoc || !verifierMatchesHead) {
      reason = "fresh HEAD pr-verifier pass is missing";
    } else if (reviewViolationCount > 0) {
      reason = `pr-verifier reported ${reviewViolationCount} REVIEW.md violation(s)`;
    } else {
      reason = `pr-verifier verdict is ${findingsDoc.verdict} with ${importantCount} important finding(s)`;
    }
  } else if (!scope || scope.kind !== "enrolled_repo" || !repoTrust || !trustContext) {
    reason = "repo is not enrolled for Earned Trust auto-merge and Tier 0 auto-merge is disabled";
  } else if (mergeAssessment.residual !== "low") {
    reason = `residual risk is ${mergeAssessment.residual} (R ${mergeAssessment.score.toFixed(2)}, requires low < 0.15)`;
  } else if (!repoTrust.beastOn) {
    reason = `Auto Mode is Off (${category} is at L${trustContext.level}, T ${trustContext.score.toFixed(2)}; enable Auto Mode and reach L3 to delegate Merge)`;
  } else if (trustContext.level < 3) {
    if (trustContext.ceiling < 3) {
      reason = `${category} trust is L${trustContext.level} (T ${trustContext.score.toFixed(2)}, ${trustContext.merges}/${trustContext.minMergesForL3} merges) with ceiling L${trustContext.ceiling}; raise ceiling to L3 and earn L3 trust before delegating Merge`;
    } else {
      reason = `${category} trust is L${trustContext.level}/L3 (T ${trustContext.score.toFixed(2)}, ${trustContext.merges}/${trustContext.minMergesForL3} merges); agent must earn L3 trust before delegating Merge`;
    }
  } else {
    reason = mergeDecision.reason || "human review required by merge policy";
  }

  return {
    eligible: false,
    mode: "human_review",
    label: `No (Human review required: ${reason})`,
    reason,
  };
}

/**
 * Compiles `evidence.json` and the visual Markdown PR review dossier for a branch diff.
 */
export function compilePrDossier({
  cwd = process.cwd(),
  baseRef,
  headRef = "HEAD",
  artifactDir = null,
  findingsPath = null,
  critiquePath = null,
  securityFindingsPath = null,
  pendingHumanReviews = null,
  unattended = undefined,
  screenshots = [],
  outPath = null,
  format = "antigravity",
  proofManifestPath = null,
  statechartPath = null,
  featureMapDir = null,
  repoUrl = null,
  mergeBodyPath = null,
  dataDir = null,
  conversationId = null,
  writeEvidence = true,
} = {}) {
  if (format !== "antigravity" && format !== "github") {
    throw new Error(`Invalid format "${format}": expected "antigravity" or "github"`);
  }
  const workspaceDir = path.resolve(cwd);
  const resolvedBase = resolveBaseRef(workspaceDir, baseRef);
  const headSha = tryGitText(workspaceDir, ["rev-parse", headRef]).trim() || readHeadShaFast(workspaceDir);
  const rawBranch = tryGitText(workspaceDir, ["rev-parse", "--abbrev-ref", headRef]).trim();
  const branchName = rawBranch && rawBranch !== "HEAD" ? rawBranch : null;
  const baseSha = resolvedBase ? tryGitText(workspaceDir, ["rev-parse", resolvedBase]).trim() || null : null;

  const comparingHead = headRef === "HEAD";
  let diffSpec = headRef;
  if (comparingHead) {
    if (resolvedBase) {
      const mergeBase = tryGitText(workspaceDir, ["merge-base", resolvedBase, "HEAD"]).trim();
      diffSpec = mergeBase || resolvedBase;
    } else {
      diffSpec = "HEAD";
    }
  } else if (resolvedBase) {
    diffSpec = `${resolvedBase}...${headRef}`;
  }
  const numstatText = tryGitText(workspaceDir, [
    "-c",
    "core.quotepath=false",
    "diff",
    "--no-renames",
    "--numstat",
    diffSpec,
  ]);
  const diffText = tryGitText(workspaceDir, [
    "-c",
    "core.quotepath=false",
    "diff",
    "--no-renames",
    diffSpec,
  ]);

  const statusText = comparingHead
    ? tryGitText(workspaceDir, ["-c", "core.quotepath=false", "status", "--porcelain", "-uall"])
    : "";
  const patchId = computePatchId(diffText, workspaceDir);

  const { policy } = loadRiskPolicy(workspaceDir, { baseRef: resolvedBase });
  const baseCtx = readBaseReviewContext(workspaceDir, resolvedBase, headRef);
  const trustDir = resolveTrustDir({ workspaceDir, artifactDir });
  const fallbackTrustDir = artifactDir ? resolveTrustDir({ workspaceDir, artifactDir: null }) : null;
  const trustRelPrefix = trustDir
    ? path.relative(workspaceDir, trustDir).split(path.sep).join("/")
    : null;
  const isUnderTrustDir = (rel) =>
    Boolean(
      trustRelPrefix &&
        !trustRelPrefix.startsWith("..") &&
        (rel === trustRelPrefix || rel.startsWith(`${trustRelPrefix}/`)),
    );

  const fileEntries = parseNumstatAndFirstLines(numstatText, diffText).filter(
    (e) => !isUnderTrustDir(e.file),
  );
  const seenFiles = new Set(fileEntries.map((e) => e.file));
  const dirtyNonTrustFiles = [];
  for (const rel of parsePorcelainPaths(statusText)) {
    if (!rel || isUnderTrustDir(rel)) continue;
    dirtyNonTrustFiles.push(rel);
    if (!seenFiles.has(rel)) {
      seenFiles.add(rel);
      fileEntries.push({ file: rel, additions: 0, deletions: 0, firstLine: 1 });
    }
  }
  let receipts = readMergedReceipts(trustDir);
  if (receipts.length === 0 && fallbackTrustDir && fallbackTrustDir !== trustDir) {
    receipts = readMergedReceipts(fallbackTrustDir);
  }
  let priorEvidence = readEvidenceSnapshot(trustDir);
  if (!priorEvidence && fallbackTrustDir && fallbackTrustDir !== trustDir) {
    priorEvidence = readEvidenceSnapshot(fallbackTrustDir);
  }
  const freshness = computeFreshness({
    receipts,
    headSha,
    patchId,
    priorEvidence,
    treeDirty: dirtyNonTrustFiles.some((rel) => !/\.md$/i.test(rel)),
  });

  const maxAllowedRatio = policy.maxAssertionWeakeningRatio ?? 0.25;
  const assertionDelta = {
    ...computeAssertionDelta(diffText, maxAllowedRatio),
    maxAllowedRatio,
  };
  const risk = classifyRiskTier(fileEntries.map((f) => f.file), policy);
  const { boundaries } = loadBoundaries(workspaceDir);
  const clusters = clusterChangedFiles(fileEntries);

  // The exact report files shown, so a fix prompt names the right file and can tell when it was replaced.
  const reportFiles = { verifier: null, critic: null, security: null };
  const readReport = (axis, reportPath) => {
    const bytes = fs.readFileSync(reportPath);
    reportFiles[axis] = { localPath: reportPath, sha256: createHash("sha256").update(bytes).digest("hex") };
    return JSON.parse(bytes.toString("utf8"));
  };

  let findingsDoc = null;
  let resolvedFindingsPath = findingsPath ? path.resolve(workspaceDir, findingsPath) : null;
  if (!resolvedFindingsPath && trustDir) {
    const candidate = path.join(trustDir, "findings.json");
    if (fs.existsSync(candidate)) resolvedFindingsPath = candidate;
  }
  if (!resolvedFindingsPath && fallbackTrustDir && fallbackTrustDir !== trustDir) {
    const candidate = path.join(fallbackTrustDir, "findings.json");
    if (fs.existsSync(candidate)) resolvedFindingsPath = candidate;
  }
  if (resolvedFindingsPath && fs.existsSync(resolvedFindingsPath)) {
    const rawFindings = readReport("verifier", resolvedFindingsPath);
    const errors = validateFindingsDocument(rawFindings);
    if (errors.length > 0) {
      throw new Error(`Invalid findings.json (${resolvedFindingsPath}): ${errors.join("; ")}`);
    }
    findingsDoc = rawFindings;
  }

  let critiqueDoc = null;
  let resolvedCritiquePath = critiquePath ? path.resolve(workspaceDir, critiquePath) : null;
  if (resolvedCritiquePath && !fs.existsSync(resolvedCritiquePath)) {
    throw new Error(`Critique file not found (${resolvedCritiquePath})`);
  }
  if (!resolvedCritiquePath && trustDir) {
    const candidate = path.join(trustDir, "critique.json");
    if (fs.existsSync(candidate)) resolvedCritiquePath = candidate;
  }
  if (!resolvedCritiquePath && fallbackTrustDir && fallbackTrustDir !== trustDir) {
    const candidate = path.join(fallbackTrustDir, "critique.json");
    if (fs.existsSync(candidate)) resolvedCritiquePath = candidate;
  }
  if (resolvedCritiquePath && fs.existsSync(resolvedCritiquePath)) {
    const rawCritique = readReport("critic", resolvedCritiquePath);
    const critiqueErrors = validateCritiqueDocument(rawCritique);
    if (critiqueErrors.length > 0) {
      throw new Error(`Invalid critique.json (${resolvedCritiquePath}): ${critiqueErrors.join("; ")}`);
    }
    critiqueDoc = rawCritique;
  }

  let securityFindingsDoc = null;
  let resolvedSecurityPath = securityFindingsPath ? path.resolve(workspaceDir, securityFindingsPath) : null;
  if (resolvedSecurityPath && !fs.existsSync(resolvedSecurityPath)) {
    throw new Error(`Security findings file not found (${resolvedSecurityPath})`);
  }
  if (!resolvedSecurityPath && trustDir) {
    const candidate = path.join(trustDir, "security-findings.json");
    if (fs.existsSync(candidate)) resolvedSecurityPath = candidate;
  }
  if (!resolvedSecurityPath && fallbackTrustDir && fallbackTrustDir !== trustDir) {
    const candidate = path.join(fallbackTrustDir, "security-findings.json");
    if (fs.existsSync(candidate)) resolvedSecurityPath = candidate;
  }
  if (resolvedSecurityPath && fs.existsSync(resolvedSecurityPath)) {
    const rawSec = readReport("security", resolvedSecurityPath);
    const secErrors = validateFindingsDocument(rawSec);
    if (secErrors.length > 0) {
      throw new Error(`Invalid security-findings.json (${resolvedSecurityPath}): ${secErrors.join("; ")}`);
    }
    securityFindingsDoc = rawSec;
  }

  let proofManifest = null;
  let resolvedManifestPath = proofManifestPath ? path.resolve(workspaceDir, proofManifestPath) : null;
  if (resolvedManifestPath && !fs.existsSync(resolvedManifestPath)) {
    throw new Error(`Proof manifest not found (${resolvedManifestPath})`);
  }
  if (!resolvedManifestPath && trustDir) {
    const candidate = path.join(trustDir, "proof-manifest.json");
    if (fs.existsSync(candidate)) resolvedManifestPath = candidate;
  }
  if (!resolvedManifestPath && fallbackTrustDir && fallbackTrustDir !== trustDir) {
    const candidate = path.join(fallbackTrustDir, "proof-manifest.json");
    if (fs.existsSync(candidate)) resolvedManifestPath = candidate;
  }
  if (resolvedManifestPath && fs.existsSync(resolvedManifestPath)) {
    const rawManifest = JSON.parse(fs.readFileSync(resolvedManifestPath, "utf8"));
    const manifestErrors = validateProofManifest(rawManifest);
    if (manifestErrors.length > 0) {
      throw new Error(`Invalid proof-manifest.json (${resolvedManifestPath}): ${manifestErrors.join("; ")}`);
    }
    proofManifest = rawManifest;
  }

  const maxReviewRounds = policy.maxReviewRounds ?? 3;
  const reviewRound = findingsDoc?.round ?? priorEvidence?.reviewRound ?? 0;
  const findingsHead = findingsDoc?.headSha?.trim() || null;
  const effectiveVerifierHead = findingsDoc
    ? findingsHead
    : (priorEvidence?.verifier?.headSha?.trim() ?? null);
  const rawVerifierVerdict = findingsDoc?.verdict ?? priorEvidence?.verifier?.verdict ?? null;
  const hasVerifierData = Boolean(findingsDoc || rawVerifierVerdict || effectiveVerifierHead);
  const priorRebaseValid = Boolean(
    priorEvidence?.freshness === "fresh_rebase_patch_id" &&
      priorEvidence?.verifier?.headSha === effectiveVerifierHead &&
      !priorEvidence?.verifier?.stale,
  );
  const verifierMatchesHead = Boolean(
    hasVerifierData &&
      effectiveVerifierHead &&
      (!headSha ||
        effectiveVerifierHead === headSha ||
        (freshness === "fresh_rebase_patch_id" &&
          (priorEvidence?.headSha === effectiveVerifierHead || priorRebaseValid))),
  );
  const findingsStale = Boolean(hasVerifierData && !verifierMatchesHead);
  const reviewViolations = findingsDoc?.reviewMdCompliance?.violations ?? [];
  const reviewViolationCount = findingsDoc
    ? reviewViolations.length
    : (priorEvidence?.verifier?.reviewViolationCount ?? 0);
  const carryEscalation =
    rawVerifierVerdict === "ESCALATE_HUMAN" ||
    (reviewRound >= maxReviewRounds && rawVerifierVerdict === "FAIL");
  const verifierVerdict = findingsStale && !carryEscalation ? null : rawVerifierVerdict;
  const roundState = evaluateRoundState({
    reviewRound,
    verdict: verifierVerdict,
    maxReviewRounds,
    fresh: freshness === "fresh" || freshness === "fresh_rebase_patch_id",
  });

  const importantCount = findingsDoc
    ? findingsDoc.findings.filter((f) => f.severity === "important").length
    : (priorEvidence?.verifier?.importantCount ?? 0);

  const isFresh = freshness === "fresh" || freshness === "fresh_rebase_patch_id";
  const hasFreshVerifierPass = Boolean(
    findingsDoc &&
      verifierMatchesHead &&
      reviewViolationCount === 0 &&
      (findingsDoc.verdict === "PASS" || findingsDoc.verdict === "PASS_WITH_NOTES") &&
      importantCount === 0,
  );

  const checkReceipts = receipts.filter(
    (r) => r.kind === "verifier" || ["test", "verify", "lint", "build"].includes(r.category),
  );
  const recentCandidates = checkReceipts.filter((r) => {
    if (!headSha || !r.headSha) return true;
    if (r.headSha === headSha) return true;
    return freshness === "fresh_rebase_patch_id" && priorEvidence?.headSha && r.headSha === priorEvidence.headSha;
  });
  const recentChecks = recentCandidates.map((r) => ({
    ts: r.ts,
    category: r.category,
    ok: Boolean(r.ok),
    status: r.ok ? "PASS" : "FAIL",
    modelName: r.modelName ?? null,
    summary: r.summary,
    headSha: r.headSha,
  }));
  const passedChecks = checkReceipts
    .filter((r) => r.ok)
    .map((r) => ({
      ts: r.ts,
      category: r.category,
      modelName: r.modelName ?? null,
      summary: r.summary,
      headSha: r.headSha,
    }));

  const riskLabel = policy.tiers?.[String(risk.tier)]?.label ?? "medium";
  let intentCard = null;
  if (trustDir && fs.existsSync(trustDir)) {
    const intentFiles = fs
      .readdirSync(trustDir, { withFileTypes: true })
      .filter((d) => d.isFile() && /^intent\..+\.json$/i.test(d.name))
      .map((d) => {
        const full = path.join(trustDir, d.name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(full).mtimeMs;
        } catch {
          mtimeMs = 0;
        }
        return { name: d.name, mtimeMs };
      })
      .sort((a, b) => a.mtimeMs - b.mtimeMs || a.name.localeCompare(b.name));
    if (intentFiles.length > 0) {
      const latest = intentFiles[intentFiles.length - 1].name;
      const convId = latest.slice("intent.".length, -".json".length);
      intentCard = readIntentCard(trustDir, convId);
    }
  }
  const isHeadMatch = (docHead) =>
    Boolean(
      docHead &&
        (!headSha ||
          docHead === headSha ||
          (freshness === "fresh_rebase_patch_id" && priorEvidence?.headSha === docHead)),
    );

  let rawLatestProveTest = null;
  for (let i = receipts.length - 1; i >= 0; i--) {
    if (receipts[i]?.kind === "prove_test") {
      rawLatestProveTest = receipts[i];
      break;
    }
  }
  const rebaseAwarePrior = priorEvidence ? { ...priorEvidence, freshness } : null;
  const freshProveTest = findLatestFreshProveTestReceipt(receipts, {
    headSha,
    priorEvidence: rebaseAwarePrior,
  });
  const latestProveTestReceipt = freshProveTest ?? rawLatestProveTest;
  const proveTestStale = Boolean(latestProveTestReceipt && !freshProveTest);
  const proveTest = latestProveTestReceipt
    ? {
        attached: true,
        status: latestProveTestReceipt.status ?? (latestProveTestReceipt.ok ? "PROVEN" : "FAILED"),
        ok: Boolean(latestProveTestReceipt.ok),
        headSha: latestProveTestReceipt.headSha ?? null,
        stale: proveTestStale,
        reason: latestProveTestReceipt.reason ?? latestProveTestReceipt.summary ?? "",
        implPaths: Array.isArray(latestProveTestReceipt.implPaths) ? latestProveTestReceipt.implPaths : [],
        testPaths: Array.isArray(latestProveTestReceipt.paths) ? latestProveTestReceipt.paths : [],
        ts: latestProveTestReceipt.ts ?? null,
      }
    : {
        attached: false,
        status: null,
        ok: false,
        headSha: null,
        stale: false,
        reason: "",
        implPaths: [],
        testPaths: [],
        ts: null,
      };

  const criticHead = critiqueDoc?.headSha?.trim() || null;
  const criticStale = Boolean(critiqueDoc && !isHeadMatch(criticHead));
  const critic = critiqueDoc
    ? {
        attached: true,
        position: critiqueDoc.position,
        strongestObjection: critiqueDoc.strongestObjection,
        assumptionsIntroduced: critiqueDoc.assumptionsIntroduced,
        maintainabilityCost: critiqueDoc.maintainabilityCost,
        simplerAlternative: critiqueDoc.simplerAlternative,
        wouldStrangerUnderstand: critiqueDoc.wouldStrangerUnderstand,
        smellsCount: critiqueDoc.smells.length,
        smells: critiqueDoc.smells,
        headSha: criticHead,
        stale: criticStale,
        critiquePath: resolvedCritiquePath,
      }
    : {
        attached: false,
        position: null,
        strongestObjection: null,
        assumptionsIntroduced: [],
        maintainabilityCost: null,
        simplerAlternative: null,
        wouldStrangerUnderstand: null,
        smellsCount: 0,
        smells: [],
        headSha: null,
        stale: false,
        critiquePath: null,
      };

  const secHead = securityFindingsDoc?.headSha?.trim() || null;
  const securityStale = Boolean(securityFindingsDoc && !isHeadMatch(secHead));
  const securityImportantCount = securityFindingsDoc
    ? securityFindingsDoc.findings.filter((f) => f.severity === "important").length
    : 0;
  const security = securityFindingsDoc
    ? {
        attached: true,
        verdict: securityFindingsDoc.verdict,
        summary: securityFindingsDoc.summary,
        headSha: secHead,
        stale: securityStale,
        findingsPath: resolvedSecurityPath,
        importantCount: securityImportantCount,
        totalFindings: securityFindingsDoc.findings.length,
      }
    : {
        attached: false,
        verdict: null,
        summary: null,
        headSha: null,
        stale: false,
        findingsPath: null,
        importantCount: 0,
        totalFindings: 0,
      };

  const scope = resolveEnrolledWorkspaceScope(workspaceDir, { baseRef: resolvedBase });
  const repoTrust =
    scope.kind !== "non_repo" && scope.repoId
      ? evaluateRepoTrust({ repoId: scope.repoId, conversationId, policy, dataDir })
      : null;
  const resolvedPendingHumanReviews = resolvePendingHumanReviews(pendingHumanReviews);
  const resolvedUnattended = resolveUnattended({ unattended, trust: repoTrust });
  const maxPendingHumanReviews = Number(policy?.factory?.maxPendingHumanReviews ?? 3);
  const backPressure = {
    factoryEnabled: Boolean(policy?.factory?.enabled),
    pendingHumanReviews: resolvedPendingHumanReviews,
    maxPendingHumanReviews,
    queueFull: Boolean(
      policy?.factory?.enabled &&
        resolvedPendingHumanReviews !== null &&
        resolvedPendingHumanReviews >= maxPendingHumanReviews,
    ),
  };

  const rawAssessment = assessChange({
    diffText,
    numstat: numstatText,
    statusText,
    policy,
    receipts,
    boundaries,
    intent: intentCard,
    critique: critiqueDoc && !criticStale ? critiqueDoc : null,
    securityFindings: securityFindingsDoc && !securityStale ? securityFindingsDoc : null,
    priorEvidence: rebaseAwarePrior,
    unattended: resolvedUnattended,
    pendingHumanReviews: backPressure.pendingHumanReviews,
    action: isFresh && hasFreshVerifierPass ? "merge" : "open_pr",
    headSha,
  });
  const priorVerifierEvidence = {
    ...(priorEvidence ?? {}),
    verifier: {
      verdict: rawVerifierVerdict,
      headSha: effectiveVerifierHead,
      stale: findingsStale,
      importantCount,
      reviewViolationCount,
    },
    critic,
    security,
    proveTest,
  };
  const riskAssessment = resolveResidual(rawAssessment, receipts, {
    headSha,
    priorEvidence: priorVerifierEvidence,
    proofManifest,
    intent: intentCard,
    critique: critiqueDoc && !criticStale ? critiqueDoc : null,
    securityFindings: securityFindingsDoc && !securityStale ? securityFindingsDoc : null,
    policy,
  });
  const intentScope = intentCard
    ? evaluateIntentScope(intentCard, fileEntries.map((f) => f.file))
    : null;
  const intentSummary = intentCard
    ? {
        goal: intentCard.goal,
        affectedGlobs: intentCard.affectedGlobs,
        rollbackPlan: intentCard.rollbackPlan,
        predictedRisk: intentCard.predictedRisk ?? null,
        inScope: Boolean(intentScope?.inScope),
        driftedFiles: intentScope?.driftedFiles ?? [],
      }
    : null;
  const mergeAssessment =
    rawAssessment.action === "merge"
      ? riskAssessment
      : resolveResidual(
          { ...rawAssessment, action: "merge" },
          receipts,
          {
            headSha,
            priorEvidence: priorVerifierEvidence,
            proofManifest,
            intent: intentCard,
            critique: critiqueDoc && !criticStale ? critiqueDoc : null,
            securityFindings: securityFindingsDoc && !securityStale ? securityFindingsDoc : null,
            policy,
          },
        );

  const category = riskAssessment.category;
  const catState = repoTrust?.categories?.[category] ?? null;
  const isGov = category === "governance";
  const minMergesForL3 = LEVEL_THRESHOLDS[3].minMerges;
  const minScoreForL3 = LEVEL_THRESHOLDS[3].minScore;
  const trustContext = catState
    ? {
        enrolled: scope.kind === "enrolled_repo",
        scopeKind: scope.kind,
        category,
        categoryLabel: catState.label,
        level: catState.level,
        earnedLevel: catState.earnedLevel,
        ceiling: catState.ceiling,
        maxCeiling: catState.maxCeiling,
        score: catState.score,
        brier: catState.brier,
        clean: catState.clean,
        edited: catState.edited,
        reverted: catState.reverted,
        merges: catState.merges,
        totalOutcomes: catState.totalOutcomes,
        beastOn: Boolean(repoTrust?.beastOn),
        promotionMode: repoTrust?.promotionMode ?? "manual",
        frozen: Boolean(repoTrust?.frozen),
        requiredMergeLevel: isGov ? null : 3,
        minMergesForL3,
        minScoreForL3,
        mergesRemainingForL3: isGov ? null : Math.max(0, minMergesForL3 - catState.merges),
      }
    : null;

  const autoMerge = evaluateAutoMergeEligibility({
    policy,
    riskTier: risk.tier,
    freshness,
    isFresh,
    assertionDelta,
    baseCtx,
    findingsDoc,
    verifierMatchesHead,
    reviewViolationCount,
    importantCount,
    hasFreshVerifierPass,
    critic,
    proveTest,
    security,
    backPressure,
    mergeAssessment,
    trustContext,
    scope,
    repoTrust,
  });
  const autoMergeEligible = autoMerge.eligible;
  const evidence = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    baseRef: resolvedBase,
    baseSha,
    headSha,
    branchName,
    patchId,
    freshness,
    riskTier: risk.tier,
    riskLabel,
    matchedRiskRules: risk.matchedRules,
    riskAssessment,
    intent: intentSummary,
    trustContext,
    autoMerge,
    autoMergeEligible,
    reviewRound,
    maxReviewRounds,
    roundState,
    passedChecks,
    recentChecks,
    assertionDelta,
    baseReviewPolicy: {
      present: baseCtx.reviewMd.present,
      baseBlobSha: baseCtx.reviewMd.blobSha,
      modifiedInPr: baseCtx.reviewMd.modifiedInPr,
      riskPolicyModifiedInPr: baseCtx.riskPolicy.modifiedInPr,
    },
    verifier: {
      verdict: rawVerifierVerdict,
      headSha: effectiveVerifierHead,
      stale: findingsStale,
      findingsPath: resolvedFindingsPath,
      importantCount,
      reviewViolationCount,
    },
    proveTest,
    critic,
    security,
    reportFiles,
    backPressure,
    clusters,
    screenshots: screenshots.filter(Boolean),
  };

  let statechart = null;
  let markdown;
  if (format === "github") {
    const requireFallback = Boolean(policy?.prDescriptionContract?.requireStatechart);
    statechart = resolvePrStatechart({
      workspaceDir,
      evidence,
      proofManifest,
      statechartPath,
      featureMapDir,
      requireFallback,
    });
    evidence.statechartSource = statechart?.source ?? null;
    const resolvedMergeBody = mergeBodyPath ? path.resolve(workspaceDir, mergeBodyPath) : null;
    const existingBody =
      resolvedMergeBody && fs.existsSync(resolvedMergeBody)
        ? fs.readFileSync(resolvedMergeBody, "utf8")
        : null;
    markdown = renderGitHubPrProof({
      workspaceDir,
      evidence,
      findingsDoc,
      proofManifest,
      statechart,
      requireFallback,
      repoUrl,
      existingBody,
    });
  } else {
    markdown = renderDossierMarkdown({
      workspaceDir,
      evidence,
      findingsDoc,
      critiqueDoc,
      securityFindingsDoc,
    });
  }

  const evidencePath = writeEvidence && trustDir ? writeEvidenceSnapshotAtomic(trustDir, evidence) : null;
  if (writeEvidence && format === "github" && trustDir) {
    fs.mkdirSync(trustDir, { recursive: true });
    fs.writeFileSync(path.join(trustDir, "pr-body.md"), markdown, "utf8");
  }
  let writtenOutPath = null;
  if (outPath) {
    writtenOutPath = path.resolve(workspaceDir, outPath);
    fs.mkdirSync(path.dirname(writtenOutPath), { recursive: true });
    fs.writeFileSync(writtenOutPath, markdown, "utf8");
  }

  return {
    evidence,
    findingsDoc,
    critiqueDoc,
    securityFindingsDoc,
    markdown,
    evidencePath,
    outPath: writtenOutPath,
    statechart,
  };
}

const DEFECT_SIGNAL_IDS = new Set([
  "test_regression",
  "deletes_assertions",
  "bundled_sidecar_permissions",
  "scope_drift",
  "cross_zone_import",
  "prove_test_failed",
  "critic_opposed",
  "security_failed",
]);
const GATE_SIGNAL_IDS = new Set(["touches_governance"]);

function pluralFilesLabel(count) {
  return `${count} ${count === 1 ? "file" : "files"}`;
}

function freshnessToneFor(freshness) {
  if (freshness === "fresh" || freshness === "fresh_rebase_patch_id") return "ok";
  if (freshness === "missing_receipts") return "warn";
  return "err";
}

function buildFileMetaLookup(evidence, findingsDoc) {
  const tierByFile = new Map();
  for (const rule of evidence?.matchedRiskRules ?? []) {
    const t = Number(rule?.tier ?? 0);
    for (const rel of rule?.files ?? []) {
      const prev = tierByFile.get(rel) ?? -1;
      if (t > prev) tierByFile.set(rel, t);
    }
  }

  const linkByFile = new Map();
  for (const cl of evidence?.clusters ?? []) {
    for (const link of cl?.fileLinks ?? []) {
      if (link?.path) linkByFile.set(link.path, link);
    }
  }

  const signalsByFile = new Map();
  const addFileSignal = (rel, sigId) => {
    if (!rel || !sigId) return;
    const list = signalsByFile.get(rel) ?? [];
    if (!list.includes(sigId)) list.push(sigId);
    signalsByFile.set(rel, list);
  };

  for (const rel of evidence?.assertionDelta?.flaggedFiles ?? []) {
    addFileSignal(rel, "deletes_assertions");
  }
  for (const rel of evidence?.intent?.driftedFiles ?? []) {
    addFileSignal(rel, "scope_drift");
  }
  for (const f of findingsDoc?.findings ?? []) {
    if (f?.severity === "important" && f?.file) {
      addFileSignal(f.file, "verifier_important");
    }
  }

  const allPaths = new Set([
    ...tierByFile.keys(),
    ...linkByFile.keys(),
    ...(evidence?.clusters ?? []).flatMap((c) => c?.files ?? []),
  ]);
  for (const sig of evidence?.riskAssessment?.signals ?? []) {
    const evText = String(sig?.evidence ?? "");
    for (const rel of allPaths) {
      if (evText.includes(rel)) {
        addFileSignal(rel, sig.id);
      }
    }
  }

  return { tierByFile, linkByFile, signalsByFile, allPaths };
}

function resolveDecisionMode({
  hasDefect,
  verifierStale,
  isFresh,
  readyToShip,
}) {
  if (hasDefect) {
    return { mode: "defect_blocked", tone: "err", badge: "DEFECT BLOCKED" };
  }
  if (verifierStale || !isFresh) {
    return { mode: "stale_evidence", tone: "warn", badge: "STALE PROOF" };
  }
  if (readyToShip) {
    return { mode: "ready_to_ship", tone: "ok", badge: "READY TO SHIP" };
  }
  return { mode: "policy_gate", tone: "warn", badge: "POLICY GATE" };
}

function buildGuardrailRows({
  evidence,
  findingsDoc,
  isFresh,
  verifierStale,
  importantCount,
  reviewViolationCount,
  signals,
  assertionSummary,
}) {
  const basePolicy = evidence?.baseReviewPolicy ?? {};
  const reviewModified = Boolean(basePolicy.modifiedInPr);
  const policyModified = Boolean(basePolicy.riskPolicyModifiedInPr);
  const boundarySig = signals.find((s) => s.id === "cross_zone_import");
  const sidecarSig = signals.find((s) => s.id === "bundled_sidecar_permissions");
  const intent = evidence?.intent ?? null;

  const reviewMdRow = reviewModified
    ? { id: "review_md", label: "Base REVIEW.md", tone: "err", status: "FAIL", detail: "REVIEW.md modified in PR" }
    : reviewViolationCount > 0
      ? {
          id: "review_md",
          label: "Base REVIEW.md",
          tone: "err",
          status: "FAIL",
          detail: `${reviewViolationCount} invariant violation(s)`,
        }
      : {
          id: "review_md",
          label: "Base REVIEW.md",
          tone: "ok",
          status: "OK",
          detail: findingsDoc?.reviewMdCompliance?.checked
            ? "Unchanged and checked (0 violations)"
            : basePolicy.present
              ? "Unchanged on base"
              : "Not configured on base",
        };

  const riskPolicyRow = policyModified
    ? {
        id: "risk_policy",
        label: "Risk policy",
        tone: "err",
        status: "FAIL",
        detail: ".agents/risk-policy.json modified in PR",
      }
    : {
        id: "risk_policy",
        label: "Risk policy",
        tone: "ok",
        status: "OK",
        detail: ".agents/risk-policy.json unchanged",
      };

  const capPct = Math.round((assertionSummary.maxAllowedRatio ?? 0.25) * 100);
  const ratioPct = Math.round((assertionSummary.weakeningRatio ?? 0) * 100);
  // One file can trip this check while the total ratio stays under the cap.
  const weakenedFiles = assertionSummary.flaggedFiles?.length ?? 0;
  const weakeningReason =
    ratioPct > capPct || weakenedFiles === 0
      ? `ratio ${ratioPct}% > ${capPct}% cap`
      : `${weakenedFiles} test ${weakenedFiles === 1 ? "file" : "files"} over the ${capPct}% cap`;
  const testIntegrityRow = assertionSummary.flagged
    ? {
        id: "test_integrity",
        label: "Test integrity",
        tone: "err",
        status: "FAIL",
        detail: `+${assertionSummary.added}/-${assertionSummary.removed} (${weakeningReason})`,
      }
    : {
        id: "test_integrity",
        label: "Test integrity",
        tone: "ok",
        status: "OK",
        detail: `+${assertionSummary.added}/-${assertionSummary.removed} (net ${assertionSummary.net >= 0 ? "+" : ""}${assertionSummary.net})`,
      };

  const intentScopeRow = !intent
    ? {
        id: "intent_scope",
        label: "Intent scope",
        tone: "neutral",
        status: "INFO",
        detail: "No Intent Card declared",
      }
    : intent.inScope
      ? {
          id: "intent_scope",
          label: "Intent scope",
          tone: "ok",
          status: "OK",
          detail: "All changed files inside declared globs",
        }
      : {
          id: "intent_scope",
          label: "Intent scope",
          tone: "err",
          status: "FAIL",
          detail: `${pluralFilesLabel(intent.driftedFiles?.length ?? 0)} outside declared globs`,
        };

  const boundariesRow =
    boundarySig || sidecarSig
      ? {
          id: "trust_boundaries",
          label: "Trust boundaries",
          tone: "err",
          status: "FAIL",
          detail: boundarySig?.evidence || sidecarSig?.evidence || "Boundary violation detected",
        }
      : {
          id: "trust_boundaries",
          label: "Trust boundaries",
          tone: "ok",
          status: "OK",
          detail: "0 cross-zone imports, 0 sidecar permission keys",
        };

  const freshnessRow = verifierStale
    ? {
        id: "freshness",
        label: "Proof freshness",
        tone: "warn",
        status: "WARN",
        detail: "pr-verifier report is behind current HEAD",
      }
    : isFresh
      ? {
          id: "freshness",
          label: "Proof freshness",
          tone: "ok",
          status: "OK",
          detail: importantCount > 0 ? "Receipts match HEAD (findings open)" : "Receipts match HEAD",
        }
      : {
          id: "freshness",
          label: "Proof freshness",
          tone: "warn",
          status: "WARN",
          detail: `Freshness ${evidence?.freshness ?? "stale"}`,
        };

  return [
    reviewMdRow,
    riskPolicyRow,
    testIntegrityRow,
    intentScopeRow,
    boundariesRow,
    freshnessRow,
  ];
}

function buildReviewSummary({ verifierObj, criticObj, securityObj }) {
  const items = [];
  for (const f of verifierObj.findings) {
    items.push({
      axis: "verifier",
      axisLabel: "Verifier",
      id: f.id,
      severity: f.severity,
      blocking: f.severity === "important",
      category: f.category,
      title: f.claim,
      detail: "",
      evidence: f.evidence || "",
      suggestedFix: f.suggestedFix || "",
      ruleRef: f.ruleRef || null,
      file: f.file || null,
      line: f.line || 1,
      uri: f.uri || null,
      ...readDisplayFields(f),
    });
  }
  const criticItems = [];
  for (let i = 0; i < criticObj.smells.length; i += 1) {
    const sm = criticObj.smells[i];
    const blocking = criticObj.position === "oppose";
    criticItems.push({
      axis: "critic",
      axisLabel: "Critique",
      id: `SM-${i + 1}`,
      severity: blocking ? "important" : "nit",
      blocking,
      category: sm.kind || "smell",
      title: sm.kind || "Structural smell",
      detail: sm.detail || "",
      evidence: criticObj.strongestObjection || "",
      suggestedFix: criticObj.simplerAlternative || "",
      ruleRef: null,
      file: sm.file || null,
      line: sm.line ?? null,
      uri: sm.uri || null,
      ...readDisplayFields(sm),
    });
  }
  if (
    criticObj.attached &&
    criticItems.length === 0 &&
    criticObj.strongestObjection &&
    criticObj.position !== "no-objection"
  ) {
    const blocking = criticObj.position === "oppose";
    criticItems.push({
      axis: "critic",
      axisLabel: "Critique",
      id: "CRITIC-1",
      severity: blocking ? "important" : "nit",
      blocking,
      category: "architecture",
      title: criticObj.strongestObjection,
      detail: "",
      evidence: criticObj.assumptionsIntroduced.join("; "),
      suggestedFix: criticObj.simplerAlternative || "",
      ruleRef: null,
      file: null,
      line: null,
      uri: null,
    });
  }
  items.push(...criticItems);

  for (const f of securityObj.findings) {
    items.push({
      axis: "security",
      axisLabel: "Security",
      id: f.id,
      severity: f.severity,
      blocking: f.severity === "important",
      category: f.category,
      title: f.claim,
      detail: "",
      evidence: f.evidence || "",
      suggestedFix: f.suggestedFix || "",
      ruleRef: f.ruleRef || null,
      file: f.file || null,
      line: f.line || 1,
      uri: f.uri || null,
      ...readDisplayFields(f),
    });
  }

  const axes = {
    verifier: {
      key: "verifier",
      label: "Verifier",
      attached: verifierObj.attached,
      status: verifierObj.attached ? verifierObj.verdict || "PENDING" : "NOT RUN",
      tone: verifierObj.attached ? verifierObj.verdictTone : "neutral",
      stale: verifierObj.stale,
      verifiedHead: verifierObj.verifiedHead,
      reportFile: verifierObj.reportFile,
      blockingCount: verifierObj.counts.important,
      totalCount: verifierObj.counts.all,
      summary:
        verifierObj.summary ||
        (verifierObj.attached
          ? `${verifierObj.counts.important} important · ${verifierObj.counts.nit} nit`
          : "Not run yet"),
      plainSummary: verifierObj.plainSummary,
    },
    critic: {
      key: "critic",
      label: "Critique",
      attached: criticObj.attached,
      status: criticObj.attached ? criticObj.position || "PENDING" : "NOT RUN",
      tone: criticObj.attached ? criticObj.tone : "neutral",
      stale: criticObj.stale,
      verifiedHead: criticObj.headSha,
      reportFile: criticObj.reportFile,
      blockingCount: criticObj.position === "oppose" ? Math.max(1, criticItems.length) : 0,
      totalCount: criticItems.length,
      summary:
        criticObj.strongestObjection ||
        (criticObj.attached
          ? `Cost ${criticObj.maintainabilityCost || "n/a"} · ${criticObj.smells.length} smell(s)`
          : "Adversarial design audit"),
      plainSummary: criticObj.plainSummary,
    },
    security: {
      key: "security",
      label: "Security",
      attached: securityObj.attached,
      status: securityObj.attached ? securityObj.verdict || "PENDING" : "OPTIONAL",
      tone: securityObj.attached ? securityObj.tone : "neutral",
      stale: securityObj.stale,
      verifiedHead: securityObj.headSha,
      reportFile: securityObj.reportFile,
      blockingCount: securityObj.importantCount,
      totalCount: securityObj.counts.all,
      summary:
        securityObj.summary ||
        (securityObj.attached
          ? `${securityObj.importantCount} important · ${securityObj.counts.all} total`
          : "Conditional trust audit"),
      plainSummary: securityObj.plainSummary,
    },
  };

  const blockingCount = items.filter((item) => item.blocking).length;
  return {
    attachedAxesCount: [verifierObj.attached, criticObj.attached, securityObj.attached].filter(Boolean).length,
    blockingCount,
    advisoryCount: Math.max(0, items.length - blockingCount),
    totalCount: items.length,
    hasStaleAxis: Boolean(verifierObj.stale || criticObj.stale || securityObj.stale),
    axes,
    items,
  };
}

/**
 * Builds the dossier view model consumed by both the MCP inline PR Dossier card and the Timeline sidecar view.
 */
export function buildDossierViewModel({
  evidence,
  findingsDoc = null,
  critiqueDoc = null,
  securityFindingsDoc = null,
  prReviewUri = null,
} = {}) {
  if (!evidence) return null;

  const freshness = evidence.freshness ?? "missing_receipts";
  const isFresh = freshness === "fresh" || freshness === "fresh_rebase_patch_id";
  const shortHead = evidence.headSha ? String(evidence.headSha).slice(0, 7) : "none";
  const riskTier = Number(evidence.riskTier ?? 1);
  const riskLabel = evidence.riskLabel ?? "medium";
  const ra = evidence.riskAssessment ?? null;
  const rawSignals = Array.isArray(ra?.signals) ? ra.signals : [];
  const verifierStale = Boolean(evidence.verifier?.stale);
  const allFindings = Array.isArray(findingsDoc?.findings) ? findingsDoc.findings : [];
  const importantCount = findingsDoc
    ? allFindings.filter((f) => f.severity === "important").length
    : Number(evidence.verifier?.importantCount ?? 0);
  const nitCount = findingsDoc ? allFindings.filter((f) => f.severity === "nit").length : 0;
  const preExistingCount = findingsDoc
    ? allFindings.filter((f) => f.severity === "pre_existing").length
    : 0;
  const reviewViolations = findingsDoc?.reviewMdCompliance?.violations ?? [];
  const reviewViolationCount = findingsDoc
    ? reviewViolations.length
    : Number(evidence.verifier?.reviewViolationCount ?? 0);
  const delta = evidence.assertionDelta ?? {};
  const added = Number(delta.added ?? 0);
  const removed = Number(delta.removed ?? 0);
  const basePolicy = evidence.baseReviewPolicy ?? {};

  const evProve = evidence.proveTest ?? null;
  const proveAttached = Boolean(evProve?.attached);
  const proveStatus = proveAttached ? evProve.status ?? null : null;
  const proveStale = Boolean(evProve?.stale);
  const proveTone =
    !proveAttached
      ? "neutral"
      : proveStatus === "FAILED"
        ? "err"
        : proveStale
          ? "warn"
          : proveStatus === "PROVEN"
            ? "ok"
            : "warn";

  const evCritic = critiqueDoc ?? (evidence.critic?.attached ? evidence.critic : null);
  const criticAttached = Boolean(evCritic);
  const criticPosition = criticAttached ? evCritic.position ?? null : null;
  const criticStale = Boolean(evidence.critic?.stale);
  const criticTone =
    !criticAttached
      ? "neutral"
      : criticPosition === "oppose"
        ? "err"
        : criticStale
          ? "warn"
          : criticPosition === "no-objection"
            ? "ok"
            : "warn";

  const evSec = securityFindingsDoc ?? (evidence.security?.attached ? evidence.security : null);
  const securityAttached = Boolean(evSec);
  const securityVerdict = securityAttached ? evSec.verdict ?? null : null;
  const securityStale = Boolean(evidence.security?.stale);
  const securityAllFindings = Array.isArray(securityFindingsDoc?.findings) ? securityFindingsDoc.findings : [];
  const securityImportantCount = securityFindingsDoc
    ? securityAllFindings.filter((f) => f.severity === "important").length
    : Number(evidence.security?.importantCount ?? 0);
  const securityNitCount = securityFindingsDoc
    ? securityAllFindings.filter((f) => f.severity === "nit").length
    : 0;
  const securityTone =
    !securityAttached
      ? "neutral"
      : securityVerdict === "FAIL" || securityImportantCount > 0
        ? "err"
        : securityStale
          ? "warn"
          : securityVerdict === "PASS" || securityVerdict === "PASS_WITH_NOTES"
            ? "ok"
            : "warn";

  const backPressure = {
    factoryEnabled: Boolean(evidence.backPressure?.factoryEnabled),
    pendingHumanReviews: evidence.backPressure?.pendingHumanReviews ?? null,
    maxPendingHumanReviews: Number(evidence.backPressure?.maxPendingHumanReviews ?? 3),
    queueFull: Boolean(evidence.backPressure?.queueFull),
  };

  const anyAxisStale = Boolean(verifierStale || proveStale || criticStale || securityStale);
  const proveBlocked = Boolean(proveAttached && proveStatus === "FAILED");
  const criticBlocked = Boolean(criticAttached && criticPosition === "oppose");
  const securityBlocked = Boolean(securityAttached && (securityImportantCount > 0 || securityVerdict === "FAIL"));
  const missingRequiredProveTest = Boolean(
    Array.isArray(ra?.missingMitigations) && ra.missingMitigations.includes("prove_test_proven"),
  );

  const hasDefect = Boolean(
    importantCount > 0 ||
      findingsDoc?.verdict === "FAIL" ||
      reviewViolationCount > 0 ||
      basePolicy.modifiedInPr ||
      basePolicy.riskPolicyModifiedInPr ||
      delta.flagged ||
      proveBlocked ||
      criticBlocked ||
      securityBlocked ||
      rawSignals.some((s) => DEFECT_SIGNAL_IDS.has(s.id)),
  );
  const readyToShip = Boolean(
    !hasDefect &&
      !anyAxisStale &&
      !missingRequiredProveTest &&
      !backPressure.queueFull &&
      isFresh &&
      (evidence.autoMergeEligible === true ||
        (riskTier === 0 &&
          findingsDoc &&
          (findingsDoc.verdict === "PASS" || findingsDoc.verdict === "PASS_WITH_NOTES") &&
          (!ra || ra.residual === "low"))),
  );

  const decBase = resolveDecisionMode({
    hasDefect,
    verifierStale: anyAxisStale,
    isFresh,
    readyToShip,
  });

  const { tierByFile, linkByFile, signalsByFile } = buildFileMetaLookup(evidence, findingsDoc);

  const signals = rawSignals.map((sig) => {
    const tone = DEFECT_SIGNAL_IDS.has(sig.id)
      ? "err"
      : GATE_SIGNAL_IDS.has(sig.id)
        ? "warn"
        : "neutral";
    const badge = tone === "err" ? "FAIL" : tone === "warn" ? "GATE" : "INFO";
    const evText = String(sig.evidence ?? "");
    let matchedLink = null;
    for (const [rel, link] of linkByFile.entries()) {
      if (evText.includes(rel)) {
        matchedLink = link;
        break;
      }
    }
    return {
      id: sig.id,
      tone,
      badge,
      weight: Number(sig.weight ?? 0),
      evidence: evText,
      file: matchedLink?.path ?? null,
      line: matchedLink?.line ?? null,
      uri: matchedLink?.uri ?? null,
    };
  });

  const assertionSummary = {
    added,
    removed,
    net: added - removed,
    weakeningRatio: Number(delta.weakeningRatio ?? 0),
    maxAllowedRatio: Number(delta.maxAllowedRatio ?? 0.25),
    flagged: Boolean(delta.flagged),
    flaggedFiles: (delta.flaggedFiles ?? []).map((rel) => {
      const link = linkByFile.get(rel);
      return {
        path: rel,
        line: link?.line ?? 1,
        uri: link?.uri ?? null,
      };
    }),
  };

  const guardrails = buildGuardrailRows({
    evidence,
    findingsDoc,
    isFresh,
    verifierStale,
    importantCount,
    reviewViolationCount,
    signals,
    assertionSummary,
  });

  const clusters = Array.isArray(evidence.clusters) ? evidence.clusters : [];
  let totalFiles = 0;
  let totalAdditions = 0;
  let totalDeletions = 0;
  const reviewFirst = [];
  const remainingClusters = [];

  for (const cl of clusters) {
    const files = Array.isArray(cl.files) ? cl.files : [];
    totalFiles += files.length;
    totalAdditions += Number(cl.additions ?? 0);
    totalDeletions += Number(cl.deletions ?? 0);

    const restFiles = [];
    for (const rel of files) {
      const link = linkByFile.get(rel);
      const stat = cl.fileStats?.[rel] ?? {};
      const item = {
        path: rel,
        line: link?.line ?? cl.firstLines?.[rel] ?? stat.firstLine ?? 1,
        uri: link?.uri ?? null,
        additions: Number(link?.additions ?? stat.additions ?? 0),
        deletions: Number(link?.deletions ?? stat.deletions ?? 0),
        tier: tierByFile.has(rel) ? tierByFile.get(rel) : Math.min(riskTier, 1),
        signals: signalsByFile.get(rel) ?? [],
      };
      if (item.tier >= 2 || item.signals.length > 0) {
        reviewFirst.push(item);
      } else {
        restFiles.push(item);
      }
    }
    if (restFiles.length > 0) {
      remainingClusters.push({
        id: cl.id,
        title: cl.title || cl.id,
        additions: restFiles.reduce((s, f) => s + f.additions, 0),
        deletions: restFiles.reduce((s, f) => s + f.deletions, 0),
        files: restFiles,
      });
    }
  }

  reviewFirst.sort(
    (a, b) =>
      b.tier - a.tier ||
      b.signals.length - a.signals.length ||
      a.path.localeCompare(b.path),
  );

  const govSignal = signals.find((s) => s.id === "touches_governance");
  const defectSignal = signals.find((s) => s.tone === "err");
  let headline;
  let why;
  let next;
  let primaryAction;

  if (decBase.mode === "defect_blocked") {
    headline =
      importantCount > 0
        ? `Action needed: ${importantCount} important finding${importantCount === 1 ? "" : "s"}`
        : securityBlocked
          ? `Action needed: security auditor blocked (${securityImportantCount} important)`
          : criticBlocked
            ? "Action needed: design-critic opposed this PR"
            : proveBlocked
              ? "Action needed: prove-test FAILED"
              : "Action needed: red-flag guardrail tripped";
    why =
      findingsDoc?.summary && importantCount > 0
        ? findingsDoc.summary
        : securityBlocked
          ? evSec?.summary || `Security auditor reported ${securityImportantCount} important finding(s).`
          : criticBlocked
            ? evCritic?.strongestObjection || "Adversarial design-critic opposed this PR."
            : proveBlocked
              ? evProve?.reason || "Targeted test still passed after reverting non-test implementation changes."
              : defectSignal?.evidence ||
                (basePolicy.modifiedInPr
                  ? "Base REVIEW.md was modified inside this PR."
                  : basePolicy.riskPolicyModifiedInPr
                    ? ".agents/risk-policy.json was modified inside this PR."
                    : "A blocking risk signal fired on this diff.");
    const round = Number(evidence.reviewRound ?? 0);
    const maxRounds = Number(evidence.maxReviewRounds ?? 3);
    next =
      round >= maxRounds
        ? `Review round limit reached (${round}/${maxRounds}). Stop and ask a human to approve another fix round.`
        : evidence.roundState === "escalated" || securityVerdict === "ESCALATE_HUMAN"
          ? "The review was escalated. Stop and ask a human to approve another fix round."
          : importantCount > 0 || securityBlocked
            ? "Fix the verified important findings and re-run /pre-pr on HEAD."
            : "Resolve the failing guardrail above and re-run verification on HEAD.";
    primaryAction =
      importantCount > 0
        ? { id: "fix_important", label: `Fix ${importantCount} important` }
        : prReviewUri
          ? { id: "open_pr_review", label: "Open pr-review.md" }
          : { id: "rerun_pre_pr", label: "Re-run /pre-pr" };
  } else if (decBase.mode === "stale_evidence") {
    const staleAxes = [
      verifierStale ? "pr-verifier" : null,
      proveStale ? "prove-test" : null,
      criticStale ? "design-critic" : null,
      securityStale ? "security-auditor" : null,
    ].filter(Boolean);
    headline =
      staleAxes.length > 0
        ? `Proof behind HEAD: re-run ${staleAxes.join(", ")}`
        : "Verification needed on current HEAD";
    why =
      staleAxes.length > 0
        ? `Attached ${staleAxes.join(", ")} output verified an earlier commit, not HEAD ${shortHead}.`
        : `Freshness is ${freshness}; no passing HEAD verification receipt is recorded yet.`;
    next = "Run /pre-pr to refresh receipts and review axes on HEAD.";
    primaryAction = { id: "rerun_pre_pr", label: "Re-run /pre-pr" };
  } else if (decBase.mode === "ready_to_ship") {
    headline = evidence.autoMergeEligible
      ? evidence.autoMerge?.mode === "earned_trust_l3"
        ? "Ready to ship: Auto-Merge L3 (0 findings)"
        : "Ready to ship: Tier 0 auto-eligible (0 findings)"
      : "Ready to ship: verified clean (0 findings)";
    why =
      findingsDoc?.summary ||
      `All ${pluralFilesLabel(totalFiles)} verified clean on HEAD ${shortHead}.`;
    next = "Open pr-review.md or proceed to merge.";
    primaryAction = prReviewUri
      ? { id: "open_pr_review", label: "Open pr-review.md" }
      : { id: "attach_context", label: "Attach summary to chat" };
  } else {
    const defectNote = findingsDoc
      ? "0 defects found"
      : "verifier pending";
    headline = `Human review required: Policy Gate (${defectNote})`;
    why = govSignal
      ? govSignal.evidence
      : findingsDoc?.verdict === "ESCALATE_HUMAN"
        ? findingsDoc.summary
        : `Tier ${riskTier} (${riskLabel}) changes require human review before merge.`;
    next =
      reviewFirst.length > 0
        ? `Inspect the ${pluralFilesLabel(reviewFirst.length)} pinned under Review First, then approve or merge.`
        : "Inspect the changed clusters below, then approve or merge.";
    primaryAction = prReviewUri
      ? { id: "open_pr_review", label: "Open pr-review.md" }
      : { id: "attach_context", label: "Attach summary to chat" };
  }

  const inherentScore = Number(ra?.inherentScore ?? ra?.score ?? 0);
  const residualScore = Number(ra?.score ?? 0);
  const residualLabel = ra?.residual ?? (decBase.mode === "ready_to_ship" ? "low" : "medium");
  const fallbackRollback =
    shortHead !== "none" ? `git revert ${shortHead}` : "git revert HEAD";
  const rollbackPlan =
    evidence.intent?.rollbackPlan || ra?.rollback?.plan || fallbackRollback;

  const verdict = findingsDoc?.verdict ?? null;
  const verdictTone =
    verdict === "FAIL"
      ? "err"
      : verdict === "PASS" || verdict === "PASS_WITH_NOTES"
        ? "ok"
        : verdict === "ESCALATE_HUMAN"
          ? "warn"
          : "neutral";

  const tc = evidence.trustContext ?? null;
  const trustSummary = tc
    ? {
        category: tc.category,
        level: Number(tc.level ?? 0),
        ceiling: Number(tc.ceiling ?? 2),
        score: Number(tc.score ?? 0),
        merges: Number(tc.merges ?? 0),
        minMergesForL3: Number(tc.minMergesForL3 ?? 0),
        targetLabel: tc.category === "governance" ? "L2 cap" : "L3",
        line: `Agent Trust: ${tc.category} L${tc.level}/${tc.category === "governance" ? "L2 cap" : "L3"} (T ${Number(tc.score ?? 0).toFixed(2)}, ceiling L${tc.ceiling}, ${tc.merges}/${tc.minMergesForL3} merges)`,
        autoMergeMode: evidence.autoMerge?.mode ?? null,
        autoMergeReason: evidence.autoMerge?.reason ?? null,
      }
    : null;

  const verifierObj = {
    attached: Boolean(findingsDoc),
    verdict,
    verdictTone,
    summary: findingsDoc?.summary ?? null,
    plainSummary: readDisplayText(findingsDoc?.plainSummary),
    stale: verifierStale,
    verifiedHead: evidence.verifier?.headSha
      ? String(evidence.verifier.headSha).slice(0, 7)
      : null,
    reportFile: evidence.reportFiles?.verifier ?? null,
    reviewMdChecked: Boolean(findingsDoc?.reviewMdCompliance?.checked),
    reviewMdViolations: reviewViolations,
    counts: {
      all: allFindings.length,
      important: importantCount,
      nit: nitCount,
      pre_existing: preExistingCount,
    },
    findings: allFindings,
    dropped: Array.isArray(findingsDoc?.dropped) ? findingsDoc.dropped : [],
  };
  const criticObj = {
    attached: criticAttached,
    position: criticPosition,
    tone: criticTone,
    stale: criticStale,
    headSha: evCritic?.headSha ? String(evCritic.headSha).slice(0, 7) : null,
    reportFile: evidence.reportFiles?.critic ?? null,
    strongestObjection: evCritic?.strongestObjection ?? null,
    plainSummary: readDisplayText(evCritic?.plainSummary),
    assumptionsIntroduced: Array.isArray(evCritic?.assumptionsIntroduced)
      ? evCritic.assumptionsIntroduced
      : [],
    maintainabilityCost: evCritic?.maintainabilityCost ?? null,
    simplerAlternative: evCritic?.simplerAlternative ?? null,
    wouldStrangerUnderstand:
      typeof evCritic?.wouldStrangerUnderstand === "boolean" ? evCritic.wouldStrangerUnderstand : null,
    smells: Array.isArray(critiqueDoc?.smells)
      ? critiqueDoc.smells
      : Array.isArray(evCritic?.smells)
        ? evCritic.smells
        : [],
  };
  const securityObj = {
    attached: securityAttached,
    verdict: securityVerdict,
    tone: securityTone,
    stale: securityStale,
    headSha: evSec?.headSha ? String(evSec.headSha).slice(0, 7) : null,
    reportFile: evidence.reportFiles?.security ?? null,
    summary: evSec?.summary ?? null,
    plainSummary: readDisplayText(evSec?.plainSummary),
    importantCount: securityImportantCount,
    counts: {
      all: securityFindingsDoc ? securityAllFindings.length : Number(evidence.security?.totalFindings ?? 0),
      important: securityImportantCount,
      nit: securityNitCount,
    },
    findings: securityAllFindings,
  };
  const reviewSummary = buildReviewSummary({ verifierObj, criticObj, securityObj });

  return {
    header: {
      riskTier,
      riskLabel,
      freshness,
      freshnessTone: freshnessToneFor(freshness),
      shortHead,
      branchName: evidence.branchName ?? null,
      reviewRound: Number(evidence.reviewRound ?? 0),
      maxReviewRounds: Number(evidence.maxReviewRounds ?? 3),
      roundState: evidence.roundState ?? "pending",
    },
    decision: {
      ...decBase,
      headline,
      why,
      next,
      inherentScore,
      residualScore,
      residual: residualLabel,
      primaryAction,
    },
    trustSummary,
    intentStrip: {
      declared: Boolean(evidence.intent),
      goal: evidence.intent?.goal ?? null,
      inScope: evidence.intent ? Boolean(evidence.intent.inScope) : null,
      driftedCount: evidence.intent?.driftedFiles?.length ?? 0,
      rollbackPlan,
    },
    assertionSummary,
    signals,
    guardrails,
    reading: {
      totalFiles,
      totalAdditions,
      totalDeletions,
      reviewFirst,
      remainingClusters,
      remainingFileCount: Math.max(0, totalFiles - reviewFirst.length),
    },
    verifier: verifierObj,
    proveTest: {
      attached: proveAttached,
      status: proveStatus,
      tone: proveTone,
      stale: proveStale,
      reason: evProve?.reason ?? "",
      headSha: evProve?.headSha ? String(evProve.headSha).slice(0, 7) : null,
      implCount: Array.isArray(evProve?.implPaths) ? evProve.implPaths.length : 0,
      testCount: Array.isArray(evProve?.testPaths) ? evProve.testPaths.length : 0,
    },
    critic: criticObj,
    security: securityObj,
    reviewSummary,
    missingMitigations: Array.isArray(ra?.missingMitigations) ? ra.missingMitigations : [],
    backPressure,
    actions: {
      canOpenPrReview: Boolean(prReviewUri),
      prReviewUri: prReviewUri ?? null,
      canFixImportant: importantCount > 0,
      needsRerun: anyAxisStale || !isFresh,
      rollbackCommand: rollbackPlan,
    },
  };
}

const REVIEW_REPORT_SPECS = Object.freeze({
  findings: { fileName: "findings.json", validate: (doc) => validateFindingsDocument(doc, { requireHeadSha: true }) },
  critique: { fileName: "critique.json", validate: validateCritiqueDocument },
  security: { fileName: "security-findings.json", validate: (doc) => validateFindingsDocument(doc, { requireHeadSha: true }) },
});

function assertSafeTrustTarget(targetPath) {
  try {
    if (fs.lstatSync(targetPath).isSymbolicLink()) {
      throw new Error(`Refusing symlink target inside trustDir: ${path.basename(targetPath)}`);
    }
  } catch (err) {
    if (err?.code !== "ENOENT") throw err;
  }
}

/**
 * Validates and atomically writes a Stage 5 report (`findings.json`, `critique.json`, or
 * `security-findings.json`) into the active trust directory, optionally syncing a verifier receipt.
 */
export function persistReviewReport({
  kind,
  report,
  workspaceDir = process.cwd(),
  artifactDir = null,
  recordReceipt = true,
} = {}) {
  const resolvedRoot = path.resolve(workspaceDir || process.cwd());
  const scope = resolveEnrolledWorkspaceScope(resolvedRoot, { checkEnrollment: false });
  if (scope.kind === "non_repo") {
    throw new Error(`persistReviewReport(${kind || "unknown"}) requires an active git repository`);
  }
  const spec = REVIEW_REPORT_SPECS[kind];
  if (!spec) {
    throw new Error(`Invalid review report kind "${kind}": expected findings, critique, or security`);
  }
  const errors = spec.validate(report);
  if (errors.length > 0) {
    throw new Error(`Invalid ${spec.fileName}: ${errors.join("; ")}`);
  }
  const trustDir = resolveTrustDir({ workspaceDir: resolvedRoot, artifactDir: artifactDir || null });
  if (!trustDir) {
    throw new Error("Could not resolve active trust directory");
  }
  fs.mkdirSync(trustDir, { recursive: true });
  const targetPath = path.join(trustDir, spec.fileName);
  assertSafeTrustTarget(targetPath);
  const tmpPath = path.join(
    trustDir,
    `${spec.fileName}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
  );
  fs.writeFileSync(tmpPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, targetPath);

  if (kind === "findings" && recordReceipt !== false) {
    recordVerifierReceipt({
      trustDir,
      conversationId: "pr-verifier",
      headSha: report.headSha?.trim() || readHeadShaFast(resolvedRoot),
      verdict: report.verdict,
      findingsPath: targetPath,
    });
  }

  const status = kind === "critique" ? report.position : report.verdict;
  const blockingCount =
    kind === "critique"
      ? report.position === "oppose"
        ? Math.max(1, report.smells.length)
        : 0
      : report.findings.filter((f) => f.severity === "important").length;

  return {
    ok: true,
    kind,
    fileName: spec.fileName,
    status,
    blockingCount,
    targetPath,
  };
}

function toDossierFileUrl(absPath, line = 1) {
  const numericLine = Number(line);
  const safeLine = Number.isInteger(numericLine) && numericLine >= 1 ? numericLine : 1;
  return `${pathToFileURL(path.resolve(absPath)).href}#L${safeLine}`;
}

function toContainedFileUrl(rootDir, relPath, line = 1) {
  if (!relPath || typeof relPath !== "string") return null;
  const resolved = path.resolve(rootDir, relPath);
  const rel = path.relative(rootDir, resolved);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null;
  const numericLine = Number(line);
  const safeLine = Number.isInteger(numericLine) && numericLine >= 1 ? numericLine : 1;
  return `${pathToFileURL(resolved).href}#L${safeLine}`;
}

/**
 * Enriches cluster, finding, and critique smell file links with clickable `file://` URIs and builds the dossier view model.
 */
export function buildEnrichedDossierViewModel({
  workspaceDir,
  result,
  findingsDoc = result?.findingsDoc ?? null,
  critiqueDoc = result?.critiqueDoc ?? null,
  securityFindingsDoc = result?.securityFindingsDoc ?? null,
  artifactDir = null,
} = {}) {
  const rootDir = path.resolve(workspaceDir || process.cwd());
  const evidence = result?.evidence ?? {};
  const clustersWithUris = (evidence.clusters ?? []).slice(0, 40).map((c) => ({
    ...c,
    fileLinks: (c.files ?? []).slice(0, 50).map((rel) => {
      const stat = c.fileStats?.[rel] ?? {};
      const line = c.firstLines?.[rel] ?? stat.firstLine ?? 1;
      return {
        path: rel,
        line,
        additions: Number(stat.additions ?? 0),
        deletions: Number(stat.deletions ?? 0),
        uri: toContainedFileUrl(rootDir, rel, line),
      };
    }),
  }));
  const enrichFindingsDoc = (doc) =>
    doc
      ? {
          ...doc,
          findings: Array.isArray(doc.findings)
            ? doc.findings.slice(0, 100).map((f) => ({
                ...f,
                uri: f.file ? toContainedFileUrl(rootDir, f.file, f.line || 1) : null,
              }))
            : [],
        }
      : null;

  const enrichedFindingsDoc = enrichFindingsDoc(findingsDoc);
  const enrichedSecurityDoc = enrichFindingsDoc(securityFindingsDoc);
  const enrichedCritiqueDoc = critiqueDoc
    ? {
        ...critiqueDoc,
        smells: Array.isArray(critiqueDoc.smells)
          ? critiqueDoc.smells.slice(0, 100).map((sm) => ({
              ...sm,
              uri: sm.file ? toContainedFileUrl(rootDir, sm.file, sm.line || 1) : null,
            }))
          : [],
      }
    : null;
  const prReviewFile = artifactDir ? path.join(artifactDir, "pr-review.md") : null;
  const prReviewUri = prReviewFile && fs.existsSync(prReviewFile) ? toDossierFileUrl(prReviewFile, 1) : null;
  const enrichedEvidence = { ...evidence, clusters: clustersWithUris };
  const viewModel = buildDossierViewModel({
    evidence: enrichedEvidence,
    findingsDoc: enrichedFindingsDoc,
    critiqueDoc: enrichedCritiqueDoc,
    securityFindingsDoc: enrichedSecurityDoc,
    prReviewUri,
  });

  return {
    evidence: enrichedEvidence,
    findingsDoc: enrichedFindingsDoc,
    critiqueDoc: enrichedCritiqueDoc,
    securityFindingsDoc: enrichedSecurityDoc,
    prReviewUri,
    viewModel,
  };
}
