import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildCommandLauncherPayload } from "../mcp/command-dispatch.mjs";
import { render as renderCommands } from "../mcp/src/views/commands.js";
import { render as renderControlTower } from "../mcp/src/views/control-tower.js";
import { render as renderPrDossier } from "../mcp/src/views/pr-dossier.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function installFakeDom() {
  const prevDoc = globalThis.document;
  const prevNav = globalThis.navigator;
  const copied = [];

  class FakeElement {
    constructor(tagName) {
      this.tagName = String(tagName || "div").toUpperCase();
      this.className = "";
      this._textContent = "";
      this.children = [];
      this.parentNode = null;
      this.listeners = new Map();
      this.dataset = {};
      this.attributes = new Map();
      this.value = "";
      this.checked = false;
      this.disabled = false;
      this.type = "";
      this.id = "";
      this.name = "";
      this.style = {};
      this.open = false;
      this.focused = false;
      this._rootConnected = false;
      this.selectionStart = null;
      this.selectionEnd = null;
    }

    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur._rootConnected) return true;
        cur = cur.parentNode;
      }
      return false;
    }

    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return this._textContent + this.children.map((c) => c.textContent).join("");
    }

    set textContent(v) {
      this._textContent = String(v ?? "");
      this.children = [];
    }

    appendChild(child) {
      if (!child) return child;
      if (child.tagName === "#FRAGMENT") {
        for (const c of child.children) this.appendChild(c);
        child.children = [];
        return child;
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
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

    dispatchEvent(event = {}) {
      const evt = {
        target: this,
        currentTarget: this,
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        stopPropagation() {},
        ...event,
      };
      for (const fn of this.listeners.get(event.type) ?? []) {
        fn(evt);
      }
      return evt;
    }

    click(extra = {}) {
      if (this.disabled) return null;
      return this.dispatchEvent({ type: "click", ...extra });
    }

    focus() {
      if (!this.isConnected) return;
      this.focused = true;
    }

    setSelectionRange(start, end) {
      this.selectionStart = start;
      this.selectionEnd = end;
    }

    matches(selector) {
      if (selector.startsWith("#")) return this.id === selector.slice(1);
      if (selector.startsWith(".")) {
        const cls = selector.slice(1);
        return this.className.split(/\s+/).filter(Boolean).includes(cls);
      }
      return this.tagName === selector.toUpperCase();
    }

    querySelectorAll(selector) {
      const hits = [];
      const walk = (node) => {
        for (const c of node.children ?? []) {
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
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_ns, tag) => new FakeElement(tag),
    createDocumentFragment: () => new FakeElement("#FRAGMENT"),
    createTextNode: (txt) => {
      const n = new FakeElement("#TEXT");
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

  const cleanup = () => {
    Object.defineProperty(globalThis, "document", { value: prevDoc, configurable: true, writable: true });
    Object.defineProperty(globalThis, "navigator", { value: prevNav, configurable: true, writable: true });
  };

  const root = fakeDoc.createElement("div");
  root._rootConnected = true;
  return { root, copied, cleanup };
}

test("instant pill sends once and enforces double-submit lock while Promise is pending", async () => {
  const dom = installFakeDom();
  try {
    const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });
    const sent = [];
    const statuses = [];
    let resolveSend;
    const actions = {
      hostCaps: { message: {} },
      setStatus: (m) => statuses.push(m),
      sendMessage: (text, opts) => {
        sent.push({ text, opts });
        return new Promise((resolve) => {
          resolveSend = resolve;
        });
      },
    };

    renderCommands(dom.root, payload, actions, { compact: true });
    const deslopPill = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
    assert.ok(deslopPill, "Expected /deslop pill in compact Build strip");
    assert.equal(deslopPill.dataset.dispatchMode, "instant");

    deslopPill.click();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].text, "/deslop");

    const pillDuringSend = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
    assert.equal(pillDuringSend.disabled, true);
    pillDuringSend.click();
    assert.equal(sent.length, 1);

    resolveSend({ isError: false });
    await new Promise((r) => setTimeout(r, 0));

    assert.match(statuses.at(-1) || "", /Sent \/deslop to chat/);
    const pillAfter = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
    assert.equal(pillAfter.disabled, false);
  } finally {
    dom.cleanup();
  }
});

