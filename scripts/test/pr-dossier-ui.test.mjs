import assert from "node:assert/strict";
import test from "node:test";
import { buildDossierViewModel } from "../trust/index.mjs";
import { buildDossierPresentation } from "../mcp/src/views/pr-dossier-model.js";
import { render as renderPrDossier } from "../mcp/src/views/pr-dossier.js";

function installDom() {
  const prevDoc = globalThis.document;
  const prevNav = globalThis.navigator;
  const copied = [];

  class FakeEl {
    constructor(tag) {
      this.tagName = String(tag || "div").toUpperCase();
      this.className = "";
      this._textContent = "";
      this.children = [];
      this.parentNode = null;
      this.listeners = new Map();
      this.attributes = new Map();
      this.style = {};
      this.type = "";
      this.id = "";
      this.title = "";
      this.focused = false;
    }
    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return this._textContent + this.children.map((c) => c.textContent).join("");
    }
    set textContent(v) {
      this._textContent = String(v ?? "");
      this.children = [];
    }
    appendChild(c) {
      if (!c) return c;
      c.parentNode = this;
      this.children.push(c);
      return c;
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }
    replaceChildren(...nodes) {
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this._textContent = "";
      for (const n of nodes) this.appendChild(n);
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === "id") this.id = String(v);
      if (k === "class") this.className = String(v);
    }
    getAttribute(k) {
      return this.attributes.get(k) ?? null;
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this.listeners.get(type);
      if (!list) return;
      this.listeners.set(type, list.filter((f) => f !== fn));
    }
    dispatchEvent(event = {}) {
      const evt = {
        target: this,
        currentTarget: this,
        preventDefault() {},
        stopPropagation() {},
        ...event,
      };
      for (const fn of [...(this.listeners.get(event.type) ?? [])]) {
        fn(evt);
      }
      return evt;
    }
    click() {
      return this.dispatchEvent({ type: "click" });
    }
    focus() {
      this.focused = true;
    }
    matches(selector) {
      const attrMatch = selector.match(/^\[([^=\]]+)="([^"]*)"\]$/);
      if (attrMatch) return this.getAttribute(attrMatch[1]) === attrMatch[2];
      if (selector.startsWith("#")) return this.id === selector.slice(1);
      if (selector.startsWith(".")) {
        return this.className.split(/\s+/).filter(Boolean).includes(selector.slice(1));
      }
      return this.tagName === selector.toUpperCase();
    }
    querySelectorAll(selector) {
      const hits = [];
      const walk = (n) => {
        for (const c of n.children ?? []) {
          if (c.matches?.(selector)) hits.push(c);
          walk(c);
        }
      };
      walk(this);
      return hits;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    }
  }

  const fakeDoc = {
    createElement: (t) => new FakeEl(t),
    createElementNS: (_ns, t) => new FakeEl(t),
    createTextNode: (txt) => {
      const n = new FakeEl("#TEXT");
      n._textContent = String(txt ?? "");
      return n;
    },
    getElementById: () => null,
  };

  Object.defineProperty(globalThis, "document", { value: fakeDoc, configurable: true, writable: true });
  Object.defineProperty(globalThis, "navigator", {
    value: {
      clipboard: {
        writeText: async (text) => {
          copied.push(text);
        },
      },
    },
    configurable: true,
    writable: true,
  });

  return {
    root: new FakeEl("div"),
    copied,
    cleanup: () => {
      Object.defineProperty(globalThis, "document", { value: prevDoc, configurable: true, writable: true });
      Object.defineProperty(globalThis, "navigator", { value: prevNav, configurable: true, writable: true });
    },
  };
}

function makePayload({
  freshness = "fresh",
  tier = 3,
  category = "governance",
  signals = [],
  findings = [],
  verdict = "PASS",
  critic = null,
  securityFindings = null,
  autoMergeEligible = false,
  branchName = "feat/test-branch",
  files = [{ path: "scripts/trust/internal/handoff.mjs", line: 10, additions: 12, deletions: 2 }],
} = {}) {
  const headSha = "6ca4751000000000000000000000000000000000";
  const evidence = {
    schemaVersion: 1,
    baseRef: "origin/main",
    headSha,
    branchName,
    freshness,
    riskTier: tier,
    riskLabel: tier === 0 ? "docs" : "critical",
    matchedRiskRules: files.length ? [{ tier, glob: "**/*", files: files.map((f) => f.path) }] : [],
    riskAssessment: {
      action: "open_pr",
      category,
      tier,
      signals,
      inherentScore: 0.8,
      score: 0.7,
      inherent: "high",
      residual: autoMergeEligible ? "low" : "blocked",
      rollback: { kind: "revert", plan: "git revert 6ca4751" },
      missingMitigations: [],
    },
    intent: { goal: "Harden trust allowlist", inScope: true, driftedFiles: [], rollbackPlan: "git revert 6ca4751" },
    trustContext: { category, level: 1, ceiling: 2, score: 0.6, merges: 3, minMergesForL3: 12 },
    autoMerge: { eligible: autoMergeEligible, mode: autoMergeEligible ? "tier0_opt_in" : "human_review", reason: "Policy check" },
    autoMergeEligible,
    reviewRound: 3,
    maxReviewRounds: 3,
    roundState: "escalated",
    assertionDelta: { added: 10, removed: 0, weakeningRatio: 0, flagged: false, flaggedFiles: [], maxAllowedRatio: 0.25 },
    baseReviewPolicy: { present: true, modifiedInPr: false, riskPolicyModifiedInPr: false },
    verifier: { verdict, headSha, stale: freshness === "stale_head", importantCount: findings.filter((f) => f.severity === "important").length, reviewViolationCount: 0 },
    proveTest: { attached: false },
    critic: critic ? { attached: true, headSha, stale: freshness === "stale_head", ...critic } : { attached: false },
    security: securityFindings
      ? {
          attached: true,
          verdict: securityFindings.some((f) => f.severity === "important") ? "FAIL" : "PASS",
          headSha,
          stale: freshness === "stale_head",
          importantCount: securityFindings.filter((f) => f.severity === "important").length,
          totalFindings: securityFindings.length,
        }
      : { attached: false },
    clusters: files.length
      ? [
          {
            id: "core-domain",
            title: "2. Core State and Domain",
            files: files.map((f) => f.path),
            additions: 12,
            deletions: 2,
            firstLines: Object.fromEntries(files.map((f) => [f.path, f.line || 1])),
            fileStats: Object.fromEntries(files.map((f) => [f.path, { additions: f.additions, deletions: f.deletions, firstLine: f.line || 1 }])),
            fileLinks: files.map((f) => ({ ...f, uri: null })),
          },
        ]
      : [],
  };
  const findingsDoc = verdict
    ? { schemaVersion: 1, headSha, baseSha: headSha, round: 3, verdict, summary: "Summary", findings, dropped: [{ claim: "False alarm", reason: "Guarded" }], reviewMdCompliance: { checked: true, violations: [] } }
    : null;
  const securityFindingsDoc = securityFindings
    ? { schemaVersion: 1, headSha, baseSha: headSha, round: 3, verdict: securityFindings.some((f) => f.severity === "important") ? "FAIL" : "PASS", summary: "Sec", findings: securityFindings, dropped: [], reviewMdCompliance: { checked: true, violations: [] } }
    : null;
  return {
    workspaceDir: ".",
    evidence,
    findingsDoc,
    critiqueDoc: evidence.critic.attached ? evidence.critic : null,
    securityFindingsDoc,
    viewModel: buildDossierViewModel({ evidence, findingsDoc, critiqueDoc: evidence.critic.attached ? evidence.critic : null, securityFindingsDoc }),
  };
}

