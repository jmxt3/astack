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

test("Control Tower interactive controls mutate only on gestures, display trust-gate off, and route all 4 manual buttons via copy_only", async () => {
  const dom = installFakeDom();
  try {
    const fixture = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "scripts", "test", "fixtures", "views", "control-tower.json"), "utf8"),
    );
    const toolCalls = [];
    let sendCalls = 0;
    const statuses = [];
    const actions = {
      hostCaps: { message: {} },
      setStatus: (m) => statuses.push(m),
      sendMessage: async () => {
        sendCalls += 1;
        return { isError: false };
      },
      callTool: async (name, args) => {
        toolCalls.push({ name, args });
        if (name === "apply_trust_settings" && args.promotionMode) {
          fixture.repos[0].promotionMode = args.promotionMode;
        }
        return { structuredContent: { ok: true, controlTower: fixture } };
      },
    };

    renderControlTower(dom.root, { ...fixture, trustGateEnabled: false }, actions);
    assert.equal(toolCalls.length, 0, "Control Tower must not invoke write tools during initial render");
    assert.match(dom.root.textContent, /trust-gate off/);

    const promoSel = dom.root.querySelectorAll("select").find((s) => s.id === "ct-promotion-mode");
    assert.ok(promoSel, "Expected #ct-promotion-mode select");
    const govSel = dom.root.querySelectorAll("select").find((s) => s.id === "ct-ceiling-governance");
    assert.equal(govSel, undefined, "governance ceiling must stay locked without an interactive selector");

    promoSel.value = "auto";
    promoSel.dispatchEvent({ type: "change" });
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(toolCalls[0].name, "apply_trust_settings");
    assert.equal(toolCalls[0].args.promotionMode, "auto");

    const recBtn = dom.root.querySelectorAll("button").find((b) => b.textContent === "Record Outcome");
    assert.ok(recBtn, "Expected Record Outcome button");
    recBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(toolCalls[1].name, "record_trust_outcome");

    const prePrBtn = dom.root.querySelectorAll("button").find((b) => b.textContent.includes("/pre-pr"));
    assert.ok(prePrBtn, "Expected /pre-pr button in Control Tower");
    prePrBtn.click();
    await new Promise((r) => setTimeout(r, 0));

    const emptyRoot = document.createElement("div");
    renderControlTower(emptyRoot, { repos: [], trustGateEnabled: false }, actions);
    const setupBtn = emptyRoot.querySelectorAll("button").find((b) => b.textContent.includes("/setup-astack"));
    assert.ok(setupBtn, "Expected /setup-astack button on empty Control Tower");
    setupBtn.click();
    await new Promise((r) => setTimeout(r, 0));

    const dossierData = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "scripts", "test", "fixtures", "views", "pr-dossier.json"), "utf8"),
    );
    dossierData.viewModel.verifier.counts.important = 2;
    dossierData.viewModel.actions.canFixImportant = true;
    dossierData.viewModel.actions.needsRerun = true;

    const stableKey = {};
    const panelA = document.createElement("div");
    const dossierActions = { ...actions, stateKey: stableKey };
    renderPrDossier(panelA, dossierData, dossierActions);

    const fixBtn = panelA.querySelectorAll("button").find((b) => b.textContent.includes("Fix 2 important"));
    const rerunBtn = panelA.querySelectorAll("button").find((b) => b.textContent.includes("Re-run /pre-pr"));
    assert.ok(fixBtn && rerunBtn, "Expected Fix important and Re-run /pre-pr buttons");
    fixBtn.click();
    rerunBtn.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(sendCalls, 0, "All four manual-skill buttons must resolve copy_only with zero sendMessage calls");
    assert.equal(dom.copied.length, 4);

    // Toggle blockingOnly + activeAxis in panelA, then re-render into fresh panelB sharing stateKey
    const axisBtn = panelA.querySelectorAll(".axis-card").find((b) => b.textContent.includes("Critique"));
    assert.ok(axisBtn, "Expected Critique axis filter card");
    axisBtn.click();
    const blockingBtn = panelA.querySelectorAll("button").find((b) => b.textContent.startsWith("Blocking only"));
    assert.ok(blockingBtn, "Expected Blocking only button");
    blockingBtn.click();

    const panelB = document.createElement("div");
    renderPrDossier(panelB, dossierData, dossierActions);
    const activeAxisB = panelB.querySelectorAll(".axis-card").find((b) => b.textContent.includes("Critique"));
    assert.match(activeAxisB.className, /\bactive\b/);
    const blockingBtnB = panelB.querySelectorAll("button").find((b) => b.textContent.startsWith("Blocking only"));
    assert.match(blockingBtnB.className, /\bactive\b/);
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
  } finally {
    dom.cleanup();
  }
});
