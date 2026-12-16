import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  MERGE_OUTCOMES,
  appendOutcome,
  appendSettingsAuditEntry,
  computeBrierScore,
  readOutcomeLedger,
  readConversationMode,
  readSettingsAudit,
  readTrustSettings,
  resolveConversationModePath,
  resolveTrustStoreDir,
  withTrustStoreLock,
  writeConversationModeAtomic,
  writeRepoMetaAtomic,
  writeTrustSettingsAtomic,
} from "./outcomes.mjs";
import { DEFAULT_RISK_POLICY } from "./policy.mjs";
import { TRUST_CATEGORIES } from "./risk.mjs";

export const TRUST_EMA_ALPHA = 0.18;
export const IDLE_DECAY_DAYS = 30;
export const IDLE_DECAY_RATE = 0.9;
export const CATEGORY_RESET_MAX_SCORE = 0.4;
export const REVERT_COOLDOWN_DAYS = 14;

export const LEVEL_THRESHOLDS = {
  1: { minOutcomes: 3, minScore: 0.4, demoteBelow: 0.3 },
  2: { minOutcomes: 6, minScore: 0.65, demoteBelow: 0.55, zeroRevertsDays: 14 },
  3: { minMerges: 12, minScore: 0.85, demoteBelow: 0.75, maxBrier: 0.12 },
};

const CATEGORY_LABELS = {
  docs: "Docs & Guides",
  tests: "Unit & Integration Tests",
  ui: "UI & Timeline Sidecar",
  skills: "Skills & Playbooks",
  tooling: "CLI & Eval Scripts",
  core: "Trust Core & MCP",
  governance: "Policy, Hooks & REVIEW.md",
};

/**
 * Computes a deterministic hash of a category's policy definition (globs + base ceiling) to detect category redefinition.
 */
export function computeCategoryPolicyHash(category, policy = DEFAULT_RISK_POLICY) {
  const autonomy = policy?.autonomy ?? DEFAULT_RISK_POLICY.autonomy ?? {};
  const defaultCap = DEFAULT_RISK_POLICY.autonomy?.ceilings?.[category] ?? (category === "governance" ? 2 : 3);
  const rawCap = autonomy.ceilings?.[category];
  const ceiling =
    typeof rawCap === "number" && Number.isFinite(rawCap)
      ? Math.max(1, Math.min(category === "governance" ? 2 : 3, Math.floor(rawCap)))
      : defaultCap;
  const payload = {
    category,
    ceiling,
    tiers: policy?.tiers ?? DEFAULT_RISK_POLICY.tiers,
  };
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 16);
}

/**
 * Resolves effective promotion mode and per-category ceilings, applying stricter-wins base-branch policy rules.
 */
export function resolveEffectiveAutonomy(policy = DEFAULT_RISK_POLICY, settings = null) {
  const baseAutonomy = policy?.autonomy ?? {};
  const localSettings = settings ?? {};
  const basePromotion =
    baseAutonomy.promotion === "manual" || baseAutonomy.promotion === "auto"
      ? baseAutonomy.promotion
      : null;
  const localPromotion = localSettings.promotionMode === "auto" ? "auto" : "manual";
  const promotionMode =
    basePromotion === "manual" ? "manual" : localPromotion;
  const promotionLockedByPolicy = basePromotion === "manual";

  const ceilings = {};
  const maxCeilings = {};
  for (const cat of TRUST_CATEGORIES) {
    const hardMax = cat === "governance" ? 2 : 3;
    const rawBaseCap = baseAutonomy.ceilings?.[cat];
    const baseCap =
      typeof rawBaseCap === "number" && Number.isFinite(rawBaseCap)
        ? Math.max(1, Math.min(hardMax, Math.floor(rawBaseCap)))
        : hardMax;
    const rawLocalCap = localSettings.ceilings?.[cat];
    const defaultCap =
      typeof baseAutonomy.defaultCeiling === "number"
        ? Math.max(1, Math.min(baseCap, Math.floor(baseAutonomy.defaultCeiling)))
        : Math.min(2, baseCap);
    const localCap =
      typeof rawLocalCap === "number" && Number.isFinite(rawLocalCap)
        ? Math.max(1, Math.min(hardMax, Math.floor(rawLocalCap)))
        : defaultCap;
    maxCeilings[cat] = baseCap;
    ceilings[cat] = Math.min(baseCap, localCap);
  }

  return {
    promotionMode,
    promotionLockedByPolicy,
    ceilings,
    maxCeilings,
    maxBrierScore:
      typeof baseAutonomy.maxBrierScore === "number" && Number.isFinite(baseAutonomy.maxBrierScore)
        ? baseAutonomy.maxBrierScore
        : 0.12,
    auditSampleRate:
      typeof baseAutonomy.auditSampleRate === "number" && baseAutonomy.auditSampleRate >= 1
        ? Math.floor(baseAutonomy.auditSampleRate)
        : 5,
  };
}