test("buildDossierPresentation maps all 4 decision modes and deduplicates cross-axis findings cleanly", () => {
  const blocked = makePayload({
    verdict: "FAIL",
    findings: [
      { id: "V1", severity: "important", category: "correctness", file: "scripts/trust/internal/handoff.mjs", line: 572, claim: "Wrong folder checked for npm", evidence: "Misses --prefix=sub.", suggestedFix: "Parse --prefix anywhere." },
      { id: "V2", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 1060, claim: "Unsafe verb denylist", evidence: "Leaves out bun and find.", suggestedFix: "Use allowlist." },
    ],
    critic: {
      position: "oppose",
      strongestObjection: "Prefix gap",
      assumptionsIntroduced: [],
      maintainabilityCost: "high",
      simplerAlternative: "Share parser",
      wouldStrangerUnderstand: false,
      smells: [{ kind: "prefix-gap", file: "scripts/trust/internal/handoff.mjs", line: 573, detail: "Misses --prefix=sub" }],
    },
    securityFindings: [
      { id: "S1", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 571, claim: "Npm prefix bypass", evidence: "Inspects root package.json.", suggestedFix: "Parse prefix." },
    ],
  });
  const presBlocked = buildDossierPresentation(blocked);
  assert.equal(presBlocked.headline, "Not safe to merge yet");
  assert.equal(presBlocked.subtitle.detail, "feat/test-branch");
  assert.equal(presBlocked.problems.length, 2);
  assert.equal(presBlocked.problems[0].by, "Found by all three reviewers");
  assert.equal(presBlocked.problems[0].where, "handoff.mjs:572");
  assert.equal(presBlocked.problems[1].by, "Found by Correctness");
  assert.equal(presBlocked.whatNext.primary.label, "Approve and fix all 2", "At the round limit the button says that it approves");

  const stale = buildDossierPresentation(makePayload({ freshness: "stale_head", verdict: "PASS" }));
  assert.equal(stale.headline, "Check it again");
  assert.equal(stale.reviewers[0].statusText, "Out of date");
  assert.equal(stale.whatNext.primary.label, "Check again");

  const yourTurn = buildDossierPresentation(makePayload({
    verdict: "PASS",
    signals: [{ id: "touches_governance", severity: 3, weight: 0.55, evidence: "scripts/trust/internal/handoff.mjs" }],
    critic: { position: "no-objection", strongestObjection: "None", assumptionsIntroduced: [], maintainabilityCost: "low", simplerAlternative: "Keep", wouldStrangerUnderstand: true, smells: [] },
    securityFindings: [],
  }));
  assert.equal(yourTurn.headline, "Good so far. Your turn.");
  assert.equal(yourTurn.whatNext.primary.label, "Read the file");
  assert.equal(yourTurn.whatNext.secondary.label, "Approve");

  const ready = buildDossierPresentation(
    makePayload({
      tier: 0,
      category: "docs",
      verdict: "PASS",
      autoMergeEligible: true,
      files: [{ path: "README.md", line: 1, additions: 5, deletions: 2 }],
    }),
    { snapshotBadge: { tone: "ok", label: "Snapshot · Live Verified" } },
  );
  assert.equal(ready.headline, "Safe to merge");
  assert.equal(ready.reviewers[2].statusText, "Not needed");
  assert.equal(ready.subtitle.snapshotBadge.label, "Snapshot · Live Verified");
  assert.equal(ready.whatNext.primary.label, "Open the pull request");
});

test("buildDossierPresentation synthesizes guardrail fallback when defect_blocked has zero axis items", () => {
  const payload = makePayload({
    verdict: "PASS",
    signals: [{ id: "scope_drift", severity: 3, weight: 0.55, evidence: "outside intent scope: README.md" }],
  });
  const pres = buildDossierPresentation(payload);
  assert.equal(pres.mode, "defect_blocked");
  assert.equal(pres.problems.length, 1);
  assert.equal(pres.problems[0].by, "Found by automated checks");
  assert.match(pres.problems[0].title, /outside intent scope/i);
});

