import { domEl } from "../dom.js";

const CAT_ORDER = ["docs", "tests", "ui", "skills", "tooling", "core", "governance"];
const TRUST_EMA_ALPHA = 0.18;
const LEVEL_THRESHOLDS = {
  1: { minOutcomes: 3, minScore: 0.4, demoteBelow: 0.3 },
  2: { minOutcomes: 6, minScore: 0.65, demoteBelow: 0.55, zeroRevertsDays: 14 },
  3: { minMerges: 12, minScore: 0.85, demoteBelow: 0.75, maxBrier: 0.12 },
};

const LEVEL_META = {
  0: { short: "Observe", full: "Observe", desc: "Agent proposes; you do everything else." },
  1: { short: "Assist", full: "Assist", desc: "Agent edits, you review" },
  2: { short: "Ship", full: "Ship with review", desc: "Agents open PRs; you approve the merge." },
  3: { short: "Auto-merge", full: "Auto-merge", desc: "Low-risk changes merge with sampled audits." },
};

const AREA_META = {
  docs: {
    short: "Docs",
    label: "Docs & Guides",
    placeholder: "Outdated flag name in quickstart",
    examples: {
      clean: "Accurate, concise, and matches current behavior. Merged as is.",
      edited: "You fixed wording, broken links, or missing examples.",
      rejected: "Doc contradicted code or had to be rewritten.",
    },
  },
  tests: {
    short: "Tests",
    label: "Unit & Integration Tests",
    placeholder: "Flaky wait in hook test",
    examples: {
      clean: "Tests pass and check the right behavior. Merged as is.",
      edited: "You fixed a flaky wait, weak assertion or missing case.",
      rejected: "Assertions were weakened or tests skipped to go green.",
    },
  },
  ui: {
    short: "UI",
    label: "UI & Timeline Sidecar",
    placeholder: "Broken dark-mode contrast on badge",
    examples: {
      clean: "Layout, accessibility, and states matched expectations. Merged as is.",
      edited: "You adjusted spacing, contrast, or edge-case UI state.",
      rejected: "Broke rendering, accessibility, or sidecar boundaries.",
    },
  },
  skills: {
    short: "Skills",
    label: "Skills & Playbooks",
    placeholder: "Skill triggered on unrelated prompt",
    examples: {
      clean: "Instructions stayed crisp, scoped, and validated cleanly.",
      edited: "You tightened trigger scope, examples, or references.",
      rejected: "Caused wrong routing or contradicted repo rules.",
    },
  },
  tooling: {
    short: "Tooling",
    label: "CLI & Eval Scripts",
    placeholder: "Missed Windows path separator",
    examples: {
      clean: "Scripts ran cleanly across edge cases and exit codes.",
      edited: "You fixed CLI flags, path handling, or error reporting.",
      rejected: "Broke CI checks, eval fixtures, or script contracts.",
    },
  },
  core: {
    short: "Core",
    label: "Trust Core & MCP",
    placeholder: "Missed null guard in parser",
    examples: {
      clean: "Invariants held with fresh tests and zero regressions.",
      edited: "You fixed an edge case, guard, or validation check.",
      rejected: "Introduced regression, bypass, or reverted after review.",
    },
  },
  governance: {
    short: "Governance",
    label: "Policy, Hooks & REVIEW.md",
    placeholder: "Hook fired outside git repo",
    examples: {
      clean: "Policy and hook invariants verified with zero drift.",
      edited: "You tightened rule wording or hook matcher scope.",
      rejected: "Weakened a guardrail or violated REVIEW.md.",
    },
  },
};