test("Shift+Click on instant pill and clicking compose placeholder pill load and focus inline composer", async () => {
  const dom = installFakeDom();
  try {
    const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });
    const sent = [];
    const actions = {
      hostCaps: { message: {} },
      sendMessage: async (text, opts) => {
        sent.push({ text, opts });
        return { isError: false };
      },
    };

    renderCommands(dom.root, payload, actions, { compact: false });
    const deslopPill = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
    deslopPill.click({ shiftKey: true });
    assert.equal(sent.length, 0);
    const inputAfterShift = dom.root.querySelector(".cmd-input");
    assert.equal(inputAfterShift.value, "/deslop");

    const swarmRunBtn = dom.root.querySelectorAll("button").find((b) => b.dataset.presetId === "del-swarm");
    assert.ok(swarmRunBtn, "Expected Delegate /swarm button");
    swarmRunBtn.click();
    assert.equal(sent.length, 0);

    const input = dom.root.querySelector(".cmd-input");
    assert.ok(input.focused);
    const startIdx = input.value.indexOf("<task>");
    assert.ok(startIdx >= 0);
    assert.equal(input.selectionStart, startIdx);
    assert.equal(input.selectionEnd, startIdx + "<task>".length);

    input.value = "/swarm Split MCP views";
    input.dispatchEvent({ type: "input" });
    input.dispatchEvent({ type: "keydown", key: "Enter", shiftKey: false });
    await new Promise((r) => setTimeout(r, 0));

    assert.equal(sent.length, 1);
    assert.equal(sent[0].text, "/swarm Split MCP views");
  } finally {
    dom.cleanup();
  }
});

test("New chat toggle sends _meta target=new and Attach context calls updateModelContext", async () => {
  const dom = installFakeDom();
  try {
    const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });
    const sent = [];
    const ctxUpdates = [];
    const statuses = [];
    const actions = {
      hostCaps: { message: {}, updateModelContext: {} },
      setStatus: (m) => statuses.push(m),
      sendMessage: async (text, opts) => {
        sent.push({ text, opts });
        return { isError: false };
      },
      updateModelContext: async (text) => {
        ctxUpdates.push(text);
      },
    };

    renderCommands(dom.root, payload, actions, { compact: false });
    const input = dom.root.querySelector(".cmd-input");
    input.value = "/security-audit check boundaries";
    input.dispatchEvent({ type: "input" });

    const attachBtn = dom.root.querySelector(".cmd-attach-btn");
    attachBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(ctxUpdates, ["/security-audit check boundaries"]);
    assert.match(statuses.at(-1) || "", /Attached command context/);

    const checkbox = dom.root.querySelectorAll("input").find((i) => i.type === "checkbox");
    checkbox.checked = true;
    checkbox.dispatchEvent({ type: "change" });

    dom.root.querySelector(".cmd-send-btn").click();
    await new Promise((r) => setTimeout(r, 0));

    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].opts, { meta: { "com.google.antigravity/message": { target: "new" } } });
  } finally {
    dom.cleanup();
  }
});

test("rejected Promise and { isError: true } preserve composer draft and highlight Copy fallback", async () => {
  for (const mode of ["reject", "isError"]) {
    const dom = installFakeDom();
    try {
      const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });
      const statuses = [];
      const actions = {
        hostCaps: { message: {} },
        setStatus: (m) => statuses.push(m),
        sendMessage: async () => {
          if (mode === "reject") throw new Error("network timeout");
          return { isError: true };
        },
      };

      renderCommands(dom.root, payload, actions, { compact: true });
      const pill = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
      pill.click();
      await new Promise((r) => setTimeout(r, 0));

      const input = dom.root.querySelector(".cmd-input");
      assert.ok(input, `Expected inline composer preserved after ${mode}`);
      assert.equal(input.value, "/deslop");
      const copyBtn = dom.root.querySelector(".cmd-copy-btn");
      assert.ok(copyBtn.className.includes("cmd-copy-alert"));
      assert.match(statuses.at(-1) || "", /Copy fallback ready/);
    } finally {
      dom.cleanup();
    }
  }
});

test("degrades cleanly to clipboard copy when !hostCaps.message or dispatchMode === copy_only, and search filters stages", async () => {
  const dom = installFakeDom();
  try {
    const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });
    let sendCalls = 0;
    const statuses = [];
    renderCommands(
      dom.root,
      payload,
      {
        hostCaps: {},
        setStatus: (m) => statuses.push(m),
        sendMessage: async () => {
          sendCalls += 1;
        },
      },
      { compact: false },
    );

    assert.ok(dom.root.querySelector(".cmd-banner"));
    const deslop = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
    assert.equal(deslop.dataset.dispatchMode, "copy_only");
    deslop.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 0);
    assert.deepEqual(dom.copied, ["/deslop"]);
    assert.match(statuses.at(-1) || "", /Copied \/deslop/);

    const search = dom.root.querySelector(".cmd-search");
    search.value = "statechart";
    search.dispatchEvent({ type: "input" });
    const visibleCmds = dom.root.querySelectorAll(".cmd-pill").map((p) => p.dataset.command);
    assert.ok(visibleCmds.includes("/statechart"));
    assert.equal(visibleCmds.includes("/deslop"), false);

    const dom2 = installFakeDom();
    try {
      const h2Payload = buildCommandLauncherPayload({
        h2Policy: { autoSkills: "send", manualOnlySkills: "copy_only", nativeHarness: "copy_only" },
      });
      renderCommands(dom2.root, h2Payload, { hostCaps: { message: {} }, sendMessage: async () => ({}) }, { compact: false });
      const btwBadge = dom2.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/btw");
      assert.equal(btwBadge.dataset.dispatchMode, "copy_only");
      assert.match(btwBadge.textContent, /Copy for \//);
    } finally {
      dom2.cleanup();
    }
  } finally {
    dom.cleanup();
  }
});

