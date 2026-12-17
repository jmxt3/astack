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
  blocked: "Not safe to merge yet",
  stale: "Check it again",
  unchecked: "Not checked yet",
  your_turn: "Good so far. Your turn.",
  ready: "Safe to merge",
};

const CHECK_NAMES = {
  review_md: "REVIEW.md rules",
  risk_policy: "risk policy",
  test_integrity: "test integrity",
  intent_scope: "scope",
  trust_boundaries: "trust boundaries",
  freshness: "freshness",
  prove_test: "proof that the tests catch this change",
};

/** Signals that report the same failure as a guardrail row or the prove-test run. */
const CHECK_BY_SIGNAL = {
  deletes_assertions: "test_integrity",
  scope_drift: "intent_scope",
  prove_test_failed: "prove_test",
};

/** Two different failures that share the one "Trust boundaries" guardrail row. */
const BOUNDARY_FAILURES = {
  bundled_sidecar_permissions: {
    title: "A bundled sidecar asks for new permissions.",
    fix: "Remove those permission keys, or ask a person to approve them.",
  },
  cross_zone_import: {
    title: "The change crosses a boundary between parts of the code.",
    fix: "Go through the public entry point instead.",
  },
};

const REVIEWER_SIGNALS = new Set(["critic_opposed", "security_failed"]);

const REPORT_FILES = { verifier: "findings.json", critic: "critique.json", security: "security-findings.json" };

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

function classifyReviewerState(spec, axis, { mode, freshness, hasGovOrSecTrigger, missing }) {
  if (!axis?.attached) {
    const notNeeded =
      spec.key === "security" &&
      !missing.includes("security_cleared") &&
      (mode === "ready_to_ship" || (mode === "policy_gate" && !hasGovOrSecTrigger));
    return notNeeded
      ? { answer: "skipped", ringState: "skipped", statusText: "Not needed", attached: false }
      : { answer: "none", ringState: "not_run", statusText: "Not run", attached: false };
  }
  const status = String(axis.status || "");
  const blockingCount = Number(axis.blockingCount ?? 0);
  const totalCount = Number(axis.totalCount ?? 0);
  const outOfDate = Boolean(axis.stale) || (mode === "stale_evidence" && freshness === "dirty_after_verify");
  // An escalation stays a question for a person even when it lists blockers. The problem list shows those.
  const escalated = status === "ESCALATE_HUMAN";
  const told = (answer, ringState, statusText) => ({ answer, ringState, statusText, attached: true, outOfDate, escalated });

  if (!escalated && (axis.tone === "err" || blockingCount > 0 || status === "FAIL" || status === "oppose")) {
    return told("no", "blocked", outOfDate ? "Said no on old code" : "Says no");
  }
  if (outOfDate) return told("old", "stale", "Out of date");
  if (escalated) return told("ask", "notes", "Needs your call");
  if (status === "concerns") return told("concerns", "notes", "Has concerns");
  if (status !== "PASS" && status !== "PASS_WITH_NOTES" && status !== "no-objection") {
    return told("none", "not_run", "No answer yet");
  }
  if (status === "PASS_WITH_NOTES" || totalCount > 0) return told("notes", "notes", "Has notes");
  return told("yes", "passed", "Says yes");
}

/** What the card tells the reader. Splits "nobody checked this" from the modes that assume somebody did. */
function resolveCardState(mode, reviewers) {
  if (mode === "defect_blocked") return "blocked";
  if (mode === "ready_to_ship") return "ready";
  if (reviewers[0].answer === "none") return "unchecked";
  return mode === "stale_evidence" ? "stale" : "your_turn";
}

