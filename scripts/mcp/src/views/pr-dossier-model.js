const SVG_NS = "http://www.w3.org/2000/svg";

const REVIEWER_SPECS = [
  { key: "verifier", label: "Correctness", ringIndex: 0 },
  { key: "critic", label: "Design", ringIndex: 1 },
  { key: "security", label: "Security", ringIndex: 2 },
];

const HERO_RINGS = [
  { r: 47, openDash: "230 65.3", staleDash: "12 9.09", rot: -10, drawCls: "pd-draw1", turnCls: "pd-turn1" },
  { r: 33, openDash: "162 45.3", staleDash: "12 8.73", rot: 190, drawCls: "pd-draw2", turnCls: "pd-turn2" },
  { r: 19, openDash: "92 27.4", staleDash: "11 8.9", rot: 75, drawCls: "pd-draw3", turnCls: "pd-turn3" },
];

const MINI_RINGS = [
  { r: 12, openDash: "58 17.4", staleDash: "4.4 3.14", rot: -10 },
  { r: 7.8, openDash: "36.5 12.5", staleDash: "4 3", rot: 190 },
  { r: 3.6, openDash: "15.5 7.1", staleDash: "3.2 2.45", rot: 75 },
];

const HEADLINES = {
  defect_blocked: "Not safe to merge yet",
  stale_evidence: "Check it again",
  policy_gate: "Good so far. Your turn.",
  ready_to_ship: "Safe to merge",
};

const WORD_NUMS = ["zero", "one", "two", "three"];

function plural(n, singular, pluralWord = `${singular}s`) {
  return `${n} ${n === 1 ? singular : pluralWord}`;
}

function countWord(n, cap = false) {
  const base = WORD_NUMS[n] ?? String(n);
  return cap ? base.charAt(0).toUpperCase() + base.slice(1) : base;
}

function joinNatural(items) {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function normalizePath(p) {
  return String(p || "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
}

function pathBasename(p) {
  const norm = normalizePath(p);
  if (!norm) return "";
  const idx = norm.lastIndexOf("/");
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

function trimWords(text, maxLen = 48) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1).replace(/\s+\S*$/, "").trim();
  return `${cut || clean.slice(0, maxLen - 1).trim()}...`;
}

function ensureSentence(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

function lowerFirst(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  if (/^[A-Z]{2,}/.test(s) || /^REVIEW\.md/.test(s) || /^\./.test(s)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function svgEl(tag, attrs = {}) {
  const el =
    typeof document.createElementNS === "function"
      ? document.createElementNS(SVG_NS, tag)
      : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined) {
      el.setAttribute(k, String(v));
    }
  }
  return el;
}

function buildSubtitle(vm, snapshotBadge) {
  const branch = vm.header?.branchName ? String(vm.header.branchName).trim() : "";
  if (branch) {
    return { prefix: "AStack PR dossier", detail: branch, mono: true, snapshotBadge };
  }
  const goal = trimWords(vm.intentStrip?.goal, 48);
  if (goal) {
    return { prefix: "AStack PR dossier", detail: goal, mono: false, snapshotBadge };
  }
  const shortHead = vm.header?.shortHead && vm.header.shortHead !== "none" ? vm.header.shortHead : "";
  return { prefix: "AStack PR dossier", detail: shortHead || null, mono: Boolean(shortHead), snapshotBadge };
}

function classifyReviewerState(spec, axis, mode, hasGovOrSecTrigger) {
  const attached = Boolean(axis?.attached);
  const stale = Boolean(axis?.stale);
  const status = String(axis?.status || "");
  const blockingCount = Number(axis?.blockingCount ?? 0);
  const totalCount = Number(axis?.totalCount ?? 0);

  if (stale || (mode === "stale_evidence" && attached)) {
    return { ringState: "stale", statusText: "Out of date", attached };
  }
  if (!attached) {
    if (
      spec.key === "security" &&
      (mode === "ready_to_ship" || (mode === "policy_gate" && !hasGovOrSecTrigger))
    ) {
      return { ringState: "skipped", statusText: "Not needed", attached: false };
    }
    return { ringState: "not_run", statusText: "Not run", attached: false };
  }
  if (
    axis?.tone === "err" ||
    blockingCount > 0 ||
    status === "FAIL" ||
    status === "oppose"
  ) {
    return { ringState: "blocked", statusText: "Says no", attached: true };
  }
  if (status === "concerns" || status === "PASS_WITH_NOTES" || (totalCount > 0 && blockingCount === 0)) {
    return { ringState: "notes", statusText: "Has notes", attached: true };
  }
  return { ringState: "passed", statusText: "Says yes", attached: true };
}

const STOP_WORDS = new Set(["the", "and", "for", "are", "but", "not", "you", "all", "can", "had", "her", "was", "one", "our", "out", "has", "use", "with", "this", "that", "from", "into"]);

function extractKeywords(text) {
  return new Set(
    String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w)),
  );
}