test("onRequestRedraw re-renders live workbench container across concurrent redraws and compact pills ignore hidden newChat", async () => {
  const dom = installFakeDom();
  try {
    const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });
    const sent = [];
    let resolveSend;
    const actions = {
      stateKey: dom.root,
      hostCaps: { message: {}, updateModelContext: {} },
      sendMessage: (text, opts) => {
        sent.push({ text, opts });
        return new Promise((resolve) => {
          resolveSend = resolve;
        });
      },
      updateModelContext: async () => ({ isError: true, errorMessage: "rejected" }),
    };

    let currentCompact = false;
    const workbenchDraw = () => {
      const child = globalThis.document.createElement("div");
      renderCommands(child, payload, { ...actions, nested: true, onRequestRedraw: workbenchDraw }, { compact: currentCompact });
      dom.root.replaceChildren(child);
    };

    workbenchDraw();
    const cb = dom.root.querySelectorAll("input").find((i) => i.type === "checkbox");
    cb.checked = true;
    cb.dispatchEvent({ type: "change" });

    currentCompact = true;
    workbenchDraw();
    const compactPill = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
    compactPill.click();
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].opts, {});

    currentCompact = false;
    workbenchDraw();
    assert.equal(dom.root.querySelector(".cmd-send-btn").disabled, true);

    resolveSend({ isError: false });
    await new Promise((r) => setTimeout(r, 0));

    const pillAfter = dom.root.querySelectorAll(".cmd-pill").find((b) => b.dataset.command === "/deslop");
    assert.equal(pillAfter.disabled, false);

    const search = dom.root.querySelector(".cmd-search");
    assert.match(search.getAttribute("placeholder") || search.placeholder || "", /^Filter \d+ commands/);

    const statuses = [];
    const input = dom.root.querySelector(".cmd-input");
    input.value = "/pre-pr verify";
    input.dispatchEvent({ type: "input" });
    renderCommands(
      dom.root,
      payload,
      { ...actions, nested: false, setStatus: (m) => statuses.push(m), onRequestRedraw: undefined },
      { compact: false },
    );
    dom.root.querySelector(".cmd-attach-btn").click();
    await new Promise((r) => setTimeout(r, 0));
    assert.match(statuses.at(-1) || "", /Could not attach context: rejected/);
    assert.equal(dom.root.querySelector(".cmd-input").value, "/pre-pr verify");

    renderCommands(
      dom.root.firstChild || dom.root,
      payload,
      { ...actions, nested: false, setStatus: (m) => statuses.push(m), onRequestRedraw: workbenchDraw },
      { compact: false },
    );
    const composeBtn = dom.root.querySelectorAll("button").find((b) => b.dataset.presetId === "del-swarm");
    composeBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    const mountedInput = dom.root.querySelector(".cmd-input");
    assert.equal(mountedInput.isConnected, true);
    assert.equal(mountedInput.focused, true);
    assert.equal(mountedInput.value.slice(mountedInput.selectionStart, mountedInput.selectionEnd), "<task>");
  } finally {
    dom.cleanup();
  }
});