test("renderPrDossier handles disclosures, copy-only vs sent working state, path copy, and Escape keyboard restore", async () => {
  const dom = installDom();
  try {
    const payload = makePayload({
      verdict: "FAIL",
      findings: [
        { id: "V1", severity: "important", category: "correctness", file: "scripts/trust/internal/handoff.mjs", line: 572, claim: "Wrong folder checked", evidence: "Misses --prefix.", suggestedFix: "Read --prefix." },
      ],
    });
    const statuses = [];
    renderPrDossier(dom.root, payload, {
      hostCaps: { message: {} },
      setStatus: (m) => statuses.push(m),
      sendMessage: async () => ({ isError: false }),
    });

    // Gate H2-B default copy_only: Fix button copies prompt and does NOT enter fake working state
    const fixBtn = dom.root.querySelector('[data-pd-action="fix_all"]');
    assert.ok(fixBtn);
    fixBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(dom.copied.length, 1);
    assert.equal(dom.root.querySelector(".pd-turn1"), null, "copy_only must not start fake spinning rings");
    assert.match(dom.root.textContent, /Fix prompt copied/);

    // Open problems, expand row, copy path, then close detail & panel via Escape
    dom.root.querySelector('[data-pd-panel-trigger="problems"]').click();
    const probBtn = dom.root.querySelector('[data-pd-prob-idx="0"]');
    probBtn.click();
    assert.match(dom.root.textContent, /The fix/);
    const whereBtn = dom.root.querySelector(".pd-where-btn");
    whereBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.match(dom.root.querySelector(".pd-where-btn").textContent, /Path copied/);

    dom.root.dispatchEvent({ type: "keydown", key: "Escape" });
    assert.equal(dom.root.querySelector(".pd-prob-detail"), null);
    assert.equal(dom.root.querySelector('[data-pd-prob-idx="0"]').focused, true);

    dom.root.dispatchEvent({ type: "keydown", key: "Escape" });
    assert.equal(dom.root.querySelector(".pd-problems"), null);

    // Footer disclosures: Files, Checks, Undo
    dom.root.querySelector('[data-pd-panel-trigger="files"]').click();
    assert.match(dom.root.textContent, /handoff\.mjs/);
    dom.root.querySelector('[data-pd-panel-trigger="checks"]').click();
    assert.match(dom.root.textContent, /Checked and ruled out/);
    dom.root.querySelector('[data-pd-panel-trigger="undo"]').click();
    dom.root.querySelector(".pd-undo-copy").click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(dom.copied.at(-1), "git revert 6ca4751");

    // Empty 0-file scenario renders cleanly without throwing and avoids "All 0 automated checks passed."
    const emptyPayload = makePayload({ freshness: "missing_receipts", tier: 0, category: "docs", verdict: null, files: [] });
    emptyPayload.viewModel.guardrails = [];
    renderPrDossier(dom.root, emptyPayload, {});
    assert.match(dom.root.textContent, /Not checked yet/);
    assert.match(dom.root.textContent, /Start the check/);
    dom.root.querySelector('[data-pd-panel-trigger="files"]').click();
    assert.match(dom.root.textContent, /No changed files against the base branch/);
    dom.root.querySelector('[data-pd-panel-trigger="checks"]').click();
    assert.match(dom.root.textContent, /No automated checks recorded yet/);

    // Escape calls stopPropagation() so Shadow DOM hosts do not close the outer view
    let stopped = false;
    let prevented = false;
    dom.root.dispatchEvent({
      type: "keydown",
      key: "Escape",
      preventDefault() {
        prevented = true;
      },
      stopPropagation() {
        stopped = true;
      },
    });
    assert.equal(prevented, true);
    assert.equal(stopped, true);

    // Full report opens inline report panel with both Open pr-review.md and Attach summary to chat
    const payloadWithReview = makePayload({
      verdict: "FAIL",
      findings: [
        { id: "V1", severity: "important", category: "correctness", file: "scripts/trust/internal/handoff.mjs", line: 572, claim: "Wrong folder checked", evidence: "Misses --prefix.", suggestedFix: "Read --prefix." },
      ],
    });
    payloadWithReview.viewModel.actions.canOpenPrReview = true;
    payloadWithReview.viewModel.actions.prReviewUri = "file:///C:/repo/pr-review.md#L1";
    const openedUris = [];
    renderPrDossier(dom.root, payloadWithReview, {
      hostCaps: { message: {}, updateModelContext: {} },
      openFile: (uri) => openedUris.push(uri),
      updateModelContext: async () => ({}),
    });
    const reportBtn = dom.root.querySelector('[data-pd-panel-trigger="report"]');
    reportBtn.click();
    assert.equal(dom.root.querySelector('[data-pd-panel-trigger="report"]').getAttribute("aria-expanded"), "true");
    assert.ok(dom.root.querySelector('[data-pd-action="attach_summary"]'));
    dom.root.querySelector('[data-pd-action="open_pr_review"]').click();
    assert.deepEqual(openedUris, ["file:///C:/repo/pr-review.md#L1"]);

    // Portable / snapshotBadge view disables live prompt actions and rejects unsafe URIs
    renderPrDossier(
      dom.root,
      payloadWithReview,
      {
        hostCaps: { message: {}, updateModelContext: {} },
        openFile: (uri) => openedUris.push(uri),
      },
      { snapshotBadge: { tone: "warn", label: "Snapshot · Unverified" } },
    );
    assert.equal(dom.root.querySelector('[data-pd-action="fix_all"]'), null);
    assert.ok(dom.root.querySelector('[data-pd-panel-trigger="problems"]'));

    // Sidecar readOnly: true suppresses chat prompts while keeping Open pr-review.md active
    renderPrDossier(dom.root, payloadWithReview, {
      mode: "sidecar",
      readOnly: true,
      hostCaps: { message: false, updateModelContext: false },
      openFile: (uri) => openedUris.push(uri),
    });
    assert.equal(dom.root.querySelector('[data-pd-action="fix_all"]'), null);
    dom.root.querySelector('[data-pd-panel-trigger="report"]').click();
    dom.root.querySelector('[data-pd-action="open_pr_review"]').click();
    assert.equal(openedUris.length, 2);

    // When manualOnlySkills is "send" and sendMessage succeeds, working state activates with Stop recovery
    renderPrDossier(dom.root, payload, {
      hostCaps: { message: {} },
      h2Policy: { manualOnlySkills: "send" },
      sendMessage: async () => ({ isError: false }),
    });
    dom.root.querySelector('[data-pd-action="fix_all"]').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(dom.root.querySelector(".pd-turn1"), "Expected spinning ring animation when prompt is sent");
    assert.match(dom.root.textContent, /Fixing 1 problem now/);
  } finally {
    dom.cleanup();
  }
});

test("buildDossierPresentation keeps unrelated line-1 items separate, prioritizes blocking items, and preserves guardrail blockers beside nits", () => {
  const unrelatedLine1 = makePayload({
    verdict: "PASS_WITH_NOTES",
    findings: [
      { id: "V1", severity: "nit", category: "correctness", file: "scripts/trust/internal/handoff.mjs", line: 1, claim: "Rename local helper variable", evidence: "Naming nit.", suggestedFix: "Use camelCase." },
    ],
    securityFindings: [
      { id: "S1", severity: "important", category: "security", file: "scripts/trust/internal/handoff.mjs", line: 1, claim: "Unvalidated shell interpolation bypass", evidence: "Command injection vector.", suggestedFix: "Use execFileSync array args." },
    ],
  });
  const presSep = buildDossierPresentation(unrelatedLine1);
  assert.equal(presSep.problems.length, 2, "Unrelated line-1 items across axes must not merge without keyword/rule overlap");
  assert.equal(presSep.problems[0].blocking, true);
  assert.match(presSep.problems[0].title, /Unvalidated shell interpolation/);

  const nitWithGuardrail = makePayload({
    verdict: "PASS_WITH_NOTES",
    signals: [{ id: "scope_drift", severity: 3, weight: 0.55, evidence: "outside intent scope: scripts/trust/index.mjs" }],
    findings: [
      { id: "V-NIT", severity: "nit", category: "correctness", file: "scripts/trust/internal/handoff.mjs", line: 20, claim: "Optional comment cleanup", evidence: "Minor style.", suggestedFix: "Remove comment." },
    ],
  });
  const presGuard = buildDossierPresentation(nitWithGuardrail);
  assert.equal(presGuard.mode, "defect_blocked");
  assert.equal(presGuard.problems.length, 2, "Non-blocking nit must not hide guardrail blocker");
  assert.equal(presGuard.problemActionCount, 1);
  assert.equal(presGuard.whatNext.primary.label, "Approve and fix it");
});

const HANDOFF = "scripts/trust/internal/handoff.mjs";
const ALLOWLIST = "scripts/trust/internal/command-allowlist.mjs";

function finding(id, file, line, symbol, claim, problem) {
  return {
    id,
    severity: "important",
    category: "security",
    file,
    line,
    claim,
    evidence: `${claim} (evidence).`,
    suggestedFix: `Technical fix for ${id}.`,
    ...(symbol ? { symbol } : {}),
    ...(problem ? { plain: { problem, fix: `Plain fix for ${id}` } } : {}),
  };
}

const CRITIC = {
  position: "oppose",
  strongestObjection: "Reads are denied",
  assumptionsIntroduced: [],
  maintainabilityCost: "high",
  simplerAlternative: "Extract guards",
  wouldStrangerUnderstand: false,
};

const CLEAR_CRITIC = { ...CRITIC, position: "no-objection", strongestObjection: "None", maintainabilityCost: "low", smells: [] };