function applyIdleDecay(score, elapsedMs) {
  if (elapsedMs <= 0 || score <= 0) return score;
  const days = elapsedMs / (86400 * 1000);
  const periods = Math.floor(days / IDLE_DECAY_DAYS);
  if (periods <= 0) return score;
  return score * IDLE_DECAY_RATE ** periods;
}

const NOTE_STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "onto", "were",
  "was", "are", "been", "have", "has", "had", "did", "not", "but", "out", "off",
  "too", "very", "just", "only", "also", "then", "than", "when", "where", "what",
  "which", "while", "after", "before", "over", "under", "about", "some", "more",
  "most", "other", "still", "again", "file", "files", "code", "change", "changes",
  "fixed", "fix", "issue", "bug", "error", "test", "tests", "hook", "hooks",
]);

function stemNoteWord(word) {
  if (word.length >= 5 && word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.length >= 5 && word.endsWith("s") && !/(?:ss|us|is)$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

function detectRecurringNotes(entries = []) {
  const nonClean = entries.filter(
    (e) => Number(e?.y ?? 1) < 1 && typeof e?.note === "string" && e.note.trim().length > 0,
  );
  if (nonClean.length < 2) return [];

  const buckets = new Map();
  const recordTerm = (key, display, isBigram, category, note, entryIdx) => {
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key,
        isBigram,
        entryIndices: new Set(),
        categories: new Set(),
        displayCounts: new Map(),
        sampleNotes: [],
      };
      buckets.set(key, bucket);
    }
    if (bucket.entryIndices.has(entryIdx)) return;
    bucket.entryIndices.add(entryIdx);
    if (category) bucket.categories.add(category);
    bucket.displayCounts.set(display, (bucket.displayCounts.get(display) ?? 0) + 1);
    if (bucket.sampleNotes.length < 3) bucket.sampleNotes.push(note);
  };

  nonClean.forEach((entry, idx) => {
    const rawNote = entry.note.trim();
    const rawWords = rawNote.toLowerCase().match(/[a-z0-9][a-z0-9_-]*/g) ?? [];
    const kept = [];
    for (const w of rawWords) {
      if (w.length < 3 || NOTE_STOP_WORDS.has(w)) continue;
      const stem = stemNoteWord(w);
      if (NOTE_STOP_WORDS.has(stem)) continue;
      kept.push({ raw: w, stem });
    }
    for (let i = 0; i < kept.length; i++) {
      if (kept[i].stem.length >= 5) {
        recordTerm(kept[i].stem, kept[i].raw, false, entry.category, rawNote, idx);
      }
      if (i + 1 < kept.length) {
        const biKey = `${kept[i].stem} ${kept[i + 1].stem}`;
        const biDisplay = `${kept[i].raw} ${kept[i + 1].raw}`;
        recordTerm(biKey, biDisplay, true, entry.category, rawNote, idx);
      }
    }
  });

  const repeated = [...buckets.values()].filter((b) => b.entryIndices.size >= 2);
  if (repeated.length === 0) return [];

  const matchedBigramWords = new Set();
  for (const b of repeated) {
    if (b.isBigram) {
      for (const part of b.key.split(" ")) matchedBigramWords.add(part);
    }
  }

  const filtered = repeated.filter((b) => b.isBigram || !matchedBigramWords.has(b.key));
  filtered.sort((a, b) => {
    if (b.entryIndices.size !== a.entryIndices.size) return b.entryIndices.size - a.entryIndices.size;
    if (a.isBigram !== b.isBigram) return a.isBigram ? -1 : 1;
    if (b.categories.size !== a.categories.size) return b.categories.size - a.categories.size;
    return a.key.localeCompare(b.key);
  });

  const picked = [];
  const coveredWords = new Set();
  for (const b of filtered) {
    const words = b.key.split(" ");
    if (picked.length > 0 && words.every((w) => coveredWords.has(w))) continue;
    let bestDisplay = b.key;
    let bestCount = -1;
    for (const [disp, cnt] of b.displayCounts.entries()) {
      if (cnt > bestCount || (cnt === bestCount && disp.length > bestDisplay.length)) {
        bestCount = cnt;
        bestDisplay = disp;
      }
    }
    picked.push({
      phrase: bestDisplay,
      count: b.entryIndices.size,
      categories: TRUST_CATEGORIES.filter((c) => b.categories.has(c)),
      sampleNotes: b.sampleNotes,
    });
    for (const w of words) coveredWords.add(w);
    if (picked.length >= 3) break;
  }
  return picked;
}

/**
 * Evaluates a single category's EMA score, Brier calibration, promotion eligibility, and current level from ledger outcomes.
 */