test("default Gate H2-B policy renders manualOnlySkills as Copy for / and copies without sending", async () => {
  const dom = installFakeDom();
  try {
    const payload = buildCommandLauncherPayload({ stage: "4. Clean & Harden" });
    let sendCalls = 0;
    const statuses = [];
    renderCommands(
      dom.root,
      payload,
      {
        hostCaps: { message: {} },
        setStatus: (m) => statuses.push(m),
        sendMessage: async () => {
          sendCalls += 1;
          return { isError: false };
        },
      },
      { compact: false },
    );

    const pills = dom.root.querySelectorAll(".cmd-pill");
    const archPill = pills.find((b) => b.dataset.command === "/audit-architecture");
    assert.ok(archPill, "Expected /audit-architecture pill");
    assert.equal(archPill.dataset.dispatchMode, "copy_only");
    assert.match(archPill.textContent, /Copy for \//);

    const deslopPill = pills.find((b) => b.dataset.command === "/deslop");
    assert.equal(deslopPill?.dataset.dispatchMode, "instant");

    const compactPill = pills.find((b) => b.dataset.command === "/compact");
    assert.equal(compactPill?.dataset.dispatchMode, "instant");

    archPill.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 0);
    assert.deepEqual(dom.copied, ["/audit-architecture"]);
    assert.match(statuses.at(-1) || "", /Copied \/audit-architecture/);

    const boostBtn = dom.root.querySelectorAll("button").find((b) => b.dataset.presetId === "del-boost");
    const boostEditBtn = boostBtn?.parentNode?.querySelectorAll("button").find((b) => b.textContent === "Edit");
    assert.ok(boostEditBtn, "Expected Edit button on del-boost copy_only preset");
    boostEditBtn.click();
    await new Promise((r) => setTimeout(r, 0));

    assert.equal(dom.root.querySelector(".cmd-send-btn"), null);
    const copyPrimaryBtn = dom.root.querySelector(".cmd-copy-primary-btn");
    assert.ok(copyPrimaryBtn, "Expected primary Copy for / button in copy-only composer");
    assert.equal(copyPrimaryBtn.textContent, "Copy for /");

    const boostInput = dom.root.querySelector(".cmd-input");
    boostInput.value = "/boost /astack-mode fix parser bug";
    boostInput.dispatchEvent({ type: "input" });
    boostInput.dispatchEvent({ type: "keydown", key: "Enter", shiftKey: false });
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 0);
    assert.equal(dom.copied.at(-1), "/boost /astack-mode fix parser bug");

    dom.root.querySelector(".cmd-clear-btn").click();
    const typedInput = dom.root.querySelector(".cmd-input");
    typedInput.value = "/audit-architecture check boundaries";
    typedInput.dispatchEvent({ type: "input" });
    dom.root.querySelector(".cmd-send-btn").click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 0);
    assert.equal(dom.copied.at(-1), "/audit-architecture check boundaries");
  } finally {
    dom.cleanup();
  }
});