function plainText(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** The first plain summary written by a reviewer whose answer is in `answers`. */
function summaryFrom(reviewers, answers) {
  const match = reviewers.find((r) => answers.includes(r.answer) && r.plainSummary);
  return match ? ensureSentence(trimWords(match.plainSummary, 280)) : "";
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

function symbolKey(item) {
  const symbol = plainText(item.symbol).replace(/[`'"\s]/g, "").replace(/\(.*$/, "");
  return symbol && item.file ? `${item.file}#${symbol}` : null;
}

/** Keys that one reviewer used for two findings. They may be two problems, so they never join. */
function findAmbiguousKeys(items) {
  const seen = new Set();
  const ambiguous = new Set();
  for (const item of items) {
    if (!item.symbolKey) continue;
    const slot = `${item.axis}|${item.symbolKey}`;
    if (seen.has(slot)) ambiguous.add(item.symbolKey);
    seen.add(slot);
  }
  return ambiguous;
}

function canMergeFindingItems(group, candidate, ambiguousKeys) {
  if (ambiguousKeys.has(group.symbolKey) || ambiguousKeys.has(candidate.symbolKey)) return false;
  if (group.symbolKey && candidate.symbolKey && group.symbolKey !== candidate.symbolKey) return false;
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
  if (group.symbolKey && candidate.symbolKey) return true;
  // Reports without a symbol: join only on a shared rule or wording, close together in the file.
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

function pickTechNote(item, title) {
  const titleLower = title.toLowerCase();
  const notes = [];
  for (const raw of [item.detail, item.evidence]) {
    const clean = ensureSentence(raw);
    if (clean && clean.toLowerCase() !== titleLower && !notes.includes(clean)) notes.push(clean);
  }
  if (notes.length > 0) return notes.join(" ");
  return item.id ? `Flagged under ${item.id}.` : "Reported during review.";
}

function describeLocation(file, line) {
  const base = pathBasename(file);
  return {
    file: file || null,
    line: line || 1,
    where: base ? `${base}${line ? `:${line}` : ""}` : null,
    fullWhere: file ? `${file}${line ? `:${line}` : ""}` : null,
  };
}

/** The claim plus its evidence, without the evidence when it only repeats the claim. */
function claimWithEvidence(item, claim) {
  // A critique has one objection for the whole change, so the evidence for a single smell is its own detail.
  const evidence = ensureSentence(item.axis === "critic" ? item.detail : item.evidence);
  const bare = (text) => text.toLowerCase().replace(/[.!?]$/, "");
  if (!evidence || bare(claim).includes(bare(evidence))) return claim;
  return bare(evidence).includes(bare(claim)) ? evidence : `${claim} ${evidence}`;
}

/** One reviewer's own words about a problem, so joining duplicates never hides what each one wrote. */
function describeSource(item, title) {
  const claim = ensureSentence(itemDisplayTitle(item));
  return {
    label: REVIEWER_SPECS.find((sp) => sp.key === item.axis)?.label ?? null,
    text: claim.toLowerCase() === title.toLowerCase() ? pickTechNote(item, title) : claimWithEvidence(item, claim),
    uri: item.uri || null,
    ...describeLocation(item.file, item.line),
  };
}

function describeProblemGroup(group, idx) {
  const blockers = group.items.filter((it) => it.blocking);
  // A note that joined a blocker must not word the blocker or become work in the fix prompt.
  const speakers = blockers.length > 0 ? blockers : group.items;
  const ranked = sortByBlockingAndAxis(speakers);
  const worded = ranked.find((it) => plainText(it.plain?.problem));
  const lead = worded ?? ranked[0];
  const title = worded ? ensureSentence(plainText(worded.plain.problem)) : pickClearestTitle(speakers);
  const plainFix = [lead, ...ranked].map((it) => plainText(it.plain?.fix)).find(Boolean);
  const reviewerSpecs = REVIEWER_SPECS.filter((sp) => group.items.some((it) => it.axis === sp.key));
  const reviewers = reviewerSpecs.map((sp) => sp.label);
  return {
    id: group.items[0]?.id || `P-${idx + 1}`,
    title,
    by: reviewers.length === 3 ? "Found by all three reviewers" : `Found by ${reviewers.join(" and ")}`,
    fix: plainFix ? ensureSentence(plainFix) : pickBestFix(speakers),
    uri: lead.uri || group.uri,
    ...describeLocation(group.file, lead.line || group.line),
    sources: reviewerSpecs
      .flatMap((sp) => group.items.filter((it) => it.axis === sp.key))
      .map((it) => describeSource(it, title)),
    refs: speakers.map((it) => it.ref),
    reportKeys: speakers.map((it) => it.axis),
    reviewers,
    reviewerKeys: reviewerSpecs.map((sp) => sp.key),
    blocking: blockers.length > 0,
  };
}

function describeFailedGuardrail(row, vm) {
  const tech = ensureSentence(row.detail);
  const edited = /modified/i.test(tech);
  if (row.id === "review_md" && !edited) {
    const violations = vm.verifier?.reviewMdViolations ?? [];
    const count = violations.length || Number.parseInt(tech, 10) || 0;
    return {
      title: count > 0 ? `The change breaks ${plural(count, "rule")} in REVIEW.md.` : "The change breaks the rules in REVIEW.md.",
      fix: "Follow the rules, or ask the team to change them in a separate pull request.",
      tech: violations.length > 0 ? violations.map(ensureSentence).join(" ") : tech,
      axis: "verifier",
    };
  }
  if (row.id === "review_md" || row.id === "risk_policy") {
    return {
      title: `The change edits ${row.id === "review_md" ? "REVIEW.md" : "the risk policy"}, the rules it is judged by.`,
      fix: "Move that edit to its own pull request so a person can approve it.",
      tech,
    };
  }
  if (row.id === "test_integrity") {
    const summary = vm.assertionSummary ?? {};
    const weakened = summary.flaggedFiles ?? [];
    const first = weakened[0];
    const total = `The change removes too many test checks (${Number(summary.removed ?? 0)} removed, ${Number(summary.added ?? 0)} added).`;
    const perFile =
      weakened.length === 1 ? "One test file lost too many of its checks." : `${weakened.length} test files lost too many of their checks.`;
    return {
      title: weakened.length > 0 ? perFile : total,
      fix: "Put the removed checks back, or explain why the behavior changed.",
      tech: weakened.length > 1 ? `${tech} Files: ${weakened.map((f) => f.path).join(", ")}.` : tech,
      file: first?.path,
      line: first?.line,
      uri: first?.uri,
    };
  }
  if (row.id === "intent_scope") {
    const drifted = Number(vm.intentStrip?.driftedCount ?? 0);
    return {
      title: `It changed ${drifted > 0 ? plural(drifted, "file") : "files"} outside the plan you set.`,
      fix: "Take those files out, or update the plan to include them.",
      tech,
    };
  }
  if (row.id === "trust_boundaries") return { ...BOUNDARY_FAILURES.cross_zone_import, tech };
  return { title: `${row.label} failed.`, fix: "Resolve this check and run the check again.", tech };
}

/** Every automatic check that failed, once each, whether or not a reviewer also said no. */
function collectFailedChecks(vm) {
  const failed = new Map();
  for (const row of vm.guardrails || []) {
    if (row.tone === "err" || row.status === "FAIL") {
      failed.set(row.id, { id: row.id, ...describeFailedGuardrail(row, vm) });
    }
  }
  if (vm.proveTest?.attached && vm.proveTest.status === "FAILED") {
    failed.set("prove_test", {
      id: "prove_test",
      title: "The tests still pass without this change, so they do not prove it works.",
      fix: "Write a test that fails without the change and passes with it.",
      tech: ensureSentence(vm.proveTest.reason || "The prove-test run failed."),
    });
  }
  for (const sig of vm.signals || []) {
    if (sig.tone !== "err" || REVIEWER_SIGNALS.has(sig.id)) continue;
    const boundary = BOUNDARY_FAILURES[sig.id];
    if (boundary) {
      failed.delete("trust_boundaries");
      failed.set(sig.id, {
        id: sig.id,
        rowId: "trust_boundaries",
        ...boundary,
        tech: ensureSentence(sig.evidence || boundary.title),
        file: sig.file,
        line: sig.line,
        uri: sig.uri,
      });
      continue;
    }
    const key = CHECK_BY_SIGNAL[sig.id] ?? sig.id;
    const known = failed.get(key);
    if (known) {
      if (sig.evidence) known.tech = ensureSentence(sig.evidence);
      if (!known.file && sig.file) Object.assign(known, { file: sig.file, line: sig.line, uri: sig.uri });
      continue;
    }
    const regression = sig.id === "test_regression";
    const evidence = sig.evidence || `The ${sig.id.replace(/_/g, " ")} check failed`;
    failed.set(key, {
      id: key,
      title: regression ? "A test that used to pass now fails." : ensureSentence(evidence),
      fix: regression ? "Make that test pass again." : "Resolve this check and run the check again.",
      tech: ensureSentence(evidence),
      file: sig.file,
      line: sig.line,
      uri: sig.uri,
    });
  }
  return [...failed.values()];
}

/** True when a finding's `ruleRef` names this violation, such as "Invariant 2" for "Invariant 2: no downgrade". */
function namesRule(ruleRef, violation) {
  const ref = plainText(ruleRef).toLowerCase();
  const text = plainText(String(violation ?? "")).toLowerCase();
  return Boolean(ref) && text.startsWith(ref) && !/^\w/.test(text.slice(ref.length));
}

/** Drops the parts of a failed check that a blocking finding already describes. Null when nothing is left. */
function keepUntoldParts(check, vm) {
  const blocking = (vm.reviewSummary?.items || []).filter((it) => it.blocking);
  let parts;
  let narrow;
  let isTold;
  if (check.id === "review_md" && check.axis === "verifier") {
    parts = vm.verifier?.reviewMdViolations ?? [];
    isTold = (violation) => blocking.some((it) => namesRule(it.ruleRef, violation));
    narrow = (left) => ({ ...vm, verifier: { ...vm.verifier, reviewMdViolations: left } });
  } else if (check.id === "test_integrity") {
    parts = vm.assertionSummary?.flaggedFiles ?? [];
    isTold = (file) =>
      blocking.some((it) => it.category === "test_weakening" && normalizePath(it.file) === normalizePath(file.path));
    narrow = (left) => ({ ...vm, assertionSummary: { ...vm.assertionSummary, flaggedFiles: left } });
  } else {
    return check;
  }
  const left = parts.filter((part) => !isTold(part));
  if (left.length === parts.length) return check;
  if (left.length === 0) return null;
  const row = (vm.guardrails || []).find((gr) => gr.id === check.id) ?? { id: check.id, detail: check.tech };
  return { ...check, ...describeFailedGuardrail(row, narrow(left)) };
}

function describeCheckProblem(check, axes) {
  const spec = REVIEWER_SPECS.find((sp) => sp.key === check.axis);
  const axis = spec ? axes?.[spec.key] : null;
  const ref = check.ref ?? `${check.id} check`;
  // Without an attached report, the prompt carries the result the person saw.
  const recorded = axis?.attached ? "" : promptQuote(check.tech);
  const location = { uri: check.uri || null, ...describeLocation(normalizePath(check.file), check.line) };
  return {
    id: check.id,
    title: check.title,
    by: spec ? `Found by ${spec.label}` : "Found by automated checks",
    fix: check.fix,
    ...location,
    sources: [{ label: null, text: check.tech, ...location }],
    refs: [recorded ? `${ref} (recorded result: "${recorded}")` : ref],
    reportKeys: axis?.attached || axis?.reportFile ? [spec.key] : [],
    reviewers: spec ? [spec.label] : [],
    reviewerKeys: spec ? [spec.key] : [],
    blocking: true,
  };
}

/** Blocking problems that no finding describes: failed checks, and a reviewer who says no but lists no blocker. */
function collectUnlistedBlockers(vm, { reviewers, failedChecks, problems }) {
  const axes = vm.reviewSummary?.axes;
  const unlisted = failedChecks
    .map((check) => keepUntoldParts(check, vm))
    .filter(Boolean)
    .map((check) => describeCheckProblem(check, axes));
  const isListed = (key) => [...problems, ...unlisted].some((p) => p.blocking && p.reportKeys.includes(key));
  for (const rev of reviewers) {
    if (rev.answer !== "no" || isListed(rev.key)) continue;
    unlisted.push(
      describeCheckProblem(
        {
          id: `${rev.key}_says_no`,
          ref: `${REPORT_FILES[rev.key]} verdict`,
          axis: rev.key,
          title: ensureSentence(trimWords(rev.plainSummary || rev.summary || `${rev.label} says no`, 160)),
          fix: "Read what this reviewer wrote in the full report.",
          tech: ensureSentence(rev.summary || "The report lists no blocking findings."),
        },
        axes,
      ),
    );
  }
  if (unlisted.length === 0 && !problems.some((p) => p.blocking)) {
    const why = vm.decision?.why || "A check failed";
    unlisted.push(
      describeCheckProblem({
        id: "blocked",
        title: ensureSentence(trimWords(why, 160)),
        fix: "Resolve this check and run the check again.",
        tech: ensureSentence(why),
      }),
    );
  }
  return unlisted;
}

/**
 * Points at one entry of one report. Uses the ID only when it is safe to put in a prompt and unique in that
 * report. Otherwise uses the position, so two entries never share a reference.
 */
/**
 * Writes a path into a prompt. Any path beyond plain characters becomes a JSON string, with backticks and
 * hidden characters escaped, so it reads as one name and cannot end its own quotes.
 */
function promptPath(value) {
  const text = String(value ?? "");
  if (!text || text.length > 400) return "";
  if (/^[\w./:@+-]+$/.test(text)) return text;
  const escapeUnits = (char) =>
    Array.from({ length: char.length }, (_, i) => `\\u${char.charCodeAt(i).toString(16).padStart(4, "0")}`).join("");
  return JSON.stringify(text).replace(/[^\p{L}\p{N}\p{M}\p{P}\p{S} ]|`/gu, escapeUnits);
}

/** Quotes a recorded check result in a prompt, without characters that could end the quote or hide text. */
function promptQuote(value) {
  const text = String(value ?? "")
    .replace(/["`\u201c\u201d]/g, "'")
    .replace(/[^\p{L}\p{N}\p{M}\p{P}\p{S} ]+/gu, " ");
  return trimWords(text.trim(), 160);
}

function reportRef(item, peers) {
  const file = REPORT_FILES[item.axis] ?? "report";
  const position = peers.indexOf(item) + 1;
  if (item.axis === "critic" && item.id === "CRITIC-1") return `${file} strongestObjection`;
  const id = String(item.id ?? "");
  const isExact =
    item.axis !== "critic" && /^[\w.:-]{1,48}$/.test(id) && peers.filter((it) => String(it.id ?? "") === id).length === 1;
  const entry = isExact ? id : `${item.axis === "critic" ? "smell" : "finding"} ${position}`;
  // The location lets the agent notice a report that was replaced after the person read this card.
  const { fullWhere } = describeLocation(normalizePath(item.file), item.line);
  const where = promptPath(fullWhere);
  return `${file} ${entry}${where ? ` (${where})` : ""}`;
}

function synthesizeProblems(vm, { state, reviewers, failedChecks }) {
  const rawItems = Array.isArray(vm.reviewSummary?.items) ? vm.reviewSummary.items : [];
  const items = rawItems.map((raw) => {
    const item = {
      ...raw,
      ref: reportRef(raw, rawItems.filter((it) => it.axis === raw.axis)),
      file: normalizePath(raw.file),
      line: Number.isInteger(raw.line) && raw.line > 0 ? raw.line : null,
    };
    return { ...item, symbolKey: symbolKey(item) };
  });
  const ambiguousKeys = findAmbiguousKeys(items);
  const groups = [];
  for (const item of items) {
    const match = groups.find((g) => canMergeFindingItems(g, item, ambiguousKeys));
    if (match) {
      match.items.push(item);
      match.line ??= item.line;
      match.uri ??= item.uri || null;
      match.symbolKey ??= item.symbolKey;
    } else {
      groups.push({
        file: item.file,
        line: item.line,
        uri: item.uri || null,
        ruleRef: item.ruleRef || null,
        symbolKey: item.symbolKey,
        items: [item],
      });
    }
  }
  const problems = groups.map(describeProblemGroup);
  if (state === "blocked") {
    problems.push(...collectUnlistedBlockers(vm, { reviewers, failedChecks, problems }));
  }

  return problems.sort((a, b) => {
    if (a.blocking !== b.blocking) return a.blocking ? -1 : 1;
    if (a.reviewers.length !== b.reviewers.length) return b.reviewers.length - a.reviewers.length;
    return String(a.file || "").localeCompare(String(b.file || "")) || (a.line || 0) - (b.line || 0);
  });
}

function explainYourTurn({ lead, reviewers, touchesGov }) {
  const asker = reviewers.find((r) => r.answer === "ask");
  const concerned = reviewers.find((r) => r.answer === "concerns");
  if (touchesGov) {
    const subject = lead ? "It also" : "This change";
    return `${subject} touches the code that limits what agents can do, and only a person can approve that.`;
  }
  if (asker) return `${asker.label} wants a person to decide.`;
  if (concerned) return `${concerned.label} has concerns, so a person must decide.`;
  return "Changes with this much risk need a person to approve them.";
}

function explainStale(vm, reviewers) {
  if (reviewers.some((r) => r.outOfDate)) {
    return "You changed the code after the review. The reviewers have not seen your latest version, so their answers may be wrong.";
  }
  if (vm.header?.freshness === "missing_receipts") {
    return "The reviewers answered, but no passing test run is saved for this version.";
  }
  return vm.proveTest?.stale
    ? "The code changed after we proved that the tests catch this change, so that proof may be wrong."
    : "The code changed after the last test run, so the old result may be wrong.";
}

function explainBlocked({ summary, reviewers, problems, touchesGov }) {
  const objection = summaryFrom(reviewers, ["no"]);
  if (objection) return objection;
  const blocking = problems.filter((p) => p.blocking);
  const against = reviewers.filter((r) => r.answer === "no" || blocking.some((p) => p.reviewerKeys.includes(r.key)));
  let reason;
  if (against.length > 0) {
    const found = blocking.filter((p) => p.reviewerKeys.length > 0).length;
    const more = blocking.length - found;
    reason = `${joinNatural(against.map((r) => r.label))} found ${plural(found, "problem")} that must be fixed first.`;
    if (more > 0) reason += ` Automated checks found ${more} more.`;
  } else {
    reason = blocking.length === 1 ? blocking[0].title : `${blocking.length} automated checks stopped it.`;
  }
  const lead = summary || (touchesGov ? "This change decides what agents can do without asking you." : "");
  return lead ? `${lead} ${reason}` : reason;
}

function buildWhyText(vm, { state, reviewers, problems, touchesGov }) {
  if (state === "stale") return explainStale(vm, reviewers);

  const goal = ensureSentence(trimWords(vm.intentStrip?.goal, 110));
  if (state === "unchecked") {
    const gap = reviewers.some((r) => r.answer !== "none" && r.attached)
      ? "Nobody has checked if it works, so we cannot say if it is safe."
      : "We cannot say if it is safe until the reviewers look at it.";
    return [goal, gap].filter(Boolean).join(" ");
  }
  const summary = summaryFrom(reviewers, ["ask"]) || summaryFrom(reviewers, ["yes", "notes", "concerns"]);
  if (state === "blocked") return explainBlocked({ summary, reviewers, problems, touchesGov });
  if (state === "your_turn") {
    const question = reviewers.find((r) => r.answer === "ask")?.summary;
    const lead = summary || ensureSentence(trimWords(question, 240)) || goal;
    return [lead, explainYourTurn({ lead, reviewers, touchesGov })].filter(Boolean).join(" ");
  }
  if (summary) return summary;
  const totalFiles = Number(vm.reading?.totalFiles ?? 0);
  const result = totalFiles > 0 ? `Nothing in the ${plural(totalFiles, "changed file")} needs fixing.` : "Nothing needs fixing.";
  return [goal, result].filter(Boolean).join(" ");
}

function buildFilesSection(vm, { state, problems, touchesGov }) {
  const read = vm.reading || {};
  const totalFiles = Number(read.totalFiles ?? 0);
  const problemCountsByFile = new Map();
  for (const p of problems) {
    if (state === "blocked" && !p.blocking) continue;
    for (const file of new Set(p.sources.map((source) => source.file).filter(Boolean))) {
      problemCountsByFile.set(file, (problemCountsByFile.get(file) || 0) + 1);
    }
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

  const readFirst = {
    blocked: (item, pCount) => pCount > 0,
    your_turn: (item, pCount) => pCount > 0 || item.tier >= 3 || item.signals.includes("touches_governance"),
    ready: (item) => item.tier >= 2,
  }[state];
  const priorityFiles = [];
  const seenPriority = new Set();
  for (const [norm, item] of fileIndex.entries()) {
    const pCount = problemCountsByFile.get(norm) || 0;
    if (readFirst?.(item, pCount)) {
      seenPriority.add(norm);
      const notes = [];
      if (pCount > 0) notes.push(plural(pCount, state === "blocked" ? "problem" : "note"));
      if (state !== "blocked" && item.tier >= 2) notes.push(touchesGov && item.tier >= 3 ? "touches agent limits" : "high risk");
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
  } else if (priorityFiles.length > 0) {
    const which = priorityFiles.length === 1 ? "this one" : `these ${priorityFiles.length}`;
    const when = state === "your_turn" ? "before you approve" : "first";
    const rest = otherFiles.length > 0 && state !== "ready" ? ` No problems were found in the other ${otherFiles.length}.` : "";
    summary = `Read ${which} ${when}.${rest}`;
  } else if (state === "ready") {
    summary = totalFiles === 1 ? "The changed file is low risk." : `All ${totalFiles} changed files are low risk.`;
  } else {
    summary = `${plural(totalFiles, "file")} changed.`;
  }

  return {
    totalFiles,
    label: plural(totalFiles, "file"),
    summary,
    priorityFiles,
    otherFiles,
  };
}

/** Checks that did not fail but did not pass either, in plain words. */
function collectOpenChecks(vm, { failedIds, missing }) {
  const open = [];
  for (const row of vm.guardrails || []) {
    if (row.tone !== "warn" || failedIds.has(row.id)) continue;
    if (row.id !== "freshness") open.push(ensureSentence(`${row.label}: ${row.detail}`));
    else if (vm.header?.freshness === "missing_receipts") open.push("No passing test run is saved for this version.");
    else open.push("The last check ran on an older version of the code.");
  }
  const prove = vm.proveTest || {};
  if (!failedIds.has("prove_test")) {
    if (prove.attached && prove.stale) open.push("The proof that the tests catch this change is out of date.");
    else if (prove.attached && prove.status !== "PROVEN") open.push("We could not tell if the tests catch this change.");
    else if (!prove.attached && missing.includes("prove_test_proven")) open.push("We have no proof yet that the tests catch this change.");
  }
  if (vm.backPressure?.queueFull) {
    const waiting = Number(vm.backPressure.pendingHumanReviews ?? vm.backPressure.maxPendingHumanReviews ?? 0);
    open.push(`${plural(waiting, "other change is", "other changes are")} already waiting for a person.`);
  }
  return open;
}

function buildChecksSection(vm, { failedChecks, missing }) {
  const failedIds = new Set(failedChecks.map((check) => check.rowId ?? check.id));
  const open = collectOpenChecks(vm, { failedIds, missing });
  const passed = (vm.guardrails || [])
    .filter((row) => row.tone === "ok" && !failedIds.has(row.id))
    .map((row) => CHECK_NAMES[row.id] || lowerFirst(row.label));
  if (vm.proveTest?.attached && vm.proveTest.status === "PROVEN" && !vm.proveTest.stale) passed.push(CHECK_NAMES.prove_test);

  const attention = [...failedChecks.map((check) => check.title), ...open];
  let lead;
  if (failedChecks.length > 0) {
    lead = `${countWord(failedIds.size, true)} ${failedIds.size === 1 ? "check" : "checks"} failed. ${attention.join(" ")}`;
  } else if (attention.length > 0) {
    lead = attention.join(" ");
  } else if (passed.length > 0) {
    lead = `All ${passed.length} automated checks passed.`;
  } else {
    lead = "No automated checks recorded yet.";
  }
  let sub = "";
  if (passed.length > 0) {
    const intro = attention.length > 0 ? `The other ${passed.length} passed` : "Checked";
    sub = `${intro}: ${joinNatural(passed)}.`;
  }

  const dropped = Array.isArray(vm.verifier?.dropped) ? vm.verifier.dropped : [];
  const trustLine = vm.trustSummary?.autoMergeReason
    ? ensureSentence(vm.trustSummary.autoMergeReason)
    : null;

  return { lead, sub, open, dropped, trustLine };
}

function buildHowLead(reviewers) {
  const checked = reviewers.filter((r) => r.attached && r.answer !== "none");
  if (checked.length === 0) return "No reviewers have checked this change yet.";
  const who = `${countWord(checked.length, true)} ${checked.length === 1 ? "reviewer" : "reviewers"}`;
  const old = checked.filter((r) => r.outOfDate).length;
  if (old === checked.length) return `${who} checked an older version.`;
  const lead = checked.length === 1 ? `${who} checked it.` : `${who} checked it, each on their own.`;
  return old > 0 ? `${lead} ${countWord(old, true)} of them saw an older version.` : lead;
}

/** Names each problem by its report entries, so the agents fix the same list that the card shows. */
/** Names each report the prompt relies on by its file, the commit it reviewed, and its fingerprint. */
function describeReports(problems, axes) {
  const used = new Set(problems.flatMap((p) => p.reportKeys));
  return Object.entries(REPORT_FILES)
    .filter(([key]) => used.has(key))
    .map(([key, file]) => {
      const commit = String(axes?.[key]?.verifiedHead ?? "");
      const digest = String(axes?.[key]?.reportFile?.sha256 ?? "");
      const localPath = String(axes?.[key]?.reportFile?.localPath ?? "");
      const isWindowsPath = /^(?:[A-Za-z]:\\|\\\\)/.test(localPath);
      const filePath = promptPath(isWindowsPath ? localPath.replace(/\\/g, "/") : localPath);
      const facts = [
        filePath ? `file ${filePath}` : "",
        /^[0-9a-f]{7,40}$/i.test(commit) ? `reviewed commit ${commit}` : "",
        /^[0-9a-f]{64}$/i.test(digest) ? `sha256 ${digest.slice(0, 12)}` : "",
      ].filter(Boolean);
      return facts.length > 0 ? `${file} (${facts.join(", ")})` : file;
    });
}

function buildFixPrompt(problems, { needsApproval, reviewRound, axes }) {
  const list = problems.map((p, idx) => `${idx + 1}) ${p.refs.join(" = ")}`).join("; ");
  const reports = describeReports(problems, axes);
  const recheck =
    reports.length > 0
      ? ` Before you edit, check that these are still the same reports: ${reports.join("; ")}. If one changed, stop and ask me again.`
      : "";
  const approval = needsApproval
    ? ` I approve one more fix round${reviewRound > 0 ? ` after round ${reviewRound}` : ""}, for this list only.`
    : "";
  return `/astack-mode Fix ${plural(problems.length, "blocking problem")}, then re-verify on HEAD: ${list}.${recheck}${approval}`;
}

function nextWhenBlocked({ reviewers, blockingProblems, reviewRound, maxReviewRounds, roundState, axes }) {
  const count = blockingProblems.length;
  const outOfTries = reviewRound >= maxReviewRounds;
  // An out-of-date escalation still needs a person. Only a new review can withdraw it.
  const asker = reviewers.find((r) => r.escalated);
  const needsApproval = outOfTries || Boolean(asker) || roundState === "escalated";
  let sub = reviewRound > 0 ? `Review try ${reviewRound} of ${maxReviewRounds}.` : "";
  if (outOfTries) {
    sub = `The agents used all ${maxReviewRounds} tries, so they need your OK.`;
  } else if (asker) {
    sub = `${asker.label} wants a person to decide.`;
  } else if (needsApproval) {
    sub = "The agents stopped early, so they need your OK.";
  } else if (reviewers.some((r) => r.outOfDate && blockingProblems.some((p) => p.reviewerKeys.includes(r.key)))) {
    sub = "Some answers are about older code, so a new check may clear them.";
  }
  // After an escalation the prompt also approves another round, so the button has to say that.
  const fixLabel = count === 1 ? "Fix this problem" : `Fix all ${count}`;
  const approveLabel = count === 1 ? "Approve and fix it" : `Approve and fix all ${count}`;
  return {
    lead: `Fix ${plural(count, "problem")}, then check again.`,
    sub,
    workingLead: `Fixing ${plural(count, "problem")} now.`,
    workingSub: "This card updates after the next check.",
    primary: {
      id: "fix_all",
      label: needsApproval ? approveLabel : fixLabel,
      prompt: buildFixPrompt(blockingProblems, { needsApproval, reviewRound, axes }),
    },
    secondary: {
      id: "toggle_problems",
      labelClosed: count === 1 ? "See the problem" : "See the problems",
      labelOpen: count === 1 ? "Hide the problem" : "Hide the problems",
    },
  };
}

function nextWhenCheckNeeded({ state, problems }) {
  return {
    lead: "Run the check on your latest code.",
    sub: state === "stale" ? "The old answers stay in the full report." : "",
    workingLead: "Checking your latest code now.",
    workingSub: "This card updates when the reviewers finish.",
    primary: { id: "check_again", label: state === "stale" ? "Check again" : "Start the check" },
    secondary:
      problems.length > 0
        ? { id: "toggle_problems", labelClosed: "See the old notes", labelOpen: "Hide the old notes" }
        : null,
  };
}

function nextWhenYourTurn({ files, checks, noteCount, absent, touchesGov }) {
  const fileCount = files.priorityFiles.length;
  let sub = "";
  if (absent) sub = `${absent.label} has not checked it yet.`;
  else if (checks.open.length > 0) sub = checks.open[0];
  else if (noteCount > 0) sub = `The reviewers left ${plural(noteCount, "note")}.`;
  else if (touchesGov && fileCount === 1) sub = "It is the one that touches those limits.";
  else if (touchesGov && fileCount > 1) sub = `These are the ${fileCount} that touch those limits.`;

  let toRead = "the changes";
  let primary = { id: "full_report", label: "Full report" };
  if (fileCount > 0) {
    toRead = plural(fileCount, "file");
    primary = { id: "read_files", label: fileCount === 1 ? "Read the file" : `Read the ${fileCount} files` };
  } else if (noteCount > 0) {
    toRead = plural(noteCount, "note");
    primary = { id: "read_notes", label: noteCount === 1 ? "Read the note" : `Read the ${noteCount} notes` };
  }
  return {
    lead: `Read ${toRead}, then approve.`,
    sub,
    workingLead: "Waiting for your approval.",
    workingSub: "",
    primary,
    secondary: { id: "approve", label: "Approve" },
  };
}

function nextWhenReady({ noteCount }) {
  return {
    lead: noteCount > 0 ? "Nothing you must fix." : "Nothing to fix.",
    sub: "Open the pull request when you are ready.",
    workingLead: "Ready to open.",
    workingSub: "",
    primary: { id: "open_pr", label: "Open the pull request" },
    secondary: null,
  };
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

  const missing = Array.isArray(vm.missingMitigations) ? vm.missingMitigations : [];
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
    return {
      key: spec.key,
      label: spec.label,
      ringIndex: spec.ringIndex,
      ...classifyReviewerState(spec, axis, { mode, freshness: vm.header?.freshness, hasGovOrSecTrigger, missing }),
      plainSummary: plainText(axis.plainSummary),
      summary: plainText(axis.summary),
    };
  });
  const state = resolveCardState(mode, reviewers);
  const failedChecks = collectFailedChecks(vm);
  const problems = synthesizeProblems(vm, { state, reviewers, failedChecks });
  for (const rev of reviewers) {
    rev.matchingProblems = problems.filter((p) => p.reviewerKeys.includes(rev.key)).length;
    rev.clickable = rev.matchingProblems > 0;
  }

  const files = buildFilesSection(vm, { state, problems, touchesGov });
  const checks = buildChecksSection(vm, { failedChecks, missing });
  const undoCommand = vm.intentStrip?.rollbackPlan || vm.actions?.rollbackCommand || "git revert HEAD";

  const blockingProblems = problems.filter((p) => p.blocking);
  const problemActionCount = blockingProblems.length > 0 ? blockingProblems.length : problems.length;
  const noteCount = problems.length - blockingProblems.length;
  const reviewRound = Number(vm.header?.reviewRound ?? 0);
  const maxReviewRounds = Number(vm.header?.maxReviewRounds ?? 3);
  const roundState = String(vm.header?.roundState || "");
  const absent = reviewers.find((r) => r.answer === "none" && missing.includes(`${r.key}_cleared`));

  let headline = HEADLINES[state];
  let whatNext;
  if (state === "blocked") {
    whatNext = nextWhenBlocked({
      reviewers,
      blockingProblems,
      reviewRound,
      maxReviewRounds,
      roundState,
      axes: vm.reviewSummary?.axes,
    });
  } else if (state === "your_turn") {
    if (absent || reviewers.some((r) => r.answer === "ask" || r.answer === "concerns")) headline = "Your turn to decide";
    whatNext = nextWhenYourTurn({ files, checks, noteCount, absent, touchesGov });
  } else if (state === "ready") {
    whatNext = nextWhenReady({ noteCount });
  } else {
    if (state === "unchecked" && reviewers.some((r) => r.attached && r.answer !== "none")) headline = "Not fully checked yet";
    whatNext = nextWhenCheckNeeded({ state, problems });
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
  const attachSummaryText = `PR Dossier: ${dec.badge || mode} (${headline}), Tier ${hdr.riskTier ?? 1} (${hdr.riskLabel || "medium"}), freshness=${hdr.freshness || "unknown"}, inherent=${Number(dec.inherentScore ?? 0).toFixed(2)}, residual=${Number(dec.residualScore ?? 0).toFixed(2)}, problems=${problems.length}, round=${reviewRound}/${maxReviewRounds}.`;

  return {
    mode,
    state,
    headline,
    subtitle: buildSubtitle(vm, snapshotBadge),
    whyText: buildWhyText(vm, { state, reviewers, problems, touchesGov }),
    howLead: buildHowLead(reviewers),
    reviewers,
    problems,
    problemActionCount,
    noteCount,
    whatNext,
    footer: {
      files,
      checks,
      undo: undoCommand,
      undoLead: /^(?:git|gh)\s/.test(undoCommand) ? "Run this to take the change back out." : "How to take the change back out.",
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
  const { mode, state, reviewers } = presentation;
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
  } else if (state === "unchecked" && noneAttached) {
    ariaLabel = "Three grey rings: nobody has checked this change yet";
  } else if (state === "your_turn" && reviewers.every((r) => r.answer === "yes" || r.answer === "skipped")) {
    ariaLabel = "Closed rings with an open center: waiting for your approval";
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
  } else if (!working && state === "your_turn") {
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
  } else if (!working && state === "unchecked" && noneAttached) {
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
