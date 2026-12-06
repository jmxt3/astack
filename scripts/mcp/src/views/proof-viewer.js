import { renderErrorCard } from "../dom.js";
import { render as renderDossier } from "./pr-dossier.js";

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

async function sha256HexAsync(text) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto SubtleCrypto unavailable for SHA-256 verification");
  }
  const bytes = new TextEncoder().encode(String(text));
  const digestBuf = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digestBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifySnapshotIntegrity(bundle) {
  if (!bundle || typeof bundle !== "object" || bundle.kind !== "astack-proof") {
    return { valid: false, reason: "Invalid .astack-proof bundle format." };
  }
  if (bundle.integrity?.algorithm !== "sha256" || typeof bundle.integrity?.digest !== "string") {
    return { valid: false, reason: "Missing SHA-256 integrity metadata in .astack-proof file." };
  }
  const actual = await sha256HexAsync(canonicalJson(bundle.data));
  if (actual !== bundle.integrity.digest) {
    return {
      valid: false,
      reason: `Integrity mismatch in .astack-proof bundle (expected ${bundle.integrity.digest.slice(0, 12)}, got ${actual.slice(0, 12)}).`,
    };
  }
  return { valid: true, digest: actual };
}

export async function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;

  const bundle = data?.bundle ?? (data?.kind === "astack-proof" ? data : null);
  const localHeadSha = data?.localHeadSha ?? null;

  if (!bundle) {
    renderErrorCard("AStack Proof Viewer", "No .astack-proof bundle payload provided.", targetRoot);
    return;
  }

  let verdict;
  try {
    verdict = await verifySnapshotIntegrity(bundle);
  } catch (err) {
    renderErrorCard("AStack Proof Viewer", err?.message || "SHA-256 verification failed.", targetRoot);
    return;
  }

  if (!verdict.valid) {
    renderErrorCard("AStack Proof Viewer", verdict.reason, targetRoot);
    return;
  }

  const headMatched = Boolean(
    localHeadSha &&
      bundle.headSha &&
      String(localHeadSha).trim().toLowerCase() === String(bundle.headSha).trim().toLowerCase(),
  );
  const snapshotBadge = headMatched
    ? { tone: "ok", label: "Snapshot · Live Verified" }
    : { tone: "warn", label: "Snapshot · Unverified" };

  renderDossier(targetRoot, bundle.data, actions, { snapshotBadge });
}