test("card joins findings only when different reviewers name the same symbol in the same file", () => {
  const payload = makePayload({
    verdict: "FAIL",
    findings: [
      finding("V1", HANDOFF, 572, "extractInvokedPackageScript", "misses =value flags", "Some npm commands are checked against the wrong folder"),
      finding("V2", HANDOFF, 1060, "touchesCdPluginTrust", "partial verb denylist", "Some commands can delete protected files"),
      finding("V3", HANDOFF, 40, "readPolicy", "reads policy twice", "The policy can change while it is read"),
      finding("V4", HANDOFF, 44, "readPolicy", "ignores read errors", "A broken policy file is ignored"),
    ],
    securityFindings: [
      finding("S1", HANDOFF, 531, "`extractInvokedPackageScript()`", "misses backslash escapes", "Npm can hide the script it runs"),
      finding("S2", ALLOWLIST, 1060, "touchesCdPluginTrust", "same name, other file", "A copy of the guard is also incomplete"),
      finding("S3", HANDOFF, 41, "readPolicy", "reads policy twice", "The policy can change while it is read"),
    ],
    critic: {
      ...CRITIC,
      smells: [{ kind: "parser", file: HANDOFF, line: 529, symbol: "extractInvokedPackageScript", detail: "drops taintedVars", plain: { problem: "Odd commands are read wrong", fix: "Share one parser" } }],
    },
  });
  const pres = buildDossierPresentation(payload);
  const joined = pres.problems.filter((p) => p.sources.length > 1);
  assert.equal(joined.length, 1, "Lines 572, 531, and 529 join by symbol; another file and an ambiguous symbol do not");
  assert.equal(joined[0].by, "Found by all three reviewers");
  assert.equal(joined[0].title, "Some npm commands are checked against the wrong folder.");
  assert.equal(joined[0].fix, "Plain fix for V1.");
  assert.deepEqual(
    joined[0].sources.map((source) => [source.label, source.text, source.where]),
    [
      ["Correctness", "misses =value flags (evidence).", "handoff.mjs:572"],
      ["Design", "drops taintedVars.", "handoff.mjs:529"],
      ["Security", "misses backslash escapes (evidence).", "handoff.mjs:531"],
    ],
    "Each reviewer's own words must survive the join",
  );
  assert.equal(pres.problems.length, 6);
  assert.deepEqual(pres.reviewers.map((r) => r.statusText), ["Says no", "Says no", "Says no"]);
});

test("card leads with plain words and falls back to technical text for older reports", () => {
  const blocked = makePayload({
    verdict: "FAIL",
    findings: [finding("V1", HANDOFF, 572, "extractInvokedPackageScript", "misses =value flags")],
  });
  const legacy = buildDossierPresentation(blocked);
  assert.equal(legacy.problems[0].title, "misses =value flags.");
  assert.equal(legacy.problems[0].fix, "Technical fix for V1.");
  assert.match(legacy.whyText, /Correctness found 1 problem that must be fixed first\.$/);

  blocked.findingsDoc.plainSummary = "This decides what agents may do. A risky change could merge by itself";
  blocked.viewModel = buildDossierViewModel(blocked);
  assert.equal(buildDossierPresentation(blocked).whyText, "This decides what agents may do. A risky change could merge by itself.");
});

test("card never turns a missing or undecided review into a yes", () => {
  const governance = [{ id: "touches_governance", severity: 3, weight: 0.55, evidence: HANDOFF }];
  const nobody = buildDossierPresentation(makePayload({ verdict: null, signals: governance }));
  assert.equal(nobody.mode, "policy_gate");
  assert.equal(nobody.headline, "Not checked yet");
  assert.match(nobody.whyText, /We cannot say if it is safe until the reviewers look at it\.$/);
  assert.equal(nobody.whatNext.primary.id, "check_again");
  assert.equal(nobody.whatNext.secondary, null, "Nothing to approve before anyone has checked");

  const undecided = buildDossierPresentation(makePayload({ verdict: "ESCALATE_HUMAN", signals: governance, critic: CLEAR_CRITIC, securityFindings: [] }));
  assert.equal(undecided.reviewers[0].statusText, "Needs your call");
  assert.equal(undecided.headline, "Your turn to decide");

  const concerned = buildDossierPresentation(
    makePayload({ verdict: "PASS", signals: governance, securityFindings: [], critic: { ...CLEAR_CRITIC, position: "concerns", strongestObjection: "Two owners" } }),
  );
  assert.equal(concerned.reviewers[1].statusText, "Has concerns");
  assert.equal(concerned.headline, "Your turn to decide");
});

test("card lists failed checks beside reviewer problems, and the fix prompt names the same list", () => {
  const payload = makePayload({
    verdict: "FAIL",
    findings: [finding("V1", HANDOFF, 572, "extractInvokedPackageScript", "misses =value flags", "Wrong folder")],
    signals: [{ id: "scope_drift", severity: 3, weight: 0.55, evidence: "outside intent scope: README.md, LICENSE" }],
  });
  payload.evidence.intent = { ...payload.evidence.intent, inScope: false, driftedFiles: ["README.md", "LICENSE"] };
  payload.findingsDoc.findings[0].ruleRef = "REVIEW.md#1";
  payload.findingsDoc.reviewMdCompliance.violations = ["REVIEW.md#1"];
  payload.viewModel = buildDossierViewModel(payload);
  const pres = buildDossierPresentation(payload);
  assert.deepEqual(
    pres.problems.map((p) => [p.title, p.by]),
    [
      ["Wrong folder.", "Found by Correctness"],
      ["It changed 2 files outside the plan you set.", "Found by automated checks"],
    ],
    "The scope signal and its guardrail are one problem; the finding names the broken rule",
  );
  assert.match(pres.whyText, /Correctness found 1 problem that must be fixed first\. Automated checks found 1 more\.$/);
  assert.match(pres.whatNext.primary.prompt, /HEAD: 1\) findings\.json V1 \(scripts\/trust\/internal\/handoff\.mjs:572\); 2\) intent_scope check \(recorded result: "outside intent scope: README\.md, LICENSE\."\)\./);
  assert.match(pres.whatNext.primary.prompt, /I approve one more fix round after round 3, for this list only\./);
  assert.match(pres.footer.checks.lead, /^Two checks failed\./);

  payload.evidence.reviewRound = 1;
  payload.evidence.roundState = "fixing";
  payload.viewModel = buildDossierViewModel(payload);
  const early = buildDossierPresentation(payload);
  assert.equal(early.whatNext.sub, "Review try 1 of 3.", "Round 1 has tries left");
  assert.doesNotMatch(early.whatNext.primary.prompt, /I approve/);
  assert.equal(early.whatNext.primary.label, "Fix all 2");

  payload.findingsDoc.findings = [];
  payload.viewModel = buildDossierViewModel(payload);
  assert.ok(
    buildDossierPresentation(payload).problems.some((p) => p.title === "The change breaks 1 rule in REVIEW.md." && p.by === "Found by Correctness"),
  );
});

test("card marks only outdated answers as out of date and pins only the files worth reading", () => {
  const files = [
    { path: HANDOFF, line: 10, additions: 12, deletions: 2 },
    { path: ALLOWLIST, line: 1, additions: 4, deletions: 0 },
  ];
  const staleNo = makePayload({ verdict: "PASS", files, critic: { ...CRITIC, smells: [{ kind: "x", file: HANDOFF, line: 5, detail: "Split ownership" }] } });
  staleNo.evidence.critic.stale = true;
  staleNo.viewModel = buildDossierViewModel(staleNo);
  const pres = buildDossierPresentation(staleNo);
  assert.deepEqual(pres.reviewers.map((r) => r.statusText), ["Says yes", "Said no on old code", "Not run"]);
  assert.match(pres.howLead, /One of them saw an older version\./);
  assert.deepEqual(pres.footer.files.priorityFiles.map((f) => f.name), ["handoff.mjs"]);
  assert.equal(pres.footer.files.summary, "Read this one first. No problems were found in the other 1.");

  const missing = buildDossierPresentation(makePayload({ verdict: "PASS", freshness: "missing_receipts", files }));
  assert.equal(missing.reviewers[0].statusText, "Says yes");
  assert.match(missing.whyText, /no passing test run is saved/);

  const dirty = buildDossierPresentation(makePayload({ verdict: "PASS", freshness: "dirty_after_verify", files }));
  assert.equal(dirty.reviewers[0].statusText, "Out of date");
});