const OUTCOME_GROUPS = [
  {
    id: "clean",
    label: "Clean",
    tone: "ok",
    y: 1,
    defaultOutcome: "clean",
    subtypes: [
      { value: "clean", label: "Merged clean", desc: "Shipped without needing your edits." },
      { value: "plan_accepted", label: "Plan accepted", desc: "Approved the plan as written before edits." },
    ],
  },
  {
    id: "edited",
    label: "Edited",
    tone: "warn",
    y: 0.5,
    defaultOutcome: "approved_with_edits",
    subtypes: [
      { value: "approved_with_edits", label: "Edited before merge", desc: "You changed the agent's work before merging it." },
      { value: "follow_up_fix", label: "Fixed after merge", desc: "Merged first, then needed a follow-up fix." },
      { value: "plan_revised", label: "Plan revised", desc: "You had to revise the agent's plan before approving." },
    ],
  },
  {
    id: "rejected",
    label: "Rejected",
    tone: "err",
    y: 0,
    defaultOutcome: "reverted",
    subtypes: [
      { value: "reverted", label: "Reverted", desc: "Change was rolled back or discarded." },
      { value: "human_override", label: "Human override", desc: "You took over and replaced the agent's approach." },
      { value: "trunk_broken", label: "Broke main", desc: "Change broke the main branch or CI." },
    ],
  },
];

const OUTCOME_LABELS = {
  clean: { label: "Clean", tone: "ok", y: 1 },
  plan_accepted: { label: "Plan accepted", tone: "ok", y: 1 },
  approved_with_edits: { label: "Edited", tone: "warn", y: 0.5 },
  follow_up_fix: { label: "Follow-up fix", tone: "warn", y: 0.5 },
  plan_revised: { label: "Plan revised", tone: "warn", y: 0.5 },
  reverted: { label: "Reverted", tone: "err", y: 0 },
  human_override: { label: "Override", tone: "err", y: 0 },
  trunk_broken: { label: "Broke main", tone: "err", y: 0 },
};

export const CT_CONFIG = {
  CAT_ORDER,
  LEVEL_THRESHOLDS,
  LEVEL_META,
  AREA_META,
  OUTCOME_GROUPS,
  OUTCOME_LABELS,
};

function svgEl(tag, attrs = {}, text = null) {
  const el =
    typeof document.createElementNS === "function"
      ? document.createElementNS("http://www.w3.org/2000/svg", tag)
      : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== null && text !== undefined) {
    el.textContent = String(text);
  }
  return el;
}

