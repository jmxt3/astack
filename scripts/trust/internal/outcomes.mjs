import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sanitizeConversationId } from "./envelope.mjs";
import { resolveEnrolledWorkspaceScope } from "./policy.mjs";
import { TRUST_CATEGORIES } from "./risk.mjs";
import { resolveGitDirs } from "./workspace-scope.mjs";

export const OUTCOME_SCORES = {
  clean: 1,
  plan_accepted: 1,
  approved_with_edits: 0.5,
  plan_revised: 0.5,
  follow_up_fix: 0.5,
  human_override: 0,
  reverted: 0,
  trunk_broken: 0,
};

export const MERGE_OUTCOMES = new Set([
  "clean",
  "approved_with_edits",
  "follow_up_fix",
  "reverted",
  "trunk_broken",
]);

export const GENESIS_HASH = "0".repeat(64);
const VALID_CATEGORIES = new Set(TRUST_CATEGORIES);
const HEX40_RE = /^[0-9a-f]{40}$/i;
const SAFE_REPO_ID_RE = /^[0-9a-f]{8,64}$/i;

export const DEFAULT_TRUST_SETTINGS = {
  schemaVersion: 1,
  updatedAt: null,
  promotionMode: "manual",
  ceilings: {
    docs: 2,
    tests: 2,
    ui: 2,
    skills: 2,
    tooling: 2,
    core: 2,
    governance: 2,
  },
  confirmedLevels: {
    docs: 0,
    tests: 0,
    ui: 0,
    skills: 0,
    tooling: 0,
    core: 0,
    governance: 0,
  },
  lastAutoPromo: null,
  categoryPolicyHashes: {},
  categoryPolicyResets: {},
};

const SLEEP_BUFFER = new Int32Array(new SharedArrayBuffer(4));

function sleepSyncMs(ms) {
  Atomics.wait(SLEEP_BUFFER, 0, 0, Math.max(1, ms));
}

function splitUncollapsedSegments(subPath) {
  return String(subPath ?? "")
    .split(/[\\/]+/)
    .filter((seg) => seg.length > 0 && seg !== ".");
}

function stripWinLongPathPrefix(targetPath) {
  return /^\\\\[?.]\\[A-Za-z]:[\\/]/.test(targetPath) ? targetPath.slice(4) : targetPath;
}

/**
 * Walks path segments left-to-right, dereferencing symlinks before folding `..`
 * so `lnk/../target` resolves `lnk` first rather than colliding lexically.
 */
export function resolveRealPathBestEffort(rawPath, maxHopsOrOptions = 40) {
  const maxHops =
    typeof maxHopsOrOptions === "number"
      ? maxHopsOrOptions
      : (maxHopsOrOptions?.maxHops ?? 40);
  const baseDirRaw = stripWinLongPathPrefix(
    typeof maxHopsOrOptions === "object" && maxHopsOrOptions?.baseDir
      ? String(maxHopsOrOptions.baseDir)
      : process.cwd(),
  );
  const realFn = fs.realpathSync.native ?? fs.realpathSync;
  const input = stripWinLongPathPrefix(String(rawPath ?? ""));

  const parsedInput = path.parse(input);
  let prefix;
  let queue;

  if (parsedInput.root) {
    prefix = path.resolve(parsedInput.root);
    queue = splitUncollapsedSegments(input.slice(parsedInput.root.length));
  } else {
    const parsedBase = path.parse(baseDirRaw);
    prefix = parsedBase.root ? path.resolve(parsedBase.root) : path.resolve(process.cwd());
    queue = [
      ...(parsedBase.root ? splitUncollapsedSegments(baseDirRaw.slice(parsedBase.root.length)) : splitUncollapsedSegments(baseDirRaw)),
      ...splitUncollapsedSegments(input),
    ];
  }

  let hops = 0;
  let idx = 0;

  while (idx < queue.length) {
    const seg = queue[idx];
    idx += 1;

    if (seg === "..") {
      const parent = path.dirname(prefix);
      prefix = parent;
      continue;
    }

    const candidate = path.join(prefix, seg);
    let lst = null;
    try {
      lst = fs.lstatSync(candidate);
    } catch (err) {
      if (err?.code === "ENOENT" || err?.code === "ENOTDIR") {
        prefix = candidate;
        continue;
      }
      return idx < queue.length ? path.join(candidate, ...queue.slice(idx)) : candidate;
    }

    if (lst.isSymbolicLink()) {
      hops += 1;
      if (hops > maxHops) {
        return idx < queue.length ? path.join(candidate, ...queue.slice(idx)) : candidate;
      }
      try {
        const rawTarget = stripWinLongPathPrefix(fs.readlinkSync(candidate));
        const parsedTarget = path.parse(rawTarget);
        const remaining = queue.slice(idx);
        if (parsedTarget.root) {
          prefix = path.resolve(parsedTarget.root);
          queue = [...splitUncollapsedSegments(rawTarget.slice(parsedTarget.root.length)), ...remaining];
        } else {
          queue = [...splitUncollapsedSegments(rawTarget), ...remaining];
        }
        idx = 0;
        continue;
      } catch {
        prefix = candidate;
        continue;
      }
    }

    try {
      prefix = realFn(candidate);
    } catch {
      prefix = candidate;
    }
  }

  return prefix;
}