test("Control Tower interactive controls mutate only on gestures, show trust-gate banner/help, grade modal, area detail, and route manual buttons via copy_only", async () => {
  const dom = installFakeDom();
  try {
    const fixture = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "scripts", "test", "fixtures", "views", "control-tower.json"), "utf8"),
    );
    const toolCalls = [];
    const dataUpdates = [];
    let sendCalls = 0;
    const sentTexts = [];
    const statuses = [];
    const actions = {
      hostCaps: { message: {} },
      setStatus: (m) => statuses.push(m),
      onDataUpdate: (next) => dataUpdates.push(next),
      sendMessage: async (text) => {
        sendCalls += 1;
        sentTexts.push(text);
        return { isError: false };
      },
      callTool: async (name, args) => {
        toolCalls.push({ name, args });
        if (name === "apply_trust_settings" && args.promotionMode) {
          fixture.repos[0].promotionMode = args.promotionMode;
        }
        if (name === "apply_trust_settings" && args.setCeiling) {
          const { category, ceiling } = args.setCeiling;
          fixture.repos[0].ceilings[category] = ceiling;
          fixture.repos[0].evaluation.categories[category].ceiling = ceiling;
        }
        return { structuredContent: { ok: true, controlTower: fixture } };
      },
    };

    renderControlTower(dom.root, { ...fixture, trustGateEnabled: false }, actions);
    assert.equal(toolCalls.length, 0, "Control Tower must not invoke write tools during initial render");
    assert.match(dom.root.textContent, /Trust gate is off\./);

    // Clicking "Turn on" reveals honest inline hook guide without calling any write tool
    const turnOnBtn = dom.root.querySelector("#ct-trust-gate-help-btn");
    assert.ok(turnOnBtn, "Expected Turn on button in trust-gate banner");
    turnOnBtn.click();
    assert.equal(toolCalls.length, 0, "Turn on help toggle must not invoke any write tool");
    assert.ok(dom.root.querySelector("#ct-trust-gate-help"), "Expected inline trust-gate enablement instructions");

    const promoSel = dom.root.querySelectorAll("select").find((s) => s.id === "ct-promotion-mode");
    assert.ok(promoSel, "Expected #ct-promotion-mode select");
    const nextPromoMode = fixture.repos[0].promotionMode === "auto" ? "manual" : "auto";
    promoSel.value = nextPromoMode;
    promoSel.dispatchEvent({ type: "change" });
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(toolCalls[0].name, "apply_trust_settings");
    assert.equal(toolCalls[0].args.promotionMode, nextPromoMode);

    // Open Grade a change modal, pick Edited -> Fixed after merge, enter note, and save
    const openGradeBtn = dom.root.querySelector("#ct-open-grade-modal");
    assert.ok(openGradeBtn, "Expected Grade a change CTA button");
    openGradeBtn.click();
    assert.match(dom.root.textContent, /trust 0\.52 → 0\.61/);

    const editedCard = dom.root.querySelectorAll(".ct-outcome-card").find((b) => b.dataset.outcomeGroup === "edited");
    assert.ok(editedCard, "Expected Edited outcome card");
    editedCard.click();
    const followUpPill = dom.root.querySelectorAll(".ct-subtype-pill").find((b) => b.dataset.outcomeValue === "follow_up_fix");
    assert.ok(followUpPill, "Expected Fixed after merge sub-type pill");
    followUpPill.click();
    const noteIn = dom.root.querySelector("#ct-outcome-note");
    noteIn.value = "Flaky wait in hook test";
    noteIn.dispatchEvent({ type: "input" });

    const saveBtn = dom.root.querySelector("#ct-save-grade-btn");
    assert.ok(saveBtn, "Expected Save grade button");
    saveBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(toolCalls[1].name, "record_trust_outcome");
    assert.equal(toolCalls[1].args.outcome, "follow_up_fix");
    assert.equal(toolCalls[1].args.note, "Flaky wait in hook test");

    // Copy /pre-pr button on Overview must stay copy_only (0 sendMessage calls)
    const prePrBtn = dom.root.querySelectorAll("button").find((b) => b.textContent.includes("/pre-pr"));
    assert.ok(prePrBtn, "Expected /pre-pr button in Control Tower");
    prePrBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 0, "/pre-pr button in Control Tower must resolve copy_only with zero sendMessage calls");

    // Drill down into Tests area detail via semantic button (no nested role=button), verify chart + Show all + Ceiling L3 + governance lock
    const testsOpenBtn = dom.root.querySelectorAll("button").find((b) => b.dataset.openCategory === "tests");
    assert.ok(testsOpenBtn, "Expected semantic open button for Tests overview row");
    testsOpenBtn.click();
    assert.match(dom.root.textContent, /Path to Ship with review/);
    assert.match(dom.root.textContent, /5 days to go/);
    assert.match(dom.root.textContent, /\+0\.23 this week/);
    assert.ok(dom.root.querySelector(".ct-chart-svg"), "Expected Trust over time SVG chart");

    const showAllBtn = dom.root.querySelector(".ct-show-all");
    assert.ok(showAllBtn, "Expected Show all toggle for >4 grades");
    showAllBtn.click();
    assert.equal(dom.root.querySelectorAll(".ct-grade-row").length, 8);

    const ceilL3Btn = dom.root.querySelectorAll(".ct-seg-btn").find((b) => b.dataset.ceilingLevel === "3");
    assert.ok(ceilL3Btn, "Expected L3 ceiling button for tests");
    ceilL3Btn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(toolCalls[2].name, "apply_trust_settings");
    assert.deepEqual(toolCalls[2].args.setCeiling, { category: "tests", ceiling: 3 });
    assert.ok(dataUpdates.length >= 3, "Mutations must notify onDataUpdate so host theme changes preserve latest state");

    // Unrelated clean category (docs) must not show recurring banner for tests/core
    const docsNav = dom.root.querySelectorAll(".ct-nav-item").find((b) => b.dataset.navCategory === "docs");
    docsNav.click();
    assert.equal(dom.root.querySelector("#ct-fix-recurring-btn"), null, "Clean area must not inherit unrelated recurring banner");

    // Switch to governance in sidebar and verify zero interactive ceiling controls
    const govNav = dom.root.querySelectorAll(".ct-nav-item").find((b) => b.dataset.navCategory === "governance");
    assert.ok(govNav, "Expected Governance sidebar item");
    govNav.click();
    assert.equal(dom.root.querySelectorAll(".ct-seg-btn").length, 0, "governance ceiling must stay locked without interactive controls");
    assert.match(dom.root.textContent, /Fixed by policy/);

    // Switch back to tests and test Fix with /correct (auto-invocable skill sends to chat)
    const testsNav = dom.root.querySelectorAll(".ct-nav-item").find((b) => b.dataset.navCategory === "tests");
    testsNav.click();
    const fixRecurringBtn = dom.root.querySelector("#ct-fix-recurring-btn");
    assert.ok(fixRecurringBtn, "Expected Fix with /correct button on recurring pattern banner");
    fixRecurringBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 1, "/correct is auto-invocable and dispatches via sendMessage");
    assert.match(sentTexts.at(-1) || "", /^\/correct /);

    const emptyRoot = document.createElement("div");
    renderControlTower(emptyRoot, { repos: [], trustGateEnabled: false }, actions);
    const setupBtn = emptyRoot.querySelectorAll("button").find((b) => b.textContent.includes("/setup-astack"));
    assert.ok(setupBtn, "Expected /setup-astack button on empty Control Tower");
    setupBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 1, "/setup-astack button must resolve copy_only with zero additional sendMessage calls");

    const dossierData = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "scripts", "test", "fixtures", "views", "pr-dossier.json"), "utf8"),
    );
    dossierData.viewModel.verifier.attached = true;
    dossierData.viewModel.verifier.verdict = "FAIL";
    dossierData.viewModel.verifier.counts.important = 1;
    dossierData.viewModel.critic.attached = true;
    dossierData.viewModel.critic.position = "oppose";
    dossierData.viewModel.reviewSummary.attachedAxesCount = 2;
    dossierData.viewModel.reviewSummary.blockingCount = 2;
    dossierData.viewModel.reviewSummary.totalCount = 2;
    dossierData.viewModel.reviewSummary.axes.verifier = {
      key: "verifier",
      label: "Verifier",
      attached: true,
      status: "FAIL",
      tone: "err",
      stale: false,
      blockingCount: 1,
      totalCount: 1,
    };
    dossierData.viewModel.reviewSummary.axes.critic = {
      key: "critic",
      label: "Critique",
      attached: true,
      status: "oppose",
      tone: "err",
      stale: false,
      blockingCount: 1,
      totalCount: 1,
    };
    dossierData.viewModel.reviewSummary.items = [
      {
        axis: "verifier",
        axisLabel: "Verifier",
        id: "V-1",
        severity: "important",
        blocking: true,
        category: "correctness",
        title: "Mixed PRs can downgrade governance gate",
        detail: "",
        evidence: "Returns lowest category.",
        suggestedFix: "Pick highest-risk category.",
        file: "scripts/trust/internal/handoff.mjs",
        line: 1711,
        uri: null,
      },
      {
        axis: "critic",
        axisLabel: "Critique",
        id: "SM-1",
        severity: "important",
        blocking: true,
        category: "duplication",
        title: "duplication",
        detail: "Read-only allowlisted commands are denied when residual risk is blocked.",
        evidence: "Falls through to evaluateDecisionTable.",
        suggestedFix: "Short-circuit read-only commands before decision table.",
        file: "scripts/trust/internal/handoff.mjs",
        line: 1823,
        uri: null,
      },
    ];
    dossierData.viewModel.actions.canFixImportant = true;
    dossierData.viewModel.actions.needsRerun = true;

    const stableKey = {};
    const panelA = document.createElement("div");
    const dossierActions = { ...actions, stateKey: stableKey };
    renderPrDossier(panelA, dossierData, dossierActions);

    const fixBtn = panelA.querySelectorAll("button").find((b) => b.getAttribute("data-pd-action") === "fix_all");
    assert.ok(fixBtn, "Expected Fix all primary button");
    // Two reviewer blockers plus the fixture's own failed scope check, which must never hide behind them.
    assert.match(fixBtn.textContent, /Fix all 3/);
    fixBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 1, "Manual-skill Fix all button must resolve copy_only with zero sendMessage calls");
    assert.equal(dom.copied.length, 3);

    // Filter by Design reviewer in panelA, expand problem, then re-render into fresh panelB sharing stateKey
    const designBtn = panelA.querySelectorAll("button").find((b) => b.getAttribute("data-pd-reviewer") === "critic");
    assert.ok(designBtn, "Expected Design reviewer filter button");
    designBtn.click();
    assert.match(panelA.textContent, /Design found 1 of the 3/);
    assert.match(panelA.textContent, /Show all/);

    const panelB = document.createElement("div");
    renderPrDossier(panelB, dossierData, dossierActions);
    const activeDesignB = panelB.querySelectorAll("button").find((b) => b.getAttribute("data-pd-reviewer") === "critic");
    assert.match(activeDesignB.className, /\bis-active\b/);
    assert.equal(activeDesignB.getAttribute("aria-pressed"), "true");
    assert.ok(panelB.querySelector(".pd-problems"), "Problems panel should remain open across re-renders sharing stateKey");
  } finally {
    dom.cleanup();
  }
});