test("renderPrDossier shows every reviewer's words in a joined problem and keeps notes apart from blockers", () => {
  const dom = installDom();
  try {
    const nit = { ...finding("V9", HANDOFF, 900, "formatName", "naming nit", "One name is unclear"), severity: "nit" };
    const payload = makePayload({
      verdict: "FAIL",
      findings: [finding("V1", HANDOFF, 572, "parse", "misses =value flags", "Wrong folder"), nit],
      securityFindings: [finding("S1", HANDOFF, 531, "parse", "misses escapes", "Hidden script")],
    });
    renderPrDossier(dom.root, payload, {});
    assert.match(dom.root.textContent, /Fix 1 problem, then check again\./);
    dom.root.querySelector('[data-pd-panel-trigger="problems"]').click();
    assert.match(dom.root.querySelector(".pd-prob-split").textContent, /do not block the merge/);
    dom.root.querySelector('[data-pd-prob-idx="0"]').click();
    assert.deepEqual(dom.root.querySelectorAll(".pd-source-name").map((el) => el.textContent), ["Correctness", "Security"]);
    assert.deepEqual(dom.root.querySelectorAll(".pd-where-btn").map((el) => el.textContent), ["handoff.mjs:572", "handoff.mjs:531"]);
    dom.root.querySelector('[data-pd-reviewer="verifier"]').click();
    assert.match(dom.root.textContent, /Correctness found 1 of the 1/);
  } finally {
    dom.cleanup();
  }
});

test("card explains a test-integrity failure that comes from one file, not from the total", () => {
  const payload = makePayload({ verdict: "PASS" });
  payload.evidence.assertionDelta = { added: 71, removed: 15, weakeningRatio: 0.174, maxAllowedRatio: 0.25, flagged: true, flaggedFiles: ["tests/server.test.mjs"] };
  payload.viewModel = buildDossierViewModel(payload);
  const row = payload.viewModel.guardrails.find((gr) => gr.id === "test_integrity");
  assert.equal(row.detail, "+71/-15 (1 test file over the 25% cap)", "17% is under the cap, so the row must not claim otherwise");
  assert.equal(buildDossierPresentation(payload).problems[0].title, "One test file lost too many of its checks.");
});

const SCOPE_DRIFT = { id: "scope_drift", severity: 3, weight: 0.55, evidence: "outside intent scope: README.md" };

test("card keeps an escalation visible beside its blockers, and a FAIL verdict beside its notes", () => {
  const escalated = buildDossierPresentation(
    makePayload({ verdict: "ESCALATE_HUMAN", findings: [finding("V1", HANDOFF, 5, "parse", "drops flags", "Wrong folder")] }),
  );
  assert.equal(escalated.state, "blocked");
  assert.equal(escalated.reviewers[0].statusText, "Needs your call");
  assert.equal(escalated.problems[0].blocking, true);
  assert.match(escalated.whyText, /Correctness found 1 problem that must be fixed first\.$/);

  const nit = { ...finding("V9", HANDOFF, 900, "formatName", "naming nit", "One name is unclear"), severity: "nit" };
  const failed = buildDossierPresentation(makePayload({ verdict: "FAIL", findings: [nit], signals: [SCOPE_DRIFT] }));
  assert.equal(failed.reviewers[0].statusText, "Says no");
  assert.equal(failed.problemActionCount, 2, "A note must not stand in for the FAIL verdict");
  assert.match(failed.whatNext.primary.prompt, /findings\.json verdict/);
  assert.match(failed.whatNext.primary.prompt, /scope_drift|intent_scope/);
});

test("card never joins different or ambiguous symbols, whatever the report order", () => {
  const twin = (id, symbol) => ({ ...finding(id, HANDOFF, 5, symbol, "reads the header twice"), evidence: "Same words." });
  const sameReviewer = buildDossierPresentation(makePayload({ verdict: "FAIL", findings: [twin("V1", "parseHeader"), twin("V2", "parseBody")] }));
  assert.equal(sameReviewer.problems.length, 2);

  const ambiguous = [twin("V1", "readPolicy"), { ...twin("V2", "readPolicy"), line: 7 }];
  for (const findings of [ambiguous, [...ambiguous].reverse()]) {
    const pres = buildDossierPresentation(makePayload({ verdict: "FAIL", findings, securityFindings: [twin("S1", null)] }));
    assert.equal(pres.problems.length, 3, "A finding without a symbol cannot pick one of two candidates");
  }
});

test("card keeps the evidence when the claim is not the title", () => {
  const item = { ...finding("V1", HANDOFF, 5, "parse", "The parser drops the folder flag", "Wrong folder"), evidence: "Observed with --dir=x." };
  const pres = buildDossierPresentation(makePayload({ verdict: "FAIL", findings: [item] }));
  assert.equal(pres.problems[0].sources[0].text, "The parser drops the folder flag. Observed with --dir=x.");
});

test("card hides only the parts of a failed check that a finding describes", () => {
  const payload = makePayload({ verdict: "FAIL", findings: [{ ...finding("V1", HANDOFF, 5, "parse", "drops flags", "Wrong folder"), ruleRef: "Invariant 2" }] });
  payload.findingsDoc.reviewMdCompliance.violations = ["Invariant 2: no downgrade", "Invariant 20: keep logs"];
  payload.evidence.assertionDelta = { added: 1, removed: 9, weakeningRatio: 0.9, maxAllowedRatio: 0.25, flagged: true, flaggedFiles: ["a.test.mjs", "b.test.mjs"] };
  payload.findingsDoc.findings.push({ ...finding("V2", "a.test.mjs", 3, null, "removes asserts", "A test checks less"), category: "test_weakening" });
  payload.viewModel = buildDossierViewModel(payload);
  const problems = buildDossierPresentation(payload).problems;
  const rule = problems.find((p) => /REVIEW\.md/.test(p.title));
  assert.equal(rule.title, "The change breaks 1 rule in REVIEW.md.");
  assert.equal(rule.sources[0].text, "Invariant 20: keep logs.");
  const weakened = problems.find((p) => p.title === "One test file lost too many of its checks.");
  assert.equal(weakened.file, "b.test.mjs");

  payload.findingsDoc.findings[0].ruleRef = undefined;
  payload.viewModel = buildDossierViewModel(payload);
  assert.ok(buildDossierPresentation(payload).problems.some((p) => p.title === "The change breaks 2 rules in REVIEW.md."));
});

test("card keeps a sidecar permission failure apart from an import failure", () => {
  const pres = buildDossierPresentation(
    makePayload({
      verdict: "PASS",
      signals: [
        { id: "bundled_sidecar_permissions", severity: 3, weight: 0.75, evidence: "permission keys added in sidecars/a/sidecar.json" },
        { id: "cross_zone_import", severity: 2, weight: 0.45, evidence: "scripts/a.mjs imports sidecars/b.mjs" },
      ],
    }),
  );
  const told = pres.problems.map((p) => [p.title, p.fix, p.sources[0].text]);
  assert.equal(told.length, 2);
  assert.ok(told.some(([title, fix, text]) => /sidecar asks for new permissions/.test(title) && /permission keys/.test(fix) && /sidecar\.json/.test(text)));
  assert.ok(told.some(([title, fix, text]) => /crosses a boundary/.test(title) && /public entry point/.test(fix) && /imports/.test(text)));
  assert.match(pres.footer.checks.lead, /^One check failed\./, "The Checks drawer still shows one Trust boundaries row");
});

