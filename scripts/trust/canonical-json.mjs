/**
 * Produces deterministic canonical JSON serialization for cryptographic integrity digests.
 */
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const keys = Object.keys(value).sort();
  const parts = [];
  for (const k of keys) {
    if (value[k] === undefined) continue;
    parts.push(`${JSON.stringify(k)}:${canonicalJson(value[k])}`);
  }
  return `{${parts.join(",")}}`;
}

/**
 * Resolves the SHA-256-authenticated head commit from `bundle.data`.
 */
export function resolveAuthenticatedBundleHeadSha(bundle) {
  const rawEvidenceHead = bundle?.data?.evidence?.headSha;
  const rawHeaderHead = bundle?.data?.viewModel?.header?.headSha;
  const evidenceHead =
    typeof rawEvidenceHead === "string" && rawEvidenceHead.trim() ? rawEvidenceHead.trim() : null;
  const headerHead =
    typeof rawHeaderHead === "string" && rawHeaderHead.trim() ? rawHeaderHead.trim() : null;
  if (evidenceHead && headerHead && evidenceHead.toLowerCase() !== headerHead.toLowerCase()) {
    return { conflict: true, headSha: null };
  }
  return { conflict: false, headSha: evidenceHead || headerHead || null };
}

/**
 * Verifies that unauthenticated envelope `bundle.headSha` matches the digest-covered payload head SHA.
 */
export function verifyBundleEnvelopeHeadSha(bundle) {
  const resolved = resolveAuthenticatedBundleHeadSha(bundle);
  if (resolved.conflict) {
    return {
      valid: false,
      headSha: null,
      reason: "Conflicting headSha fields inside .astack-proof payload",
    };
  }
  const hasEnvelopeHead =
    bundle?.headSha !== undefined && bundle?.headSha !== null && String(bundle.headSha).trim() !== "";
  if (hasEnvelopeHead) {
    const envelopeHead = String(bundle.headSha).trim().toLowerCase();
    if (!resolved.headSha) {
      return {
        valid: false,
        headSha: null,
        reason: "Unauthenticated bundle.headSha present without digest-verified headSha in payload",
      };
    }
    if (envelopeHead !== resolved.headSha.toLowerCase()) {
      return {
        valid: false,
        headSha: null,
        reason: "Integrity mismatch: bundle.headSha does not match digest-verified payload headSha",
      };
    }
  }
  return { valid: true, headSha: resolved.headSha };
}