function keywordsOverlap(a, b) {
  const ka = extractKeywords(a);
  const kb = extractKeywords(b);
  let hits = 0;
  for (const w of ka) {
    if (kb.has(w)) hits += 1;
  }
  return hits >= 2;
}

function itemDisplayTitle(item) {
  const title = String(item.title || "").trim();
  const detail = String(item.detail || "").trim();
  if (item.axis === "critic" && detail && title.length <= 32 && !/\s/.test(title)) {
    return detail;
  }
  return title || detail || "Review issue";
}

function itemKeywordText(item) {
  return [item?.title, item?.detail, item?.evidence].filter(Boolean).join(" ");
}

function canMergeFindingItems(group, candidate) {
  if (group.items.some((it) => it.axis === candidate.axis)) {
    return (
      group.file &&
      candidate.file &&
      group.file === candidate.file &&
      group.line === candidate.line &&
      itemDisplayTitle(group.items[0]).toLowerCase() === itemDisplayTitle(candidate).toLowerCase()
    );
  }
  if (!group.file || !candidate.file || group.file !== candidate.file) {
    return false;
  }
  const sameRule = Boolean(group.ruleRef && candidate.ruleRef && group.ruleRef === candidate.ruleRef);
  const relatedCopy = keywordsOverlap(
    itemKeywordText(group.items[0]),
    itemKeywordText(candidate),
  );
  if (!sameRule && !relatedCopy) {
    return false;
  }
  if (group.line && candidate.line) {
    return Math.abs(group.line - candidate.line) <= 5;
  }
  return !group.line && !candidate.line;
}

function sortByBlockingAndAxis(items) {
  const priority = { verifier: 0, security: 1, critic: 2 };
  return [...items].sort((a, b) => {
    const blkDiff = (b.blocking ? 1 : 0) - (a.blocking ? 1 : 0);
    if (blkDiff !== 0) return blkDiff;
    return (priority[a.axis] ?? 9) - (priority[b.axis] ?? 9);
  });
}

function pickClearestTitle(items) {
  for (const item of sortByBlockingAndAxis(items)) {
    const t = itemDisplayTitle(item);
    if (t) return ensureSentence(t);
  }
  return "Review issue found.";
}

function pickBestFix(items) {
  for (const item of sortByBlockingAndAxis(items)) {
    const fix = String(item.suggestedFix || "").trim();
    if (fix) return ensureSentence(fix);
  }
  return "Fix this issue and run the check again.";
}

function pickTechNote(items, title) {
  const titleLower = title.toLowerCase();
  const notes = [];
  const seen = new Set();
  for (const item of items) {
    for (const raw of [item.detail, item.evidence]) {
      const clean = String(raw || "").trim();
      if (!clean) continue;
      const norm = clean.toLowerCase();
      if (norm === titleLower || seen.has(norm)) continue;
      seen.add(norm);
      notes.push(ensureSentence(clean));
    }
  }
  if (notes.length > 0) return notes.slice(0, 2).join(" ");
  const ids = items.map((i) => i.id).filter(Boolean);
  return ids.length > 0 ? `Flagged under ${ids.join(", ")}.` : "Reported during review.";
}