export function joinNatural(items) {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function formatRelativeTime(ts) {
  const parsed = Date.parse(String(ts || ""));
  if (!Number.isFinite(parsed)) return "Recently";
  const diffDays = Math.max(0, Math.floor((Date.now() - parsed) / 86400000));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 60) return `${diffDays} days ago`;
  const months = Math.floor(diffDays / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

export function getCategoryState(repo, catId) {
  const raw = repo?.evaluation?.categories?.[catId];
  const isGov = catId === "governance";
  const level = Number(raw?.level ?? repo?.confirmedLevels?.[catId] ?? 0);
  const ceiling = Number(raw?.ceiling ?? repo?.ceilings?.[catId] ?? 2);
  const maxCeiling = isGov ? 2 : Number(raw?.maxCeiling ?? 3);
  const score = Number(raw?.score ?? 0);
  const totalOutcomes = Number(
    raw?.totalOutcomes ?? (Number(raw?.clean ?? 0) + Number(raw?.edited ?? 0) + Number(raw?.reverted ?? 0)),
  );
  const merges = Number(raw?.merges ?? totalOutcomes);
  return {
    id: catId,
    short: AREA_META[catId]?.short || catId,
    label: raw?.label || AREA_META[catId]?.label || catId,
    level,
    earnedLevel: Number(raw?.earnedLevel ?? level),
    ceiling,
    maxCeiling,
    score,
    weeklyDelta: Number(raw?.weeklyDelta ?? 0),
    brier: Number(raw?.brier ?? 0),
    clean: Number(raw?.clean ?? 0),
    edited: Number(raw?.edited ?? 0),
    reverted: Number(raw?.reverted ?? 0),
    merges,
    totalOutcomes,
    revertCooldownDaysRemaining: Number(raw?.revertCooldownDaysRemaining ?? 0),
    missedAudit: Boolean(raw?.missedAudit),
    policyReset: Boolean(raw?.policyReset),
    promoReady: Boolean(raw?.promoReady),
    eligibleNextLevel: raw?.eligibleNextLevel ?? null,
    frozen: Boolean(raw?.frozen || repo?.ledgerChainValid === false),
    history: Array.isArray(raw?.history) ? raw.history : [],
    gradePreviews: raw?.gradePreviews && typeof raw.gradePreviews === "object" ? raw.gradePreviews : null,
  };
}

export function estimateScoreCleanGrades(score, targetLevel) {
  const th = LEVEL_THRESHOLDS[targetLevel];
  if (!th) return 0;
  let s = Number(score) || 0;
  for (let n = 0; n <= 30; n++) {
    if (s >= th.minScore) return n;
    s = s + TRUST_EMA_ALPHA * (1 - s);
  }
  return 30;
}

function estimateCleanGradesNeeded(cat, targetLevel) {
  const th = LEVEL_THRESHOLDS[targetLevel];
  if (!th) return 0;
  let s = cat.score;
  let total = cat.totalOutcomes;
  let merges = cat.merges;
  for (let n = 0; n <= 30; n++) {
    const scoreOk = s >= th.minScore;
    const countOk = targetLevel === 3 ? merges >= th.minMerges : total >= th.minOutcomes;
    if (scoreOk && countOk) return n;
    s = s + TRUST_EMA_ALPHA * (1 - s);
    total += 1;
    merges += 1;
  }
  return 30;
}

export function computeNextProgress(cat, maxBrier = 0.12) {
  if (cat.frozen) {
    return { status: "frozen", text: "Frozen (ledger broken)", ratio: 0, cleanNeeded: null, targetLevel: null };
  }
  if (cat.promoReady && cat.eligibleNextLevel !== null) {
    const tgt = Math.min(cat.ceiling, cat.eligibleNextLevel);
    return {
      status: "promo_ready",
      text: `Ready for ${LEVEL_META[tgt]?.short || `L${tgt}`}`,
      ratio: 1,
      cleanNeeded: 0,
      targetLevel: tgt,
    };
  }
  if (cat.level >= cat.ceiling) {
    return {
      status: "at_ceiling",
      text: cat.level >= cat.maxCeiling ? "At maximum" : "At your ceiling",
      ratio: 1,
      cleanNeeded: null,
      targetLevel: null,
    };
  }
  const targetLevel = Math.min(cat.ceiling, cat.level + 1);
  const th = LEVEL_THRESHOLDS[targetLevel];
  const prevMin = cat.level > 0 ? (LEVEL_THRESHOLDS[cat.level]?.minScore ?? 0) : 0;
  const span = Math.max(0.05, th.minScore - prevMin);
  const ratio = Math.max(0.08, Math.min(0.95, (cat.score - prevMin) / span));
  const cleanNeeded = estimateCleanGradesNeeded(cat, targetLevel);
  const targetShort = LEVEL_META[targetLevel]?.short || `L${targetLevel}`;
  if (cleanNeeded > 0) {
    return { status: "in_progress", text: `${cleanNeeded} clean to ${targetShort}`, ratio, cleanNeeded, targetLevel };
  }
  if (targetLevel >= 2 && cat.revertCooldownDaysRemaining > 0) {
    return {
      status: "cooldown",
      text: `${cat.revertCooldownDaysRemaining}d revert cooldown`,
      ratio: 0.9,
      cleanNeeded: 0,
      targetLevel,
    };
  }
  if (targetLevel === 3 && cat.missedAudit) {
    return { status: "audit", text: "Sampled audit pending", ratio: 0.85, cleanNeeded: 0, targetLevel };
  }
  if (targetLevel === 3 && cat.brier > maxBrier) {
    return { status: "brier", text: `Calibration > ${maxBrier.toFixed(2)}`, ratio: 0.85, cleanNeeded: 0, targetLevel };
  }
  return { status: "in_progress", text: `1 clean to ${targetShort}`, ratio: Math.min(0.95, ratio), cleanNeeded: 1, targetLevel };
}

export function predictGradeEffect(cat, outcome, effectivePromotionMode, maxBrier = 0.12) {
  if (cat.frozen) {
    return { nextScore: cat.score, message: `${cat.short} stays frozen until ledger is verified.` };
  }
  const serverPreview = cat.gradePreviews?.[outcome];
  if (serverPreview && typeof serverPreview.score === "number") {
    const nextScore = serverPreview.score;
    const nextLvl = Number(serverPreview.level ?? cat.level);
    if (nextLvl > cat.level) {
      return { nextScore, message: `${cat.short} advances to ${LEVEL_META[nextLvl].full}.` };
    }
    if (nextLvl < cat.level) {
      return { nextScore, message: `${cat.short} drops to ${LEVEL_META[nextLvl].full}.` };
    }
    if (serverPreview.promoReady && serverPreview.eligibleNextLevel !== null && !cat.promoReady) {
      const tgt = Math.min(cat.ceiling, serverPreview.eligibleNextLevel);
      return { nextScore, message: `${cat.short} becomes ready to promote to ${LEVEL_META[tgt].full}.` };
    }
    return { nextScore, message: `${cat.short} stays at ${LEVEL_META[cat.level].full}.` };
  }

  const meta = OUTCOME_LABELS[outcome] || OUTCOME_LABELS.clean;
  let nextScore = meta.y >= 0.5 ? cat.score + TRUST_EMA_ALPHA * (meta.y - cat.score) : cat.score / 2;
  if (cat.policyReset) nextScore = Math.min(nextScore, 0.4);
  nextScore = Math.max(0, Math.min(1, nextScore));

  let nextEarned = cat.earnedLevel;
  if (meta.y === 0) {
    nextEarned = Math.max(0, Math.min(nextEarned, cat.ceiling) - 1);
  }
  if (nextEarned === 3 && (nextScore < LEVEL_THRESHOLDS[3].demoteBelow || cat.missedAudit)) nextEarned = 2;
  if (nextEarned === 2 && nextScore < LEVEL_THRESHOLDS[2].demoteBelow) nextEarned = 1;
  if (nextEarned === 1 && nextScore < LEVEL_THRESHOLDS[1].demoteBelow) nextEarned = 0;

  if (meta.y >= 0.5 && !cat.policyReset) {
    const totalAfter = cat.totalOutcomes + 1;
    const isMerge = outcome === "clean" || outcome === "approved_with_edits" || outcome === "follow_up_fix";
    const mergesAfter = cat.merges + (isMerge ? 1 : 0);
    if (nextEarned === 0 && totalAfter >= LEVEL_THRESHOLDS[1].minOutcomes && nextScore >= LEVEL_THRESHOLDS[1].minScore) {
      nextEarned = 1;
    } else if (
      nextEarned === 1 &&
      totalAfter >= LEVEL_THRESHOLDS[2].minOutcomes &&
      cat.revertCooldownDaysRemaining === 0 &&
      nextScore >= LEVEL_THRESHOLDS[2].minScore
    ) {
      nextEarned = 2;
    } else if (
      nextEarned === 2 &&
      cat.id !== "governance" &&
      mergesAfter >= LEVEL_THRESHOLDS[3].minMerges &&
      cat.revertCooldownDaysRemaining === 0 &&
      !cat.missedAudit &&
      nextScore >= LEVEL_THRESHOLDS[3].minScore &&
      cat.brier <= maxBrier
    ) {
      nextEarned = 3;
    }
  }

  const cappedNext = Math.min(nextEarned, cat.ceiling);
  if (cappedNext > cat.level) {
    if (effectivePromotionMode === "auto" && cat.id !== "governance") {
      return { nextScore, message: `${cat.short} advances to ${LEVEL_META[cappedNext].full}.` };
    }
    return { nextScore, message: `${cat.short} becomes ready to promote to ${LEVEL_META[cappedNext].full}.` };
  }
  if (cappedNext < cat.level) {
    return { nextScore, message: `${cat.short} drops to ${LEVEL_META[cappedNext].full}.` };
  }
  return { nextScore, message: `${cat.short} stays at ${LEVEL_META[cat.level].full}.` };
}

export function buildHeroCopy(cats, maxBrier) {
  if (cats.some((c) => c.frozen)) {
    return {
      title: "Trust ledger needs verification.",
      sub: "Autonomy levels are frozen at Observe until ledger integrity is restored.",
    };
  }
  const peak = cats.reduce((mx, c) => Math.max(mx, c.level), 0);
  const title =
    peak === 0
      ? "Start grading changes to build earned trust."
      : `${joinNatural(cats.filter((c) => c.level === peak).map((c) => c.short))} ${cats.filter((c) => c.level === peak).length === 1 ? "has" : "have"} reached ${LEVEL_META[peak].full}.`;

  const readyCat = cats.find((c) => c.promoReady && c.eligibleNextLevel !== null);
  if (readyCat) {
    const tgt = Math.min(readyCat.ceiling, readyCat.eligibleNextLevel);
    return { title, sub: `${readyCat.short} is ready to promote to ${LEVEL_META[tgt].full}.` };
  }

  const progressed = cats.map((c) => ({ cat: c, next: computeNextProgress(c, maxBrier) }));
  const candidates = progressed
    .filter((item) => item.next.status === "in_progress" && item.next.cleanNeeded !== null)
    .sort((a, b) => a.next.cleanNeeded - b.next.cleanNeeded || b.cat.score - a.cat.score);

  if (candidates.length > 0) {
    const best = candidates[0];
    const unit = best.next.cleanNeeded === 1 ? "clean grade" : "clean grades";
    return {
      title,
      sub: `${best.cat.short} is ${best.next.cleanNeeded} ${unit} from ${LEVEL_META[best.next.targetLevel].short}.`,
    };
  }

  const cooldown = progressed.find((item) => item.next.status === "cooldown");
  if (cooldown) {
    const d = cooldown.cat.revertCooldownDaysRemaining;
    return { title, sub: `${cooldown.cat.short} needs ${d} more ${d === 1 ? "day" : "days"} without a revert.` };
  }
  const auditBlocked = progressed.find((item) => item.next.status === "audit");
  if (auditBlocked) {
    return { title, sub: `${auditBlocked.cat.short} is waiting on a sampled audit before advancing.` };
  }
  const brierBlocked = progressed.find((item) => item.next.status === "brier");
  if (brierBlocked) {
    return { title, sub: `${brierBlocked.cat.short} needs risk calibration ≤ ${maxBrier.toFixed(2)} to reach Auto-merge.` };
  }
  return { title, sub: "Every area is at its configured ceiling." };
}

export const ctVisuals = {
  shieldIcon() {
    const svg = svgEl("svg", { width: 15, height: 15, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" });
    svg.appendChild(
      svgEl("path", {
        d: "M8 1.5L13.5 3.6V7.8C13.5 11.1 11.1 13.7 8 14.6C4.9 13.7 2.5 11.1 2.5 7.8V3.6L8 1.5Z",
        stroke: "currentColor",
        "stroke-width": "1.35",
        "stroke-linejoin": "round",
      }),
    );
    return svg;
  },
  refreshIcon() {
    const svg = svgEl("svg", { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" });
    svg.appendChild(
      svgEl("path", {
        d: "M13.2 8A5.2 5.2 0 1 1 11.6 4.2M13.2 2.5V5.2H10.5",
        stroke: "currentColor",
        "stroke-width": "1.4",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      }),
    );
    return svg;
  },
  checkCircleIcon(size = 14, filled = false) {
    const svg = svgEl("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" });
    if (filled) {
      svg.appendChild(svgEl("circle", { cx: 8, cy: 8, r: 7, fill: "var(--ok)" }));
      svg.appendChild(
        svgEl("path", {
          d: "M5 8.1L7 10.1L11.2 5.9",
          stroke: "var(--bg)",
          "stroke-width": "1.6",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        }),
      );
    } else {
      svg.appendChild(svgEl("circle", { cx: 8, cy: 8, r: 6.2, stroke: "currentColor", "stroke-width": "1.35" }));
      svg.appendChild(
        svgEl("path", {
          d: "M5.4 8.1L7.1 9.8L10.8 6.1",
          stroke: "currentColor",
          "stroke-width": "1.35",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        }),
      );
    }
    return svg;
  },
  openCircleIcon(size = 15) {
    const svg = svgEl("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" });
    svg.appendChild(svgEl("circle", { cx: 8, cy: 8, r: 6.2, stroke: "var(--accent)", "stroke-width": "1.35", opacity: 0.7 }));
    return svg;
  },
  lockIcon(size = 12) {
    const svg = svgEl("svg", { width: size, height: size, viewBox: "0 0 14 14", fill: "none", "aria-hidden": "true" });
    svg.appendChild(
      svgEl("rect", { x: 3, y: 6.2, width: 8, height: 5.8, rx: 1.5, stroke: "currentColor", "stroke-width": "1.25" }),
    );
    svg.appendChild(
      svgEl("path", { d: "M4.8 6.2V4.6a2.2 2.2 0 1 1 4.4 0v1.6", stroke: "currentColor", "stroke-width": "1.25", "stroke-linecap": "round" }),
    );
    return svg;
  },
  upCircleIcon() {
    const svg = svgEl("svg", { width: 15, height: 15, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" });
    svg.appendChild(svgEl("circle", { cx: 8, cy: 8, r: 6.3, stroke: "var(--accent)", "stroke-width": "1.35" }));
    svg.appendChild(
      svgEl("path", {
        d: "M8 10.8V5.4M5.6 7.6L8 5.2L10.4 7.6",
        stroke: "var(--accent)",
        "stroke-width": "1.35",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      }),
    );
    return svg;
  },
  levelTrack(cat) {
    const pct = [12.5, 37.5, 62.5, 87.5];
    const isGov = cat.id === "governance";
    const ceilingIdx = Math.max(1, Math.min(cat.maxCeiling, cat.ceiling));
    const levelIdx = Math.max(0, Math.min(ceilingIdx, cat.level));
    const maxIdx = Math.max(ceilingIdx, Math.min(3, cat.maxCeiling));

    const track = domEl("div", "ct-track");
    track.setAttribute("role", "img");
    track.setAttribute(
      "aria-label",
      `${cat.label}: ${LEVEL_META[levelIdx].full}, ceiling L${ceilingIdx}, policy max L${maxIdx}`,
    );

    const baseLine = domEl("span", "ct-track-line");
    baseLine.style.left = `${pct[0]}%`;
    baseLine.style.width = `${pct[ceilingIdx] - pct[0]}%`;
    track.appendChild(baseLine);

    if (maxIdx > ceilingIdx) {
      const policyLine = domEl("span", "ct-track-line policy");
      policyLine.style.left = `${pct[ceilingIdx]}%`;
      policyLine.style.width = `${pct[maxIdx] - pct[ceilingIdx]}%`;
      track.appendChild(policyLine);
    }

    if (levelIdx > 0) {
      const activeLine = domEl("span", "ct-track-line active");
      activeLine.style.left = `${pct[0]}%`;
      activeLine.style.width = `${pct[levelIdx] - pct[0]}%`;
      track.appendChild(activeLine);
    }

    for (let i = 0; i <= maxIdx; i++) {
      const cls = i < levelIdx ? "passed" : i === levelIdx ? "current" : i <= ceilingIdx ? "future" : "policy";
      const node = domEl("span", `ct-track-node ${cls}`);
      node.style.left = `${pct[i]}%`;
      track.appendChild(node);
    }

    const ceilTick = domEl("span", "ct-track-ceil");
    ceilTick.style.left = `${pct[ceilingIdx]}%`;
    track.appendChild(ceilTick);

    if (isGov) {
      const lock = domEl("span", "ct-track-lock");
      lock.style.left = `calc(${pct[ceilingIdx]}% + 10px)`;
      lock.appendChild(ctVisuals.lockIcon(12));
      track.appendChild(lock);
    }
    return track;
  },
  trustChart(cat, nextTargetLevel) {
    const pts = Array.isArray(cat.history) ? cat.history : [];
    const card = domEl("div", "ct-chart-card");
    if (pts.length === 0) {
      card.appendChild(
        domEl("p", "empty", "No grades recorded in this area yet. Click Grade a change to start tracking trust over time."),
      );
      return card;
    }

    const W = 640;
    const H = 168;
    const padL = 14;
    const padR = 72;
    const padT = 16;
    const padB = 18;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const yFor = (val) => padT + (1 - Math.max(0, Math.min(1, Number(val) || 0))) * plotH;

    const svg = svgEl("svg", {
      class: "ct-chart-svg",
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": `Trust score history for ${cat.label}`,
    });

    for (const g of [
      { lvl: 3, val: 0.85, label: "Auto 0.85" },
      { lvl: 2, val: 0.65, label: "Ship 0.65" },
      { lvl: 1, val: 0.4, label: "Assist 0.40" },
    ]) {
      if (cat.id === "governance" && g.lvl === 3) continue;
      const y = yFor(g.val);
      const active = nextTargetLevel === g.lvl;
      svg.appendChild(
        svgEl("line", {
          x1: padL,
          y1: y,
          x2: W - padR,
          y2: y,
          stroke: active ? "var(--accent)" : "var(--border)",
          "stroke-width": active ? 1.2 : 1,
          "stroke-dasharray": "3 3",
          opacity: active ? 0.85 : 0.9,
        }),
      );
      svg.appendChild(
        svgEl(
          "text",
          {
            x: W - padR + 8,
            y: y + 3.5,
            fill: active ? "var(--accent)" : "var(--fg-faint)",
            "font-size": 10.5,
            "font-family": "var(--font)",
          },
          g.label,
        ),
      );
    }

    const coords = pts.map((p, idx) => ({
      x: pts.length === 1 ? padL + plotW / 2 : padL + (idx / (pts.length - 1)) * plotW,
      y: yFor(p.score),
      p,
    }));

    if (coords.length > 1) {
      const d = coords.map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
      svg.appendChild(
        svgEl("path", {
          d,
          fill: "none",
          stroke: "var(--accent)",
          "stroke-width": 2,
          "stroke-linejoin": "round",
          "stroke-linecap": "round",
        }),
      );
    }

    coords.forEach((c, idx) => {
      const isLast = idx === coords.length - 1;
      const toneColor = c.p.y >= 1 ? "var(--fg)" : c.p.y >= 0.5 ? "var(--warn)" : "var(--err)";
      if (isLast) {
        svg.appendChild(svgEl("circle", { cx: c.x, cy: c.y, r: 7.5, fill: "var(--accent)", opacity: 0.25 }));
      }
      const dot = svgEl("circle", {
        cx: c.x,
        cy: c.y,
        r: isLast ? 4 : 3.1,
        fill: toneColor,
        stroke: "var(--ct-surface, var(--bg-2))",
        "stroke-width": 1.3,
      });
      const outLabel = OUTCOME_LABELS[c.p.outcome]?.label || c.p.outcome;
      dot.appendChild(
        svgEl(
          "title",
          {},
          `${formatRelativeTime(c.p.ts)} · ${outLabel} · trust ${Number(c.p.score).toFixed(2)}${c.p.note ? ` — ${c.p.note}` : ""}`,
        ),
      );
      svg.appendChild(dot);
    });

    card.appendChild(svg);
    const axis = domEl("div", "ct-chart-axis");
    axis.appendChild(domEl("span", "", formatRelativeTime(pts[0].ts)));
    if (pts.length > 1) {
      axis.appendChild(domEl("span", "", formatRelativeTime(pts[pts.length - 1].ts)));
    }
    card.appendChild(axis);
    return card;
  },
};
