import { domEl, renderStatus } from "../dom.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}, text = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== null && text !== undefined) {
    el.textContent = String(text);
  }
  return el;
}

export async function sha256HexAsync(text) {
  if (!globalThis.crypto?.subtle) {
    return null;
  }
  const bytes = new TextEncoder().encode(String(text ?? ""));
  const buf = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function parseTlaOutline(text) {
  const source = String(text ?? "");
  const moduleMatch = source.match(/----\s*MODULE\s+([A-Za-z0-9_]+)\s*----/);
  const extMatch = source.match(/^\s*EXTENDS\s+(.+)$/m);
  const varsMatch = source.match(/^\s*VARIABLES?\s+(.+)$/m);
  const defs = [];
  for (const line of source.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*==/);
    if (m) defs.push(m[1]);
  }

  const nextMatch = source.match(/^Next\s*==([\s\S]*?)(?=\n[A-Za-z][A-Za-z0-9_]*\s*(?:\([^)]*\))?\s*==|\n====|$)/m);
  const actions = [];
  if (nextMatch) {
    const body = nextMatch[1];
    for (const part of body.split(/\\\/|\n\s*\\\//)) {
      const cleaned = part.replace(/^\s*\\\/\s*/, "").trim();
      const nameMatch = cleaned.match(/^([A-Za-z][A-Za-z0-9_]*)/);
      if (nameMatch && !actions.includes(nameMatch[1])) {
        actions.push(nameMatch[1]);
      }
    }
  }

  const invariants = defs.filter((d) => /(?:Inv|Invariant|Safety|Liveness|TypeOK)/i.test(d));
  return {
    moduleName: moduleMatch ? moduleMatch[1] : "Unknown",
    extendsList: extMatch ? extMatch[1].split(",").map((s) => s.trim()).filter(Boolean) : [],
    variables: varsMatch ? varsMatch[1].split(",").map((s) => s.trim()).filter(Boolean) : [],
    definitions: defs,
    hasInit: defs.includes("Init"),
    actions,
    invariants,
  };
}

function renderStatechartSvg(outline) {
  const actions = outline.actions.length > 0
    ? outline.actions
    : outline.definitions.filter((d) => d !== "Init" && d !== "Next" && !outline.invariants.includes(d));
  const rowCount = Math.max(1, actions.length);
  const width = 460;
  const height = Math.max(170, 56 + rowCount * 48);

  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    height: String(Math.min(320, height)),
    role: "img",
    "aria-label": `TLA+ statechart for ${outline.moduleName}`,
  });

  // Init node on left
  svg.appendChild(svgEl("rect", { x: 18, y: Math.round(height / 2) - 22, width: 96, height: 44, rx: 8, fill: "var(--bg-2)", stroke: "var(--ok)", "stroke-width": 1.8 }));
  svg.appendChild(svgEl("text", { x: 66, y: Math.round(height / 2) + 4, "text-anchor": "middle", fill: "var(--fg)", "font-size": 12, "font-weight": 600 }, outline.hasInit ? "Init" : "State"));

  const startY = Math.round(height / 2);
  if (actions.length === 0) {
    svg.appendChild(svgEl("text", { x: 260, y: startY + 4, "text-anchor": "middle", fill: "var(--fg-muted)", "font-size": 12 }, "Define Next == ActionA \\/ ActionB"));
    return svg;
  }

  actions.forEach((act, idx) => {
    const ay = 28 + idx * 46;
    const ax = 200;
    const d = `M 114 ${startY} C 155 ${startY}, 155 ${ay + 18}, ${ax} ${ay + 18}`;
    svg.appendChild(svgEl("path", { d, fill: "none", stroke: "var(--accent)", "stroke-width": 1.6 }));
    svg.appendChild(svgEl("rect", { x: ax, y: ay, width: 170, height: 34, rx: 7, fill: "var(--bg-2)", stroke: "var(--border)", "stroke-width": 1.4 }));
    svg.appendChild(svgEl("text", { x: ax + 85, y: ay + 21, "text-anchor": "middle", fill: "var(--fg)", "font-size": 11.5, "font-family": "var(--mono)" }, act));
  });

  if (outline.invariants.length > 0) {
    svg.appendChild(svgEl("rect", { x: 386, y: 20, width: 62, height: Math.max(40, rowCount * 40), rx: 6, fill: "var(--bg-3)", stroke: "var(--border)" }));
    svg.appendChild(svgEl("text", { x: 417, y: 40, "text-anchor": "middle", fill: "var(--fg-muted)", "font-size": 10, "font-weight": 600 }, "INV"));
    svg.appendChild(svgEl("text", { x: 417, y: 56, "text-anchor": "middle", fill: "var(--ok)", "font-size": 11, "font-family": "var(--mono)" }, `${outline.invariants.length}`));
  }

  return svg;
}

