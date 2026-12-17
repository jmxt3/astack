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
  assert.equal(presBlocked.whatNext.primary.label, "Fix all 2");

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
    assert.match(dom.root.textContent, /Check it again/);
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
    verdict: "FAIL",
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
  assert.equal(presGuard.whatNext.primary.label, "Fix this problem");
});
