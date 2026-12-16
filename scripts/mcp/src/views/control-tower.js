import { copyText, domEl, renderStatus } from "../dom.js";
import { dispatchSlashPrompt } from "./commands.js";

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

const ctStateMap = new WeakMap();

function getUiState(stateKey) {
  let state = ctStateMap.get(stateKey);
  if (!state) {
    state = {
      selectedRepoId: null,
      view: "overview",
      activeCategory: "tests",
      gradeModalOpen: false,
      gradeCategory: "tests",
      gradeGroup: "clean",
      gradeOutcome: "clean",
      gradeNote: "",
      trustGateHelpOpen: false,
      verifyInfoOpen: false,
      expandedGrades: new Set(),
    };
    ctStateMap.set(stateKey, state);
  }
  return state;
}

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

function makeShieldIcon() {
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
}

function makeRefreshIcon() {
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
}

function makeCheckCircleIcon(size = 14, filled = false) {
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
}

function makeLockIcon(size = 12) {
  const svg = svgEl("svg", { width: size, height: size, viewBox: "0 0 14 14", fill: "none", "aria-hidden": "true" });
  svg.appendChild(
    svgEl("rect", {
      x: 3,
      y: 6.2,
      width: 8,
      height: 5.8,
      rx: 1.5,
      stroke: "currentColor",
      "stroke-width": "1.25",
    }),
  );
  svg.appendChild(
    svgEl("path", {
      d: "M4.8 6.2V4.6a2.2 2.2 0 1 1 4.4 0v1.6",
      stroke: "currentColor",
      "stroke-width": "1.25",
      "stroke-linecap": "round",
    }),
  );
  return svg;
}

function makeUpCircleIcon() {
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
}

function getCategoryState(repo, catId) {
  const raw = repo?.evaluation?.categories?.[catId];
  const isGov = catId === "governance";
  const level = Number(raw?.level ?? repo?.confirmedLevels?.[catId] ?? 0);
  const ceiling = Number(raw?.ceiling ?? repo?.ceilings?.[catId] ?? 2);
  const maxCeiling = isGov ? 2 : Number(raw?.maxCeiling ?? 3);
  const score = Number(raw?.score ?? 0);
  const totalOutcomes = Number(raw?.totalOutcomes ?? (Number(raw?.clean ?? 0) + Number(raw?.edited ?? 0) + Number(raw?.reverted ?? 0)));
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
    promoReady: Boolean(raw?.promoReady),
    eligibleNextLevel: raw?.eligibleNextLevel ?? null,
    frozen: Boolean(raw?.frozen || repo?.chainValid === false),
    history: Array.isArray(raw?.history) ? raw.history : [],
  };
}