function synthesizeProblems(vm, mode) {
  const rawItems = Array.isArray(vm.reviewSummary?.items) ? vm.reviewSummary.items : [];
  const groups = [];

  for (const item of rawItems) {
    const normFile = normalizePath(item.file);
    const lineNum = Number.isInteger(item.line) && item.line > 0 ? item.line : null;
    const normalized = { ...item, file: normFile, line: lineNum };
    const match = groups.find((g) => canMergeFindingItems(g, normalized));
    if (match) {
      match.items.push(normalized);
      if (!match.line && lineNum) match.line = lineNum;
      if (!match.uri && item.uri) match.uri = item.uri;
    } else {
      groups.push({
        file: normFile,
        line: lineNum,
        uri: item.uri || null,
        ruleRef: item.ruleRef || null,
        items: [normalized],
      });
    }
  }

  let problems = groups.map((g, idx) => {
    const reviewerSpecs = REVIEWER_SPECS.filter((sp) => g.items.some((it) => it.axis === sp.key));
    const reviewers = reviewerSpecs.map((sp) => sp.label);
    const reviewerKeys = reviewerSpecs.map((sp) => sp.key);
    const title = pickClearestTitle(g.items);
    const fix = pickBestFix(g.items);
    const tech = pickTechNote(g.items, title);
    const base = pathBasename(g.file);
    const where = base ? `${base}${g.line ? `:${g.line}` : ""}` : null;
    const fullWhere = g.file ? `${g.file}${g.line ? `:${g.line}` : ""}` : null;
    const by =
      reviewers.length === 3
        ? "Found by all three reviewers"
        : reviewers.length > 0
          ? `Found by ${reviewers.join(" and ")}`
          : "Found by automated checks";

    return {
      id: g.items[0]?.id || `P-${idx + 1}`,
      title,
      by,
      fix,
      tech,
      file: g.file || null,
      line: g.line || 1,
      uri: g.uri || null,
      where,
      fullWhere,
      reviewers,
      reviewerKeys,
      blocking: g.items.some((it) => Boolean(it.blocking)),
    };
  });

  if (mode === "defect_blocked" && !problems.some((p) => p.blocking)) {
    const fallbacks = [];
    if (vm.proveTest?.attached && vm.proveTest.status === "FAILED") {
      fallbacks.push({
        id: "PROVE-TEST",
        title: "Tests still pass even without the implementation change.",
        by: "Found by automated checks",
        fix: "Add or tighten tests so they fail when the new behavior is removed.",
        tech: ensureSentence(vm.proveTest.reason || "Disposable-worktree prove-test check failed."),
        file: null,
        line: 1,
        uri: null,
        where: null,
        fullWhere: null,
        reviewers: [],
        reviewerKeys: [],
        blocking: true,
      });
    }
    for (const sig of vm.signals || []) {
      if (sig.tone !== "err" || sig.id === "critic_opposed" || sig.id === "security_failed" || sig.id === "prove_test_failed") {
        continue;
      }
      const base = pathBasename(sig.file);
      fallbacks.push({
        id: sig.id,
        title: ensureSentence(sig.evidence || `Guardrail ${sig.id} tripped`),
        by: "Found by automated checks",
        fix: "Resolve the failing guardrail and check again.",
        tech: `Signal ${sig.id}${sig.evidence ? `: ${sig.evidence}` : ""}.`,
        file: normalizePath(sig.file) || null,
        line: sig.line || 1,
        uri: sig.uri || null,
        where: base ? `${base}:${sig.line || 1}` : null,
        fullWhere: sig.file ? `${normalizePath(sig.file)}:${sig.line || 1}` : null,
        reviewers: [],
        reviewerKeys: [],
        blocking: true,
      });
    }
    if (fallbacks.length === 0) {
      for (const gr of vm.guardrails || []) {
        if (gr.tone !== "err") continue;
        fallbacks.push({
          id: gr.id,
          title: ensureSentence(`${gr.label} failed`),
          by: "Found by automated checks",
          fix: "Resolve this policy check and run the check again.",
          tech: ensureSentence(gr.detail || `${gr.label} failed`),
          file: null,
          line: 1,
          uri: null,
          where: null,
          fullWhere: null,
          reviewers: [],
          reviewerKeys: [],
          blocking: true,
        });
      }
    }
    problems = [...fallbacks, ...problems];
  }

  problems.sort((a, b) => {
    if (a.blocking !== b.blocking) return a.blocking ? -1 : 1;
    if (a.reviewers.length !== b.reviewers.length) return b.reviewers.length - a.reviewers.length;
    return String(a.file || "").localeCompare(String(b.file || "")) || (a.line || 0) - (b.line || 0);
  });

  return problems;
}