test("build-ui HTML shells use <main id=\"app\"> while sidecar index.html retains a single <main>", () => {
  const buildSrc = fs.readFileSync(path.join(repoRoot, "scripts", "mcp", "build-ui.mjs"), "utf8");
  assert.equal((buildSrc.match(/<main id="app"><\/main>/g) || []).length, 2);
  const sidecarHtml = fs.readFileSync(path.join(repoRoot, "sidecars", "astack_timeline", "index.html"), "utf8");
  assert.equal((sidecarHtml.match(/<main\b/gi) || []).length, 1);
});

test("Control Tower error recovery re-enables disabled controls and reverts select values after failed mutation", async () => {
  const dom = installFakeDom();
  try {
    const ctData = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "scripts", "test", "fixtures", "views", "control-tower.json"), "utf8"),
    );
    const statuses = [];
    const actions = {
      setStatus: (m) => statuses.push(m),
      callTool: async () => ({
        isError: true,
        content: [{ text: "governance ceiling cannot exceed policy limit L2" }],
      }),
    };

    renderControlTower(dom.root, ctData, actions);
    const initialRepo = ctData.repos.find((r) => r.repoId === ctData.selectedRepoId) || ctData.repos[0];
    const promoSelBefore = dom.root.querySelectorAll("select").find((s) => s.id === "ct-promotion-mode");
    assert.ok(promoSelBefore);
    const persistedMode = initialRepo.promotionMode === "auto" ? "auto" : "manual";
    promoSelBefore.value = persistedMode === "auto" ? "manual" : "auto";
    promoSelBefore.dispatchEvent({ type: "change" });
    await new Promise((r) => setTimeout(r, 0));

    const promoSelAfter = dom.root.querySelectorAll("select").find((s) => s.id === "ct-promotion-mode");
    assert.ok(promoSelAfter);
    assert.equal(promoSelAfter.disabled, Boolean(initialRepo.evaluation?.promotionLockedByPolicy));
    assert.equal(promoSelAfter.value, persistedMode);
    assert.match(statuses.at(-1) || "", /Update failed: governance ceiling cannot exceed policy limit L2/);

    // Failed Grade modal submission must render inline #ct-modal-error inside dialog
    dom.root.querySelector("#ct-open-grade-modal").click();
    dom.root.querySelector("#ct-save-grade-btn").click();
    await new Promise((r) => setTimeout(r, 0));
    const modalErr = dom.root.querySelector("#ct-modal-error");
    assert.ok(modalErr, "Expected inline #ct-modal-error inside open Grade modal");
    assert.match(modalErr.textContent, /Update failed: governance ceiling cannot exceed policy limit L2/);
  } finally {
    dom.cleanup();
  }
});