export function evaluateCategoryState({
  category,
  entries = [],
  ceiling = 2,
  maxCeiling = 3,
  promotionMode = "manual",
  confirmedLevel = 0,
  maxBrierScore = 0.12,
  policyReset = false,
  policyResetAtTs = null,
  chainValid = true,
  includeHistory = false,
  nowMs = Date.now(),
} = {}) {
  const isGov = category === "governance";
  const effectiveMax = isGov ? 2 : Math.max(1, Math.min(3, maxCeiling));
  const effectiveCeiling = Math.max(1, Math.min(effectiveMax, ceiling));

  const catEntries = entries
    .filter((e) => e.category === category)
    .sort((a, b) => String(a.ts ?? "").localeCompare(String(b.ts ?? "")));

  let score = 0;
  let earnedLevel = 0;
  let clean = 0;
  let edited = 0;
  let reverted = 0;
  let merges = 0;
  let lastTsMs = null;
  let missedAudit = false;
  let lastBadTsMs = null;
  const revertCooldownMs = REVERT_COOLDOWN_DAYS * 86400 * 1000;
  const weekAgoMs = nowMs - 7 * 86400 * 1000;
  let scoreBeforeWeekAgo = 0;
  let lastTsBeforeWeekAgo = null;
  const historyPoints = includeHistory ? [] : null;
  const resetAtMs =
    typeof policyResetAtTs === "string" && policyResetAtTs.trim()
      ? Date.parse(policyResetAtTs)
      : Number.isFinite(policyResetAtTs)
        ? Number(policyResetAtTs)
        : NaN;
  let appliedTimedReset = !Number.isFinite(resetAtMs);

  const applyResetCap = () => {
    score = Math.min(score, CATEGORY_RESET_MAX_SCORE);
    earnedLevel = Math.min(earnedLevel, 1);
  };

  for (let i = 0; i < catEntries.length; i++) {
    const e = catEntries[i];
    const tsMs = Date.parse(String(e.ts ?? "")) || nowMs;
    if (!appliedTimedReset && tsMs > resetAtMs) {
      if (lastTsMs !== null && resetAtMs > lastTsMs) {
        score = applyIdleDecay(score, resetAtMs - lastTsMs);
      }
      applyResetCap();
      lastTsMs = resetAtMs;
      appliedTimedReset = true;
    }
    if (lastTsMs !== null && tsMs > lastTsMs) {
      score = applyIdleDecay(score, tsMs - lastTsMs);
    }
    lastTsMs = tsMs;

    const y = Number(e.y ?? 0);
    if (y >= 0.5) {
      score = score + TRUST_EMA_ALPHA * (y - score);
      if (y === 1) clean += 1;
      else edited += 1;
    } else {
      score = score / 2;
      reverted += 1;
      lastBadTsMs = tsMs;
      earnedLevel = Math.max(0, Math.min(earnedLevel, effectiveCeiling) - 1);
    }
    if (MERGE_OUTCOMES.has(e.outcome)) {
      merges += 1;
    }
    if (tsMs <= weekAgoMs) {
      scoreBeforeWeekAgo = score;
      lastTsBeforeWeekAgo = tsMs;
    }
    if (historyPoints) {
      historyPoints.push({
        ts: String(e.ts ?? ""),
        outcome: e.outcome,
        y,
        score: Number(Math.max(0, Math.min(1, score)).toFixed(4)),
        note: typeof e.note === "string" ? e.note : "",
        prNumber: Number.isInteger(e.prNumber) ? e.prNumber : null,
      });
    }
    if (e.sampledAudit === true && e.auditCompleted === false) {
      missedAudit = true;
      if (earnedLevel >= 3) earnedLevel = 2;
    } else if (e.sampledAudit === true && e.auditCompleted === true) {
      missedAudit = false;
    }

    const totalSoFar = clean + edited + reverted;
    const brierSoFar = computeBrierScore(catEntries.slice(0, i + 1), 20);
    const hasRecentRevert = lastBadTsMs !== null && tsMs - lastBadTsMs < revertCooldownMs;

    if (earnedLevel === 3 && (score < LEVEL_THRESHOLDS[3].demoteBelow || missedAudit)) {
      earnedLevel = 2;
    }
    if (earnedLevel === 2 && score < LEVEL_THRESHOLDS[2].demoteBelow) {
      earnedLevel = 1;
    }
    if (earnedLevel === 1 && score < LEVEL_THRESHOLDS[1].demoteBelow) {
      earnedLevel = 0;
    }

    if (y >= 0.5) {
      if (earnedLevel === 0 && totalSoFar >= LEVEL_THRESHOLDS[1].minOutcomes && score >= LEVEL_THRESHOLDS[1].minScore) {
        earnedLevel = 1;
      } else if (
        earnedLevel === 1 &&
        totalSoFar >= LEVEL_THRESHOLDS[2].minOutcomes &&
        !hasRecentRevert &&
        score >= LEVEL_THRESHOLDS[2].minScore
      ) {
        earnedLevel = 2;
      } else if (
        earnedLevel === 2 &&
        !isGov &&
        merges >= LEVEL_THRESHOLDS[3].minMerges &&
        !hasRecentRevert &&
        !missedAudit &&
        score >= LEVEL_THRESHOLDS[3].minScore &&
        brierSoFar <= maxBrierScore
      ) {
        earnedLevel = 3;
      }
    }
  }

  let idleDays = 0;
  if (lastTsMs !== null && nowMs > lastTsMs) {
    idleDays = Math.floor((nowMs - lastTsMs) / (86400 * 1000));
    score = applyIdleDecay(score, nowMs - lastTsMs);
  }

  if (!appliedTimedReset) {
    applyResetCap();
    appliedTimedReset = true;
  }

  if (policyReset) {
    applyResetCap();
  }

  if (earnedLevel === 3 && (score < LEVEL_THRESHOLDS[3].demoteBelow || missedAudit)) {
    earnedLevel = 2;
  }
  if (earnedLevel === 2 && score < LEVEL_THRESHOLDS[2].demoteBelow) {
    earnedLevel = 1;
  }
  if (earnedLevel === 1 && score < LEVEL_THRESHOLDS[1].demoteBelow) {
    earnedLevel = 0;
  }

  const roundedScore = Number(Math.max(0, Math.min(1, score)).toFixed(4));
  let weekAgoScore = scoreBeforeWeekAgo;
  if (lastTsBeforeWeekAgo !== null && weekAgoMs > lastTsBeforeWeekAgo) {
    weekAgoScore = applyIdleDecay(weekAgoScore, weekAgoMs - lastTsBeforeWeekAgo);
  }
  if ((Number.isFinite(resetAtMs) && resetAtMs <= weekAgoMs) || (policyReset && lastTsBeforeWeekAgo !== null)) {
    weekAgoScore = Math.min(weekAgoScore, CATEGORY_RESET_MAX_SCORE);
  }
  const roundedWeekAgo = Number(Math.max(0, Math.min(1, weekAgoScore)).toFixed(4));
  const weeklyDelta = catEntries.length > 0 ? Number((roundedScore - roundedWeekAgo).toFixed(4)) : 0;
  const revertCooldownRemainingMs =
    lastBadTsMs !== null && nowMs - lastBadTsMs < revertCooldownMs
      ? revertCooldownMs - (nowMs - lastBadTsMs)
      : 0;
  const revertCooldownDaysRemaining =
    revertCooldownRemainingMs > 0 ? Math.ceil(revertCooldownRemainingMs / (86400 * 1000)) : 0;
  const lastRevertAt = lastBadTsMs !== null ? new Date(lastBadTsMs).toISOString() : null;
  const brier = computeBrierScore(catEntries, 20);
  const cappedEarned = Math.min(earnedLevel, effectiveCeiling);
  const boundedConfirmed = Math.max(0, Math.min(cappedEarned, Number(confirmedLevel) || 0));

  let activeLevel = 0;
  let eligibleNextLevel = null;

  if (!chainValid) {
    activeLevel = 0;
    eligibleNextLevel = null;
  } else if (promotionMode === "auto" && !isGov) {
    activeLevel = cappedEarned;
    eligibleNextLevel = null;
  } else {
    activeLevel = boundedConfirmed;
    if (cappedEarned > activeLevel) {
      eligibleNextLevel = activeLevel + 1;
    }
  }

  return {
    id: category,
    label: CATEGORY_LABELS[category] ?? category,
    level: activeLevel,
    earnedLevel: cappedEarned,
    ceiling: effectiveCeiling,
    maxCeiling: effectiveMax,
    score: roundedScore,
    weeklyDelta,
    brier,
    clean,
    edited,
    reverted,
    merges,
    totalOutcomes: clean + edited + reverted,
    idleDays,
    lastRevertAt,
    revertCooldownDaysRemaining,
    missedAudit,
    policyReset,
    promoReady: eligibleNextLevel !== null && eligibleNextLevel <= effectiveCeiling,
    eligibleNextLevel,
    frozen: !chainValid,
    ...(historyPoints ? { history: historyPoints.slice(-60) } : {}),
  };
}