function buildWhyText(vm, mode, touchesGov) {
  const goal = trimWords(vm.intentStrip?.goal, 110);
  if (mode === "stale_evidence") {
    const anyStale = Boolean(
      vm.verifier?.stale || vm.critic?.stale || vm.security?.stale || vm.proveTest?.stale,
    );
    return anyStale
      ? "You changed the code after the review. The reviewers have not seen your latest version, so their answers may be wrong."
      : "No check has run on this commit yet. Run the check so the reviewers can inspect your latest code.";
  }
  if (mode === "policy_gate") {
    const lead = goal ? `${ensureSentence(goal)} ` : "";
    if (touchesGov) {
      return `${lead}It touches the code that limits what agents can do, and only a person can approve that.`;
    }
    const tier = Number(vm.header?.riskTier ?? 1);
    return `${lead}Tier ${tier} changes require a person to review and approve before merging.`;
  }
  if (mode === "ready_to_ship") {
    const totalFiles = Number(vm.reading?.totalFiles ?? 0);
    if (goal) {
      return `${ensureSentence(goal)} ${totalFiles > 0 ? `All ${plural(totalFiles, "file")} passed review with no problems.` : "All checks passed with no problems."}`;
    }
    return ensureSentence(vm.decision?.why || `All ${plural(totalFiles, "file")} passed review with no problems.`);
  }
  const rawWhy = String(vm.decision?.why || "").trim();
  let reason;
  if (/^outside intent scope:/i.test(rawWhy)) {
    const drifted = Number(vm.intentStrip?.driftedCount ?? 0);
    reason = drifted > 0
      ? `It changed ${plural(drifted, "file")} outside the plan you set.`
      : "Some changed files are outside the plan you set.";
  } else {
    reason = ensureSentence(rawWhy || "Reviewers found blocking problems that need to be fixed.");
  }
  if (touchesGov) {
    return `This change decides what agents can do without asking you. ${reason}`;
  }
  return reason;
}

function buildFilesSection(vm, problems, touchesGov) {
  const read = vm.reading || {};
  const totalFiles = Number(read.totalFiles ?? 0);
  const problemCountsByFile = new Map();
  for (const p of problems) {
    if (!p.file) continue;
    problemCountsByFile.set(p.file, (problemCountsByFile.get(p.file) || 0) + 1);
  }
  const newPathFiles = new Set();
  for (const sig of vm.signals || []) {
    if (sig.id === "new_path") {
      for (const part of String(sig.evidence || "").split(",")) {
        const clean = normalizePath(part);
        if (clean) newPathFiles.add(clean);
      }
      if (sig.file) newPathFiles.add(normalizePath(sig.file));
    }
  }

  const fileIndex = new Map();
  for (const f of read.reviewFirst || []) {
    const norm = normalizePath(f.path);
    fileIndex.set(norm, {
      path: norm,
      name: pathBasename(norm),
      line: f.line || 1,
      uri: f.uri || null,
      tier: Number(f.tier ?? 1),
      signals: Array.isArray(f.signals) ? f.signals : [],
      additions: Number(f.additions ?? 0),
      deletions: Number(f.deletions ?? 0),
      isNew: newPathFiles.has(norm),
    });
  }
  for (const cl of read.remainingClusters || []) {
    for (const f of cl.files || []) {
      const norm = normalizePath(f.path);
      if (!fileIndex.has(norm)) {
        fileIndex.set(norm, {
          path: norm,
          name: pathBasename(norm),
          line: f.line || 1,
          uri: f.uri || null,
          tier: Number(f.tier ?? 0),
          signals: Array.isArray(f.signals) ? f.signals : [],
          additions: Number(f.additions ?? 0),
          deletions: Number(f.deletions ?? 0),
          isNew: newPathFiles.has(norm),
        });
      }
    }
  }

  const priorityFiles = [];
  const seenPriority = new Set();
  for (const [norm, item] of fileIndex.entries()) {
    const pCount = problemCountsByFile.get(norm) || 0;
    if (pCount > 0 || item.tier >= 2 || item.signals.length > 0) {
      seenPriority.add(norm);
      const notes = [];
      if (pCount > 0) notes.push(plural(pCount, "problem"));
      else if (item.signals.includes("touches_governance") || (touchesGov && item.tier >= 3)) notes.push("touches agent limits");
      else if (item.tier >= 2) notes.push(`Tier ${item.tier}`);
      if (item.isNew) notes.push("new file");
      priorityFiles.push({
        ...item,
        problemCount: pCount,
        note: notes.join(", ") || "flagged",
      });
    }
  }

  priorityFiles.sort(
    (a, b) =>
      b.problemCount - a.problemCount ||
      b.tier - a.tier ||
      a.path.localeCompare(b.path),
  );

  const otherFiles = [...fileIndex.values()].filter((f) => !seenPriority.has(f.path));
  let summary;
  if (totalFiles === 0) {
    summary = "No changed files against the base branch.";
  } else if (priorityFiles.length > 0 && otherFiles.length > 0) {
    summary = `Read ${priorityFiles.length === 1 ? "this 1" : `these ${priorityFiles.length}`} first. The other ${otherFiles.length} ${otherFiles.length === 1 ? "has" : "have"} no problems.`;
  } else if (priorityFiles.length > 0) {
    summary = `Read ${priorityFiles.length === 1 ? "this file" : `these ${priorityFiles.length} files`} first.`;
  } else {
    summary = `All ${plural(totalFiles, "changed file")} ${totalFiles === 1 ? "is" : "are"} low risk.`;
  }

  return {
    totalFiles,
    label: plural(totalFiles, "file"),
    summary,
    priorityFiles,
    otherFiles,
  };
}