const studioRootState = new WeakMap();

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;
  let studioState = studioRootState.get(targetRoot);
  if (!studioState) {
    studioState = { lastCheckedKey: null, draftTimer: null };
    studioRootState.set(targetRoot, studioState);
  }
  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));

  const file = data?.file && typeof data.file === "object"
    ? { name: data.file.name || "Specification.tla", resourceUri: data.file.resourceUri || null }
    : { name: "Specification.tla", resourceUri: null };
  const loadedSource = typeof data?.loadedSource === "string"
    ? data.loadedSource
    : (typeof data?.source === "string" ? data.source : "");
  let specSource = typeof data?.source === "string" ? data.source : "";
  const canWrite = Boolean(actions?.hostCaps?.resourceWrite && file.resourceUri);

  let outline = parseTlaOutline(specSource);
  const shell = domEl("div", "shell");
  const hdr = domEl("div", "hdr");
  const titleEl = domEl("h2", "title", `${file.name} (${outline.moduleName})`);
  hdr.appendChild(titleEl);
  const badges = domEl("div", "badges");
  const varPill = domEl("span", "pill", `${outline.variables.length} vars`);
  const defPill = domEl("span", "pill", `${outline.definitions.length} defs`);
  const actPill = domEl("span", "pill", `${outline.actions.length} actions`);
  badges.append(varPill, defPill, actPill);
  if (canWrite) badges.appendChild(domEl("span", "pill ok", "Writable"));
  hdr.appendChild(badges);
  shell.appendChild(hdr);

  const draftBanner = domEl("div", "banner warn");
  draftBanner.style.display = "none";
  shell.appendChild(draftBanner);

  const split = domEl("div", "split-pane");
  const graphCol = domEl("div", "card");
  graphCol.appendChild(domEl("h3", "card-title", "Statechart & Invariants"));
  const svgWrap = domEl("div", "svg-wrap");
  svgWrap.appendChild(renderStatechartSvg(outline));
  graphCol.appendChild(svgWrap);

  const metaBox = domEl("div", "pill-strip");
  const updateGraphAndMeta = (src) => {
    outline = parseTlaOutline(src);
    titleEl.textContent = `${file.name} (${outline.moduleName})`;
    varPill.textContent = `${outline.variables.length} vars`;
    defPill.textContent = `${outline.definitions.length} defs`;
    actPill.textContent = `${outline.actions.length} actions`;
    svgWrap.replaceChildren(renderStatechartSvg(outline));
    metaBox.replaceChildren();
    for (const v of outline.variables) metaBox.appendChild(domEl("span", "pill mono", v));
    for (const inv of outline.invariants) metaBox.appendChild(domEl("span", "pill ok mono", inv));
  };
  updateGraphAndMeta(specSource);
  graphCol.appendChild(metaBox);

  const editorCol = domEl("div", "card");
  editorCol.appendChild(domEl("h3", "card-title", "TLA+ Source Studio"));
  const editor = document.createElement("textarea");
  editor.value = specSource;
  editor.readOnly = !canWrite && actions?.mode !== "dev";
  editor.spellcheck = false;
  editor.setAttribute("aria-label", "TLA+ specification source editor");
  editor.style.cssText =
    "width:100%;min-height:240px;padding:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--fg);font-family:var(--mono);font-size:12px;line-height:1.45;resize:vertical;";

  const showDraftBanner = (draftContent, sourceHash) => {
    draftBanner.replaceChildren();
    draftBanner.style.display = "flex";
    const head = domEl("div", "banner-head");
    head.appendChild(domEl("strong", "", `Restore unsaved draft for ${file.name}?`));
    const btns = domEl("div", "actions");
    const restoreBtn = domEl("button", "btn btn-sm primary", "Restore Draft");
    restoreBtn.type = "button";
    restoreBtn.addEventListener("click", () => {
      specSource = draftContent;
      editor.value = draftContent;
      updateGraphAndMeta(draftContent);
      draftBanner.style.display = "none";
      setStatus("Restored unsaved TLA+ draft.");
    });
    const discardBtn = domEl("button", "btn btn-sm", "Discard");
    discardBtn.type = "button";
    discardBtn.addEventListener("click", async () => {
      draftBanner.style.display = "none";
      if (typeof actions?.callTool === "function" && sourceHash) {
        await actions.callTool("save_tla_draft", { fileName: file.name, sourceHash, draftContent: null, clear: true }).catch(() => {});
      }
      setStatus("Discarded unsaved draft.");
    });
    btns.append(restoreBtn, discardBtn);
    head.appendChild(btns);
    draftBanner.appendChild(head);
  };

  let activeHashPromise = sha256HexAsync(loadedSource);

  editor.addEventListener("input", () => {
    specSource = editor.value;
    updateGraphAndMeta(specSource);
    actions?.onEdit?.(specSource);
    if (typeof actions?.callTool === "function" && loadedSource) {
      if (studioState.draftTimer) clearTimeout(studioState.draftTimer);
      studioState.draftTimer = setTimeout(async () => {
        const sourceHash = await activeHashPromise;
        if (!sourceHash) return;
        await actions.callTool("save_tla_draft", {
          fileName: file.name,
          sourceHash,
          draftContent: specSource,
        }).then(() => {
          setStatus(`Draft cached (${sourceHash.slice(0, 8)}).`);
        }).catch(() => {});
      }, 500);
    }
  });
  editorCol.appendChild(editor);

  if (canWrite && typeof actions?.writeResource === "function") {
    const actionRow = domEl("div", "actions");
    actionRow.style.marginTop = "8px";
    const saveBtn = domEl("button", "btn primary", "Save .tla");
    saveBtn.type = "button";
    saveBtn.addEventListener("click", async () => {
      setStatus("Saving .tla file...");
      try {
        await actions.writeResource(file.resourceUri, specSource);
        const sourceHash = await activeHashPromise;
        if (sourceHash && typeof actions?.callTool === "function") {
          await actions.callTool("save_tla_draft", {
            fileName: file.name,
            sourceHash,
            draftContent: null,
            clear: true,
          }).catch(() => {});
        }
        draftBanner.style.display = "none";
        setStatus("Saved to workspace and cleared draft.");
      } catch (err) {
        setStatus(`Save failed: ${err.message}`);
      }
    });
    actionRow.appendChild(saveBtn);
    editorCol.appendChild(actionRow);
  }

  split.append(graphCol, editorCol);
  shell.appendChild(split);

  const statusLine = domEl("div", "status-line");
  statusLine.id = "status-line";
  shell.appendChild(statusLine);
  targetRoot.replaceChildren(shell);

  if (typeof actions?.callTool === "function" && loadedSource) {
    activeHashPromise.then((sourceHash) => {
      if (!sourceHash) return;
      const checkKey = `${file.name}::${sourceHash}`;
      if (studioState.lastCheckedKey === checkKey) return;
      studioState.lastCheckedKey = checkKey;
      actions.callTool("load_tla_draft", { fileName: file.name, sourceHash })
        .then((res) => {
          const sc = res?.structuredContent;
          if (sc?.found && typeof sc.draftContent === "string" && sc.draftContent !== loadedSource) {
            showDraftBanner(sc.draftContent, sourceHash);
          }
        })
        .catch(() => {});
    }).catch(() => {});
  }
}