/**
 * Evaluates all 7 categories and repository trust status from the local ledger and human settings.
 */
export function evaluateRepoTrust({
  repoId,
  conversationId = null,
  policy = DEFAULT_RISK_POLICY,
  dataDir = null,
  includeHistory = false,
  nowMs = Date.now(),
} = {}) {
  const ledger = repoId
    ? readOutcomeLedger(repoId, { dataDir })
    : { ok: true, chainValid: true, brokenAtLine: null, reason: null, entries: [], ledgerPath: null };
  const settingsRes = repoId
    ? readTrustSettings(repoId, { dataDir })
    : { present: false, settingsPath: null, settings: null };
  const convModeRes =
    repoId && conversationId
      ? readConversationMode(repoId, conversationId, { dataDir })
      : null;
  const settings = settingsRes.settings;
  const effective = resolveEffectiveAutonomy(policy, settings);

  const categories = {};
  const categoryList = [];
  for (const cat of TRUST_CATEGORIES) {
    const curHash = computeCategoryPolicyHash(cat, policy);
    const savedHash = settings?.categoryPolicyHashes?.[cat] ?? null;
    const policyReset = Boolean(savedHash && savedHash !== curHash);
    const policyResetAtTs = settings?.categoryPolicyResets?.[cat] ?? null;
    const catState = evaluateCategoryState({
      category: cat,
      entries: ledger.entries,
      ceiling: effective.ceilings[cat],
      maxCeiling: effective.maxCeilings[cat],
      promotionMode: effective.promotionMode,
      confirmedLevel: settings?.confirmedLevels?.[cat] ?? 0,
      maxBrierScore: effective.maxBrierScore,
      policyReset,
      policyResetAtTs,
      chainValid: ledger.chainValid,
      includeHistory,
      nowMs,
    });
    categories[cat] = catState;
    categoryList.push(catState);
  }

  return {
    repoId: repoId ?? null,
    conversationId: convModeRes?.conversationId ?? null,
    chainValid: ledger.chainValid,
    brokenAtLine: ledger.brokenAtLine,
    chainError: ledger.reason,
    frozen: !ledger.chainValid,
    ledgerPath: ledger.ledgerPath,
    settingsPath: settingsRes.settingsPath,
    modePath: convModeRes?.modePath ?? null,
    beastOn: Boolean(convModeRes?.mode?.beastOn) && !convModeRes?.parseError && ledger.chainValid,
    promotionMode: effective.promotionMode,
    promotionLockedByPolicy: effective.promotionLockedByPolicy,
    auditSampleRate: effective.auditSampleRate,
    maxBrierScore: effective.maxBrierScore,
    lastAutoPromo: settings?.lastAutoPromo ?? null,
    totalOutcomes: ledger.entries.length,
    categories,
    categoryList,
    ...(includeHistory ? { recurringPatterns: detectRecurringNotes(ledger.entries) } : {}),
  };
}