function buildChecksSection(vm) {
  const friendlyNames = {
    review_md: "REVIEW.md rules",
    risk_policy: "risk policy",
    test_integrity: "test integrity",
    intent_scope: "scope",
    trust_boundaries: "trust boundaries",
    freshness: "freshness",
  };
  const failed = [];
  const warned = [];
  const passed = [];

  for (const gr of vm.guardrails || []) {
    const name = friendlyNames[gr.id] || lowerFirst(gr.label);
    if (gr.tone === "err" || gr.status === "FAIL") {
      failed.push(gr.detail ? `${gr.label} (${lowerFirst(gr.detail)})` : gr.label);
    } else if (gr.tone === "warn") {
      warned.push(gr.detail ? `${name} (${lowerFirst(gr.detail)})` : name);
    } else {
      passed.push(name);
    }
  }

  if (vm.proveTest?.attached) {
    if (vm.proveTest.status === "FAILED") {
      failed.push("proof that the tests catch this change");
    } else if (vm.proveTest.stale) {
      warned.push("proof that the tests catch this change (out of date)");
    } else if (vm.proveTest.status === "PROVEN") {
      passed.push("proof that the tests catch this change");
    }
  }

  let lead;
  if (failed.length > 0) {
    lead = `${failed.length === 1 ? "One check" : `${countWord(failed.length, true)} checks`} failed: ${joinNatural(failed)}.`;
  } else if (warned.length > 0) {
    lead = `${warned.length === 1 ? "One check needs attention" : `${countWord(warned.length, true)} checks need attention`}: ${joinNatural(warned)}.`;
  } else if (passed.length > 0) {
    lead = `All ${passed.length} automated checks passed.`;
  } else {
    lead = "No automated checks recorded yet.";
  }

  let sub = "";
  if (passed.length > 0 && (failed.length > 0 || warned.length > 0)) {
    sub = `The other ${passed.length} passed: ${joinNatural(passed)}.`;
  } else if (passed.length > 0) {
    sub = `Checked: ${joinNatural(passed)}.`;
  }

  const dropped = Array.isArray(vm.verifier?.dropped) ? vm.verifier.dropped : [];
  const trustLine = vm.trustSummary?.autoMergeReason
    ? ensureSentence(vm.trustSummary.autoMergeReason)
    : null;

  return { lead, sub, dropped, trustLine };
}