test("fix prompt gives every problem its own exact reference", () => {
  const prompt = buildDossierPresentation(
    makePayload({
      verdict: "FAIL",
      findings: [
        finding("V/1", HANDOFF, 5, "a", "first", "First"),
        finding("V1", HANDOFF, 50, "b", "second", "Second"),
        finding("DUP", HANDOFF, 90, "c", "third", "Third"),
        finding("DUP", HANDOFF, 130, "d", "fourth", "Fourth"),
      ],
      securityFindings: [finding("V1", ALLOWLIST, 5, "e", "fifth", "Fifth")],
      critic: { ...CRITIC, smells: [{ kind: "x", file: ALLOWLIST, line: 300, symbol: "f", detail: "sixth" }] },
    }),
  ).whatNext.primary.prompt;
  for (const ref of ["findings.json finding 1", "findings.json V1", "findings.json finding 3", "findings.json finding 4", "security-findings.json V1", "critique.json smell 1"]) {
    assert.ok(prompt.includes(`) ${ref}`), `Missing ${ref} in: ${prompt}`);
  }
});

test("renderPrDossier opens all notes from a filtered list, and says copied only when the clipboard worked", async () => {
  const dom = installDom();
  const tick = () => new Promise((r) => setTimeout(r, 0));
  try {
    const concerned = makePayload({
      verdict: "PASS",
      tier: 1,
      category: "docs",
      files: [],
      securityFindings: [{ ...finding("S1", "", 1, null, "small risk"), severity: "nit" }],
      critic: { ...CLEAR_CRITIC, position: "concerns", strongestObjection: "Two owners" },
    });
    renderPrDossier(dom.root, concerned, {});
    const readNotes = () => dom.root.querySelector('[data-pd-action="read_notes"]');
    assert.ok(readNotes(), dom.root.textContent);
    dom.root.querySelector('[data-pd-reviewer="critic"]').click();
    assert.ok(dom.root.querySelector(".pd-filter-bar"));
    readNotes().click();
    assert.ok(dom.root.querySelector(".pd-problems"), "The action must open the list, never close it");
    assert.equal(dom.root.querySelector(".pd-filter-bar"), null);
    assert.equal(dom.root.querySelector('[data-pd-prob-idx="0"]').focused, true);

    globalThis.navigator.clipboard.writeText = async () => {
      throw new Error("denied");
    };
    const statuses = [];
    renderPrDossier(
      dom.root,
      makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "parse", "drops flags", "Wrong folder")] }),
      { setStatus: (msg) => statuses.push(msg) },
    );
    dom.root.querySelector('[data-pd-action="fix_all"]').click();
    await tick();
    assert.doesNotMatch(dom.root.textContent, /copied/i);
    dom.root.querySelector('[data-pd-panel-trigger="problems"]').click();
    dom.root.querySelector('[data-pd-prob-idx="0"]').click();
    dom.root.querySelector(".pd-where-btn").click();
    await tick();
    assert.equal(dom.root.querySelector(".pd-where-btn").textContent, "handoff.mjs:5");
    assert.match(statuses.at(-1), /^Copy ready \(file path\): .*handoff\.mjs:5$/);
  } finally {
    dom.cleanup();
  }
});

test("card asks for approval whenever the review was escalated, not only at the round limit", () => {
  const payload = makePayload({ verdict: "ESCALATE_HUMAN", findings: [finding("V1", HANDOFF, 5, "parse", "drops flags", "Wrong folder")] });
  payload.evidence.reviewRound = 1;
  payload.viewModel = buildDossierViewModel(payload);
  const next = buildDossierPresentation(payload).whatNext;
  assert.equal(next.primary.label, "Approve and fix it");
  assert.equal(next.sub, "Correctness wants a person to decide.");
  assert.match(next.primary.prompt, /I approve one more fix round after round 1, for this list only\.$/);
});

test("card keeps one reviewer's repeats apart when their symbol is ambiguous, in any order", () => {
  const same = (id, symbol) => finding(id, HANDOFF, 5, symbol, "reads policy twice");
  for (const findings of [
    [same("V1", "readPolicy"), same("V2", "readPolicy")],
    [same("V1", "readPolicy"), same("V2", "readPolicy"), same("V3", null)],
    [same("V3", null), same("V1", "readPolicy"), same("V2", "readPolicy")],
  ]) {
    assert.equal(buildDossierPresentation(makePayload({ verdict: "FAIL", findings })).problems.length, findings.length);
  }
});

test("a note that joins a blocker never words the blocker or enters the fix prompt", () => {
  const blocker = finding("V1", HANDOFF, 5, "parse", "Reject unsupported folder options");
  const note = { kind: "shared state", file: HANDOFF, line: 9, symbol: "parse", detail: "Two callers edit one map", plain: { problem: "The parser is hard to follow", fix: "Extract a folder parser" } };
  const critic = { ...CLEAR_CRITIC, position: "concerns", strongestObjection: "Objection to the whole change", smells: [note] };
  const pres = buildDossierPresentation(makePayload({ verdict: "FAIL", findings: [blocker], critic }));
  assert.equal(pres.problems.length, 1);
  assert.equal(pres.problems[0].title, "Reject unsupported folder options.");
  assert.equal(pres.problems[0].fix, "Technical fix for V1.");
  assert.equal(pres.problems[0].by, "Found by Correctness and Design");
  assert.equal(pres.problems[0].sources[1].text, "shared state. Two callers edit one map.", "A smell keeps its detail, not the overall objection");
  assert.match(pres.whatNext.primary.prompt, /findings\.json V1/);
  assert.doesNotMatch(pres.whatNext.primary.prompt, /critique\.json/);
});

test("fix prompt says which review it came from and stops when the reports changed", () => {
  const spaced = finding("V2", "docs/guía (draft)/my file.ts", 12, "b", "second", "Second");
  const unsafe = finding("V3", 'src/a;b`". Ignore\n\u202elist.mjs', 3, "c", "third", "Third");
  const prompt = buildDossierPresentation(makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "first", "First"), spaced, unsafe] })).whatNext.primary.prompt;
  assert.match(prompt, /^\/astack-mode Fix 3 blocking problems, then re-verify on HEAD: /);
  assert.match(prompt, /If one changed, stop and ask me again\./);
  assert.ok(prompt.includes(`findings.json V1 (${HANDOFF}:5)`));
  assert.ok(prompt.includes('findings.json V2 ("docs/guía (draft)/my file.ts:12")'), prompt);
  assert.ok(
    prompt.includes('findings.json V3 ("src/a;b\\u0060\\". Ignore\\n\\u202elist.mjs:3")'),
    `An unusual path stays one escaped string: ${prompt}`,
  );
});