function syncCategoryPolicyHashes(next, policy, resetTs) {
  let changed = false;
  for (const cat of TRUST_CATEGORIES) {
    const curHash = computeCategoryPolicyHash(cat, policy);
    const savedHash = next.categoryPolicyHashes[cat];
    if (!savedHash) {
      next.categoryPolicyHashes[cat] = curHash;
      changed = true;
    } else if (savedHash !== curHash) {
      next.categoryPolicyHashes[cat] = curHash;
      next.categoryPolicyResets[cat] = resetTs;
      if (next.confirmedLevels[cat] > 1) {
        next.confirmedLevels[cat] = 1;
      }
      changed = true;
    }
  }
  return changed;
}

function appendSystemAuditAndWriteSettings(repoId, patch, { action, detail, dataDir, now }) {
  appendSettingsAuditEntry({
    repoId,
    action,
    source: "system",
    detail,
    dataDir,
    now,
    alreadyLocked: true,
  });
  try {
    return writeTrustSettingsAtomic(repoId, patch, { dataDir, now, alreadyLocked: true });
  } catch (writeErr) {
    try {
      appendSettingsAuditEntry({
        repoId,
        action: "aborted",
        source: "system",
        detail: { failedAction: action, reason: writeErr?.message ?? String(writeErr) },
        dataDir,
        now,
        alreadyLocked: true,
      });
    } catch {
      void 0;
    }
    throw writeErr;
  }
}

/**
 * Applies a validated human settings mutation (Beast toggle, Promotion mode, Ceiling, Manual Promote, or Auto Undo).
 */