export function buildDossierPresentation(data, { snapshotBadge = null } = {}) {
  const vm = data?.viewModel;
  const mode = vm.decision?.mode || "policy_gate";
  const signals = Array.isArray(vm.signals) ? vm.signals : [];
  const touchesGov = Boolean(
    vm.trustSummary?.category === "governance" ||
      signals.some((s) => s.id === "touches_governance"),
  );
  const hasGovOrSecTrigger = Boolean(
    touchesGov ||
      vm.security?.attached ||
      signals.some((s) => s.id === "security_failed" || s.id === "bundled_sidecar_permissions"),
  );

  const problems = synthesizeProblems(vm, mode);
  const fallbackAxes = {
    verifier: vm.verifier
      ? {
          attached: Boolean(vm.verifier.attached),
          status: vm.verifier.verdict || (vm.verifier.attached ? "PENDING" : "NOT RUN"),
          tone: vm.verifier.verdictTone || "neutral",
          stale: Boolean(vm.verifier.stale),
          blockingCount: Number(vm.verifier.counts?.important ?? 0),
          totalCount: Number(vm.verifier.counts?.all ?? 0),
        }
      : {},
    critic: vm.critic
      ? {
          attached: Boolean(vm.critic.attached),
          status: vm.critic.position || (vm.critic.attached ? "PENDING" : "NOT RUN"),
          tone: vm.critic.tone || "neutral",
          stale: Boolean(vm.critic.stale),
          blockingCount: vm.critic.position === "oppose" ? 1 : 0,
          totalCount: Array.isArray(vm.critic.smells) ? vm.critic.smells.length : 0,
        }
      : {},
    security: vm.security
      ? {
          attached: Boolean(vm.security.attached),
          status: vm.security.verdict || (vm.security.attached ? "PENDING" : "OPTIONAL"),
          tone: vm.security.tone || "neutral",
          stale: Boolean(vm.security.stale),
          blockingCount: Number(vm.security.importantCount ?? 0),
          totalCount: Number(vm.security.counts?.all ?? 0),
        }
      : {},
  };
  const reviewers = REVIEWER_SPECS.map((spec) => {
    const axis = vm.reviewSummary?.axes?.[spec.key] || fallbackAxes[spec.key] || {};
    const st = classifyReviewerState(spec, axis, mode, hasGovOrSecTrigger);
    const matchingProblems = problems.filter((p) => p.reviewerKeys.includes(spec.key)).length;
    return {
      key: spec.key,
      label: spec.label,
      ringIndex: spec.ringIndex,
      ringState: st.ringState,
      statusText: st.statusText,
      attached: st.attached,
      matchingProblems,
      clickable: matchingProblems > 0,
    };
  });

  const activeReviewers = reviewers.filter((r) => r.attached);
  let howLead;
  if (mode === "stale_evidence" && activeReviewers.length > 0) {
    howLead = `${countWord(activeReviewers.length, true)} ${activeReviewers.length === 1 ? "reviewer" : "reviewers"} checked an older version.`;
  } else if (activeReviewers.length === 0) {
    howLead = "No reviewers have checked this change yet.";
  } else if (activeReviewers.length === 1) {
    howLead = "One reviewer checked it.";
  } else {
    howLead = `${countWord(activeReviewers.length, true)} reviewers checked it, each on their own.`;
  }

  const files = buildFilesSection(vm, problems, touchesGov);
  const checks = buildChecksSection(vm);
  const undoCommand = vm.intentStrip?.rollbackPlan || vm.actions?.rollbackCommand || "git revert HEAD";

  const blockingProblems = problems.filter((p) => p.blocking);
  const problemActionCount = blockingProblems.length > 0 ? blockingProblems.length : problems.length;
  const blockingSources = new Set();
  for (const p of blockingProblems) {
    if (p.reviewerKeys.includes("verifier")) blockingSources.add("findings.json");
    if (p.reviewerKeys.includes("security")) blockingSources.add("security-findings.json");
    if (p.reviewerKeys.includes("critic")) blockingSources.add("critique.json");
    if (p.reviewerKeys.length === 0) blockingSources.add("failing guardrails");
  }
  const sourceList = [...blockingSources];
  const fixPrompt =
    sourceList.length > 0
      ? `/astack-mode Fix the verified blocking issues (${sourceList.join(", ")}) and re-verify on HEAD.`
      : "/astack-mode Fix the verified blocking findings and re-verify on HEAD.";
  const reviewRound = Number(vm.header?.reviewRound ?? 0);
  const maxReviewRounds = Number(vm.header?.maxReviewRounds ?? 3);
  const roundState = String(vm.header?.roundState || "");

  let whatNext;
  if (mode === "defect_blocked") {
    const sub =
      roundState === "escalated" || reviewRound >= maxReviewRounds
        ? `The agents used all ${maxReviewRounds} tries, so they need your OK.`
        : reviewRound > 0
          ? `Review try ${reviewRound} of ${maxReviewRounds}.`
          : "Run the check again after fixing to verify this commit.";
    whatNext = {
      lead:
        problemActionCount > 0
          ? `Fix ${plural(problemActionCount, "problem")}, then check again.`
          : "Resolve the failing check, then check again.",
      sub,
      workingLead:
        problemActionCount > 0
          ? `Fixing ${plural(problemActionCount, "problem")} now.`
          : "Checking this change now.",
      workingSub: "This card updates after the next check.",
      primary:
        problemActionCount > 0
          ? { id: "fix_all", label: problemActionCount === 1 ? "Fix this problem" : `Fix all ${problemActionCount}`, prompt: fixPrompt }
          : { id: "check_again", label: "Check again" },
      secondary:
        problems.length > 0
          ? { id: "toggle_problems", labelClosed: "See the problems", labelOpen: "Hide the problems" }
          : null,
    };
  } else if (mode === "stale_evidence") {
    whatNext = {
      lead: "Run the check on your latest code.",
      sub:
        activeReviewers.length > 0
          ? "The old answers stay in the full report."
          : "Checks verify the current commit before merge.",
      workingLead: "Checking your latest code now.",
      workingSub: "This card updates when the reviewers finish.",
      primary: { id: "check_again", label: "Check again" },
      secondary:
        problems.length > 0
          ? { id: "toggle_problems", labelClosed: "See old problems", labelOpen: "Hide old problems" }
          : null,
    };
  } else if (mode === "policy_gate") {
    const pCount = files.priorityFiles.length;
    whatNext = {
      lead: pCount > 0 ? `Read ${plural(pCount, "file")}, then approve.` : "Review the change, then approve.",
      sub: touchesGov
        ? pCount > 0
          ? `These are the ${pCount} that touch those limits.`
          : "Only a person can approve changes to agent limits."
        : `Tier ${Number(vm.header?.riskTier ?? 1)} changes need a person to approve.`,
      workingLead: "Waiting for your approval.",
      workingSub: "",
      primary:
        pCount > 0
          ? { id: "read_files", label: pCount === 1 ? "Read the file" : `Read the ${pCount} files` }
          : { id: "full_report", label: "Full report" },
      secondary: { id: "approve", label: "Approve" },
    };
  } else {
    whatNext = {
      lead: "Nothing to fix.",
      sub:
        data?.evidence?.autoMergeEligible ??
        (vm.trustSummary?.autoMergeMode === "tier0_opt_in" || vm.trustSummary?.autoMergeMode === "earned_trust_l3")
          ? "All checks passed. Open the pull request when you are ready."
          : "Open the pull request when you are ready.",
      workingLead: "Ready to open.",
      workingSub: "",
      primary: { id: "open_pr", label: "Open the pull request" },
      secondary: null,
    };
  }

  const hdr = vm.header || {};
  const dec = vm.decision || {};
  const reportMetrics = [
    { label: "Risk tier", value: `Tier ${hdr.riskTier ?? 1} (${hdr.riskLabel || "medium"})` },
    {
      label: "Risk score",
      value: `${Number(dec.inherentScore ?? 0).toFixed(2)} -> ${Number(dec.residualScore ?? 0).toFixed(2)} (${dec.residual || "medium"})`,
    },
    { label: "Freshness", value: `${hdr.freshness || "unknown"} (${hdr.shortHead || "none"})` },
    { label: "Review round", value: `${reviewRound}/${maxReviewRounds} (${roundState || "open"})` },
  ];
  if (vm.trustSummary?.line) {
    reportMetrics.push({ label: "Trust", value: vm.trustSummary.line });
  }
  const attachSummaryText = `PR Dossier: ${dec.badge || mode} (${HEADLINES[mode] || mode}), Tier ${hdr.riskTier ?? 1} (${hdr.riskLabel || "medium"}), freshness=${hdr.freshness || "unknown"}, inherent=${Number(dec.inherentScore ?? 0).toFixed(2)}, residual=${Number(dec.residualScore ?? 0).toFixed(2)}, problems=${problems.length}, round=${reviewRound}/${maxReviewRounds}.`;

  return {
    mode,
    headline: HEADLINES[mode] || HEADLINES.policy_gate,
    subtitle: buildSubtitle(vm, snapshotBadge),
    whyText: buildWhyText(vm, mode, touchesGov),
    howLead,
    reviewers,
    problems,
    problemActionCount,
    whatNext,
    footer: {
      files,
      checks,
      undo: undoCommand,
      fullReport: {
        canOpenFile: Boolean(vm.actions?.canOpenPrReview && vm.actions?.prReviewUri),
        prReviewUri: vm.actions?.prReviewUri || null,
        metrics: reportMetrics,
        attachSummaryText,
      },
    },
  };
}