function simulateNextScore(score, outcome) {
  const meta = OUTCOME_LABELS[outcome] || OUTCOME_LABELS.clean;
  if (meta.y >= 0.5) {
    return Math.max(0, Math.min(1, score + TRUST_EMA_ALPHA * (meta.y - score)));
  }
  return Math.max(0, Math.min(1, score / 2));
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

function computeNextProgress(cat, maxBrier = 0.12) {
  if (cat.frozen) {
    return { status: "frozen", text: "Frozen (chain broken)", ratio: 0, cleanNeeded: null, targetLevel: null };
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
    return {
      status: "in_progress",
      text: `${cleanNeeded} clean to ${targetShort}`,
      ratio,
      cleanNeeded,
      targetLevel,
    };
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
  if (targetLevel === 3 && cat.brier > maxBrier) {
    return {
      status: "brier",
      text: `Calibration > ${maxBrier.toFixed(2)}`,
      ratio: 0.85,
      cleanNeeded: 0,
      targetLevel,
    };
  }
  return {
    status: "in_progress",
    text: `1 clean to ${targetShort}`,
    ratio: Math.min(0.95, ratio),
    cleanNeeded: 1,
    targetLevel,
  };
}

function predictGradeEffect(cat, outcome, promotionMode, maxBrier = 0.12) {
  const nextScore = simulateNextScore(cat.score, outcome);
  const meta = OUTCOME_LABELS[outcome] || OUTCOME_LABELS.clean;
  if (cat.frozen) {
    return { nextScore, message: `${cat.short} stays frozen until ledger is verified.` };
  }
  if (meta.y === 0) {
    const nextLvl = Math.max(0, Math.min(cat.level, cat.ceiling) - 1);
    if (nextLvl < cat.level) {
      return { nextScore, message: `${cat.short} drops to ${LEVEL_META[nextLvl].full}.` };
    }
    return { nextScore, message: `${cat.short} stays at ${LEVEL_META[cat.level].full}.` };
  }

  let nextEarned = cat.earnedLevel;
  const totalAfter = cat.totalOutcomes + 1;
  const isMerge = outcome === "clean" || outcome === "approved_with_edits" || outcome === "follow_up_fix";
  const mergesAfter = cat.merges + (isMerge ? 1 : 0);

  if (nextEarned === 3 && (nextScore < LEVEL_THRESHOLDS[3].demoteBelow || cat.missedAudit)) nextEarned = 2;
  if (nextEarned === 2 && nextScore < LEVEL_THRESHOLDS[2].demoteBelow) nextEarned = 1;
  if (nextEarned === 1 && nextScore < LEVEL_THRESHOLDS[1].demoteBelow) nextEarned = 0;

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

  const cappedNext = Math.min(nextEarned, cat.ceiling);
  if (cappedNext > cat.level) {
    if (promotionMode === "auto" && cat.id !== "governance") {
      return { nextScore, message: `${cat.short} advances to ${LEVEL_META[cappedNext].full}.` };
    }
    return { nextScore, message: `${cat.short} becomes ready to promote to ${LEVEL_META[cappedNext].full}.` };
  }
  if (cappedNext < cat.level) {
    return { nextScore, message: `${cat.short} drops to ${LEVEL_META[cappedNext].full}.` };
  }
  return { nextScore, message: `${cat.short} stays at ${LEVEL_META[cat.level].full}.` };
}

function joinNatural(items) {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function formatRelativeTime(ts) {
  const parsed = Date.parse(String(ts || ""));
  if (!Number.isFinite(parsed)) return "Recently";
  const diffDays = Math.max(0, Math.floor((Date.now() - parsed) / 86400000));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 60) return `${diffDays} days ago`;
  const months = Math.floor(diffDays / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

function buildHeroCopy(cats, maxBrier) {
  if (cats.some((c) => c.frozen)) {
    return {
      title: "Trust ledger needs verification.",
      sub: "Autonomy levels are frozen at Observe until chain integrity is restored.",
    };
  }
  const peak = cats.reduce((mx, c) => Math.max(mx, c.level), 0);
  let title;
  if (peak === 0) {
    title = "Start grading changes to build earned trust.";
  } else {
    const names = cats.filter((c) => c.level === peak).map((c) => c.short);
    const verb = names.length === 1 ? "has" : "have";
    title = `${joinNatural(names)} ${verb} reached ${LEVEL_META[peak].full}.`;
  }

  const readyCat = cats.find((c) => c.promoReady && c.eligibleNextLevel !== null);
  if (readyCat) {
    const tgt = Math.min(readyCat.ceiling, readyCat.eligibleNextLevel);
    return { title, sub: `${readyCat.short} is ready to promote to ${LEVEL_META[tgt].full}.` };
  }

  const candidates = cats
    .map((c) => ({ cat: c, next: computeNextProgress(c, maxBrier) }))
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

  const cooldownCat = cats.find((c) => c.level < c.ceiling && c.revertCooldownDaysRemaining > 0);
  if (cooldownCat) {
    const d = cooldownCat.revertCooldownDaysRemaining;
    return {
      title,
      sub: `${cooldownCat.short} needs ${d} more ${d === 1 ? "day" : "days"} without a revert.`,
    };
  }
  return { title, sub: "Every area is at its configured ceiling." };
}

function renderLevelTrack(cat) {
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
    const cls =
      i < levelIdx
        ? "passed"
        : i === levelIdx
          ? "current"
          : i <= ceilingIdx
            ? "future"
            : "policy";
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
    lock.appendChild(makeLockIcon(12));
    track.appendChild(lock);
  }

  return track;
}

function renderTrustChartSvg(cat, nextTargetLevel) {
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

  const guides = [
    { lvl: 3, val: 0.85, label: "Auto 0.85" },
    { lvl: 2, val: 0.65, label: "Ship 0.65" },
    { lvl: 1, val: 0.4, label: "Assist 0.40" },
  ];
  for (const g of guides) {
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

  const coords = pts.map((p, idx) => {
    const x = pts.length === 1 ? padL + plotW / 2 : padL + (idx / (pts.length - 1)) * plotW;
    return { x, y: yFor(p.score), p };
  });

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
    const toneColor =
      c.p.y >= 1 ? "var(--fg)" : c.p.y >= 0.5 ? "var(--warn)" : "var(--err)";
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
}

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;

  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const canMutate = typeof actions?.callTool === "function";
  const trustGateEnabled = data?.trustGateEnabled === true;
  const repos = Array.isArray(data?.repos) ? data.repos : [];
  const stateKey = actions?.stateKey || targetRoot;
  const ui = getUiState(stateKey);

  let selectedId =
    data?.selectedRepoId && repos.some((r) => r.repoId === data.selectedRepoId)
      ? data.selectedRepoId
      : ui.selectedRepoId && repos.some((r) => r.repoId === ui.selectedRepoId)
        ? ui.selectedRepoId
        : repos[0]?.repoId || null;
  if (selectedId) ui.selectedRepoId = selectedId;

  const runMutation = async (toolName, toolArgs, pendingMsg, doneMsg, opts = {}) => {
    if (!canMutate) return;
    setStatus(pendingMsg);
    try {
      const res = await actions.callTool(toolName, toolArgs);
      if (res?.isError === true) {
        const errText = res?.content?.[0]?.text || "Host rejected mutation";
        throw new Error(errText);
      }
      if (opts.closeModal) {
        ui.gradeModalOpen = false;
        ui.gradeNote = "";
      }
      const nextPayload = res?.structuredContent?.controlTower;
      if (nextPayload) {
        const merged = { ...nextPayload, selectedRepoId: toolArgs.repoId || selectedId };
        actions?.onDataUpdate?.(merged);
        render(targetRoot, merged, actions);
        setStatus(doneMsg);
        return;
      }
      const refreshed = await actions.callTool("get_control_tower_state", { repoId: toolArgs.repoId || selectedId || undefined });
      if (refreshed?.structuredContent) {
        const merged = { ...refreshed.structuredContent, selectedRepoId: toolArgs.repoId || selectedId };
        actions?.onDataUpdate?.(merged);
        render(targetRoot, merged, actions);
      } else {
        draw();
      }
      setStatus(doneMsg);
    } catch (err) {
      draw();
      setStatus(`Update failed: ${err?.message || "unknown error"}`);
    }
  };

  const makePromotionSelect = (repo) => {
    const promoSel = document.createElement("select");
    promoSel.id = "ct-promotion-mode";
    promoSel.name = "promotionMode";
    promoSel.className = "ct-inline-select";
    promoSel.setAttribute("aria-label", "Promotion mode");
    for (const [val, label] of [
      ["manual", "Manual promotion"],
      ["auto", "Automatic promotion"],
    ]) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = label;
      promoSel.appendChild(opt);
    }
    promoSel.value = repo.promotionMode === "auto" ? "auto" : "manual";
    promoSel.disabled = !canMutate || Boolean(repo.evaluation?.promotionLockedByPolicy);
    promoSel.addEventListener("change", () => {
      promoSel.disabled = true;
      runMutation(
        "apply_trust_settings",
        { repoId: repo.repoId, promotionMode: promoSel.value },
        `Setting promotionMode=${promoSel.value}...`,
        `Promotion mode updated to ${promoSel.value}.`,
      );
    });
    return promoSel;
  };

  const renderTopBar = (repo) => {
    const bar = domEl("header", "ct-topbar");
    const left = domEl("div", "ct-topbar-left");
    left.appendChild(domEl("h1", "ct-brand", "Control Tower"));

    if (repos.length > 0) {
      const select = document.createElement("select");
      select.id = "ct-repo-select";
      select.name = "repoId";
      select.className = "ct-select-pill";
      select.setAttribute("aria-label", "Select repository");
      for (const r of repos) {
        const opt = document.createElement("option");
        opt.value = r.repoId;
        const label = r.name && r.name !== r.repoId ? `${r.name} · ${r.repoId.slice(0, 8)}` : r.repoId;
        opt.textContent = `${label}${r.chainValid === false ? " [BROKEN]" : ""}`;
        select.appendChild(opt);
      }
      select.value = selectedId || repos[0].repoId;
      select.addEventListener("change", () => {
        selectedId = select.value;
        ui.selectedRepoId = selectedId;
        draw();
      });
      left.appendChild(select);
    }
    bar.appendChild(left);

    const right = domEl("div", "ct-topbar-right");
    if (repo) {
      const verified = repo.chainValid !== false;
      const vBtn = domEl("button", "ct-verify-btn");
      vBtn.type = "button";
      vBtn.setAttribute("aria-expanded", String(ui.verifyInfoOpen));
      vBtn.appendChild(domEl("span", `ct-dot ${verified ? "ok" : "err"}`));
      vBtn.appendChild(domEl("span", "", verified ? "Verified" : "Chain broken"));
      vBtn.addEventListener("click", () => {
        ui.verifyInfoOpen = !ui.verifyInfoOpen;
        draw();
      });
      right.appendChild(vBtn);
    }

    if (canMutate) {
      const refBtn = domEl("button", "ct-icon-btn");
      refBtn.type = "button";
      refBtn.setAttribute("aria-label", "Refresh Control Tower");
      refBtn.title = "Refresh Control Tower";
      refBtn.appendChild(makeRefreshIcon());
      refBtn.addEventListener("click", async () => {
        refBtn.disabled = true;
        setStatus("Refreshing Control Tower state...");
        try {
          const res = await actions.callTool("get_control_tower_state", { repoId: selectedId || undefined });
          if (res?.structuredContent) {
            const merged = { ...res.structuredContent, selectedRepoId: selectedId };
            actions?.onDataUpdate?.(merged);
            render(targetRoot, merged, actions);
            setStatus("Control Tower refreshed.");
          } else {
            refBtn.disabled = false;
            setStatus("Control Tower refresh returned empty state.");
          }
        } catch (err) {
          refBtn.disabled = false;
          setStatus(`Refresh failed: ${err.message}`);
        }
      });
      right.appendChild(refBtn);
    }

    if (repo) {
      const gradeBtn = domEl("button", "ct-grade-btn");
      gradeBtn.type = "button";
      gradeBtn.id = "ct-open-grade-modal";
      gradeBtn.disabled = !canMutate;
      gradeBtn.appendChild(makeCheckCircleIcon(14, false));
      gradeBtn.appendChild(domEl("span", "", "Grade a change"));
      gradeBtn.addEventListener("click", () => {
        ui.gradeCategory = ui.view === "detail" ? ui.activeCategory : ui.gradeCategory || "tests";
        ui.gradeModalOpen = true;
        draw();
      });
      right.appendChild(gradeBtn);
    }

    bar.appendChild(right);
    return bar;
  };

  const renderVerifyDetails = (repo) => {
    const box = domEl("div", "card");
    const head = domEl("div", "card-head");
    head.appendChild(domEl("h3", "card-title", `${repo.name} (${repo.repoId}) — Integrity & Paths`));
    const badges = domEl("div", "badges");
    badges.appendChild(
      domEl("span", `pill ${repo.ledgerChainValid !== false ? "ok" : "err"}`, `ledger: ${repo.ledgerChainValid !== false ? "valid" : "BROKEN"}`),
    );
    badges.appendChild(
      domEl(
        "span",
        `pill ${repo.settingsAuditChainValid !== false ? "ok" : "err"}`,
        `settings-audit: ${repo.settingsAuditPresent ? (repo.settingsAuditChainValid ? "valid" : "BROKEN") : "clean"}`,
      ),
    );
    if (typeof data?.latencyMs === "number") {
      badges.appendChild(domEl("span", "pill", `${data.latencyMs.toFixed(1)} ms (${data.cacheHit ? "warm" : "cold"})`));
    }
    head.appendChild(badges);
    box.appendChild(head);
    box.appendChild(domEl("div", "row mono", `Active Root: ${repo.activeRoot || "(ephemeral worktrees cleaned; commonDir active)"}`));
    box.appendChild(domEl("div", "row mono muted", `Common Dir: ${repo.commonDir || "unknown"}`));
    if (repo.settingsAuditChainValid === false) {
      const repairCmd = `node scripts/trust/cli.mjs repair-audit --repo ${repo.repoId}`;
      const repairBtn = domEl("button", "btn btn-sm", "Copy repair-audit command");
      repairBtn.type = "button";
      repairBtn.style.marginTop = "8px";
      repairBtn.addEventListener("click", () => copyText(repairCmd, "repair-audit", setStatus));
      box.appendChild(repairBtn);
    }
    return box;
  };

  const renderTrustGateBanner = () => {
    const wrap = document.createDocumentFragment();
    const banner = domEl("div", "ct-gate-banner");
    const left = domEl("div", "ct-gate-left");
    const icon = domEl("span", "ct-gate-icon");
    icon.appendChild(makeShieldIcon());
    left.appendChild(icon);
    const copy = domEl("span");
    copy.appendChild(domEl("strong", "", "Trust gate is off."));
    copy.appendChild(
      document.createTextNode(" Levels are tracked, but they don't pause risky actions yet."),
    );
    left.appendChild(copy);
    banner.appendChild(left);

    const turnOnBtn = domEl("button", "btn btn-sm", ui.trustGateHelpOpen ? "Hide steps" : "Turn on");
    turnOnBtn.type = "button";
    turnOnBtn.id = "ct-trust-gate-help-btn";
    turnOnBtn.setAttribute("aria-expanded", String(ui.trustGateHelpOpen));
    turnOnBtn.addEventListener("click", () => {
      ui.trustGateHelpOpen = !ui.trustGateHelpOpen;
      draw();
    });
    banner.appendChild(turnOnBtn);
    wrap.appendChild(banner);

    if (ui.trustGateHelpOpen) {
      const help = domEl("div", "ct-help-box");
      help.id = "ct-trust-gate-help";
      help.appendChild(
        domEl(
          "div",
          "",
          "Control Tower cannot rewrite hooks.json directly because lifecycle hooks are a protected governance surface.",
        ),
      );
      const list = domEl("ol", "ct-help-list");
      const li1 = document.createElement("li");
      li1.appendChild(document.createTextNode("Open Antigravity "));
      li1.appendChild(domEl("strong", "", "Customizations > Hooks"));
      li1.appendChild(document.createTextNode(" (or edit "));
      li1.appendChild(domEl("span", "mono", "hooks.json"));
      li1.appendChild(document.createTextNode(" in the AStack plugin) and enable "));
      li1.appendChild(domEl("span", "mono", "astack-trust-gate"));
      li1.appendChild(document.createTextNode("."));
      const li2 = document.createElement("li");
      li2.textContent =
        "In v0.5.1, turning it on enforces ceilings by pausing or blocking unverified or low-trust actions. Earned auto-approve speedups land in Wave 3.";
      list.append(li1, li2);
      help.appendChild(list);

      const act = domEl("div", "actions");
      const setupBtn = domEl("button", "btn btn-sm", "Copy /setup-astack");
      setupBtn.type = "button";
      setupBtn.addEventListener("click", () =>
        dispatchSlashPrompt("/setup-astack Review split lifecycle hooks and check astack-trust-gate status.", {
          actions,
          setStatus,
          label: "/setup-astack",
          manualOnly: true,
        }),
      );
      const closeBtn = domEl("button", "btn btn-sm", "Dismiss");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", () => {
        ui.trustGateHelpOpen = false;
        draw();
      });
      act.append(setupBtn, closeBtn);
      help.appendChild(act);
      wrap.appendChild(help);
    }
    return wrap;
  };

  const renderOverview = (repo, cats, maxBrier) => {
    const frag = document.createDocumentFragment();

    if (!trustGateEnabled) {
      frag.appendChild(renderTrustGateBanner());
    }

    if (canMutate && repo.evaluation?.lastAutoPromo) {
      const lp = repo.evaluation.lastAutoPromo;
      const undoBar = domEl("div", "ct-gate-banner");
      const undoCopy = domEl("div", "ct-gate-left");
      undoCopy.appendChild(
        domEl(
          "span",
          "",
          `Auto-promoted ${AREA_META[lp.catId]?.short || lp.catId} from L${lp.fromLvl} to L${lp.toLvl}.`,
        ),
      );
      const undoBtn = domEl("button", "btn btn-sm", "Undo Auto Promo");
      undoBtn.type = "button";
      undoBtn.addEventListener("click", () => {
        undoBtn.disabled = true;
        runMutation(
          "apply_trust_settings",
          { repoId: repo.repoId, undoAutoPromo: true },
          "Undoing last auto-promotion...",
          "Reverted last auto-promotion and switched to manual.",
        );
      });
      undoBar.append(undoCopy, undoBtn);
      frag.appendChild(undoBar);
    }

    const heroCopy = buildHeroCopy(cats, maxBrier);
    const hero = domEl("section", "ct-hero");
    hero.appendChild(domEl("h2", "ct-hero-title", heroCopy.title));
    hero.appendChild(domEl("p", "ct-hero-sub", heroCopy.sub));

    const meta = domEl("div", "ct-hero-meta");
    const totalGrades = Number(repo.outcomeCount ?? repo.evaluation?.totalOutcomes ?? 0);
    meta.appendChild(domEl("span", "num", `${totalGrades} ${totalGrades === 1 ? "grade" : "grades"}`));
    meta.appendChild(domEl("span", "", "·"));
    meta.appendChild(makePromotionSelect(repo));
    meta.appendChild(domEl("span", "", "·"));
    meta.appendChild(domEl("span", "num", `${repos.length} ${repos.length === 1 ? "repository" : "repositories"}`));
    hero.appendChild(meta);
    frag.appendChild(hero);

    const card = domEl("section", "ct-table-card");
    const head = domEl("div", "ct-matrix-head");
    head.appendChild(domEl("span", "", "Area"));
    const stages = domEl("div", "ct-stage-labels");
    for (const st of ["Observe", "Assist", "Ship", "Auto-merge"]) {
      stages.appendChild(domEl("span", "", st));
    }
    head.appendChild(stages);
    const trustHead = domEl("span", "", "Trust");
    trustHead.style.textAlign = "right";
    head.appendChild(trustHead);
    head.appendChild(domEl("span", "", "Next"));
    head.appendChild(domEl("span", "", ""));
    card.appendChild(head);

    for (const cat of cats) {
      const next = computeNextProgress(cat, maxBrier);
      const row = domEl("div", "ct-matrix-row");
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      row.dataset.category = cat.id;
      row.setAttribute("aria-label", `Inspect ${cat.label}`);

      const openDetail = () => {
        ui.activeCategory = cat.id;
        ui.gradeCategory = cat.id;
        ui.view = "detail";
        draw();
      };
      row.addEventListener("click", openDetail);
      row.addEventListener("keydown", (evt) => {
        if (evt.key === "Enter" || evt.key === " ") {
          evt.preventDefault?.();
          openDetail();
        }
      });

      const areaCell = domEl("div", "ct-area-cell");
      areaCell.appendChild(domEl("span", "ct-area-name", cat.label));
      areaCell.appendChild(domEl("span", "ct-area-id", cat.id));
      row.appendChild(areaCell);

      row.appendChild(renderLevelTrack(cat));
      row.appendChild(domEl("span", "ct-score-cell", cat.score.toFixed(2)));

      const nextCell = domEl("div", "ct-next-cell");
      if (next.status === "promo_ready" && canMutate) {
        const promBtn = domEl("button", "btn btn-sm primary", `Promote → L${next.targetLevel}`);
        promBtn.type = "button";
        promBtn.addEventListener("click", (evt) => {
          evt.stopPropagation?.();
          promBtn.disabled = true;
          runMutation(
            "apply_trust_settings",
            { repoId: repo.repoId, promoteCategory: cat.id },
            `Promoting ${cat.short}...`,
            `Promoted ${cat.short}.`,
          );
        });
        nextCell.appendChild(promBtn);
      } else {
        if (next.status !== "at_ceiling" && next.status !== "frozen") {
          const bar = domEl("span", "ct-mini-bar");
          const fill = domEl("span", "ct-mini-fill");
          fill.style.width = `${Math.round(next.ratio * 100)}%`;
          bar.appendChild(fill);
          nextCell.appendChild(bar);
        }
        nextCell.appendChild(domEl("span", "", next.text));
      }
      row.appendChild(nextCell);
      row.appendChild(domEl("span", "ct-chev", "›"));
      card.appendChild(row);
    }
    frag.appendChild(card);

    const foot = domEl("footer", "ct-footer-bar");
    const legend = domEl("div", "ct-legend");
    const legCur = domEl("span", "ct-legend-item");
    legCur.appendChild(domEl("span", "ct-dot accent"));
    legCur.appendChild(domEl("span", "", "Current level"));
    const legCeil = domEl("span", "ct-legend-item");
    legCeil.appendChild(domEl("span", "ct-legend-tick"));
    legCeil.appendChild(domEl("span", "", "Your ceiling"));
    const legRoom = domEl("span", "ct-legend-item");
    legRoom.appendChild(domEl("span", "ct-legend-dots"));
    legRoom.appendChild(domEl("span", "", "Room allowed by policy"));
    const legLock = domEl("span", "ct-legend-item");
    legLock.appendChild(makeLockIcon(11));
    legLock.appendChild(domEl("span", "", "Fixed by policy"));
    legend.append(legCur, legCeil, legRoom, legLock);
    foot.appendChild(legend);

    const footRight = domEl("div", "badges");
    footRight.appendChild(
      domEl(
        "span",
        "",
        repo.chainValid !== false
          ? "Ledger and settings audit verified"
          : "Ledger or settings audit chain broken",
      ),
    );
    const prePrBtn = domEl("button", "btn btn-sm", `Copy /pre-pr for ${repo.name}`);
    prePrBtn.type = "button";
    prePrBtn.addEventListener("click", () =>
      dispatchSlashPrompt(`/pre-pr Compile dossier and inspect ${repo.name} readiness.`, {
        actions,
        setStatus,
        label: "/pre-pr",
        manualOnly: true,
      }),
    );
    footRight.appendChild(prePrBtn);
    foot.appendChild(footRight);
    frag.appendChild(foot);

    return frag;
  };

  const renderDetail = (repo, cats, maxBrier) => {
    const activeCat = cats.find((c) => c.id === ui.activeCategory) || cats[0];
    const grid = domEl("div", "ct-detail-grid");

    const sidebar = domEl("aside", "ct-sidebar");
    const backBtn = domEl("button", "ct-back-btn");
    backBtn.type = "button";
    backBtn.id = "ct-back-overview";
    backBtn.textContent = "‹ Overview";
    backBtn.addEventListener("click", () => {
      ui.view = "overview";
      draw();
    });
    sidebar.appendChild(backBtn);

    const nav = domEl("nav", "ct-nav-list");
    nav.setAttribute("aria-label", "Codebase areas");
    for (const c of cats) {
      const item = domEl("button", `ct-nav-item${c.id === activeCat.id ? " active" : ""}`);
      item.type = "button";
      item.dataset.navCategory = c.id;
      const left = domEl("span", "ct-nav-left");
      const bars = domEl("span", "ct-bars");
      for (const [lvlReq, h] of [
        [1, 5],
        [2, 8],
        [3, 11],
      ]) {
        const b = domEl("span", `ct-bar${c.level >= lvlReq ? " on" : ""}`);
        b.style.height = `${h}px`;
        bars.appendChild(b);
      }
      left.appendChild(bars);
      left.appendChild(domEl("span", "", c.short));
      item.appendChild(left);
      item.appendChild(domEl("span", "mono num", c.score.toFixed(2)));
      item.addEventListener("click", () => {
        ui.activeCategory = c.id;
        ui.gradeCategory = c.id;
        draw();
      });
      nav.appendChild(item);
    }
    sidebar.appendChild(nav);

    const sideMeta = domEl("div", "ct-sidebar-meta");
    sideMeta.appendChild(makePromotionSelect(repo));
    sideMeta.appendChild(
      domEl("span", "", repo.chainValid !== false ? "Ledger verified" : "Ledger chain broken"),
    );
    sidebar.appendChild(sideMeta);
    grid.appendChild(sidebar);

    const main = domEl("div", "ct-detail-main");
    const heading = domEl("div");
    heading.appendChild(domEl("div", "ct-detail-kicker", activeCat.id));
    heading.appendChild(domEl("h2", "ct-detail-title", activeCat.label));
    main.appendChild(heading);

    const strip = domEl("div", "ct-summary-strip");

    const lvlCell = domEl("div", "ct-summary-cell");
    lvlCell.appendChild(domEl("span", "ct-summary-label", "Level"));
    const lvlVal = domEl("div", "ct-summary-value");
    lvlVal.appendChild(domEl("span", "", LEVEL_META[activeCat.level]?.full || `L${activeCat.level}`));
    if (canMutate && activeCat.promoReady && activeCat.eligibleNextLevel !== null) {
      const targetLvl = Math.min(activeCat.ceiling, activeCat.eligibleNextLevel);
      const pBtn = domEl("button", "btn btn-sm primary", `Promote → L${targetLvl}`);
      pBtn.type = "button";
      pBtn.addEventListener("click", () => {
        pBtn.disabled = true;
        runMutation(
          "apply_trust_settings",
          { repoId: repo.repoId, promoteCategory: activeCat.id },
          `Promoting ${activeCat.short}...`,
          `Promoted ${activeCat.short}.`,
        );
      });
      lvlVal.appendChild(pBtn);
    }
    lvlCell.appendChild(lvlVal);
    lvlCell.appendChild(
      domEl("span", "ct-summary-sub", `L${activeCat.level} · ${LEVEL_META[activeCat.level]?.desc || ""}`),
    );
    strip.appendChild(lvlCell);

    const trustCell = domEl("div", "ct-summary-cell");
    trustCell.appendChild(domEl("span", "ct-summary-label", "Trust"));
    trustCell.appendChild(domEl("div", "ct-summary-value", activeCat.score.toFixed(2)));
    const wd = activeCat.weeklyDelta;
    const deltaText =
      Math.abs(wd) < 0.005
        ? "No change this week"
        : `${wd > 0 ? "+" : ""}${wd.toFixed(2)} this week`;
    trustCell.appendChild(domEl("span", "ct-summary-sub", deltaText));
    strip.appendChild(trustCell);

    const ceilCell = domEl("div", "ct-summary-cell");
    ceilCell.appendChild(domEl("span", "ct-summary-label", "Ceiling"));
    if (activeCat.id === "governance") {
      const lockVal = domEl("div", "ct-summary-value");
      lockVal.appendChild(makeLockIcon(15));
      lockVal.appendChild(domEl("span", "", `L${activeCat.ceiling}`));
      ceilCell.appendChild(lockVal);
      ceilCell.appendChild(domEl("span", "ct-summary-sub", "Fixed by policy (max L2)"));
    } else {
      const seg = domEl("div", "ct-seg");
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", `${activeCat.short} ceiling`);
      for (const lvlOpt of [1, 2, 3]) {
        if (lvlOpt > activeCat.maxCeiling) continue;
        const b = domEl("button", `ct-seg-btn${activeCat.ceiling === lvlOpt ? " active" : ""}`, `L${lvlOpt}`);
        b.type = "button";
        b.dataset.ceilingLevel = String(lvlOpt);
        b.disabled = !canMutate;
        b.setAttribute("aria-pressed", String(activeCat.ceiling === lvlOpt));
        b.addEventListener("click", () => {
          if (lvlOpt === activeCat.ceiling) return;
          b.disabled = true;
          runMutation(
            "apply_trust_settings",
            { repoId: repo.repoId, setCeiling: { category: activeCat.id, ceiling: lvlOpt } },
            `Updating ${activeCat.short} ceiling to L${lvlOpt}...`,
            `${activeCat.short} ceiling set to L${lvlOpt}.`,
          );
        });
        seg.appendChild(b);
      }
      ceilCell.appendChild(seg);
      ceilCell.appendChild(domEl("span", "ct-summary-sub", `Policy allows up to L${activeCat.maxCeiling}`));
    }
    strip.appendChild(ceilCell);
    main.appendChild(strip);

    const nextTarget = activeCat.level < activeCat.ceiling ? activeCat.level + 1 : null;
    const pathSection = domEl("section");
    if (nextTarget) {
      const th = LEVEL_THRESHOLDS[nextTarget];
      pathSection.appendChild(domEl("h3", "ct-section-title", `Path to ${LEVEL_META[nextTarget].full}`));
      pathSection.appendChild(
        domEl("p", "ct-section-sub", `At L${nextTarget}, ${LEVEL_META[nextTarget].desc.charAt(0).toLowerCase()}${LEVEL_META[nextTarget].desc.slice(1)}`),
      );
      const listCard = domEl("div", "ct-list-card");
      const rows = [];

      if (nextTarget === 3) {
        rows.push({
          done: activeCat.merges >= th.minMerges,
          left: `At least ${th.minMerges} merged changes`,
          right: `${activeCat.merges} so far`,
        });
      } else {
        rows.push({
          done: activeCat.totalOutcomes >= th.minOutcomes,
          left: `At least ${th.minOutcomes} grades`,
          right: `${activeCat.totalOutcomes} so far`,
        });
      }

      const cleanNeed = estimateCleanGradesNeeded(activeCat, nextTarget);
      rows.push({
        done: activeCat.score >= th.minScore,
        left: `Trust of ${th.minScore.toFixed(2)} or higher`,
        right:
          activeCat.score >= th.minScore
            ? `${activeCat.score.toFixed(2)} met`
            : `${activeCat.score.toFixed(2)} now · about ${Math.max(1, cleanNeed)} clean ${cleanNeed === 1 ? "grade" : "grades"}`,
      });

      if (nextTarget >= 2) {
        const rem = activeCat.revertCooldownDaysRemaining;
        rows.push({
          done: rem === 0,
          left: "No reverts for 14 days",
          right: rem === 0 ? "Clear" : `${rem} ${rem === 1 ? "day" : "days"} to go`,
        });
      }

      if (nextTarget === 3) {
        rows.push({
          done: activeCat.brier <= maxBrier,
          left: `Risk calibration (Brier) ≤ ${maxBrier.toFixed(2)}`,
          right: `${activeCat.brier.toFixed(2)} now`,
        });
        if (activeCat.missedAudit) {
          rows.push({
            done: false,
            left: "Complete sampled audit",
            right: "Pending audit",
          });
        }
      }

      for (const r of rows) {
        const rowEl = domEl("div", "ct-check-row");
        const leftEl = domEl("span", "ct-check-left");
        if (r.done) {
          leftEl.appendChild(makeCheckCircleIcon(15, true));
        } else {
          const ring = svgEl("svg", { width: 15, height: 15, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" });
          ring.appendChild(svgEl("circle", { cx: 8, cy: 8, r: 6.2, stroke: "var(--accent)", "stroke-width": "1.35", opacity: 0.7 }));
          leftEl.appendChild(ring);
        }
        leftEl.appendChild(domEl("span", "", r.left));
        rowEl.append(leftEl, domEl("span", "ct-check-right", r.right));
        listCard.appendChild(rowEl);
      }
      pathSection.appendChild(listCard);
    } else {
      pathSection.appendChild(domEl("h3", "ct-section-title", `At ${LEVEL_META[activeCat.level].full}`));
      const msg =
        activeCat.ceiling < activeCat.maxCeiling
          ? `This area has reached your L${activeCat.ceiling} ceiling. Raise the ceiling above to unlock ${LEVEL_META[activeCat.ceiling + 1].full}.`
          : `This area has reached the maximum autonomy allowed by policy (L${activeCat.maxCeiling}).`;
      pathSection.appendChild(domEl("p", "ct-section-sub", msg));
    }
    main.appendChild(pathSection);

    const chartSection = domEl("section");
    const cHead = domEl("div", "ct-section-head");
    cHead.appendChild(domEl("h3", "ct-section-title", "Trust over time"));
    const cLeg = domEl("div", "ct-legend");
    for (const [cls, txt] of [
      ["", "Clean"],
      ["warn", "Edited"],
      ["err", "Reverted"],
    ]) {
      const item = domEl("span", "ct-legend-item");
      const dot = domEl("span", `ct-dot ${cls}`);
      if (!cls) dot.style.background = "var(--fg)";
      item.append(dot, domEl("span", "", txt));
      cLeg.appendChild(item);
    }
    cHead.appendChild(cLeg);
    chartSection.appendChild(cHead);
    chartSection.appendChild(renderTrustChartSvg(activeCat, nextTarget));
    main.appendChild(chartSection);

    const gradesSection = domEl("section");
    gradesSection.appendChild(domEl("h3", "ct-section-title", "Recent grades"));
    const gradesCard = domEl("div", "ct-list-card");
    gradesCard.style.marginTop = "8px";
    const recentDesc = [...activeCat.history].reverse();
    if (recentDesc.length === 0) {
      const emptyRow = domEl("div", "ct-grade-row");
      emptyRow.appendChild(domEl("span", "muted", "No grades logged for this area yet."));
      gradesCard.appendChild(emptyRow);
    } else {
      const isExpanded = ui.expandedGrades.has(activeCat.id);
      const visible = isExpanded ? recentDesc : recentDesc.slice(0, 4);
      for (const entry of visible) {
        const meta = OUTCOME_LABELS[entry.outcome] || { label: entry.outcome, tone: "warn" };
        const gRow = domEl("div", "ct-grade-row");
        const gLeft = domEl("div", "ct-grade-left");
        const gDot = domEl("span", `ct-dot ${meta.tone === "ok" ? "" : meta.tone}`);
        if (meta.tone === "ok") gDot.style.background = "var(--fg)";
        gLeft.appendChild(gDot);
        gLeft.appendChild(domEl("span", "ct-grade-label", meta.label));
        gLeft.appendChild(domEl("span", `ct-grade-note${entry.note ? "" : " muted"}`, entry.note || "No note"));
        gRow.append(gLeft, domEl("span", "ct-grade-time", formatRelativeTime(entry.ts)));
        gradesCard.appendChild(gRow);
      }
      if (recentDesc.length > 4) {
        const toggleBtn = domEl(
          "button",
          "ct-show-all",
          isExpanded ? "Show fewer" : `Show all ${recentDesc.length}`,
        );
        toggleBtn.type = "button";
        toggleBtn.addEventListener("click", () => {
          if (isExpanded) ui.expandedGrades.delete(activeCat.id);
          else ui.expandedGrades.add(activeCat.id);
          draw();
        });
        gradesCard.appendChild(toggleBtn);
      }
    }
    gradesSection.appendChild(gradesCard);
    main.appendChild(gradesSection);

    const patterns = Array.isArray(repo.evaluation?.recurringPatterns) ? repo.evaluation.recurringPatterns : [];
    const matchedPattern =
      patterns.find((p) => Array.isArray(p.categories) && p.categories.includes(activeCat.id)) || patterns[0] || null;
    if (matchedPattern) {
      const rec = domEl("div", "ct-recurring");
      const recText = domEl("span");
      const areaNames = joinNatural(
        (matchedPattern.categories || []).map((id) => AREA_META[id]?.short || id),
      );
      recText.appendChild(domEl("strong", "", "⇄ Recurring: "));
      recText.appendChild(
        document.createTextNode(
          `${matchedPattern.phrase} came up in ${matchedPattern.count} notes${areaNames ? `, in ${areaNames}` : ""}.`,
        ),
      );
      const fixBtn = domEl("button", "btn btn-sm", "Fix with /correct");
      fixBtn.type = "button";
      fixBtn.id = "ct-fix-recurring-btn";
      fixBtn.addEventListener("click", () =>
        dispatchSlashPrompt(
          `/correct Prevent recurring issue (${matchedPattern.phrase}) seen in ${matchedPattern.count} graded notes${areaNames ? ` across ${areaNames}` : ""}.`,
          {
            actions,
            setStatus,
            label: "/correct",
            manualOnly: false,
          },
        ),
      );
      rec.append(recText, fixBtn);
      main.appendChild(rec);
    }

    grid.appendChild(main);
    return grid;
  };

  const renderGradeModal = (repo, cats, maxBrier) => {
    const cat = cats.find((c) => c.id === ui.gradeCategory) || cats[0];
    const activeGroup = OUTCOME_GROUPS.find((g) => g.id === ui.gradeGroup) || OUTCOME_GROUPS[0];
    if (!activeGroup.subtypes.some((s) => s.value === ui.gradeOutcome)) {
      ui.gradeOutcome = activeGroup.defaultOutcome;
    }
    const activeSubtype = activeGroup.subtypes.find((s) => s.value === ui.gradeOutcome) || activeGroup.subtypes[0];

    const backdrop = domEl("div", "ct-modal-backdrop");
    backdrop.addEventListener("click", (evt) => {
      if (evt.target === backdrop) {
        ui.gradeModalOpen = false;
        draw();
      }
    });

    const modal = domEl("div", "ct-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "ct-grade-modal-title");

    const head = domEl("div", "ct-modal-head");
    const headCopy = domEl("div");
    const titleEl = domEl("h2", "ct-modal-title", "Grade a change");
    titleEl.id = "ct-grade-modal-title";
    headCopy.appendChild(titleEl);
    headCopy.appendChild(
      domEl(
        "p",
        "ct-modal-sub",
        "Your grades decide how much freedom agents earn in each area. Honest grades mean fewer interruptions where agents are reliable.",
      ),
    );
    const closeBtn = domEl("button", "ct-icon-btn", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close dialog");
    closeBtn.addEventListener("click", () => {
      ui.gradeModalOpen = false;
      draw();
    });
    head.append(headCopy, closeBtn);
    modal.appendChild(head);

    const areaField = domEl("div", "ct-field");
    const areaHead = domEl("div", "ct-field-head");
    const areaLbl = domEl("label", "", "Area");
    areaLbl.setAttribute("for", "ct-outcome-category");
    areaHead.append(
      areaLbl,
      domEl("span", "num", `${LEVEL_META[cat.level]?.short || `L${cat.level}`} · trust ${cat.score.toFixed(2)}`),
    );
    const catSel = document.createElement("select");
    catSel.id = "ct-outcome-category";
    catSel.name = "outcomeCategory";
    catSel.className = "ct-field-select";
    catSel.setAttribute("aria-label", "Area");
    for (const c of cats) {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = `${c.short} · ${c.label}`;
      catSel.appendChild(opt);
    }
    catSel.value = cat.id;
    catSel.addEventListener("change", () => {
      ui.gradeCategory = catSel.value;
      draw();
    });
    areaField.append(areaHead, catSel);
    modal.appendChild(areaField);

    const nextCallout = domEl("div", "ct-next-callout");
    nextCallout.appendChild(makeUpCircleIcon());
    const callBody = domEl("div");
    if (cat.level < cat.ceiling) {
      const nextLvl = cat.level + 1;
      const cleanNeed = estimateCleanGradesNeeded(cat, nextLvl);
      callBody.appendChild(domEl("div", "ct-next-callout-title", `Next for ${cat.short}: ${LEVEL_META[nextLvl].full}`));
      const parts = [LEVEL_META[nextLvl].desc];
      if (cleanNeed > 0) {
        parts.push(`About ${cleanNeed} clean ${cleanNeed === 1 ? "grade" : "grades"} away`);
      } else {
        parts.push("Score threshold met");
      }
      if (nextLvl >= 2 && cat.revertCooldownDaysRemaining > 0) {
        const d = cat.revertCooldownDaysRemaining;
        parts[parts.length - 1] += `, plus ${d} ${d === 1 ? "day" : "days"} without a revert.`;
      } else {
        parts[parts.length - 1] += ".";
      }
      callBody.appendChild(domEl("div", "ct-next-callout-desc", parts.join(" ")));
    } else {
      callBody.appendChild(
        domEl("div", "ct-next-callout-title", `${cat.short} is at your ceiling (${LEVEL_META[cat.ceiling].full})`),
      );
      callBody.appendChild(
        domEl(
          "div",
          "ct-next-callout-desc",
          cat.ceiling < cat.maxCeiling
            ? "New grades keep trust calibrated. Raise the ceiling in Area Detail if you want higher autonomy."
            : "This area is already at the highest autonomy allowed by repository policy.",
        ),
      );
    }
    nextCallout.appendChild(callBody);
    modal.appendChild(nextCallout);

    const outcomeField = domEl("div", "ct-field");
    outcomeField.appendChild(domEl("div", "ct-field-head", `How did the agent's ${cat.short} change go?`));
    const cardsWrap = domEl("div", "ct-outcome-cards");
    for (const grp of OUTCOME_GROUPS) {
      const isSel = grp.id === activeGroup.id;
      const previewScore = simulateNextScore(cat.score, grp.defaultOutcome);
      const cardBtn = domEl("button", `ct-outcome-card${isSel ? " active" : ""}`);
      cardBtn.type = "button";
      cardBtn.dataset.outcomeGroup = grp.id;
      cardBtn.setAttribute("aria-pressed", String(isSel));

      const top = domEl("div", "ct-outcome-top");
      const name = domEl("span", "ct-outcome-name");
      name.appendChild(domEl("span", `ct-dot ${grp.tone}`));
      name.appendChild(domEl("span", "", grp.label));
      top.append(name, domEl("span", "ct-outcome-delta", `trust ${cat.score.toFixed(2)} → ${previewScore.toFixed(2)}`));
      cardBtn.appendChild(top);
      cardBtn.appendChild(
        domEl("div", "ct-outcome-desc", AREA_META[cat.id]?.examples?.[grp.id] || grp.subtypes[0].desc),
      );
      cardBtn.addEventListener("click", () => {
        ui.gradeGroup = grp.id;
        ui.gradeOutcome = grp.defaultOutcome;
        draw();
      });
      cardsWrap.appendChild(cardBtn);
    }
    outcomeField.appendChild(cardsWrap);
    outcomeField.appendChild(
      domEl("p", "ct-hint", "Rule of thumb: grade what you had to do, not how good the idea was."),
    );

    const subWrap = domEl("div", "ct-subtypes");
    for (const st of activeGroup.subtypes) {
      const pill = domEl("button", `ct-subtype-pill${st.value === ui.gradeOutcome ? " active" : ""}`, st.label);
      pill.type = "button";
      pill.dataset.outcomeValue = st.value;
      pill.setAttribute("aria-pressed", String(st.value === ui.gradeOutcome));
      pill.addEventListener("click", () => {
        ui.gradeOutcome = st.value;
        draw();
      });
      subWrap.appendChild(pill);
    }
    outcomeField.appendChild(subWrap);
    outcomeField.appendChild(domEl("p", "ct-hint", activeSubtype.desc));
    modal.appendChild(outcomeField);

    const noteField = domEl("div", "ct-field");
    const noteLbl = domEl("label", "ct-field-head", "Note · optional");
    noteLbl.setAttribute("for", "ct-outcome-note");
    const noteIn = document.createElement("input");
    noteIn.id = "ct-outcome-note";
    noteIn.name = "outcomeNote";
    noteIn.type = "text";
    noteIn.className = "ct-field-input";
    noteIn.value = ui.gradeNote;
    noteIn.placeholder = AREA_META[cat.id]?.placeholder || "Short note about what happened";
    noteIn.addEventListener("input", () => {
      ui.gradeNote = noteIn.value;
    });
    noteField.append(
      noteLbl,
      noteIn,
      domEl("p", "ct-hint", "A few words help spot repeated mistakes, so you can fix them at the source."),
    );
    modal.appendChild(noteField);

    const pred = predictGradeEffect(cat, ui.gradeOutcome, repo.promotionMode, maxBrier);
    const foot = domEl("div", "ct-modal-foot");
    foot.appendChild(domEl("span", "muted", pred.message));

    const btnGroup = domEl("div", "actions");
    const cancelBtn = domEl("button", "btn", "Cancel");
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", () => {
      ui.gradeModalOpen = false;
      draw();
    });

    const saveBtn = domEl("button", "ct-save-btn", "Save grade");
    saveBtn.type = "button";
    saveBtn.id = "ct-save-grade-btn";
    saveBtn.disabled = !canMutate;
    saveBtn.addEventListener("click", () => {
      saveBtn.disabled = true;
      const noteVal = ui.gradeNote.trim();
      runMutation(
        "record_trust_outcome",
        {
          repoId: repo.repoId,
          category: cat.id,
          outcome: ui.gradeOutcome,
          ...(noteVal ? { note: noteVal } : {}),
        },
        `Saving ${activeSubtype.label} grade for ${cat.short}...`,
        `Saved ${activeSubtype.label} grade for ${cat.short}.`,
        { closeModal: true },
      );
    });
    btnGroup.append(cancelBtn, saveBtn);
    foot.appendChild(btnGroup);
    modal.appendChild(foot);

    modal.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape") {
        ui.gradeModalOpen = false;
        draw();
      }
    });

    backdrop.appendChild(modal);
    return backdrop;
  };

  const draw = () => {
    const shell = domEl("div", "ct-shell");
    const repo = repos.find((r) => r.repoId === selectedId) || repos[0] || null;
    shell.appendChild(renderTopBar(repo));

    if (!repo) {
      const emptyCard = domEl("div", "card");
      emptyCard.appendChild(domEl("h2", "ct-hero-title", "No enrolled repositories yet"));
      emptyCard.appendChild(
        domEl(
          "p",
          "ct-hero-sub",
          "Run /setup-astack inside a git repository and commit .agents/risk-policy.json to start tracking Earned Trust.",
        ),
      );
      const setupBtn = domEl("button", "btn primary", "Copy /setup-astack");
      setupBtn.type = "button";
      setupBtn.style.marginTop = "10px";
      setupBtn.addEventListener("click", () =>
        dispatchSlashPrompt("/setup-astack Inspect this repository and scaffold AStack trust policies.", {
          actions,
          setStatus,
          label: "/setup-astack",
          manualOnly: true,
        }),
      );
      emptyCard.appendChild(setupBtn);
      shell.appendChild(emptyCard);
    } else {
      if (ui.verifyInfoOpen) {
        shell.appendChild(renderVerifyDetails(repo));
      }
      const maxBrier = Number(repo.evaluation?.maxBrierScore ?? 0.12);
      const cats = CAT_ORDER.map((catId) => getCategoryState(repo, catId));
      if (ui.view === "detail") {
        shell.appendChild(renderDetail(repo, cats, maxBrier));
      } else {
        shell.appendChild(renderOverview(repo, cats, maxBrier));
      }
      if (ui.gradeModalOpen) {
        shell.appendChild(renderGradeModal(repo, cats, maxBrier));
      }
    }

    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
    targetRoot.replaceChildren(shell);
  };

  draw();
}