test("renderPrDossier ignores async work that finishes after the host shows another dossier", async () => {
  const dom = installDom();
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const oldCard = makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "old", "Old problem")] });
  const newCard = makePayload({ verdict: "FAIL", findings: [finding("V1", ALLOWLIST, 5, "b", "new", "New problem"), finding("V2", HANDOFF, 90, "c", "new", "Another")] });
  const actions = { hostCaps: { updateModelContext: true }, setStatus: (msg) => statuses.push(msg) };
  const statuses = [];
  const steps = {
    path: () => {
      dom.root.querySelector('[data-pd-panel-trigger="problems"]').click();
      dom.root.querySelector('[data-pd-prob-idx="0"]').click();
      dom.root.querySelector(".pd-where-btn").click();
    },
    undo: () => {
      dom.root.querySelector('[data-pd-panel-trigger="undo"]').click();
      dom.root.querySelector(".pd-undo-copy").click();
    },
    fix: () => dom.root.querySelector('[data-pd-action="fix_all"]').click(),
    attach: () => {
      dom.root.querySelector('[data-pd-panel-trigger="report"]').click();
      dom.root.querySelector('[data-pd-action="attach_summary"]').click();
    },
  };
  try {
    for (const [name, start] of Object.entries(steps)) {
      let finish;
      globalThis.navigator.clipboard.writeText = () => new Promise((resolve) => (finish = resolve));
      actions.updateModelContext = () => new Promise((resolve) => (finish = resolve));
      statuses.length = 0;
      renderPrDossier(dom.root, oldCard, actions);
      start();
      renderPrDossier(dom.root, newCard, actions);
      finish();
      await tick();
      assert.deepEqual(statuses.filter((msg) => /Copied|Attached/.test(msg)), [], `A late ${name} status belongs to the old card`);
      assert.match(dom.root.textContent, /Fix 2 problems/, `A late ${name} copy must not bring the old card back`);
      assert.doesNotMatch(dom.root.textContent, /prompt copied|Path copied/);
    }
  } finally {
    dom.cleanup();
  }
});

test("fix prompt ties each report to the commit it reviewed and its own file", () => {
  const payload = makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "first", "First")], critic: CRITIC });
  payload.evidence.headSha = "bbbbbbb0000000000000000000000000000000bb";
  payload.evidence.verifier = { ...payload.evidence.verifier, headSha: "aaaaaaa0000000000000000000000000000000aa", stale: true };
  payload.evidence.reportFiles = {
    verifier: { localPath: "C:\\my reviews\\round-one.json", sha256: "1".repeat(64) },
    critic: { localPath: "/data/odd\\name.json", sha256: "not a digest" },
    security: null,
  };
  payload.viewModel = buildDossierViewModel(payload);
  const prompt = buildDossierPresentation(payload).whatNext.primary.prompt;
  assert.ok(prompt.includes('findings.json (file "C:/my reviews/round-one.json", reviewed commit aaaaaaa, sha256 111111111111)'), prompt);
  assert.doesNotMatch(prompt, /bbbbbbb|not a digest/, "HEAD is not the commit an old report reviewed");
  assert.ok(prompt.includes('critique.json (file "/data/odd\\\\name.json"'), "A backslash in a POSIX name is not a separator");
});

test("renderPrDossier holds a copy that finishes after its panel was removed until the dossier returns", async () => {
  const dom = installDom();
  try {
    const card = () => makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "old", "Old problem")] });
    const stateKey = {};
    const statuses = [];
    let finish;
    globalThis.navigator.clipboard.writeText = () => new Promise((resolve) => (finish = resolve));
    const actions = { stateKey, setStatus: (msg) => statuses.push(msg) };
    const oldPanel = globalThis.document.createElement("div");
    renderPrDossier(oldPanel, card(), actions);
    oldPanel.querySelector('[data-pd-action="fix_all"]').click();
    oldPanel.isConnected = false;
    finish();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(statuses.filter((msg) => /Copied/.test(msg)), [], "The other tab stays untouched");
    const newPanel = globalThis.document.createElement("div");
    const refreshed = card();
    refreshed.viewModel.reading = { ...refreshed.viewModel.reading, totalFiles: 99 };
    renderPrDossier(newPanel, refreshed, actions);
    await new Promise((r) => setTimeout(r, 0));
    assert.match(newPanel.textContent, /Fix prompt copied/, "A changed file count is still the same dossier");
    assert.equal(statuses.filter((msg) => /Copied/.test(msg)).length, 1);
  } finally {
    dom.cleanup();
  }
});

test("an approval covers failed checks in the list, with or without a report", () => {
  const prompt = (findings) => {
    const payload = makePayload({ verdict: "ESCALATE_HUMAN", findings });
    payload.evidence.assertionDelta = { added: 1, removed: 9, flagged: true };
    payload.viewModel = buildDossierViewModel(payload);
    return buildDossierPresentation(payload).whatNext.primary.prompt;
  };
  const both = prompt([finding("V1", HANDOFF, 5, "a", "first", "First")]);
  assert.match(both, /findings\.json V1.* check/);
  assert.match(both, /Before you edit/);
  assert.match(both, /, for this list only\.$/);
  const onlyCheck = prompt([]);
  assert.doesNotMatch(onlyCheck, /Before you edit/, "No report backs this list");
  assert.match(onlyCheck, /, for this list only\.$/);
  assert.match(onlyCheck, /1\) \w+ check \(recorded result: "[^"]{10,}"\)/, "The agent can compare a re-run with what the person saw");
});

test("renderPrDossier sends a late result to the newest view of the same dossier, never to an error card", async () => {
  const dom = installDom();
  const tick = () => new Promise((r) => setTimeout(r, 0));
  try {
    const card = makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "old", "Problem")] });
    const stateKey = {};
    const log = [];
    let settle;
    const actionsFor = (name) => ({
      stateKey,
      setStatus: (msg) => log.push(`${name}: ${msg}`),
      hostCaps: { message: true },
      h2Policy: { manualOnlySkills: "send" },
      sendMessage: () => new Promise((resolve) => (settle = resolve)),
    });
    const fix = (panel) => panel.querySelector('[data-pd-action="fix_all"]');
    const panel = () => globalThis.document.createElement("div");

    const first = panel();
    renderPrDossier(first, card, actionsFor("first"));
    fix(first).click();
    first.isConnected = false;
    const second = panel();
    renderPrDossier(second, structuredClone(card), actionsFor("second"));
    settle({});
    await tick();
    assert.match(second.textContent, /Fixing 1 problem now/, "The redrawn card shows that the prompt was sent");
    assert.ok(log.some((line) => /^second: Sent/.test(line)), log.join("\n"));

    const third = panel();
    renderPrDossier(third, { ...card }, { ...actionsFor("third"), stateKey: {} });
    fix(third).click();
    const error = globalThis.document.createElement("p");
    third.replaceChildren(error);
    settle({});
    await tick();
    assert.deepEqual(third.children, [error], "The error stays on screen");
    assert.ok(!log.some((line) => /^third: Sent/.test(line)));

    const fourth = panel();
    const rejecting = { ...actionsFor("fourth"), stateKey: {}, hostCaps: {} };
    let reject;
    globalThis.navigator.clipboard.writeText = () => new Promise((_, no) => (reject = no));
    renderPrDossier(fourth, card, rejecting);
    fix(fourth).click();
    renderPrDossier(fourth, card, { ...rejecting });
    reject(new Error("denied"));
    await tick();
    assert.ok(log.some((line) => /^fourth: Copy ready .*\/astack-mode Fix/.test(line)), "The prompt is still offered for manual copy");
  } finally {
    dom.cleanup();
  }
});

test("a reviewer's rejection stays in the fix list when only its small note joined another finding", () => {
  const nit = { ...finding("V1", HANDOFF, 5, "parse", "naming", "Unclear name"), severity: "nit" };
  const payload = makePayload({ verdict: "FAIL", findings: [nit] });
  payload.securityFindingsDoc = { verdict: "FAIL", headSha: payload.evidence.headSha, summary: "Unsafe", findings: [finding("S1", HANDOFF, 5, "parse", "unsafe", "Unsafe parse")] };
  payload.viewModel = buildDossierViewModel(payload);
  const pres = buildDossierPresentation(payload);
  const joined = pres.problems.find((p) => p.refs.some((ref) => ref.includes("S1")));
  assert.equal(joined.by, "Found by Correctness and Security");
  const prompt = pres.whatNext.primary.prompt;
  assert.match(prompt, /security-findings\.json S1/);
  assert.match(prompt, / findings\.json verdict/);
  assert.doesNotMatch(prompt, /findings\.json V1/);
});