function ringStrokeColor(ringState, mode) {
  if (ringState === "blocked") return "var(--pd-err)";
  if (ringState === "stale" || ringState === "notes") return "var(--pd-warn)";
  if (ringState === "passed") return mode === "ready_to_ship" ? "var(--pd-ok)" : "var(--pd-ring-pass)";
  if (ringState === "skipped") return "var(--pd-ring-skip)";
  return "var(--pd-ring-muted)";
}

export function buildHeroRingsSvg(presentation, { working = false, animateDraw = true } = {}) {
  const { mode, reviewers } = presentation;
  const anyBlocked = reviewers.some((r) => r.ringState === "blocked");
  const allBlocked = reviewers.every((r) => r.ringState === "blocked");
  const allStale = reviewers.every((r) => r.ringState === "stale");
  const noneAttached = reviewers.every((r) => !r.attached);

  let ariaLabel;
  if (working) {
    ariaLabel = "Checking the code now";
  } else if (allBlocked) {
    ariaLabel = "Three open rings: all three reviewers said no";
  } else if (allStale) {
    ariaLabel = "Three dashed rings: every review is out of date";
  } else if (mode === "ready_to_ship") {
    ariaLabel = "Closed green rings with a filled center: safe to merge";
  } else if (mode === "policy_gate") {
    ariaLabel = "Closed rings with an open center: waiting for your approval";
  } else if (anyBlocked) {
    ariaLabel = `Reviewer rings: ${reviewers.map((r) => `${r.label} ${r.statusText}`).join(", ")}`;
  } else {
    ariaLabel = `Reviewer rings: ${reviewers.map((r) => `${r.label} ${r.statusText}`).join(", ")}`;
  }

  const svg = svgEl("svg", {
    class: "pd-hero-rings",
    width: 104,
    height: 104,
    viewBox: "0 0 104 104",
    fill: "none",
    "stroke-width": 6,
    role: "img",
    "aria-label": ariaLabel,
  });

  HERO_RINGS.forEach((geom, idx) => {
    const rev = reviewers[idx];
    const st = rev?.ringState || "not_run";
    const attrs = {
      cx: 52,
      cy: 52,
      r: geom.r,
      stroke: working ? "var(--pd-err)" : ringStrokeColor(st, mode),
    };
    if (working || st === "blocked") {
      attrs["stroke-dasharray"] = geom.openDash;
      attrs["stroke-linecap"] = "round";
      if (working || animateDraw) {
        attrs.class = working ? geom.turnCls : geom.drawCls;
      }
      attrs.style = `transform-origin: 52px 52px; transform: rotate(${geom.rot}deg)`;
    } else if (st === "stale") {
      attrs["stroke-dasharray"] = geom.staleDash;
      attrs["stroke-linecap"] = "butt";
    }
    svg.appendChild(svgEl("circle", attrs));
  });

  if (!working && mode === "ready_to_ship") {
    svg.appendChild(svgEl("circle", { cx: 52, cy: 52, r: 7, fill: "var(--pd-ok)", stroke: "none" }));
  } else if (!working && mode === "policy_gate") {
    svg.appendChild(svgEl("circle", { cx: 52, cy: 52, r: 6, stroke: "var(--pd-warn)", "stroke-width": 4, fill: "none" }));
  } else if (!working && mode === "defect_blocked" && !anyBlocked) {
    svg.appendChild(
      svgEl("circle", {
        cx: 52,
        cy: 52,
        r: 7,
        stroke: "var(--pd-err)",
        "stroke-width": 4.5,
        "stroke-dasharray": "32 12",
        "stroke-linecap": "round",
        fill: "none",
        style: "transform-origin: 52px 52px; transform: rotate(-35deg)",
      }),
    );
  } else if (!working && mode === "stale_evidence" && noneAttached) {
    svg.appendChild(
      svgEl("circle", {
        cx: 52,
        cy: 52,
        r: 7,
        stroke: "var(--pd-warn)",
        "stroke-width": 4,
        "stroke-dasharray": "6 4",
        fill: "none",
      }),
    );
  }

  return svg;
}