test("Control Tower handles sibling Promote buttons, policy-locked manual mode, cascading y=0 demotion preview, settings-audit banner, and repo switch sync", async () => {
  const dom = installFakeDom();
  try {
    const ctData = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "scripts", "test", "fixtures", "views", "control-tower.json"), "utf8"),
    );
    const repo0 = ctData.repos[0];
    repo0.promotionMode = "auto";
    repo0.evaluation.promotionMode = "manual";
    repo0.evaluation.promotionLockedByPolicy = true;
    repo0.settingsAuditChainValid = false;
    repo0.chainValid = false;
    repo0.ledgerChainValid = true;
    repo0.evaluation.categories.tests.promoReady = true;
    repo0.evaluation.categories.tests.eligibleNextLevel = 2;
    repo0.evaluation.categories.docs.level = 2;
    repo0.evaluation.categories.docs.earnedLevel = 2;
    repo0.evaluation.categories.docs.score = 0.56;
    const repo1 = structuredClone(repo0);
    repo1.repoId = "b2c3d4e5f60002";
    repo1.name = "astack-second";
    ctData.repos.push(repo1);

    const toolCalls = [];
    const dataUpdates = [];
    renderControlTower(dom.root, ctData, {
      onDataUpdate: (next) => dataUpdates.push(next),
      callTool: async (name, args) => {
        toolCalls.push({ name, args });
        return { structuredContent: { ok: true, controlTower: ctData } };
      },
    });

    // Policy-locked manual displays "manual" and stays disabled even when raw repo.promotionMode is "auto"
    const promoSel = dom.root.querySelector("#ct-promotion-mode");
    assert.equal(promoSel.value, "manual");
    assert.equal(promoSel.disabled, true);

    // Broken settingsAuditChainValid shows repair banner immediately without freezing levels
    assert.ok(dom.root.querySelector("#ct-repair-audit-btn"), "Expected visible repair-audit button on broken settings-audit chain");
    assert.doesNotMatch(dom.root.textContent, /Trust ledger needs verification/);

    // Overview matrix row is not role="button" and Promote is a sibling <button>
    const testsRow = dom.root.querySelectorAll(".ct-matrix-row").find((r) => r.dataset.category === "tests");
    assert.equal(testsRow.getAttribute("role"), null);
    const promBtn = testsRow.querySelectorAll("button").find((b) => b.dataset.promoteCategory === "tests");
    assert.ok(promBtn, "Expected sibling Promote button on promoReady category");
    promBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(toolCalls[0].name, "apply_trust_settings");
    assert.equal(toolCalls[0].args.promoteCategory, "tests");
    assert.equal(dom.root.querySelector("#ct-back-overview"), null, "Clicking Promote must not navigate to Detail view");

    // Switching repo calls onDataUpdate with selectedRepoId
    const repoSel = dom.root.querySelector("#ct-repo-select");
    repoSel.value = "b2c3d4e5f60002";
    repoSel.dispatchEvent({ type: "change" });
    assert.equal(dataUpdates.at(-1)?.selectedRepoId, "b2c3d4e5f60002");

    // Grade modal cascading y=0 demotion preview: L2 at 0.56 halves to 0.28 < 0.30 -> Observe
    dom.root.querySelector("#ct-open-grade-modal").click();
    const catSel = dom.root.querySelector("#ct-outcome-category");
    catSel.value = "docs";
    catSel.dispatchEvent({ type: "change" });
    const rejCard = dom.root.querySelectorAll(".ct-outcome-card").find((b) => b.dataset.outcomeGroup === "rejected");
    rejCard.click();
    assert.match(dom.root.textContent, /Docs drops to Observe\./);
  } finally {
    dom.cleanup();
  }
});