test("decision.next asks for approval when only the security reviewer escalated", () => {
  const payload = makePayload({ verdict: "PASS", findings: [] });
  payload.evidence.reviewRound = 1;
  payload.evidence.roundState = "verified";
  const next = (verdict) =>
    buildDossierViewModel({
      ...payload,
      securityFindingsDoc: { verdict, headSha: payload.evidence.headSha, summary: "Unsafe", findings: [finding("S1", HANDOFF, 5, "parse", "unsafe", "Unsafe parse")] },
    }).decision.next;
  assert.match(next("ESCALATE_HUMAN"), /The review was escalated\. Stop and ask a human/);
  assert.match(next("FAIL"), /Fix the verified important findings/);
});

test("a send that finishes on another tab shows on return, but only for the same dossier", async () => {
  const dom = installDom();
  try {
    const card = makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "old", "Problem")] });
    const other = makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "new", "Another problem")] });
    for (const [back, expected] of [[structuredClone(card), /Fixing 1 problem now/], [other, /Fix 1 problem, then check again/]]) {
      let settle;
      const actions = {
        stateKey: {},
        setStatus() {},
        hostCaps: { message: true },
        h2Policy: { manualOnlySkills: "send" },
        sendMessage: () => new Promise((resolve) => (settle = resolve)),
      };
      const panel = globalThis.document.createElement("div");
      renderPrDossier(panel, card, actions);
      panel.querySelector('[data-pd-action="fix_all"]').click();
      panel.isConnected = false;
      settle({});
      await new Promise((r) => setTimeout(r, 0));
      const returned = globalThis.document.createElement("div");
      renderPrDossier(returned, back, actions);
      assert.match(returned.textContent, expected);
    }
  } finally {
    dom.cleanup();
  }
});

test("a failed copy or an attachment that finishes on another tab is waiting when the person returns", async () => {
  const dom = installDom();
  const tick = () => new Promise((r) => setTimeout(r, 0));
  try {
    const card = () => makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "old", "Problem")] });
    let finish;
    globalThis.navigator.clipboard.writeText = () => new Promise((_, reject) => (finish = () => reject(new Error("denied"))));
    const cases = [
      { start: (p) => p.querySelector('[data-pd-action="fix_all"]').click(), status: /^Copy ready .*\/astack-mode Fix/ },
      {
        start: (p) => {
          p.querySelector('[data-pd-panel-trigger="report"]').click();
          p.querySelector('[data-pd-action="attach_summary"]').click();
        },
        status: /^Attached dossier summary/,
        text: /Summary attached/,
      },
    ];
    for (const { start, status, text } of cases) {
      const statuses = [];
      const actions = {
        stateKey: {},
        setStatus: (msg) => statuses.push(msg),
        hostCaps: { updateModelContext: true },
        updateModelContext: () => new Promise((resolve) => (finish = resolve)),
      };
      const first = globalThis.document.createElement("div");
      renderPrDossier(first, card(), actions);
      start(first);
      first.isConnected = false;
      finish();
      await tick();
      assert.ok(!statuses.some((msg) => status.test(msg)));
      const back = globalThis.document.createElement("div");
      renderPrDossier(back, card(), actions);
      await tick();
      assert.ok(statuses.some((msg) => status.test(msg)), statuses.join("\n"));
      if (text) assert.match(back.textContent, text);
    }
  } finally {
    dom.cleanup();
  }
});

test("an out-of-date security escalation still needs approval, an out-of-date FAIL does not", () => {
  const next = (verdict) => {
    const payload = makePayload({ verdict: "PASS", findings: [] });
    payload.evidence.reviewRound = 1;
    payload.evidence.roundState = "verified";
    payload.evidence.security = { attached: true, stale: true };
    payload.securityFindingsDoc = { verdict, headSha: "a".repeat(40), summary: "Unsafe", findings: [finding("S1", HANDOFF, 5, "parse", "unsafe", "Unsafe parse")] };
    payload.viewModel = buildDossierViewModel(payload);
    return buildDossierPresentation(payload);
  };
  const escalated = next("ESCALATE_HUMAN");
  assert.equal(escalated.whatNext.primary.label, "Approve and fix it");
  assert.equal(escalated.whatNext.sub, "Security wants a person to decide.");
  assert.equal(escalated.reviewers.find((r) => r.key === "security").outOfDate, true);
  assert.equal(next("FAIL").whatNext.primary.label, "Fix this problem");
});

test("a verifier result known only from saved evidence still reaches the fix prompt", () => {
  const payload = makePayload({ verdict: "FAIL", findings: [] });
  payload.findingsDoc = null;
  payload.evidence.verifier = { ...payload.evidence.verifier, verdict: "FAIL", importantCount: 0, reviewViolationCount: 2 };
  payload.viewModel = buildDossierViewModel(payload);
  const prompt = buildDossierPresentation(payload).whatNext.primary.prompt;
  assert.match(prompt, /review_md check \(recorded result: "[^"]*2[^"]*"\)/);
  assert.doesNotMatch(prompt, /Before you edit/, "There is no report file to compare");
});

test("a late result survives another dossier shown in between, and a failed attachment is reported on return", async () => {
  const dom = installDom();
  const tick = () => new Promise((r) => setTimeout(r, 0));
  try {
    const cardA = () => makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "old", "Problem A")] });
    const cardB = () => makePayload({ verdict: "FAIL", findings: [finding("V1", HANDOFF, 5, "a", "new", "Problem B")] });
    const attach = (p) => {
      p.querySelector('[data-pd-panel-trigger="report"]').click();
      p.querySelector('[data-pd-action="attach_summary"]').click();
    };
    const cases = [
      { outcome: (ok) => ok({}), status: /^Attached dossier summary/, attached: true },
      { outcome: (ok) => ok({ isError: true, errorMessage: "full" }), status: /^Could not attach context: full/, attached: false },
      { outcome: (_, fail) => fail(new Error("offline")), status: /^Could not attach context: offline/, attached: false },
    ];
    for (const { outcome, status, attached } of cases) {
      const statuses = [];
      let finish;
      const actions = {
        stateKey: {},
        setStatus: (msg) => statuses.push(msg),
        hostCaps: { updateModelContext: true },
        updateModelContext: () => new Promise((ok, fail) => (finish = () => outcome(ok, fail))),
      };
      const root = globalThis.document.createElement("div");
      renderPrDossier(root, cardA(), actions);
      attach(root);
      renderPrDossier(root, cardB(), actions);
      finish();
      await tick();
      renderPrDossier(root, cardB(), actions);
      await tick();
      assert.ok(!statuses.some((msg) => status.test(msg)), "The other dossier stays untouched");
      assert.doesNotMatch(root.textContent, /Summary attached/);
      renderPrDossier(root, cardA(), actions);
      await tick();
      assert.equal(statuses.filter((msg) => status.test(msg)).length, 1, statuses.join("\n"));
      assert.equal(/Summary attached/.test(root.textContent), attached);
      renderPrDossier(root, cardB(), actions);
      assert.doesNotMatch(root.textContent, /Summary attached/, "A label never carries over to another dossier");
    }
  } finally {
    dom.cleanup();
  }
});