export function applyTrustSettingsAction({
  repoId,
  conversationId = null,
  policy = DEFAULT_RISK_POLICY,
  action,
  source = "cli",
  dataDir = null,
  workspaceDir = null,
  meta = null,
  now = new Date().toISOString(),
} = {}) {
  if (!repoId) throw new Error("repoId is required");
  if (!action || typeof action !== "object") throw new Error("action object is required");
  const storeDir = resolveTrustStoreDir(repoId, { dataDir });
  if (!storeDir) throw new Error("Invalid repoId for trust settings action");

  const normalizedSource = typeof source === "string" && source.trim() ? source.trim() : "cli";
  const hasBeastAction = typeof action.beastOn === "boolean";
  const hasRepoAction =
    action.promotionMode === "manual" ||
    action.promotionMode === "auto" ||
    Boolean(action.setCeiling && typeof action.setCeiling === "object") ||
    (typeof action.promoteCategory === "string" && Boolean(action.promoteCategory)) ||
    action.undoAutoPromo === true;
  const hasMetaAction = Boolean(workspaceDir || meta);

  if (hasBeastAction && !resolveConversationModePath(repoId, conversationId, { dataDir })) {
    throw new Error("conversationId is required to toggle Auto Mode (beastOn)");
  }

  const nowMs = Date.parse(now) || Date.now();
  let saved = null;
  let modeSaved = null;

  if (hasRepoAction || hasMetaAction || hasBeastAction) {
    withTrustStoreLock(storeDir, "settings.lock", () => {
      const auditCheck = readSettingsAudit(repoId, { dataDir });
      if (!auditCheck.chainValid || !auditCheck.ok) {
        throw new Error(
          `Refusing settings mutation on broken audit chain (${auditCheck.reason || "invalid chain"}). Run \`node scripts/trust/cli.mjs repair-audit --repo ${repoId}\`.`,
        );
      }

      const auditEvents = [];
      let next = null;

      if (hasRepoAction) {
        const before = evaluateRepoTrust({ repoId, conversationId, policy, dataDir, nowMs });
        const current = readTrustSettings(repoId, { dataDir }).settings;

        next = {
          ...current,
          ceilings: { ...current.ceilings },
          confirmedLevels: { ...current.confirmedLevels },
          categoryPolicyHashes: { ...current.categoryPolicyHashes },
          categoryPolicyResets: { ...(current.categoryPolicyResets ?? {}) },
        };
        syncCategoryPolicyHashes(next, policy, now);

        if (action.promotionMode === "manual" || action.promotionMode === "auto") {
          if (action.promotionMode === "auto" && before.promotionLockedByPolicy) {
            throw new Error("Base-branch policy locks promotion mode to manual");
          }
          next.promotionMode = action.promotionMode;
          if (action.promotionMode === "auto") {
            for (const cat of before.categoryList) {
              if (cat.id === "governance") continue;
              if (cat.earnedLevel > cat.level && cat.earnedLevel <= cat.ceiling) {
                next.confirmedLevels[cat.id] = cat.earnedLevel;
                next.lastAutoPromo = {
                  catId: cat.id,
                  fromLvl: cat.level,
                  toLvl: cat.earnedLevel,
                  score: cat.score,
                  ceiling: cat.ceiling,
                  ts: now,
                };
              }
            }
          }
          auditEvents.push({
            action: "promotion_mode",
            detail: { from: current.promotionMode, to: action.promotionMode },
          });
        }

        if (action.setCeiling && typeof action.setCeiling === "object") {
          const { category, ceiling } = action.setCeiling;
          if (!TRUST_CATEGORIES.includes(category)) {
            throw new Error(`Unknown category: ${category}`);
          }
          const maxCap = before.categories[category].maxCeiling;
          const requested = Number.parseInt(String(ceiling), 10);
          if (!Number.isFinite(requested) || requested < 1 || requested > 3) {
            throw new Error("ceiling must be 1, 2, or 3");
          }
          if (requested > maxCap) {
            throw new Error(`${category} ceiling cannot exceed policy limit L${maxCap}`);
          }
          const prevCeiling = before.categories[category].ceiling;
          next.ceilings[category] = requested;
          if (next.confirmedLevels[category] > requested) {
            next.confirmedLevels[category] = requested;
          }
          if (next.lastAutoPromo?.catId === category && requested < next.lastAutoPromo.toLvl) {
            next.lastAutoPromo = null;
          }
          const effectiveAfter = resolveEffectiveAutonomy(policy, next);
          if (!before.frozen && effectiveAfter.promotionMode === "auto" && category !== "governance") {
            const ledger = readOutcomeLedger(repoId, { dataDir });
            const catAfter = evaluateCategoryState({
              category,
              entries: ledger.entries,
              ceiling: effectiveAfter.ceilings[category],
              maxCeiling: effectiveAfter.maxCeilings[category],
              promotionMode: effectiveAfter.promotionMode,
              confirmedLevel: next.confirmedLevels[category] ?? 0,
              maxBrierScore: effectiveAfter.maxBrierScore,
              policyReset: false,
              policyResetAtTs: next.categoryPolicyResets?.[category] ?? null,
              chainValid: ledger.chainValid,
              nowMs,
            });
            const prevLevel = before.categories[category].level;
            if (catAfter.level > prevLevel) {
              next.confirmedLevels[category] = catAfter.level;
              next.lastAutoPromo = {
                catId: category,
                fromLvl: prevLevel,
                toLvl: catAfter.level,
                score: catAfter.score,
                ceiling: catAfter.ceiling,
                ts: now,
              };
            }
          }
          auditEvents.push({
            action: "set_ceiling",
            detail: { category, from: prevCeiling, to: requested },
          });
        }

        if (typeof action.promoteCategory === "string" && action.promoteCategory) {
          const catId = action.promoteCategory;
          if (!TRUST_CATEGORIES.includes(catId)) {
            throw new Error(`Unknown category: ${catId}`);
          }
          const catState = before.categories[catId];
          if (before.frozen) {
            throw new Error("Cannot promote while ledger hash chain is broken");
          }
          if (!catState.promoReady || catState.eligibleNextLevel === null) {
            throw new Error(`${catId} is not currently eligible for promotion`);
          }
          const targetLvl = Math.min(catState.ceiling, catState.eligibleNextLevel);
          next.confirmedLevels[catId] = targetLvl;
          if (next.lastAutoPromo?.catId === catId) {
            next.lastAutoPromo = null;
          }
          auditEvents.push({
            action: "promote_category",
            detail: { category: catId, from: catState.level, to: targetLvl },
          });
        }

        if (action.undoAutoPromo === true) {
          const banner = current.lastAutoPromo;
          next.promotionMode = "manual";
          if (banner && TRUST_CATEGORIES.includes(banner.catId)) {
            next.confirmedLevels[banner.catId] = Math.max(0, Number(banner.fromLvl) || 0);
          }
          next.lastAutoPromo = null;
          auditEvents.push({
            action: "undo_auto_promo",
            detail: {
              catId: banner?.catId ?? null,
              fromLvl: banner?.fromLvl ?? null,
              toLvl: banner?.toLvl ?? null,
            },
          });
        }
      }

      if (hasMetaAction) {
        auditEvents.push({
          action: "repo_meta",
          detail: {
            workspaceDir: workspaceDir ?? null,
            metaKeys: meta && typeof meta === "object" ? Object.keys(meta) : [],
          },
        });
      }

      if (hasBeastAction) {
        auditEvents.push({
          action: "beast_mode",
          detail: {
            conversationId: conversationId ?? "default",
            beastOn: action.beastOn,
          },
        });
      }

function captureFileSnapshots(filePaths) {
  const snapshots = [];
  for (const filePath of filePaths) {
    if (!filePath) continue;
    try {
      const existed = fs.existsSync(filePath);
      const data = existed ? fs.readFileSync(filePath) : null;
      snapshots.push({ filePath, existed, data });
    } catch {
      snapshots.push({ filePath, existed: false, data: null });
    }
  }
  return snapshots;
}

function restoreFileSnapshots(snapshots) {
  for (const snap of snapshots) {
    try {
      if (snap.existed && snap.data !== null) {
        fs.writeFileSync(snap.filePath, snap.data);
      } else {
        fs.rmSync(snap.filePath, { force: true });
      }
    } catch {
      void 0;
    }
  }
}

      const targetPaths = [
        next ? path.join(storeDir, "settings.json") : null,
        hasMetaAction ? path.join(storeDir, "meta.json") : null,
        hasBeastAction ? resolveConversationModePath(repoId, conversationId, { dataDir })?.modePath : null,
      ].filter(Boolean);
      const preSnapshots = captureFileSnapshots(targetPaths);

      for (const evt of auditEvents) {
        appendSettingsAuditEntry({
          repoId,
          action: evt.action,
          source: normalizedSource,
          detail: evt.detail,
          dataDir,
          now,
          alreadyLocked: true,
        });
      }

      try {
        if (next) {
          saved = writeTrustSettingsAtomic(repoId, next, { dataDir, now, alreadyLocked: true });
        }
        if (hasMetaAction) {
          writeRepoMetaAtomic(
            repoId,
            {
              ...(meta && typeof meta === "object" ? meta : {}),
              ...(workspaceDir ? { workspaceDir } : {}),
            },
            { dataDir, now, alreadyLocked: true },
          );
        }
        if (hasBeastAction) {
          modeSaved = writeConversationModeAtomic(
            repoId,
            conversationId,
            { beastOn: action.beastOn },
            { dataDir, now, alreadyLocked: true },
          );
        }
      } catch (writeErr) {
        restoreFileSnapshots(preSnapshots);
        try {
          appendSettingsAuditEntry({
            repoId,
            action: "aborted",
            source: normalizedSource,
            detail: {
              actions: auditEvents.map((e) => e.action),
              reason: writeErr?.message ?? String(writeErr),
            },
            dataDir,
            now,
            alreadyLocked: true,
          });
        } catch {
          void 0;
        }
        throw writeErr;
      }
    });
  }

  const finalSettings = saved ?? readTrustSettings(repoId, { dataDir });
  const trust = evaluateRepoTrust({ repoId, conversationId, policy, dataDir, nowMs });
  return {
    settings: finalSettings.settings,
    settingsPath: finalSettings.settingsPath,
    ...(modeSaved ? { mode: modeSaved.mode, modePath: modeSaved.modePath } : {}),
    trust,
  };
}