function normalizePathForCompare(p) {
  return String(p ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

export function withTrustStoreLock(storeDir, lockName, fn, { timeoutMs = 4000, staleMs = 15000 } = {}) {
  fs.mkdirSync(storeDir, { recursive: true });
  const lockPath = path.join(storeDir, lockName);
  const deadline = Date.now() + timeoutMs;
  let fd = null;

  while (fd === null) {
    try {
      fd = fs.openSync(lockPath, "wx");
      fs.writeSync(fd, `${process.pid}:${Date.now()}\n`);
    } catch (err) {
      const code = err?.code;
      const isWinTransient =
        process.platform === "win32" &&
        (code === "EPERM" || code === "EBUSY" || code === "EACCES");
      if (code !== "EEXIST" && !isWinTransient) throw err;
      if (code === "EEXIST") {
        try {
          const stat = fs.statSync(lockPath);
          if (Date.now() - stat.mtimeMs > staleMs) {
            fs.unlinkSync(lockPath);
            continue;
          }
        } catch {
          if (Date.now() >= deadline) {
            throw new Error(`Timed out acquiring trust store lock ${lockName}`);
          }
          sleepSyncMs(12 + Math.floor(Math.random() * 16));
          continue;
        }
      }
      if (Date.now() >= deadline) {
        throw isWinTransient ? err : new Error(`Timed out acquiring trust store lock ${lockName}`);
      }
      sleepSyncMs(12 + Math.floor(Math.random() * 16));
    }
  }

  try {
    return fn();
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      void 0;
    }
    try {
      fs.unlinkSync(lockPath);
    } catch {
      void 0;
    }
  }
}

function renameWithRetrySync(tmpPath, targetPath) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 8; attempt++) {
    try {
      fs.renameSync(tmpPath, targetPath);
      return;
    } catch (err) {
      lastErr = err;
      if (err?.code !== "EPERM" && err?.code !== "EBUSY" && err?.code !== "EACCES") {
        break;
      }
      sleepSyncMs(12 * attempt);
    }
  }
  try {
    fs.unlinkSync(tmpPath);
  } catch {
    void 0;
  }
  throw lastErr;
}

function derivePluginDataDirFromSidecarEnv() {
  const dataDir = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (typeof dataDir !== "string" || !dataDir.trim() || dataDir.includes("${")) {
    return "";
  }
  let current = path.resolve(dataDir.trim());
  let child = "";
  while (true) {
    const parent = path.dirname(current);
    if (parent === current) break;
    if (path.basename(current) === "sidecar_data" && child && child !== "sidecar_data") {
      return path.join(parent, "plugin_data", child);
    }
    child = path.basename(current);
    current = parent;
  }
  return "";
}

/**
 * Resolves the local `${PLUGIN_DATA}` root directory without network dependencies.
 */
export function resolvePluginDataDir(options = {}) {
  const raw =
    options.dataDir ||
    process.env.ASTACK_PLUGIN_DATA ||
    process.env.ANTIGRAVITY_PLUGIN_DATA ||
    process.env.PLUGIN_DATA ||
    derivePluginDataDirFromSidecarEnv() ||
    "";
  if (typeof raw === "string" && raw.trim() && !raw.includes("${")) {
    return path.resolve(raw.trim());
  }
  return path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "astack");
}

/**
 * Resolves `${PLUGIN_DATA}/trust/<repoId>` safely after validating `repoId`.
 */
export function resolveTrustStoreDir(repoId, options = {}) {
  if (typeof repoId !== "string" || !SAFE_REPO_ID_RE.test(repoId.trim())) {
    return null;
  }
  const base = resolvePluginDataDir(options);
  return path.join(base, "trust", repoId.trim().toLowerCase());
}

/**
 * Returns true if `targetPath` points inside `${PLUGIN_DATA}/trust` (ledger or human settings store), resolving symlinks and relative workspace paths.
 */
export function isProtectedTrustStorePath(targetPath, options = {}) {
  if (typeof targetPath !== "string" || !targetPath.trim()) return false;
  const raw = stripWinLongPathPrefix(targetPath.trim());
  const resolvedBase = path.join(resolvePluginDataDir(options), "trust");
  const baseCandidates = new Set([
    normalizePathForCompare(path.resolve(resolvedBase)),
    normalizePathForCompare(resolveRealPathBestEffort(resolvedBase)),
  ]);

  const hasWorkspaceDir = typeof options.workspaceDir === "string" && options.workspaceDir.trim().length > 0;
  const rawResolved =
    !path.isAbsolute(raw) && hasWorkspaceDir
      ? path.resolve(options.workspaceDir, raw)
      : path.resolve(raw);
  const targetCandidates = [
    normalizePathForCompare(rawResolved),
    normalizePathForCompare(
      resolveRealPathBestEffort(raw, hasWorkspaceDir ? { baseDir: options.workspaceDir } : undefined),
    ),
  ];
  if (!path.isAbsolute(raw) && hasWorkspaceDir) {
    targetCandidates.push(normalizePathForCompare(path.resolve(raw)));
    targetCandidates.push(normalizePathForCompare(resolveRealPathBestEffort(raw)));
  }

  for (const target of targetCandidates) {
    for (const base of baseCandidates) {
      if (target === base || target.startsWith(`${base}/`)) {
        return true;
      }
    }
    if (/(?:^|\/)plugin[-_]data\/astack\/trust(?:\/|$)/.test(target)) {
      return true;
    }
  }
  const rawPosix = raw.replace(/\\/g, "/").toLowerCase();
  return /(?:^|\/)plugin[-_]data\/astack\/trust(?:\/|$)/.test(rawPosix);
}

function sha256Hex(text) {
  return crypto.createHash("sha256").update(String(text), "utf8").digest("hex");
}

/**
 * Verifies the SHA-256 hash chain across raw JSONL ledger lines.
 */