test("Control Tower Turn on and How Auto Mode works drawers expose hooks.json path, openFile, and copy_only /auto-mode", async () => {
  const dom = installFakeDom();
  try {
    const fixture = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "scripts", "test", "fixtures", "views", "control-tower.json"), "utf8"),
    );
    const toolCalls = [];
    const openedFiles = [];
    let sendCalls = 0;
    const statuses = [];
    const hooksPath = "/mock/plugins/astack/hooks.json";
    const hooksUri = "file:///mock/plugins/astack/hooks.json";
    const actions = {
      hostCaps: { message: {} },
      setStatus: (m) => statuses.push(m),
      openFile: (uri, label) => openedFiles.push({ uri, label }),
      sendMessage: async () => {
        sendCalls += 1;
        return { isError: false };
      },
      callTool: async (name, args) => {
        toolCalls.push({ name, args });
        return { structuredContent: { ok: true, controlTower: fixture } };
      },
    };

    renderControlTower(dom.root, { ...fixture, trustGateEnabled: false, hooksPath, hooksUri }, actions);
    dom.root.querySelector("#ct-trust-gate-help-btn").click();
    const trustGateHelp = dom.root.querySelector("#ct-trust-gate-help");
    assert.ok(trustGateHelp, "Expected inline trust-gate enablement instructions");
    assert.match(trustGateHelp.textContent, new RegExp(hooksPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(trustGateHelp.textContent, /Plugins sidebar/);
    assert.match(trustGateHelp.textContent, /… > Customizations > Hooks/);
    assert.match(trustGateHelp.textContent, /\/hooks/);
    assert.match(trustGateHelp.textContent, /AStack Timeline/);

    const copyHooksPathBtn = dom.root.querySelector("#ct-copy-hooks-path-btn");
    assert.ok(copyHooksPathBtn, "Expected Copy hooks.json path button");
    copyHooksPathBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(dom.copied.at(-1), hooksPath);

    const openHooksBtn = dom.root.querySelector("#ct-open-hooks-btn");
    assert.ok(openHooksBtn, "Expected Open hooks.json button when hooksUri + openFile exist");
    openHooksBtn.click();
    assert.deepEqual(openedFiles.at(-1), { uri: hooksUri, label: "hooks.json" });

    // Opening How Auto Mode works closes Turn on help and copies /auto-mode via copy_only
    dom.root.querySelector("#ct-auto-mode-help-btn").click();
    assert.equal(dom.root.querySelector("#ct-trust-gate-help"), null);
    const autoHelp = dom.root.querySelector("#ct-auto-mode-help");
    assert.ok(autoHelp, "Expected #ct-auto-mode-help drawer");
    assert.match(autoHelp.textContent, /AStack Timeline/);
    assert.match(autoHelp.textContent, /\/auto-mode/);
    dom.root.querySelector("#ct-copy-auto-mode-btn").click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(dom.copied.at(-1), "/auto-mode");
    assert.equal(sendCalls, 0, "Copy /auto-mode button must resolve copy_only with zero sendMessage calls");
    assert.equal(toolCalls.length, 0, "Help drawers must not invoke write tools");

    // Verify How Auto Mode works remains available when trustGateEnabled is true
    const enabledRoot = document.createElement("div");
    renderControlTower(enabledRoot, { ...fixture, trustGateEnabled: true, hooksPath, hooksUri }, actions);
    assert.equal(enabledRoot.querySelector("#ct-trust-gate-help-btn"), null);
    enabledRoot.querySelector("#ct-auto-mode-help-btn").click();
    const enabledAutoHelp = enabledRoot.querySelector("#ct-auto-mode-help");
    assert.ok(enabledAutoHelp, "Expected #ct-auto-mode-help drawer when trustGateEnabled is true");
    assert.match(enabledAutoHelp.textContent, /Trust gate hook \(astack-trust-gate\): On/);
    assert.equal(enabledRoot.querySelector("#ct-open-hooks-btn"), null);
    assert.equal(enabledRoot.querySelector("#ct-copy-hooks-path-btn"), null);
  } finally {
    dom.cleanup();
  }
});