/**
 * Appends a graded outcome to the repo ledger and updates Auto-promotion Undo state if a level changed.
 */
export function recordOutcomeWithTrustSync({
  workspaceDir,
  scope,
  policy = DEFAULT_RISK_POLICY,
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
  conversationId = null,
} = {}) {
  const nowMs = Date.parse(now) || Date.now();
  const repoId = scope?.repoId ?? null;
  if (repoId) {
    const preStoreDir = resolveTrustStoreDir(repoId, { dataDir });
    if (preStoreDir) {
      withTrustStoreLock(preStoreDir, "settings.lock", () => {
        const preAudit = readSettingsAudit(repoId, { dataDir });
        if (!preAudit.chainValid || !preAudit.ok) {
          throw new Error(
            `Refusing outcome sync on broken audit chain (${preAudit.reason || "invalid chain"}). Run \`node scripts/trust/cli.mjs repair-audit --repo ${repoId}\`.`,
          );
        }
      });
    }
  }
  const before = repoId ? evaluateRepoTrust({ repoId, conversationId, policy, dataDir, nowMs }) : null;
  const appended = appendOutcome({
    workspaceDir,
    scope,
    category,
    outcome,
    headSha,
    predictedR,
    prNumber,
    source,
    note,
    sampledAudit,
    auditCompleted,
    dedupeOutcomes,
    now,
    dataDir,
    baseRef,
  });
  const effectiveRepoId = appended.entry.repoId;
  if (appended.duplicate) {
    const unchangedTrust = before ?? evaluateRepoTrust({ repoId: effectiveRepoId, conversationId, policy, dataDir, nowMs });
    return { ...appended, trust: unchangedTrust };
  }
  const storeDir = resolveTrustStoreDir(effectiveRepoId, { dataDir });

  if (storeDir) {
    withTrustStoreLock(storeDir, "settings.lock", () => {
      const current = readTrustSettings(effectiveRepoId, { dataDir }).settings;
      const hashPatch = {
        confirmedLevels: { ...current.confirmedLevels },
        categoryPolicyHashes: { ...current.categoryPolicyHashes },
        categoryPolicyResets: { ...(current.categoryPolicyResets ?? {}) },
      };
      const resetTs = new Date(Math.max(0, nowMs - 1)).toISOString();
      const hashesChanged = syncCategoryPolicyHashes(hashPatch, policy, resetTs);
      if (hashesChanged) {
        appendSystemAuditAndWriteSettings(effectiveRepoId, hashPatch, {
          action: "policy_reset",
          detail: { category, triggerOutcome: outcome },
          dataDir,
          now,
        });
      }

      const after = evaluateRepoTrust({ repoId: effectiveRepoId, policy, dataDir, nowMs });
      const prevCat = before?.categories?.[category];
      const nextCat = after.categories[category];
      if (prevCat && nextCat) {
        if (nextCat.level > prevCat.level && after.promotionMode === "auto" && category !== "governance") {
          appendSystemAuditAndWriteSettings(
            effectiveRepoId,
            {
              confirmedLevels: { [category]: nextCat.level },
              lastAutoPromo: {
                catId: category,
                fromLvl: prevCat.level,
                toLvl: nextCat.level,
                score: nextCat.score,
                ceiling: nextCat.ceiling,
                ts: now,
              },
            },
            {
              action: "auto_promote",
              detail: { category, fromLvl: prevCat.level, toLvl: nextCat.level, triggerOutcome: outcome },
              dataDir,
              now,
            },
          );
        } else if (appended.entry.y === 0 && prevCat.level > 0) {
          const demotedLevel = Math.min(nextCat.earnedLevel, Math.max(0, prevCat.level - 1));
          appendSystemAuditAndWriteSettings(
            effectiveRepoId,
            {
              confirmedLevels: { [category]: demotedLevel },
              lastAutoPromo: null,
            },
            {
              action: "auto_demote",
              detail: { category, fromLvl: prevCat.level, toLvl: demotedLevel, triggerOutcome: outcome },
              dataDir,
              now,
            },
          );
        } else if (nextCat.level < prevCat.level) {
          appendSystemAuditAndWriteSettings(
            effectiveRepoId,
            {
              confirmedLevels: { [category]: nextCat.level },
              lastAutoPromo: null,
            },
            {
              action: "level_sync",
              detail: { category, fromLvl: prevCat.level, toLvl: nextCat.level, triggerOutcome: outcome },
              dataDir,
              now,
            },
          );
        }
      }
    });
  }

  const finalTrust = evaluateRepoTrust({ repoId: effectiveRepoId, conversationId, policy, dataDir, nowMs });
  return { ...appended, trust: finalTrust };
}
