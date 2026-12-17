import crypto from "node:crypto";
import path from "node:path";
import { canonicalJson, verifyBundleEnvelopeHeadSha } from "../canonical-json.mjs";
import { runArchitectureAudit } from "./audit.mjs";
import { buildEnrichedDossierViewModel, compilePrDossier } from "./dossier.mjs";

export { canonicalJson };

function toFileUrl(absPath, line = 1) {
  const normalized = path.resolve(absPath).replace(/\\/g, "/");
  const prefix = normalized.startsWith("/") ? "file://" : "file:///";
  return `${prefix}${normalized}#L${line}`;
}

/**
 * Compiles the enriched PR review dossier payload shared across MCP tools, `--format html`, and `.astack-proof`.
 */
export function buildDossierPayload({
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
  const workspaceDir = path.resolve(cwd);
  const result = compilePrDossier({
    cwd: workspaceDir,
    baseRef,
    headRef,
    artifactDir,
    findingsPath,
    critiquePath,
    securityFindingsPath,
    pendingHumanReviews,
    unattended,
    screenshots,
    outPath,
    format,
    proofManifestPath,
    statechartPath,
    featureMapDir,
    repoUrl,
    mergeBodyPath,
    dataDir,
    conversationId,
    writeEvidence,
  });

  const {
    evidence: enrichedEvidence,
    findingsDoc: enrichedFindingsDoc,
    critiqueDoc,
    securityFindingsDoc: enrichedSecurityDoc,
    viewModel,
  } = buildEnrichedDossierViewModel({
    workspaceDir,
    result,
    findingsDoc: result.findingsDoc ?? null,
    critiqueDoc: result.critiqueDoc ?? null,
    securityFindingsDoc: result.securityFindingsDoc ?? null,
    artifactDir,
  });

  return {
    markdown: result.markdown,
    evidencePath: result.evidencePath,
    outPath: result.outPath,
    payload: {
      workspaceDir,
      evidencePath: result.evidencePath,
      evidence: enrichedEvidence,
      findingsDoc: enrichedFindingsDoc,
      critiqueDoc,
      securityFindingsDoc: enrichedSecurityDoc,
      viewModel,
    },
  };
}

/**
 * Formats a concise Markdown summary of an architecture audit report for text/noscript fallback.
 */
export function renderAuditMarkdownFallback(report, workspaceDir) {
  const s = report.summary;
  const lines = [
    `# Architecture Audit (${report.ok ? "PASS" : "VIOLATIONS FOUND"})`,
    "",
    `- Workspace: \`${workspaceDir}\``,
    `- Boundaries config: ${report.boundariesPresent ? "present" : "absent"}`,
    `- Files scanned: ${s.filesScanned}`,
    `- Boundary violations: ${s.boundaryViolations}`,
    `- Banned pattern hits: ${s.bannedHits}`,
    `- Shallow module warnings: ${s.shallowModules}`,
    `- Gardening hits: ${s.gardeningHits}`,
  ];
  for (const v of (report.boundaryViolations || []).slice(0, 25)) {
    lines.push(`- [BOUNDARY] ${v.file}: ${v.detail}`);
  }
  for (const b of (report.bannedHits || []).slice(0, 25)) {
    lines.push(`- [BANNED] ${b.file}: ${b.detail}`);
  }
  for (const m of (report.shallowModules || []).slice(0, 25)) {
    lines.push(`- [SHALLOW] ${m.file}: ${m.reason}`);
  }
  for (const g of (report.gardeningHits || []).slice(0, 25)) {
    lines.push(`- [GARDEN:${g.id}] ${g.file}:${g.line} ${g.snippet}`);
  }
  return lines.join("\n");
}

/**
 * Runs and shapes the architecture audit payload shared across MCP tools and `--format html`.
 */
export function buildAuditPayload({ cwd = process.cwd(), includeUris = true } = {}) {
  const workspaceDir = path.resolve(cwd);
  const report = runArchitectureAudit({ cwd: workspaceDir });
  const mapUri = (item, line = 1) =>
    includeUris
      ? { ...item, uri: toFileUrl(path.resolve(workspaceDir, item.file), line) }
      : { ...item };

  const topology = report.topology
    ? {
        zones: (report.topology.zones || []).map((z) => ({
          ...z,
          files: (z.files || []).map((f) =>
            includeUris
              ? { path: f, uri: toFileUrl(path.resolve(workspaceDir, f), 1) }
              : { path: f },
          ),
        })),
        edges: (report.topology.edges || []).map((e) => ({
          ...e,
          samples: (e.samples || []).map((s) =>
            includeUris
              ? { ...s, uri: toFileUrl(path.resolve(workspaceDir, s.file), s.line || 1) }
              : { ...s },
          ),
        })),
      }
    : { zones: [], edges: [] };

  const payload = {
    ...report,
    workspaceDir: includeUris ? workspaceDir : ".",
    topology,
    boundaryViolations: report.boundaryViolations.slice(0, 100).map((v) => mapUri(v, 1)),
    bannedHits: report.bannedHits.slice(0, 100).map((b) => mapUri(b, 1)),
    shallowModules: report.shallowModules.slice(0, 100).map((m) => mapUri(m, 1)),
    gardeningHits: report.gardeningHits.slice(0, 100).map((g) => mapUri(g, g.line || 1)),
  };

  return {
    report,
    markdown: renderAuditMarkdownFallback(report, workspaceDir),
    payload,
  };
}

function toPosixRelative(absOrMixed, rootNorm) {
  let cleaned = String(absOrMixed).trim();
  if (/^file:\/\//i.test(cleaned)) {
    cleaned = cleaned.replace(/^file:\/\/\//i, "").replace(/^file:\/\//i, "").replace(/#L\d+$/i, "");
    if (!/^[A-Za-z]:\//.test(cleaned) && !cleaned.startsWith("/")) {
      cleaned = `/${cleaned}`;
    }
  }
  const norm = cleaned.replace(/\\/g, "/");
  const lowerNorm = norm.toLowerCase();
  const lowerRoot = rootNorm.toLowerCase();
  if (lowerNorm === lowerRoot) return ".";
  if (lowerNorm.startsWith(`${lowerRoot}/`)) {
    return norm.slice(rootNorm.length + 1) || ".";
  }
  if (/^[A-Za-z]:[/\\]/.test(cleaned) || /^\/(?:Users|home|tmp|var|opt|etc|mnt|private|Volumes|srv)\//i.test(norm)) {
    return path.posix.basename(norm) || ".";
  }
  return norm;
}

function looksLikeAbsoluteOrFilePath(str) {
  if (typeof str !== "string") return false;
  return (
    /^file:\/\//i.test(str) ||
    /^[A-Za-z]:[/\\]/.test(str) ||
    /^\/(?:Users|home|tmp|var|opt|etc|mnt|private|Volumes|srv|root)\//i.test(str)
  );
}

/**
 * Resolves a Windows or POSIX workspace path cleanly regardless of the host OS.
 */
function normalizeWorkspaceRoot(workspaceDir) {
  const raw = typeof workspaceDir === "string" && workspaceDir.trim() ? workspaceDir.trim() : process.cwd();
  if (/^[A-Za-z]:[/\\]/.test(raw)) {
    return path.win32.resolve(raw).replace(/\\/g, "/").replace(/\/+$/, "");
  }
  if (/^\/(?!\/)/.test(raw)) {
    const resolved = path.posix.resolve(raw);
    return resolved.length > 1 ? resolved.replace(/\/+$/, "") : resolved;
  }
  const resolved = path.resolve(raw).replace(/\\/g, "/");
  return resolved.length > 1 ? resolved.replace(/\/+$/, "") : resolved;
}

/** Fields that only make sense on this machine. Dropped by name, because a path can have any prefix or contain spaces. */
const MACHINE_LOCAL_KEYS = new Set(["localPath", "findingsPath", "critiquePath"]);

/**
 * Recursively strips machine-local absolute paths and `file://` URIs from an exported payload.
 */
export function sanitizePortableData(value, workspaceDir) {
  const rootNorm = normalizeWorkspaceRoot(workspaceDir);
  const rootBackslash = rootNorm.replace(/\//g, "\\");
  const hasRootPrefix = Boolean(rootNorm && rootNorm !== "/");
  const rootRe = hasRootPrefix ? new RegExp(rootNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi") : null;
  const rootBackslashRe = hasRootPrefix
    ? new RegExp(rootBackslash.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")
    : null;

  const walk = (node, key = "") => {
    if (node === null || node === undefined) return node;
    if (typeof node === "string") {
      if ((key === "uri" || /Uri$/i.test(key)) && looksLikeAbsoluteOrFilePath(node)) {
        return null;
      }
      let out = hasRootPrefix ? node.replace(rootRe, ".").replace(rootBackslashRe, ".") : node;
      out = out.replace(/file:\/\/\/?[A-Za-z]:\/[^\s"')`]+/gi, (m) => toPosixRelative(m, rootNorm));
      out = out.replace(/file:\/\/\/(?:Users|home|tmp|var|opt|private|Volumes)\/[^\s"')`]+/gi, (m) =>
        toPosixRelative(m, rootNorm),
      );
      out = out.replace(/[A-Za-z]:\\[^\s"')`]+/g, (m) => toPosixRelative(m, rootNorm));
      out = out.replace(/(^|[\s"'(=`])([A-Za-z]:\/[^\s"')`]+)/g, (_all, pre, p) => `${pre}${toPosixRelative(p, rootNorm)}`);
      out = out.replace(/(^|[\s"'(=])(\/(?:Users|home|tmp|var|opt|private|Volumes|root)\/[^\s"')`]+)/gi, (_all, pre, p) =>
        `${pre}${toPosixRelative(p, rootNorm)}`,
      );
      if (looksLikeAbsoluteOrFilePath(out)) {
        out = toPosixRelative(out, rootNorm);
      }
      return out;
    }
    if (Array.isArray(node)) {
      return node.map((item) => walk(item, ""));
    }
    if (typeof node === "object") {
      const next = {};
      let strippedPrReviewUri = false;
      for (const [k, v] of Object.entries(node)) {
        if (MACHINE_LOCAL_KEYS.has(k)) continue;
        if ((k === "uri" || /Uri$/i.test(k)) && typeof v === "string" && looksLikeAbsoluteOrFilePath(v)) {
          if (k === "prReviewUri") strippedPrReviewUri = true;
          continue;
        }
        next[k] = walk(v, k);
      }
      if (strippedPrReviewUri && Object.hasOwn(next, "canOpenPrReview")) {
        next.canOpenPrReview = false;
      }
      return next;
    }
    return node;
  };

  return walk(value, "");
}

/**
 * Wraps a PR dossier payload into a portable `.astack-proof` snapshot with zero local paths and a SHA-256 integrity digest.
 */
export function createProofBundle(payload, { workspaceDir = process.cwd(), headSha = null, repoName = null, now = new Date().toISOString() } = {}) {
  const sanitized = sanitizePortableData(payload, workspaceDir);
  const head =
    headSha ||
    sanitized?.evidence?.headSha ||
    sanitized?.viewModel?.header?.headSha ||
    null;
  const resolvedName = repoName || path.basename(path.resolve(workspaceDir));
  const coreData = sanitized;
  const digest = crypto
    .createHash("sha256")
    .update(canonicalJson(coreData), "utf8")
    .digest("hex");

  return {
    schemaVersion: 1,
    kind: "astack-proof",
    repoName: resolvedName,
    headSha: head,
    exportedAt: now,
    integrity: {
      algorithm: "sha256",
      digest,
    },
    data: coreData,
  };
}

/**
 * Verifies the SHA-256 canonical digest of a parsed `.astack-proof` document.
 */
export function verifyProofBundleDigest(bundle) {
  if (!bundle || typeof bundle !== "object" || bundle.kind !== "astack-proof") {
    return { valid: false, reason: "Invalid .astack-proof bundle envelope" };
  }
  if (bundle.integrity?.algorithm !== "sha256" || typeof bundle.integrity?.digest !== "string") {
    return { valid: false, reason: "Missing SHA-256 integrity metadata" };
  }
  const computed = crypto
    .createHash("sha256")
    .update(canonicalJson(bundle.data), "utf8")
    .digest("hex");
  if (computed !== bundle.integrity.digest) {
    return { valid: false, reason: "SHA-256 integrity mismatch: bundle payload was modified", computed };
  }
  const envCheck = verifyBundleEnvelopeHeadSha(bundle);
  if (!envCheck.valid) {
    return { valid: false, reason: envCheck.reason, computed };
  }
  return { valid: true, digest: computed, authenticatedHeadSha: envCheck.headSha };
}
