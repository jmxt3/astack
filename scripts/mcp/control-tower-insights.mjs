import {
  OUTCOME_SCORES,
  TRUST_CATEGORIES,
  evaluateCategoryState,
} from "../trust/index.mjs";

const NOTE_STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "onto", "were",
  "was", "are", "been", "have", "has", "had", "did", "not", "but", "out", "off",
  "too", "very", "just", "only", "also", "then", "than", "when", "where", "what",
  "which", "while", "after", "before", "over", "under", "about", "some", "more",
  "most", "other", "still", "again", "file", "files", "code", "change", "changes",
  "fixed", "fix", "issue", "bug", "error", "test", "tests", "hook", "hooks",
]);

const MAX_NOTE_SCAN_WINDOW = 200;
const MAX_TERM_BUCKETS = 2000;
const MAX_NOTE_CHARS = 200;

function stemNoteWord(word) {
  if (word.length >= 5 && word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.length >= 5 && word.endsWith("s") && !/(?:ss|us|is)$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

export function detectRecurringNotes(entries = []) {
  const nonClean = entries
    .filter((e) => Number(e?.y ?? 1) < 1 && typeof e?.note === "string" && e.note.trim().length > 0)
    .slice(-MAX_NOTE_SCAN_WINDOW);
  if (nonClean.length < 2) return [];

  const buckets = new Map();
  const recordTerm = (key, display, isBigram, category, note, entryIdx) => {
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= MAX_TERM_BUCKETS) return;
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
    const rawNote = entry.note.trim().slice(0, MAX_NOTE_CHARS);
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

export function attachControlTowerInsights(evaluation, ledgerEntries = [], settings = null, nowMs = Date.now()) {
  if (!evaluation || typeof evaluation !== "object") return evaluation;
  const nowIso = new Date(nowMs).toISOString();
  const categories = {};
  const categoryList = [];

  for (const catId of TRUST_CATEGORIES) {
    const base = evaluation.categories?.[catId];
    if (!base) continue;
    const catEntries = ledgerEntries.filter((e) => e?.category === catId);
    const gradePreviews = {};
    for (const [outcome, y] of Object.entries(OUTCOME_SCORES)) {
      const sim = evaluateCategoryState({
        category: catId,
        entries: [
          ...catEntries,
          {
            ts: nowIso,
            category: catId,
            outcome,
            y,
            predictedR: 0,
          },
        ],
        ceiling: base.ceiling,
        maxCeiling: base.maxCeiling,
        promotionMode: evaluation.promotionMode,
        confirmedLevel: settings?.confirmedLevels?.[catId] ?? base.level,
        maxBrierScore: evaluation.maxBrierScore,
        policyReset: base.policyReset,
        policyResetAtTs: settings?.categoryPolicyResets?.[catId] ?? null,
        chainValid: !base.frozen,
        nowMs,
      });
      gradePreviews[outcome] = {
        score: sim.score,
        level: sim.level,
        earnedLevel: sim.earnedLevel,
        promoReady: sim.promoReady,
        eligibleNextLevel: sim.eligibleNextLevel,
      };
    }
    const enriched = { ...base, gradePreviews };
    categories[catId] = enriched;
    categoryList.push(enriched);
  }

  return {
    ...evaluation,
    categories,
    categoryList,
    recurringPatterns: detectRecurringNotes(ledgerEntries),
  };
}