export function buildMiniRingSvg(ringIndex, ringState, overallMode) {
  const svg = svgEl("svg", {
    class: "pd-mini-ring",
    width: 28,
    height: 28,
    viewBox: "0 0 28 28",
    fill: "none",
    "stroke-width": 2.4,
    "aria-hidden": "true",
  });

  MINI_RINGS.forEach((geom, idx) => {
    const isTarget = idx === ringIndex;
    const attrs = {
      cx: 14,
      cy: 14,
      r: geom.r,
      stroke: isTarget ? ringStrokeColor(ringState, overallMode) : "var(--pd-ring-muted)",
    };
    if (isTarget && ringState === "blocked") {
      attrs["stroke-dasharray"] = geom.openDash;
      attrs["stroke-linecap"] = "round";
      attrs.transform = `rotate(${geom.rot} 14 14)`;
    } else if (isTarget && ringState === "stale") {
      attrs["stroke-dasharray"] = geom.staleDash;
      attrs["stroke-linecap"] = "butt";
    }
    svg.appendChild(svgEl("circle", attrs));
  });

  return svg;
}

export function buildChevronSvg(open = false) {
  const svg = svgEl("svg", {
    class: open ? "pd-chev pd-chev-open" : "pd-chev",
    width: 16,
    height: 16,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.8,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  });
  svg.appendChild(svgEl("path", { d: "M6 3.5 10.5 8 6 12.5" }));
  return svg;
}