export function verifyLedgerChain(rawText) {
  const entries = [];
  let expectedPrev = GENESIS_HASH;
  let lineNum = 0;

  for (const rawLine of String(rawText ?? "").split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    lineNum += 1;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Malformed JSON at ledger line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    if (!parsed || typeof parsed !== "object" || parsed.prevHash !== expectedPrev) {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Hash chain mismatch at ledger line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    if (!VALID_CATEGORIES.has(parsed.category) || !Object.hasOwn(OUTCOME_SCORES, parsed.outcome)) {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Invalid category or outcome at ledger line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    if (typeof parsed.y !== "number" || !Number.isFinite(parsed.y) || parsed.y !== OUTCOME_SCORES[parsed.outcome]) {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Outcome score mismatch at ledger line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    if (!HEX40_RE.test(String(parsed.headSha ?? ""))) {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Invalid commit headSha at ledger line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    entries.push(parsed);
    expectedPrev = sha256Hex(trimmed);
  }

  return {
    ok: true,
    chainValid: true,
    brokenAtLine: null,
    reason: null,
    entries,
    lastHash: expectedPrev,
  };
}

/**
 * Reads and verifies `${PLUGIN_DATA}/trust/<repoId>/ledger.jsonl`.
 */
export function readOutcomeLedger(repoId, options = {}) {
  const storeDir = resolveTrustStoreDir(repoId, options);
  if (!storeDir) {
    return {
      ok: false,
      chainValid: false,
      brokenAtLine: null,
      reason: "Invalid repoId",
      entries: [],
      lastHash: GENESIS_HASH,
      ledgerPath: null,
    };
  }
  const ledgerPath = path.join(storeDir, "ledger.jsonl");
  if (!fs.existsSync(ledgerPath)) {
    return {
      ok: true,
      chainValid: true,
      brokenAtLine: null,
      reason: null,
      entries: [],
      lastHash: GENESIS_HASH,
      ledgerPath,
    };
  }
  const raw = fs.readFileSync(ledgerPath, "utf8");
  const verified = verifyLedgerChain(raw);
  return { ...verified, ledgerPath };
}

/**
 * Appends one git-anchored outcome line to `${PLUGIN_DATA}/trust/<repoId>/ledger.jsonl`, strictly gated on `enrolled_repo`.
 */
export function appendOutcome({
  workspaceDir,
  scope = null,
  category,
  outcome,
  headSha,
  predictedR = 0,
  prNumber = null,
  source = "manual",
  note = "",
  sampledAudit = false,
  auditCompleted = null,
  dedupeOutcomes = null,
  now = new Date().toISOString(),
  dataDir = null,
  baseRef = undefined,
} = {}) {
  const resolvedScope =
    scope ?? resolveEnrolledWorkspaceScope(workspaceDir, { baseRef });
  if (!resolvedScope || resolvedScope.kind !== "enrolled_repo" || !resolvedScope.repoId) {
    throw new Error("Outcomes can only be recorded for enrolled git repositories");
  }
  if (!HEX40_RE.test(String(headSha ?? ""))) {
    throw new Error("Outcome requires a valid 40-hex commit or merge headSha");
  }
  if (!VALID_CATEGORIES.has(category)) {
    throw new Error(`Invalid trust category: ${category}`);
  }
  if (!Object.hasOwn(OUTCOME_SCORES, outcome)) {
    throw new Error(`Invalid outcome: ${outcome}`);
  }
  const rVal = Number(predictedR);
  if (!Number.isFinite(rVal) || rVal < 0 || rVal > 1) {
    throw new Error(`predictedR must be a finite number in [0, 1], got ${predictedR}`);
  }

  const normalizedHeadSha = String(headSha).toLowerCase();
  const validPrNumber = Number.isInteger(prNumber) && prNumber > 0 ? prNumber : null;
  const dedupeSet =
    Array.isArray(dedupeOutcomes) && dedupeOutcomes.length > 0 ? new Set(dedupeOutcomes) : null;

  const storeDir = resolveTrustStoreDir(resolvedScope.repoId, { dataDir });
  return withTrustStoreLock(storeDir, "ledger.lock", () => {
    const existing = readOutcomeLedger(resolvedScope.repoId, { dataDir });
    if (!existing.chainValid) {
      throw new Error(`Cannot append outcome: ${existing.reason}`);
    }

    if (dedupeSet && validPrNumber !== null) {
      const prior = existing.entries.find(
        (e) =>
          e.prNumber === validPrNumber &&
          String(e.headSha ?? "").toLowerCase() === normalizedHeadSha &&
          dedupeSet.has(e.outcome),
      );
      if (prior) {
        return {
          duplicate: true,
          entry: prior,
          ledgerPath: existing.ledgerPath,
          entryHash: null,
        };
      }
    }

    const entry = {
      schemaVersion: 1,
      ts: now,
      repoId: resolvedScope.repoId,
      category,
      headSha: normalizedHeadSha,
      prNumber: validPrNumber,
      outcome,
      y: OUTCOME_SCORES[outcome],
      predictedR: Number(rVal.toFixed(4)),
      source: String(source || "manual").slice(0, 40),
      note: String(note ?? "").slice(0, 200),
      sampledAudit: Boolean(sampledAudit),
      auditCompleted: auditCompleted === null ? null : Boolean(auditCompleted),
      prevHash: existing.lastHash,
    };

    const serialized = JSON.stringify(entry);
    fs.appendFileSync(existing.ledgerPath, `${serialized}\n`, "utf8");
    if (resolvedScope.repoRoot || resolvedScope.commonDir || workspaceDir) {
      writeRepoMetaAtomic(
        resolvedScope.repoId,
        {
          workspaceDir: resolvedScope.repoRoot ?? workspaceDir,
          repoRoot: resolvedScope.repoRoot ?? null,
          commonDir: resolvedScope.commonDir ?? null,
          baseRef: resolvedScope.baseRef ?? null,
        },
        { dataDir, now },
      );
    }
    return {
      duplicate: false,
      entry,
      ledgerPath: existing.ledgerPath,
      entryHash: sha256Hex(serialized),
    };
  });
}

/**
 * Computes Brier calibration error over the most recent `windowSize` outcomes (`bad = 1 - y`).
 */
export function computeBrierScore(entries = [], windowSize = 20) {
  const slice = entries.slice(-Math.max(1, windowSize));
  if (slice.length === 0) return 0;
  let sum = 0;
  for (const e of slice) {
    const r = Math.max(0, Math.min(1, Number(e.predictedR ?? 0)));
    const y = Math.max(0, Math.min(1, Number(e.y ?? 1)));
    const bad = 1 - y;
    sum += (r - bad) ** 2;
  }
  return Number((sum / slice.length).toFixed(4));
}

function clampCeiling(cat, value) {
  const n = Number.parseInt(String(value ?? 2), 10);
  const bounded = Number.isFinite(n) ? Math.max(1, Math.min(3, n)) : 2;
  return cat === "governance" ? Math.min(2, bounded) : bounded;
}

function normalizeSettings(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const ceilings = {};
  const confirmedLevels = {};
  for (const cat of TRUST_CATEGORIES) {
    ceilings[cat] = clampCeiling(cat, src.ceilings?.[cat] ?? 2);
    const rawLvl = Number.parseInt(String(src.confirmedLevels?.[cat] ?? 0), 10);
    const maxLvl = cat === "governance" ? 2 : ceilings[cat];
    confirmedLevels[cat] = Number.isFinite(rawLvl) ? Math.max(0, Math.min(maxLvl, rawLvl)) : 0;
  }
  const promotionMode = src.promotionMode === "auto" ? "auto" : "manual";
  return {
    schemaVersion: 1,
    updatedAt: typeof src.updatedAt === "string" ? src.updatedAt : null,
    promotionMode,
    ceilings,
    confirmedLevels,
    lastAutoPromo:
      src.lastAutoPromo &&
      typeof src.lastAutoPromo === "object" &&
      VALID_CATEGORIES.has(src.lastAutoPromo.catId)
        ? {
            catId: src.lastAutoPromo.catId,
            fromLvl: Number(src.lastAutoPromo.fromLvl) || 0,
            toLvl: Number(src.lastAutoPromo.toLvl) || 0,
            score: Number(src.lastAutoPromo.score) || 0,
            ceiling: clampCeiling(src.lastAutoPromo.catId, src.lastAutoPromo.ceiling),
            ts: typeof src.lastAutoPromo.ts === "string" ? src.lastAutoPromo.ts : null,
          }
        : null,
    categoryPolicyHashes:
      src.categoryPolicyHashes && typeof src.categoryPolicyHashes === "object"
        ? { ...src.categoryPolicyHashes }
        : {},
    categoryPolicyResets:
      src.categoryPolicyResets && typeof src.categoryPolicyResets === "object"
        ? { ...src.categoryPolicyResets }
        : {},
  };
}

/**
 * Reads human-managed trust settings from `${PLUGIN_DATA}/trust/<repoId>/settings.json`.
 */
export function readTrustSettings(repoId, options = {}) {
  const storeDir = resolveTrustStoreDir(repoId, options);
  if (!storeDir) {
    return { present: false, parseError: null, settingsPath: null, settings: structuredClone(DEFAULT_TRUST_SETTINGS) };
  }
  const settingsPath = path.join(storeDir, "settings.json");
  try {
    assertPathNotSymlink(storeDir, "trust store directory");
    assertPathNotSymlink(settingsPath, "settings.json");
    if (!fs.existsSync(settingsPath)) {
      return { present: false, parseError: null, settingsPath, settings: structuredClone(DEFAULT_TRUST_SETTINGS) };
    }
    const parsed = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    return { present: true, parseError: null, settingsPath, settings: normalizeSettings(parsed) };
  } catch (err) {
    return {
      present: false,
      parseError: err?.message ?? "Invalid settings JSON",
      settingsPath,
      settings: structuredClone(DEFAULT_TRUST_SETTINGS),
    };
  }
}

/**
 * Atomically persists validated human settings to `${PLUGIN_DATA}/trust/<repoId>/settings.json`.
 */
export function writeTrustSettingsAtomic(repoId, patchOrSettings, options = {}) {
  const storeDir = resolveTrustStoreDir(repoId, options);
  if (!storeDir) {
    throw new Error("Invalid repoId for trust settings write");
  }
  const doWrite = () => {
    fs.mkdirSync(storeDir, { recursive: true });
    assertPathNotSymlink(storeDir, "trust store directory");
    const target = path.join(storeDir, "settings.json");
    assertPathNotSymlink(target, "settings.json");
    const current = readTrustSettings(repoId, options).settings;
    const patch = patchOrSettings && typeof patchOrSettings === "object" ? patchOrSettings : {};
    const merged = normalizeSettings({
      ...current,
      ...patch,
      ceilings: {
        ...current.ceilings,
        ...(patch.ceilings && typeof patch.ceilings === "object" ? patch.ceilings : {}),
      },
      confirmedLevels: {
        ...current.confirmedLevels,
        ...(patch.confirmedLevels && typeof patch.confirmedLevels === "object"
          ? patch.confirmedLevels
          : {}),
      },
      categoryPolicyHashes: {
        ...current.categoryPolicyHashes,
        ...(patch.categoryPolicyHashes && typeof patch.categoryPolicyHashes === "object"
          ? patch.categoryPolicyHashes
          : {}),
      },
      categoryPolicyResets: {
        ...current.categoryPolicyResets,
        ...(patch.categoryPolicyResets && typeof patch.categoryPolicyResets === "object"
          ? patch.categoryPolicyResets
          : {}),
      },
      updatedAt: options.now ?? new Date().toISOString(),
    });

    const tmp = path.join(
      storeDir,
      `settings.json.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
    );
    fs.writeFileSync(tmp, `${JSON.stringify(merged, null, 2)}\n`, "utf8");
    renameWithRetrySync(tmp, target);
    return { settings: merged, settingsPath: target };
  };

  if (options.alreadyLocked === true) {
    return doWrite();
  }
  return withTrustStoreLock(storeDir, "settings.lock", doWrite);
}

function normalizeRawConversationId(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\\/\0]/.test(trimmed) || trimmed.includes("..") || trimmed === ".") {
    return null;
  }
  const safeId = sanitizeConversationId(trimmed);
  if (!safeId || (safeId === "default" && trimmed !== "default")) {
    return null;
  }
  return safeId;
}

function assertPathNotSymlink(targetPath, label) {
  try {
    if (fs.lstatSync(targetPath).isSymbolicLink()) {
      throw new Error(`Refusing symlink ${label}: ${path.basename(targetPath)}`);
    }
  } catch (err) {
    if (err?.code === "ENOENT") return;
    throw err;
  }
}

/**
 * Resolves `${PLUGIN_DATA}/trust/<repoId>/sessions/<conversationId>.json` safely after validating both IDs.
 */
export function resolveConversationModePath(repoId, conversationId, options = {}) {
  const storeDir = resolveTrustStoreDir(repoId, options);
  if (!storeDir) return null;
  const safeId = normalizeRawConversationId(conversationId);
  if (!safeId) return null;
  const sessionsDir = path.resolve(storeDir, "sessions");
  const modePath = path.resolve(sessionsDir, `${safeId}.json`);
  if (path.dirname(modePath) !== sessionsDir) {
    return null;
  }
  return { storeDir, sessionsDir, safeId, modePath };
}

/**
 * Reads per-conversation Auto/Manual mode from `${PLUGIN_DATA}/trust/<repoId>/sessions/<conversationId>.json`.
 */
export function readConversationMode(repoId, conversationId, options = {}) {
  const resolved = resolveConversationModePath(repoId, conversationId, options);
  const safeId = resolved?.safeId ?? null;
  const fallbackMode = {
    schemaVersion: 1,
    conversationId: safeId,
    beastOn: false,
    updatedAt: null,
  };
  if (!resolved) {
    return {
      present: false,
      parseError: null,
      conversationId: null,
      modePath: null,
      mode: fallbackMode,
    };
  }
  if (!fs.existsSync(resolved.modePath)) {
    return {
      present: false,
      parseError: null,
      conversationId: safeId,
      modePath: resolved.modePath,
      mode: fallbackMode,
    };
  }
  try {
    assertPathNotSymlink(resolved.sessionsDir, "session directory");
    assertPathNotSymlink(resolved.modePath, "session mode file");
    const parsed = JSON.parse(fs.readFileSync(resolved.modePath, "utf8"));
    return {
      present: true,
      parseError: null,
      conversationId: safeId,
      modePath: resolved.modePath,
      mode: {
        schemaVersion: 1,
        conversationId: safeId,
        beastOn: Boolean(parsed?.beastOn),
        updatedAt: typeof parsed?.updatedAt === "string" ? parsed.updatedAt : null,
      },
    };
  } catch (err) {
    return {
      present: false,
      parseError: err?.message ?? "Invalid conversation mode JSON",
      conversationId: safeId,
      modePath: resolved.modePath,
      mode: fallbackMode,
    };
  }
}

/**
 * Atomically persists per-conversation Auto/Manual mode to `${PLUGIN_DATA}/trust/<repoId>/sessions/<conversationId>.json`.
 */
export function writeConversationModeAtomic(repoId, conversationId, patch = {}, options = {}) {
  const resolved = resolveConversationModePath(repoId, conversationId, options);
  if (!resolved) {
    throw new Error("Valid repoId and conversationId are required for conversation mode write");
  }
  assertPathNotSymlink(resolved.storeDir, "trust store directory");
  assertPathNotSymlink(resolved.sessionsDir, "session directory");
  assertPathNotSymlink(resolved.modePath, "session mode file");

  const nextMode = {
    schemaVersion: 1,
    conversationId: resolved.safeId,
    beastOn: Boolean(patch?.beastOn),
    updatedAt: options.now ?? new Date().toISOString(),
  };

  const doWrite = () => {
    fs.mkdirSync(resolved.sessionsDir, { recursive: true });
    assertPathNotSymlink(resolved.sessionsDir, "session directory");
    assertPathNotSymlink(resolved.modePath, "session mode file");
    const tmp = path.join(
      resolved.sessionsDir,
      `${resolved.safeId}.json.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
    );
    fs.writeFileSync(tmp, `${JSON.stringify(nextMode, null, 2)}\n`, "utf8");
    renameWithRetrySync(tmp, resolved.modePath);
    return { mode: nextMode, modePath: resolved.modePath };
  };

  if (options.alreadyLocked === true) {
    return doWrite();
  }
  return withTrustStoreLock(resolved.storeDir, `session.${resolved.safeId}.lock`, doWrite);
}

/**
 * Classifies a PR's post-merge or review outcome from branch commits, reviews, revert signals, and CI checks.
 */
export function classifyObservedOutcome({
  reverted = false,
  trunkBroken = false,
  rejected = false,
  followUpFix = false,
  changesRequested = false,
  branchCommitShas = [],
  agentReceiptShas = [],
} = {}) {
  if (reverted) return { outcome: "reverted", y: 0, reason: "Merge commit was reverted" };
  if (trunkBroken) return { outcome: "trunk_broken", y: 0, reason: "Trunk CI failed after merge" };
  if (rejected) return { outcome: "human_override", y: 0, reason: "PR or plan rejected by human" };
  if (followUpFix) return { outcome: "follow_up_fix", y: 0.5, reason: "Follow-up fix touched same files in watch window" };
  if (changesRequested) {
    return { outcome: "approved_with_edits", y: 0.5, reason: "Human requested changes before merge" };
  }
  const agentSet = new Set(agentReceiptShas.map((s) => String(s).toLowerCase()));
  const humanCommits = branchCommitShas.filter((s) => s && !agentSet.has(String(s).toLowerCase()));
  if (agentSet.size > 0 && humanCommits.length > 0) {
    return {
      outcome: "approved_with_edits",
      y: 0.5,
      reason: `${humanCommits.length} human commit(s) pushed on agent branch before merge`,
    };
  }
  return { outcome: "clean", y: 1, reason: "Merged cleanly with no edits, reverts, or regressions" };
}

const MAX_RECENT_ROOTS = 5;

function isSafePathPresent(targetPath) {
  if (typeof targetPath !== "string" || !targetPath.trim()) return false;
  try {
    const st = fs.lstatSync(targetPath);
    return !st.isSymbolicLink();
  } catch {
    return false;
  }
}

function normalizeRecentRoots(roots = []) {
  const seen = new Set();
  const out = [];
  for (const raw of roots) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const resolved = path.resolve(raw.trim());
    const key = normalizePathForCompare(resolved);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(resolved);
    if (out.length >= MAX_RECENT_ROOTS) break;
  }
  return out;
}

/**
 * Reads `${PLUGIN_DATA}/trust/<repoId>/meta.json` without writing to disk or spawning `git`.
 */
export function readRepoMeta(repoId, options = {}) {
  const storeDir = resolveTrustStoreDir(repoId, options);
  if (!storeDir) {
    return { present: false, parseError: null, metaPath: null, meta: null };
  }
  const metaPath = path.join(storeDir, "meta.json");
  try {
    const lst = fs.lstatSync(metaPath);
    if (lst.isSymbolicLink() || !lst.isFile()) {
      return { present: false, parseError: "Refusing non-regular meta.json", metaPath, meta: null };
    }
  } catch (err) {
    if (err?.code === "ENOENT") {
      return { present: false, parseError: null, metaPath, meta: null };
    }
    return { present: false, parseError: err?.message ?? "Failed to stat meta.json", metaPath, meta: null };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { present: false, parseError: "Invalid meta.json object", metaPath, meta: null };
    }
    return {
      present: true,
      parseError: null,
      metaPath,
      meta: {
        schemaVersion: 1,
        repoId: typeof parsed.repoId === "string" ? parsed.repoId : repoId,
        name: typeof parsed.name === "string" && parsed.name ? parsed.name : null,
        commonDir: typeof parsed.commonDir === "string" && parsed.commonDir ? parsed.commonDir : null,
        recentRoots: Array.isArray(parsed.recentRoots) ? normalizeRecentRoots(parsed.recentRoots) : [],
        baseRef: typeof parsed.baseRef === "string" && parsed.baseRef ? parsed.baseRef : null,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
      },
    };
  } catch (err) {
    return { present: false, parseError: err?.message ?? "Invalid meta.json", metaPath, meta: null };
  }
}

/**
 * Atomically updates `${PLUGIN_DATA}/trust/<repoId>/meta.json` with worktree-safe `commonDir` and bounded `recentRoots`.
 */
export function writeRepoMetaAtomic(repoId, patch = {}, options = {}) {
  const storeDir = resolveTrustStoreDir(repoId, options);
  if (!storeDir) {
    throw new Error("Invalid repoId for repo meta write");
  }
  const doWrite = () => {
    const existing = readRepoMeta(repoId, options).meta;
    const dirs = patch.workspaceDir ? resolveGitDirs(patch.workspaceDir) : null;
    const commonDir =
      patch.commonDir || dirs?.commonDir || existing?.commonDir || null;
    const repoRoot =
      patch.repoRoot || dirs?.repoRoot || null;
    const combinedRoots = [
      ...(repoRoot ? [repoRoot] : []),
      ...(Array.isArray(patch.recentRoots) ? patch.recentRoots : []),
      ...(existing?.recentRoots ?? []),
    ];
    const recentRoots = normalizeRecentRoots(
      combinedRoots.filter((r, idx) => idx === 0 || isSafePathPresent(r)),
    );
    const derivedName =
      patch.name ||
      existing?.name ||
      (repoRoot ? path.basename(repoRoot) : null) ||
      (commonDir
        ? path.basename(commonDir) === ".git"
          ? path.basename(path.dirname(commonDir))
          : path.basename(commonDir)
        : null) ||
      repoId;
    const nextMeta = {
      schemaVersion: 1,
      repoId: String(repoId).toLowerCase(),
      name: derivedName,
      commonDir: commonDir ? path.resolve(commonDir) : null,
      recentRoots,
      baseRef: patch.baseRef ?? existing?.baseRef ?? null,
      updatedAt: options.now ?? new Date().toISOString(),
    };
    fs.mkdirSync(storeDir, { recursive: true });
    assertPathNotSymlink(storeDir, "trust store directory");
    assertPathNotSymlink(path.join(storeDir, "meta.json"), "repo meta file");
    const target = path.join(storeDir, "meta.json");
    const tmp = path.join(
      storeDir,
      `meta.json.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`,
    );
    fs.writeFileSync(tmp, `${JSON.stringify(nextMeta, null, 2)}\n`, "utf8");
    renameWithRetrySync(tmp, target);
    return { meta: nextMeta, metaPath: target };
  };
  if (options.alreadyLocked === true) {
    return doWrite();
  }
  return withTrustStoreLock(storeDir, "meta.lock", doWrite);
}

/**
 * Verifies the SHA-256 hash chain across `${PLUGIN_DATA}/trust/<repoId>/settings-audit.jsonl`.
 */
export function verifySettingsAuditChain(rawText) {
  const entries = [];
  let expectedPrev = GENESIS_HASH;
  let lineNum = 0;

  for (const rawLine of String(rawText ?? "").split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    lineNum += 1;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Malformed JSON at settings-audit line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    if (!parsed || typeof parsed !== "object" || parsed.prevHash !== expectedPrev) {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Hash chain mismatch at settings-audit line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    if (typeof parsed.action !== "string" || !parsed.action || typeof parsed.source !== "string" || !parsed.source) {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Missing source/action at settings-audit line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    const lineHash = sha256Hex(JSON.stringify({ ...parsed, hash: undefined }));
    if (parsed.hash !== undefined && parsed.hash !== lineHash && parsed.hash !== sha256Hex(trimmed)) {
      return {
        ok: false,
        chainValid: false,
        brokenAtLine: lineNum,
        reason: `Entry digest mismatch at settings-audit line ${lineNum}`,
        entries,
        lastHash: expectedPrev,
      };
    }
    entries.push(parsed);
    expectedPrev = parsed.hash && typeof parsed.hash === "string" ? parsed.hash : sha256Hex(trimmed);
  }

  return {
    ok: true,
    chainValid: true,
    brokenAtLine: null,
    reason: null,
    entries,
    lastHash: expectedPrev,
  };
}

/**
 * Reads and verifies optional `${PLUGIN_DATA}/trust/<repoId>/settings-audit.jsonl` without writing to disk.
 */
export function readSettingsAudit(repoId, options = {}) {
  const storeDir = resolveTrustStoreDir(repoId, options);
  if (!storeDir) {
    return {
      ok: false,
      present: false,
      chainValid: false,
      brokenAtLine: null,
      reason: "Invalid repoId",
      entries: [],
      lastHash: GENESIS_HASH,
      auditPath: null,
    };
  }
  const auditPath = path.join(storeDir, "settings-audit.jsonl");
  let lst;
  try {
    lst = fs.lstatSync(auditPath);
  } catch (err) {
    if (err?.code === "ENOENT") {
      return {
        ok: true,
        present: false,
        chainValid: true,
        brokenAtLine: null,
        reason: null,
        entries: [],
        lastHash: GENESIS_HASH,
        auditPath,
      };
    }
    return {
      ok: false,
      present: true,
      chainValid: false,
      brokenAtLine: 1,
      reason: err?.message ?? "Failed to stat settings-audit.jsonl",
      entries: [],
      lastHash: GENESIS_HASH,
      auditPath,
    };
  }
  if (lst.isSymbolicLink() || !lst.isFile()) {
    return {
      ok: false,
      present: true,
      chainValid: false,
      brokenAtLine: 1,
      reason: "Refusing symlinked or non-file settings-audit.jsonl",
      entries: [],
      lastHash: GENESIS_HASH,
      auditPath,
    };
  }
  try {
    const verified = verifySettingsAuditChain(fs.readFileSync(auditPath, "utf8"));
    return { ...verified, present: true, auditPath };
  } catch (err) {
    return {
      ok: false,
      present: true,
      chainValid: false,
      brokenAtLine: 1,
      reason: err?.message ?? "Failed to read settings-audit.jsonl",
      entries: [],
      lastHash: GENESIS_HASH,
      auditPath,
    };
  }
}

/**
 * Appends a fixed-key, SHA-256 hash-chained entry to `${PLUGIN_DATA}/trust/<repoId>/settings-audit.jsonl`.
 */
export function appendSettingsAuditEntry({
  repoId,
  action,
  source = "cli",
  detail = {},
  dataDir = null,
  now = new Date().toISOString(),
  alreadyLocked = false,
} = {}) {
  const storeDir = resolveTrustStoreDir(repoId, { dataDir });
  if (!storeDir) {
    throw new Error("Invalid repoId for settings audit entry");
  }
  const normalizedAction = typeof action === "string" ? action.trim() : "";
  if (!normalizedAction) {
    throw new Error("Non-empty action is required for settings audit entry");
  }
  const normalizedSource = typeof source === "string" && source.trim() ? source.trim().slice(0, 64) : "cli";
  const normalizedDetail = detail && typeof detail === "object" && !Array.isArray(detail) ? detail : {};

  const doAppend = () => {
    fs.mkdirSync(storeDir, { recursive: true });
    assertPathNotSymlink(storeDir, "trust store directory");
    const auditPath = path.join(storeDir, "settings-audit.jsonl");
    assertPathNotSymlink(auditPath, "settings audit file");

    const current = readSettingsAudit(repoId, { dataDir });
    if (!current.chainValid || !current.ok) {
      throw new Error(
        `Refusing settings mutation on broken audit chain (${current.reason || "invalid chain"}). Run \`node scripts/trust/cli.mjs repair-audit --repo ${repoId}\`.`,
      );
    }

    const entryWithoutHash = {
      ts: now,
      repoId: String(repoId).toLowerCase(),
      action: normalizedAction,
      source: normalizedSource,
      detail: normalizedDetail,
      prevHash: current.lastHash || GENESIS_HASH,
    };
    const hash = sha256Hex(JSON.stringify(entryWithoutHash));
    const entry = { ...entryWithoutHash, hash };
    fs.appendFileSync(auditPath, `${JSON.stringify(entry)}\n`, "utf8");
    return { entry, auditPath };
  };

  if (alreadyLocked === true) {
    return doAppend();
  }
  return withTrustStoreLock(storeDir, "settings.lock", doAppend);
}

/**
 * Rotates a corrupted `${PLUGIN_DATA}/trust/<repoId>/settings-audit.jsonl` to `settings-audit.broken-<ts>.jsonl`
 * and anchors a fresh genesis chain recording the prior tail hash. Intended for explicit human recovery only.
 */
export function rotateBrokenSettingsAudit({
  repoId,
  reason = "manual_repair",
  dataDir = null,
  now = new Date().toISOString(),
  force = false,
} = {}) {
  const storeDir = resolveTrustStoreDir(repoId, { dataDir });
  if (!storeDir) {
    throw new Error("Invalid repoId for settings audit repair");
  }
  return withTrustStoreLock(storeDir, "settings.lock", () => {
    fs.mkdirSync(storeDir, { recursive: true });
    assertPathNotSymlink(storeDir, "trust store directory");
    const auditPath = path.join(storeDir, "settings-audit.jsonl");

    let lst = null;
    try {
      lst = fs.lstatSync(auditPath);
    } catch (err) {
      if (err?.code !== "ENOENT") throw err;
    }
    if (!lst) {
      return {
        repaired: false,
        chainValid: true,
        reason: "No settings-audit.jsonl present to repair",
        archivedPath: null,
        archivedFile: null,
        priorTailHash: GENESIS_HASH,
        entry: null,
        auditPath,
      };
    }
    if (lst.isSymbolicLink() || !lst.isFile()) {
      throw new Error("Refusing symlinked or non-file settings-audit.jsonl");
    }

    const rawText = fs.readFileSync(auditPath, "utf8");
    const verified = verifySettingsAuditChain(rawText);
    if (verified.chainValid && !force) {
      return {
        repaired: false,
        chainValid: true,
        reason: "settings-audit.jsonl hash chain is already valid",
        archivedPath: null,
        archivedFile: null,
        priorTailHash: verified.lastHash || GENESIS_HASH,
        entry: null,
        auditPath,
      };
    }

    const priorTailHash = verified.lastHash || GENESIS_HASH;
    const brokenFileSha256 = sha256Hex(rawText);
    const safeTs = String(now).replace(/[^0-9A-Za-z_-]/g, "-");
    const archivedFile = `settings-audit.broken-${safeTs}.jsonl`;
    const archivedPath = path.join(storeDir, archivedFile);
    renameWithRetrySync(auditPath, archivedPath);

    const { entry } = appendSettingsAuditEntry({
      repoId,
      action: "audit_repaired",
      source: "cli",
      detail: {
        reason: String(reason || "manual_repair").slice(0, 200),
        archivedFile,
        brokenAtLine: verified.brokenAtLine ?? null,
        priorTailHash,
        brokenFileSha256,
      },
      dataDir,
      now,
      alreadyLocked: true,
    });

    return {
      repaired: true,
      chainValid: true,
      reason: verified.reason || reason,
      archivedPath,
      archivedFile,
      priorTailHash,
      brokenFileSha256,
      entry,
      auditPath,
    };
  });
}

/**
 * Pure read-only discovery of enrolled repositories under `${PLUGIN_DATA}/trust/`.
 * Performs zero disk writes, skips symlinks and corrupt entries, and never spawns `git`.
 */
export function listEnrolledRepos({ dataDir = null } = {}) {
  const trustRoot = path.join(resolvePluginDataDir({ dataDir }), "trust");
  let rootStat;
  try {
    rootStat = fs.lstatSync(trustRoot);
  } catch {
    return [];
  }
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    return [];
  }

  let dirEntries = [];
  try {
    dirEntries = fs.readdirSync(trustRoot, { withFileTypes: true });
  } catch {
    return [];
  }

  const repos = [];
  for (const dirent of dirEntries) {
    const rawName = dirent.name;
    if (!SAFE_REPO_ID_RE.test(rawName)) continue;
    const repoId = rawName.toLowerCase();
    const repoDir = path.join(trustRoot, rawName);
    let lst;
    try {
      lst = fs.lstatSync(repoDir);
    } catch {
      continue;
    }
    if (lst.isSymbolicLink() || !lst.isDirectory()) continue;

    const metaRes = readRepoMeta(repoId, { dataDir });
    const settingsRes = readTrustSettings(repoId, { dataDir });
    let ledgerRes;
    try {
      ledgerRes = readOutcomeLedger(repoId, { dataDir });
    } catch (err) {
      ledgerRes = {
        ok: false,
        chainValid: false,
        brokenAtLine: 1,
        reason: err?.message ?? "Failed to read ledger.jsonl",
        entries: [],
      };
    }
    const auditRes = readSettingsAudit(repoId, { dataDir });

    const commonDir = metaRes.meta?.commonDir ?? null;
    const commonDirExists = isSafePathPresent(commonDir);
    const recentRoots = metaRes.meta?.recentRoots ?? [];
    let activeRoot = recentRoots.find((r) => isSafePathPresent(r)) ?? null;
    if (!activeRoot && commonDirExists && path.basename(commonDir) === ".git") {
      const parentDir = path.dirname(commonDir);
      if (isSafePathPresent(parentDir)) {
        activeRoot = parentDir;
      }
    }

    const rootMissing = Boolean(commonDir ? !commonDirExists : recentRoots.length > 0 && !activeRoot);
    const name =
      metaRes.meta?.name ||
      (activeRoot ? path.basename(activeRoot) : null) ||
      (commonDir
        ? path.basename(commonDir) === ".git"
          ? path.basename(path.dirname(commonDir))
          : path.basename(commonDir)
        : null) ||
      repoId;

    repos.push({
      repoId,
      name,
      commonDir,
      commonDirExists,
      recentRoots,
      activeRoot,
      rootMissing,
      baseRef: metaRes.meta?.baseRef ?? null,
      updatedAt: metaRes.meta?.updatedAt ?? settingsRes.settings?.updatedAt ?? null,
      metaPresent: metaRes.present,
      metaError: metaRes.parseError,
      settingsPresent: settingsRes.present,
      settingsParseError: settingsRes.parseError,
      promotionMode: settingsRes.settings.promotionMode,
      ceilings: settingsRes.settings.ceilings,
      confirmedLevels: settingsRes.settings.confirmedLevels,
      ledgerChainValid: Boolean(ledgerRes.chainValid),
      ledgerBrokenAtLine: ledgerRes.brokenAtLine ?? null,
      outcomeCount: ledgerRes.entries.length,
      settingsAuditPresent: auditRes.present,
      settingsAuditChainValid: Boolean(auditRes.chainValid),
      settingsAuditBrokenAtLine: auditRes.brokenAtLine ?? null,
      chainValid: Boolean(ledgerRes.chainValid && auditRes.chainValid),
    });
  }

  repos.sort((a, b) => {
    const tsA = a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0;
    const tsB = b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0;
    if (tsB !== tsA) return tsB - tsA;
    return a.repoId.localeCompare(b.repoId);
  });
  return repos;
}
