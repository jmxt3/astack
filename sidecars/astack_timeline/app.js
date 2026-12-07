(() => {
  const POLL_MS = 1800;
  const POLL_TIMEOUT_MS = 8000;
  const LOADING_GRACE_MS = 180;
  const INITIAL_WS_WAIT_MS = 80;
  const COMPLETE_HALO_MS = 4500;
  const DOCS_URL_PREFIX = "https://github.com/jmxt3/astack/";
  const PASTE_SHORTCUT = /mac/i.test(navigator.platform || navigator.userAgent || "") ? "Cmd+V" : "Ctrl+V";
  const params = new URLSearchParams(location.search);

  const state = {
    etag: "",
    pollSeq: 0,
    pollTimer: null,
    pollInFlight: false,
    pollAbort: null,
    loadingTimer: null,
    trustActionSeq: 0,
    lastPollError: null,
    snap: null,
    workspaceUri: params.get("workspaceUri") || "",
    view:
      params.get("view") === "delegate" || location.hash === "#delegate"
        ? "delegate"
        : params.get("view") === "trust" || location.hash === "#trust"
          ? "trust"
          : params.get("view") === "dossier" || location.hash === "#dossier"
            ? "dossier"
            : params.get("view") === "audit" || location.hash === "#audit"
              ? "audit"
              : params.get("view") === "workbench" || location.hash === "#workbench"
                ? "workbench"
                : "timeline",
    dossier: { loading: false, data: null, error: null, severity: "all", axisTab: "all", blockingOnly: false, reqSeq: 0 },
    audit: { loading: false, data: null, error: null, reqSeq: 0 },
    workbench: { loading: false, data: null, error: null, reqSeq: 0, hostEl: null, mountEl: null, renderedData: null },
    guideExpandedStage: null,
    guideUserToggled: false,
    guideCmdDrawerOpen: false,
    guideSelectedExampleByStage: {},
    beastDrawerOpen: false,
    panelMode: "build",
    panelModeUserToggled: false,
    lastConversationId: "",
    lastCycleNumber: 1,
    priorCyclesExpanded: false,
    reviewPrManualOpen: false,
    expanded: new Set(),
    moreExpanded: new Set(),
    subExpanded: { swarm: false, goal: false, more: false },
    riskCardExpanded: { files: false, more: false, rollback: false, outcome: false },
    highlightTarget: null,
    solo: null,
    artifact: null,
    artifactReturnEl: null,
    expansion: {
      initialized: false,
      lastFocusId: null,
      lastCompleted: false,
      lastRailStates: new Map(),
    },
    completion: {
      initialized: false,
      lastCompleted: false,
      fading: false,
      fadeTimer: null,
      lastNotifiedKey: "",
      checkIconUrl: null,
    },
    toastTimer: null,
    popoverHideTimer: null,
    popoverAnchor: null,
    suppressedPopoverEl: null,
    progressPopover: null,
    pulsedTimers: new Set(),
    beast: {
      initialized: false,
      prevOn: false,
      pendingOn: false,
      igniting: false,
      igniteTimer: null,
      toastTimer: null,
      haloMode: "none",
    },
  };

  let rail = null;
  let railStages = [];
  let railWrap = null;
  let railList = null;
  let prevLiveIds = new Set();
  let railAnnounceReady = false;
  let railAnnounceTimer = null;
  let pendingAnnouncements = [];
  const PAD_TOP = 32;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function svgIcon(kind, sizePx = 12) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    const is24 =
      kind === "flame-outline" ||
      kind === "flame-solid" ||
      kind === "flame-color" ||
      kind === "bolt" ||
      kind === "lock";
    const box = is24
      ? "0 0 24 24"
      : kind === "chevron"
        ? "0 0 16 16"
        : kind === "diamond"
          ? "0 0 10 10"
          : kind === "active-arc"
            ? "0 0 18 18"
            : "0 0 14 14";
    svg.setAttribute("viewBox", box);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.style.width = `${sizePx}px`;
    svg.style.height = `${sizePx}px`;
    svg.style.flex = "none";

    const add = (tag, attrs) => {
      const p = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
      svg.appendChild(p);
    };

    if (kind === "check" || kind === "check-sm") {
      svg.setAttribute("stroke-width", kind === "check" ? "2.1" : "1.8");
      add("path", { d: "M3 7.4 5.9 10.2 11.2 4.2" });
    } else if (kind === "warn") {
      svg.setAttribute("stroke-width", "1.7");
      add("path", { d: "M7 3.5v4.3" });
      add("circle", { cx: "7", cy: "10.6", r: "0.75", fill: "currentColor", stroke: "none" });
    } else if (kind === "gate") {
      add("circle", { cx: "7", cy: "7", r: "2.6", fill: "currentColor", stroke: "none" });
    } else if (kind === "active-arc") {
      svg.setAttribute("stroke-width", "1.6");
      add("path", { d: "M9 1.75 A7.25 7.25 0 0 1 16.25 9" });
    } else if (kind === "chevron") {
      svg.setAttribute("stroke-width", "1.5");
      add("path", { d: "M6 4 10 8 6 12" });
    } else if (kind === "back") {
      svg.setAttribute("viewBox", "0 0 16 16");
      svg.setAttribute("stroke-width", "1.6");
      add("path", { d: "M10 4 6 8 10 12" });
    } else if (kind === "external") {
      svg.setAttribute("stroke-width", "1.4");
      add("path", { d: "M4 10 10 4" });
      add("path", { d: "M5.5 4H10v4.5" });
    } else if (kind === "copy") {
      svg.setAttribute("stroke-width", "1.2");
      add("rect", { x: "4.5", y: "4.5", width: "7", height: "7", rx: "1.3" });
      add("path", { d: "M9 4.5V3.1A1.1 1.1 0 0 0 7.9 2H3.1A1.1 1.1 0 0 0 2 3.1v4.8A1.1 1.1 0 0 0 3.1 9H4.5" });
    } else if (kind === "diamond") {
      svg.setAttribute("stroke-width", "1.3");
      add("path", { d: "M5 0.8 9.2 5 5 9.2 0.8 5 Z" });
    } else if (kind === "plus") {
      svg.setAttribute("stroke-width", "1.5");
      add("path", { d: "M7 2.5v9M2.5 7h9" });
    } else if (kind === "arrow-return") {
      svg.setAttribute("stroke-width", "1.3");
      add("path", { d: "M11 3v4.5H3M5.5 5 3 7.5 5.5 10" });
    } else if (kind === "swarm") {
      svg.setAttribute("stroke-width", "1.1");
      add("path", { d: "M7 7 2.5 3.5M7 7 11.8 4M7 7 8.6 12", "stroke-opacity": "0.7" });
      add("circle", { cx: "7", cy: "7", r: "1.6", fill: "currentColor", stroke: "none" });
      add("circle", { cx: "2.5", cy: "3.5", r: "1.3", fill: "currentColor", stroke: "none" });
      add("circle", { cx: "11.8", cy: "4", r: "1.3", fill: "currentColor", stroke: "none" });
      add("circle", { cx: "8.6", cy: "12", r: "1.3" });
    } else if (kind === "orbit") {
      svg.setAttribute("stroke-width", "1.2");
      add("ellipse", { cx: "7", cy: "7", rx: "6", ry: "2.6" });
      add("circle", { cx: "7", cy: "7", r: "1.3", fill: "currentColor", stroke: "none" });
      add("circle", { cx: "12.3", cy: "8.1", r: "1.4", fill: "currentColor", stroke: "none" });
    } else if (kind === "loop") {
      svg.setAttribute("stroke-width", "1.3");
      add("path", { d: "M11.6 7.6A4.7 4.7 0 1 1 9.9 3.2" });
      add("path", { d: "M9.6 1.4 10.1 3.4 8.1 3.9" });
      add("circle", { cx: "7", cy: "7", r: "1.3", fill: "currentColor", stroke: "none" });
    } else if (kind === "spiral") {
      svg.setAttribute("stroke-width", "1.3");
      add("path", { d: "M3 2 7 4.5 11 2M3 5.8 7 8.3 11 5.8" });
      add("circle", { cx: "7", cy: "11.6", r: "1.4", fill: "currentColor", stroke: "none" });
    } else if (kind === "lanes") {
      svg.setAttribute("stroke-width", "1.2");
      add("path", { d: "M1.5 3.5H7L12 7M1.5 7H12M1.5 10.5H7L12 7" });
      add("circle", { cx: "12.3", cy: "7", r: "1.3", fill: "currentColor", stroke: "none" });
    } else if (kind === "milestone") {
      svg.setAttribute("stroke-width", "1.2");
      add("path", { d: "M1.5 9.5H11" });
      add("circle", { cx: "3", cy: "9.5", r: "1.3", fill: "currentColor", stroke: "none" });
      add("circle", { cx: "6.8", cy: "9.5", r: "1.3", fill: "currentColor", stroke: "none" });
      add("path", { d: "M10.5 9.5V2.8L13 4.2 10.5 5.6" });
    } else if (kind === "clock") {
      svg.setAttribute("stroke-width", "1.2");
      add("circle", { cx: "7", cy: "7", r: "5.4" });
      add("path", { d: "M7 3.9V7l2.2 1.4" });
    } else if (kind === "cycle") {
      svg.setAttribute("stroke-width", "1.2");
      add("path", { d: "M2.6 6A4.6 4.6 0 0 1 11 4.2M11.4 8A4.6 4.6 0 0 1 3 9.8" });
      add("path", { d: "M11.2 1.9 11.1 4.4 8.7 4.1M2.8 12.1 2.9 9.6 5.3 9.9" });
    } else if (kind === "browser") {
      svg.setAttribute("stroke-width", "1.1");
      add("rect", { x: "1.5", y: "2.5", width: "11", height: "9", rx: "1.6" });
      add("path", { d: "M1.5 5.2h11" });
      add("circle", { cx: "3.4", cy: "3.9", r: "0.6", fill: "currentColor", stroke: "none" });
      add("circle", { cx: "5.2", cy: "3.9", r: "0.6", fill: "currentColor", stroke: "none" });
    } else if (kind === "fork") {
      svg.setAttribute("stroke-width", "1.3");
      add("path", { d: "M4 12.5V1.5M4 8.5C4 5.6 7.4 5.2 9.6 3.6" });
      add("circle", { cx: "10.6", cy: "2.9", r: "1.5" });
    } else if (kind === "doc") {
      svg.setAttribute("stroke-width", "1.1");
      add("rect", { x: "2.5", y: "1.5", width: "9", height: "11", rx: "1.5" });
      add("path", { d: "M4.8 5h4.4M4.8 7.4h4.4M4.8 9.8h2.8" });
    } else if (kind === "book") {
      svg.setAttribute("stroke-width", "1.1");
      add("path", { d: "M7 3.6C5.4 2.5 3.4 2.4 1.6 2.9v8.3c1.8-.5 3.8-.4 5.4.7 1.6-1.1 3.6-1.2 5.4-.7V2.9C10.6 2.4 8.6 2.5 7 3.6ZM7 3.6v8.3" });
    } else if (kind === "compact") {
      svg.setAttribute("stroke-width", "1.1");
      add("path", { d: "M2 4.5h3v-3M12 4.5H9v-3M2 9.5h3v3M12 9.5H9v3" });
    } else if (kind === "pr") {
      svg.setAttribute("stroke-width", "1.3");
      add("circle", { cx: "4", cy: "3.2", r: "1.5" });
      add("circle", { cx: "4", cy: "10.8", r: "1.5" });
      add("circle", { cx: "10.2", cy: "10.8", r: "1.5" });
      add("path", { d: "M4 4.7v4.6M10.2 9.3V5.4A1.8 1.8 0 0 0 8.4 3.6H7.2" });
      add("path", { d: "M8.3 2.4 7 3.6l1.3 1.2" });
    } else if (kind === "pr-merged") {
      svg.setAttribute("stroke-width", "1.3");
      add("circle", { cx: "4", cy: "3.2", r: "1.5" });
      add("circle", { cx: "4", cy: "10.8", r: "1.5" });
      add("circle", { cx: "10.2", cy: "10.8", r: "1.5" });
      add("path", { d: "M4 4.7v4.6M4 4.7c0 3 2.4 6.1 4.7 6.1" });
    } else if (kind === "stop") {
      svg.setAttribute("stroke-width", "1.3");
      add("circle", { cx: "7", cy: "7", r: "5.2" });
      add("path", { d: "M5.1 5.1l3.8 3.8M8.9 5.1l-3.8 3.8" });
    } else if (kind === "flame-outline") {
      svg.setAttribute("stroke-width", "1.8");
      add("path", { d: "M12 1.8c1.6 3.7 5.7 6.3 5.7 11.9 0 4.3-2.6 7.6-5.7 7.6s-5.7-2.5-5.7-6.3c0-2.9 1.6-4.8 2.9-6.3 0 2.1.8 3.4 1.9 4-.4-3.5.2-7.3.9-10.9z" });
    } else if (kind === "flame-solid") {
      svg.setAttribute("stroke", "none");
      add("path", { fill: "currentColor", d: "M12 1.8c1.6 3.7 5.7 6.3 5.7 11.9 0 4.3-2.6 7.6-5.7 7.6s-5.7-2.5-5.7-6.3c0-2.9 1.6-4.8 2.9-6.3 0 2.1.8 3.4 1.9 4-.4-3.5.2-7.3.9-10.9z" });
    } else if (kind === "flame-color") {
      svg.setAttribute("stroke", "none");
      add("path", { fill: "#2563eb", d: "M12 1.8c1.6 3.7 5.7 6.3 5.7 11.9 0 4.3-2.6 7.6-5.7 7.6s-5.7-2.5-5.7-6.3c0-2.9 1.6-4.8 2.9-6.3 0 2.1.8 3.4 1.9 4-.4-3.5.2-7.3.9-10.9z" });
      add("path", { fill: "#7dd3fc", d: "M12 21.3c-1.8 0-3-1.4-3-3.2 0-1.9 1.3-3.1 2.3-4.3.2 1.3 1 2.2 1.8 2.5.3-.9.4-1.8.3-2.8 1.2 1.3 1.6 2.8 1.6 4.2 0 2.1-1.4 3.6-3 3.6z" });
    } else if (kind === "bolt") {
      svg.setAttribute("stroke-width", "2.3");
      add("path", { d: "M13 2 4 14h7l-1 8 9-12h-7l1-8z" });
    } else if (kind === "lock") {
      svg.setAttribute("stroke-width", "2.3");
      add("rect", { x: "5", y: "11", width: "14", height: "10", rx: "2" });
      add("path", { d: "M8 11V8a4 4 0 0 1 8 0v3" });
    }
    return svg;
  }

  let sfGradSeq = 0;

  const REVIEW_SF_ICONS = {
    "single-falcon": {
      sig: "sig-lock",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "fill", d: "M3.6 14.5C3.6 8.2 7.5 3.6 12.8 3.2c-2.8 1.3-4.6 3.5-5.6 6.4-.8 2.3-1 5.2-.6 8.4-1.8-1-3-2.1-3-3.5Z" }],
        ],
        l2: [
          ["path", { paint: "fill", "fill-rule": "evenodd", d: "M5.2 20.6C4.7 13.8 6.4 7.3 11.4 4.8c2.8-1.4 5.4-.5 6.8 1.7-1.4.4-2.4 1.4-2.7 3 1.4.7 1.3 2.5-.3 3.4-.5.3-1 .5-1.5.5-.1 2.7.9 5.2 2.8 7.2ZM11.2 8.2a2.1 2.1 0 1 0 4.2 0 2.1 2.1 0 1 0-4.2 0ZM12.3 12.1c-.9 2.4-2.3 4.3-4 5.6l1 .9c1.9-1.4 3.4-3.5 4.3-6.1Z" }],
        ],
        l1: [
          ["path", { paint: "fill", d: "M16.5 6.8c3 .3 5.2 2.4 4.8 5.8-1.5-1.4-3.3-1.9-5.6-1.7-.4-1.7-.1-3.1.8-4.1Z" }],
          ["circle", { paint: "fill", cx: "13.3", cy: "8.2", r: "1.15" }],
        ],
      },
    },
    "queue-fish": {
      sig: "sig-fish",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "fill", "fill-rule": "evenodd", d: "M7.6 18.6c2.4-2.8 7.8-2.8 11.8 0-4 2.8-9.4 2.8-11.8 0Zm8.2-.2a.9.9 0 1 0-1.8 0 .9.9 0 1 0 1.8 0Z" }],
          ["path", { paint: "fill", d: "M8.1 18.6 4.2 16.1c-.5 1.6-.5 3.4 0 5Z" }],
        ],
        l2: [
          ["path", { paint: "fill", "fill-rule": "evenodd", d: "M7.6 5.4c2.4-2.8 7.8-2.8 11.8 0-4 2.8-9.4 2.8-11.8 0Zm8.2-.2a.9.9 0 1 0-1.8 0 .9.9 0 1 0 1.8 0Z" }],
          ["path", { paint: "fill", d: "M8.1 5.4 4.2 2.9c-.5 1.6-.5 3.4 0 5Z" }],
        ],
        l1: [
          ["path", { paint: "fill", "fill-rule": "evenodd", d: "M16.4 12c-2.4-2.8-7.8-2.8-11.8 0 4 2.8 9.4 2.8 11.8 0Zm-8.2-.2a.95.95 0 1 0 1.9 0 .95.95 0 1 0-1.9 0Z" }],
          ["path", { paint: "fill", d: "M15.9 12l3.9-2.5c.5 1.6.5 3.4 0 5Z" }],
        ],
      },
    },
    "stack-cairn": {
      sig: "sig-wave",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "fill", d: "M3.8 19.3c-.9-1.6.2-3.7 3.2-4l9.6-.2c3 .2 4.3 2.4 3.3 4.3-.8 1.3-3.4 1.6-8 1.6s-7.3-.3-8.1-1.7Z" }],
        ],
        l2: [
          ["path", { paint: "fill", d: "M6.1 13.2c-.7-1.6.4-3.6 3.1-3.8l5.8.3c2.5.3 3.3 2.2 2.5 3.6-.8 1.2-3 1.2-5.6 1.2s-5.1-.1-5.8-1.3Z" }],
        ],
        l1: [
          ["path", { paint: "fill", d: "M9.1 7.6c-.7-1.5.1-3.6 2.7-3.9 2.6-.3 3.8 1.7 3 3.4-.6 1.3-1.9 1.7-3.2 1.7-1.3 0-2-.5-2.5-1.2Z" }],
        ],
      },
    },
    "teach-owl": {
      sig: "sig-lock",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "fill", d: "M5 12.2c-1.1 1.7-1.1 4.2.5 5.9-.3-2.1-.2-4.1-.5-5.9Z" }],
          ["path", { paint: "fill", d: "M19 12.2c1.1 1.7 1.1 4.2-.5 5.9.3-2.1.2-4.1.5-5.9Z" }],
        ],
        l2: [
          ["path", { paint: "fill", "fill-rule": "evenodd", d: "M5.6 3.5 8.8 5.9c1-.4 2.1-.6 3.2-.6s2.2.2 3.2.6l3.2-2.4-.6 4.4c1.3 1.6 1.8 3.8 1.3 6.9-.5 3.5-3.2 5.9-7.1 5.9s-6.6-2.4-7.1-5.9c-.5-3.1 0-5.3 1.3-6.9ZM9.1 7.8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5Zm5.8 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5Zm-6.1 8.8c1.5 1.3 4.9 1.3 6.4 0l-.8-1c-1.1.9-3.7.9-4.8 0Z" }],
        ],
        l1: [
          ["circle", { paint: "fill", cx: "9.1", cy: "10.3", r: "1.25" }],
          ["circle", { paint: "fill", cx: "14.9", cy: "10.3", r: "1.25" }],
          ["path", { paint: "fill", d: "M12 12.1 13.4 13.9 12 15.5l-1.4-1.6Z" }],
        ],
      },
    },
    "interrogate-beetle": {
      sig: "sig-lock",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "stroke", "stroke-width": "1.75", d: "M8.2 10.6 5.4 9.3 3.9 10.9M15.8 10.6l2.8-1.3 1.5 1.6M7.1 14H4.4l-1.3 1.6M16.9 14h2.7l1.3 1.6M7.5 17.5 5 18.8 4.2 20.8M16.5 17.5 19 18.8l.8 2" }],
        ],
        l2: [
          ["path", { paint: "fill", d: "M8.4 10.2c0-2.1 1.5-3.1 3.6-3.1s3.6 1 3.6 3.1Z" }],
          ["path", { paint: "fill", d: "M11.3 11v10.2c-2.6-.2-4.4-2.2-4.4-5.2v-2.6c0-1.6 1.6-2.4 4.4-2.4Z" }],
          ["path", { paint: "fill", d: "M12.7 11c2.8 0 4.4.8 4.4 2.4V16c0 3-1.8 5-4.4 5.2Z" }],
        ],
        l1: [
          ["path", { paint: "fill", d: "M9.7 7.6C7 6.1 6.7 3 10.4 2.1c-1 1.4-1 2.7.4 3.4-.2.8-.6 1.5-1.1 2.1Z" }],
          ["path", { paint: "fill", d: "M14.3 7.6c2.7-1.5 3-4.6-.7-5.5 1 1.4 1 2.7-.4 3.4.2.8.6 1.5 1.1 2.1Z" }],
        ],
      },
    },
    "blast-volcano": {
      sig: "sig-puff",
      varOrder: { l2: 1, l1: 2, l3: 3 },
      layers: {
        l3: [
          ["path", { paint: "fill", d: "M8.4 8.6c-2.2 0-3.1-2.6-1.3-4 1.3-1 3.3-.6 4.2.7 1.1-1.8 4-1.9 5.4-.4 1.6 1.5.7 3.7-1.4 3.7Z" }],
          ["circle", { paint: "fill", cx: "4.3", cy: "9", r: "1.15" }],
          ["circle", { paint: "fill", cx: "19.7", cy: "9", r: "1.15" }],
        ],
        l2: [
          ["path", { paint: "fill", d: "M2.4 21c3.3-2.8 5.4-6.1 6.7-9.8h5.8c1.3 3.7 3.4 7 6.7 9.8Z" }],
        ],
        l1: [
          ["path", { paint: "fill", d: "M9.1 11.2h5.8l-.8 3.6c-.4 1.1-1.4.9-1.9-.6-.5 1.9-1.8 1.9-2.3.1Z" }],
        ],
      },
    },
    "security-scorpion": {
      sig: "sig-strike",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "stroke", "stroke-width": "1.8", d: "M9.8 16.5 8.4 20.2M12.5 16.5l-.3 3.7M15 16.1l1.2 4.1" }],
        ],
        l2: [
          ["path", { paint: "fill", d: "M7.6 15.4c1.8-2.8 6-3 8.8-1-1.7 2.8-6 3-8.8 1Z" }],
          ["path", { paint: "stroke", "stroke-width": "1.9", d: "M16 14.4 18 13.4M20.9 11.7c-1.5-.8-3.1.1-2.9 1.7.2 1.6 1.7 2.4 2.9 1.5" }],
        ],
        l1: [
          ["path", { paint: "stroke", "stroke-width": "2.3", d: "M8.1 15.2C4.2 14.1 3.2 10.1 5.2 6.8 7.2 3.5 11.8 3.2 14.6 5.4" }],
          ["path", { paint: "fill", d: "M14.1 4.4c1.9.1 2.9 2.1 1.2 4-.9-1.1-1.6-2.4-1.2-4Z" }],
        ],
      },
    },
    "fanout-octopus": {
      sig: "sig-wave",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "stroke", "stroke-width": "2.2", d: "M10.1 12.6c-.4 3.1-1.6 5.2-1.9 7.4-.1.9.9 1.2 1.6.5M13.9 12.6c.4 3.1 1.6 5.2 1.9 7.4.1.9-.9 1.2-1.6.5" }],
        ],
        l2: [
          ["path", { paint: "stroke", "stroke-width": "2.2", d: "M7.6 12c-2.1 1.3-3.8 3.2-4.2 5.4-.3 1.5 1 2.4 2.3 1.6M16.4 12c2.1 1.3 3.8 3.2 4.2 5.4.3 1.5-1 2.4-2.3 1.6" }],
        ],
        l1: [
          ["path", { paint: "fill", "fill-rule": "evenodd", d: "M6.6 12.2c-1.2-1.8-1-4.8.4-6.8C8.4 3.4 10.1 2.6 12 2.6s3.6.8 5 2.8c1.4 2 1.6 5 .4 6.8-1.3 1.4-3.3 1.9-5.4 1.9s-4.1-.5-5.4-1.9Zm3-4.1a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 1 0 0-2.3Zm4.8 0a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 1 0 0-2.3Z" }],
        ],
      },
    },
    "workflow-abacus": {
      sig: "sig-wave",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["rect", { paint: "stroke", "stroke-width": "2", x: "3", y: "3.6", width: "18", height: "16.8", rx: "2.4" }],
          ["path", { paint: "stroke", "stroke-width": "1.4", d: "M3 7.6h18M3 12h18M3 16.4h18" }],
        ],
        l2: [
          ["rect", { paint: "fill", x: "6", y: "5.9", width: "2.5", height: "3.4", rx: "1.1" }],
          ["rect", { paint: "fill", x: "9.6", y: "5.9", width: "2.5", height: "3.4", rx: "1.1" }],
          ["rect", { paint: "fill", x: "15.5", y: "5.9", width: "2.5", height: "3.4", rx: "1.1" }],
          ["rect", { paint: "fill", x: "6", y: "10.3", width: "2.5", height: "3.4", rx: "1.1" }],
          ["rect", { paint: "fill", x: "12", y: "10.3", width: "2.5", height: "3.4", rx: "1.1" }],
          ["rect", { paint: "fill", x: "15.5", y: "10.3", width: "2.5", height: "3.4", rx: "1.1" }],
        ],
        l1: [
          ["rect", { paint: "fill", x: "6", y: "14.7", width: "2.5", height: "3.4", rx: "1.1" }],
          ["rect", { paint: "fill", x: "9.6", y: "14.7", width: "2.5", height: "3.4", rx: "1.1" }],
          ["rect", { paint: "fill", x: "13.2", y: "14.7", width: "2.5", height: "3.4", rx: "1.1" }],
        ],
      },
    },
    "swarm-bee": {
      sig: "sig-flutter",
      varOrder: { l3: 1, l2: 2, l1: 3 },
      layers: {
        l3: [
          ["path", { paint: "fill", d: "M9.4 13.4c-2.9.9-4.5 2.8-3.4 4.4 1 1.3 2.7.2 3.6-1.6Z" }],
          ["path", { paint: "fill", d: "M14.6 13.4c2.9.9 4.5 2.8 3.4 4.4-1 1.3-2.7.2-3.6-1.6Z" }],
        ],
        l2: [
          ["path", { paint: "fill", d: "M9.5 10.6C5.6 7.8 2.4 8.8 2.8 11.6c.4 2.2 3.6 2.6 6.7 1.3Z" }],
          ["path", { paint: "fill", d: "M14.5 10.6c3.9-2.8 7.1-1.8 6.7 1-.4 2.2-3.6 2.6-6.7 1.3Z" }],
        ],
        l1: [
          ["path", { paint: "stroke", "stroke-width": "1.6", d: "M10.7 5.8C9.9 4.2 8.7 3.4 7.6 3.4M13.3 5.8c.8-1.6 2-2.4 3.1-2.4" }],
          ["circle", { paint: "fill", cx: "12", cy: "7.2", r: "2.1" }],
          ["path", { paint: "fill", "fill-rule": "evenodd", d: "M9.2 11.4c0-2.2 1.2-3.3 2.8-3.3s2.8 1.1 2.8 3.3v3.8c0 3-1.2 5-2.8 6-1.6-1-2.8-3-2.8-6Zm.6 1.3v1.3h4.4v-1.3Zm.3 3.1V17h3.8v-1.2Z" }],
        ],
      },
    },
  };

  function reviewSfIcon(iconId, sizePx = 22) {
    const spec = REVIEW_SF_ICONS[iconId];
    if (!spec) return null;
    const ns = "http://www.w3.org/2000/svg";
    const gradId = `astk-sfg-${++sfGradSeq}`;
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("data-sf-icon", iconId);
    svg.classList.add("sf-icon", "fx-signature", spec.sig);
    svg.style.width = `${sizePx}px`;
    svg.style.height = `${sizePx}px`;

    const defs = document.createElementNS(ns, "defs");
    const grad = document.createElementNS(ns, "linearGradient");
    grad.setAttribute("id", gradId);
    grad.setAttribute("x1", "0");
    grad.setAttribute("y1", "0");
    grad.setAttribute("x2", "0");
    grad.setAttribute("y2", "24");
    grad.setAttribute("gradientUnits", "userSpaceOnUse");

    const stopTop = document.createElementNS(ns, "stop");
    stopTop.setAttribute("offset", "0%");
    stopTop.setAttribute("stop-color", "#3cb0ff");
    stopTop.classList.add("sf-stop-top");
    const stopBot = document.createElementNS(ns, "stop");
    stopBot.setAttribute("offset", "100%");
    stopBot.setAttribute("stop-color", "#0064df");
    stopBot.classList.add("sf-stop-bot");
    grad.appendChild(stopTop);
    grad.appendChild(stopBot);
    defs.appendChild(grad);
    svg.appendChild(defs);

    const paintUrl = `url(#${gradId})`;
    for (const layerKey of ["l3", "l2", "l1"]) {
      const shapes = spec.layers[layerKey];
      if (!shapes || shapes.length === 0) continue;
      const g = document.createElementNS(ns, "g");
      const varStep = spec.varOrder[layerKey] || 1;
      g.classList.add("sf-layer", `sf-${layerKey}`, `sf-v${varStep}`);
      for (const [tag, attrs] of shapes) {
        const node = document.createElementNS(ns, tag);
        if (attrs.paint === "stroke") {
          node.setAttribute("fill", "none");
          node.setAttribute("stroke", paintUrl);
          node.setAttribute("stroke-linecap", "round");
          node.setAttribute("stroke-linejoin", "round");
        } else {
          node.setAttribute("fill", paintUrl);
        }
        for (const [k, v] of Object.entries(attrs)) {
          if (k === "paint") continue;
          node.setAttribute(k, v);
        }
        g.appendChild(node);
      }
      svg.appendChild(g);
    }

    return svg;
  }

  function syncScheme() {
    const bg = getComputedStyle(document.documentElement).backgroundColor;
    const nums = (bg.match(/[\d.]+/g) || []).map(Number);
    if (nums.length >= 3 && (nums.length < 4 || nums[3] > 0)) {
      const scale = bg.startsWith("color(") ? 1 : 255;
      const [r, g, b] = nums.slice(0, 3).map((v) => v / scale);
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const theme = lum < 0.5 ? "dark" : "light";
      if (document.documentElement.dataset.theme !== theme) {
        document.documentElement.dataset.theme = theme;
      }
      rail?.refreshTheme();
    }
  }

  function getConversationId(includeSnap = false) {
    return window.sidecar?.conversationId || params.get("conversationId") || (includeSnap ? state.snap?.conversationId : "") || "";
  }

  syncScheme();
  new MutationObserver(syncScheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["style"],
  });

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  }

  async function writeClipboard(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  async function openWorkspaceFile(uri, label) {
    if (uri && typeof window.sidecar?.ui?.toggleAuxPane === "function") {
      try {
        await window.sidecar.ui.toggleAuxPane({ tabType: "fileView", uri });
        return;
      } catch {
      }
    }
    const target = label || uri || "";
    if (!target) return;
    const ok = await writeClipboard(target);
    showToast(ok ? `Path copied: ${target}` : target);
  }

  function focusActiveChat() {
    const convId = getConversationId(false);
    if (convId && typeof window.sidecar?.ui?.toggleConversation === "function") {
      window.sidecar.ui.toggleConversation(convId);
    }
  }

  async function openSubagentConversation(childConvId, label) {
    const convId = typeof childConvId === "string" ? childConvId.trim() : "";
    if (!convId) {
      showToast(`${label || "Subagent"} conversation is not ready yet`);
      return false;
    }
    if (typeof window.sidecar?.ui?.toggleConversation === "function") {
      try {
        await window.sidecar.ui.toggleConversation(convId);
        return true;
      } catch {
      }
    }
    const ok = await writeClipboard(`conversation://${convId}`);
    showToast(
      ok
        ? `Copied ${label || "subagent"} link · open in Antigravity`
        : `${label || "Subagent"}: ${convId}`,
    );
    return false;
  }

  async function copyCommand(itemOrText, buttonEl, promptToastMode = false) {
    const displayCmd = String(typeof itemOrText === "string" ? itemOrText : itemOrText?.command ?? "").trim();
    const payload = String(typeof itemOrText === "string" ? itemOrText : itemOrText?.copyText ?? displayCmd).trim();
    if (!payload) return false;
    const ok = await writeClipboard(payload);
    if (ok) {
      if (buttonEl) {
        if (buttonEl._copiedTimer) clearTimeout(buttonEl._copiedTimer);
        buttonEl.classList.add("copied");
        buttonEl._copiedTimer = setTimeout(() => {
          buttonEl.classList.remove("copied");
          buttonEl._copiedTimer = null;
        }, 900);
      }
      focusActiveChat();
      if (promptToastMode && payload.length > 28) {
        showToast(`Copied ${payload.split(" ")[0]} prompt · paste it in the chat (${PASTE_SHORTCUT})`);
      } else {
        showToast(`Copied "${payload}" · Paste in chat (${PASTE_SHORTCUT})`);
      }
      return true;
    }
    showToast(`Copy blocked · Type "${displayCmd || payload}" in chat`);
    return false;
  }

  function isSdkHost() {
    return typeof window.sidecar?.fetch === "function" && !window.sidecar?.standalone;
  }

  function apiFetch(endpoint, payload, fetchOpts = {}) {
    if (isSdkHost()) {
      const opts = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      };
      if (fetchOpts.signal) opts.signal = fetchOpts.signal;
      return window.sidecar.fetch(endpoint, opts);
    }
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(payload || {})) {
      if (v === undefined || v === null || v === "" || v === false) continue;
      qs.set(k, v === true ? "1" : String(v));
    }
    const query = qs.toString();
    const urlToken = params.get("token");
    const headers = urlToken ? { "X-Sidecar-Token": urlToken } : undefined;
    const opts = { method: "GET", headers };
    if (fetchOpts.signal) opts.signal = fetchOpts.signal;
    return fetch(query ? `${endpoint}?${query}` : endpoint, opts);
  }

  function apiPost(endpoint, payload) {
    if (isSdkHost()) {
      return window.sidecar.fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      });
    }
    const headers = { "Content-Type": "application/json" };
    const urlToken = params.get("token");
    if (urlToken) headers["X-Sidecar-Token"] = urlToken;
    return fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload || {}),
    });
  }

  function applyTrustPatchToSnapshot(nextTrust) {
    if (!state.snap?.trust || !nextTrust) return;
    const prev = state.snap.trust;
    const categories = Array.isArray(nextTrust.categoryList) ? nextTrust.categoryList : prev.categories;
    const activeCatState =
      nextTrust.categories?.[prev.activeCategory] ??
      categories.find((c) => c.id === prev.activeCategory) ??
      prev.activeCatState;
    let promoBanner = null;
    if (!nextTrust.frozen) {
      if (nextTrust.lastAutoPromo) {
        promoBanner = { kind: "auto", ...nextTrust.lastAutoPromo };
      } else {
        const readyCat =
          (activeCatState?.promoReady ? activeCatState : null) ??
          categories.find((c) => c.promoReady);
        if (readyCat) {
          promoBanner = {
            kind: "manual",
            catId: readyCat.id,
            toLvl: readyCat.eligibleNextLevel,
            count: readyCat.clean + readyCat.edited,
            score: readyCat.score,
            brier: readyCat.brier,
          };
        }
      }
    }
    state.snap = {
      ...state.snap,
      trust: {
        ...prev,
        beastOn: Boolean(nextTrust.beastOn),
        promotionMode: nextTrust.promotionMode || prev.promotionMode,
        promotionLockedByPolicy: Boolean(nextTrust.promotionLockedByPolicy),
        chainValid: nextTrust.chainValid !== false,
        frozen: Boolean(nextTrust.frozen),
        totalOutcomes: Number(nextTrust.totalOutcomes ?? prev.totalOutcomes ?? 0),
        activeCatState,
        categories,
        promoBanner,
      },
    };
    render(state.snap);
  }

  async function updateTrustSettings(actionPayload, successMsg) {
    const actionSeq = ++state.trustActionSeq;
    if (Object.prototype.hasOwnProperty.call(actionPayload || {}, "beastOn")) {
      state.beast.pendingOn = Boolean(actionPayload.beastOn);
    }
    state.pollSeq += 1;
    if (state.pollTimer) {
      clearTimeout(state.pollTimer);
      state.pollTimer = null;
    }
    if (state.pollInFlight) {
      state.pollAbort?.abort();
      state.pollInFlight = false;
      state.pollAbort = null;
    }
    try {
      const res = await apiPost("/api/trust/settings", {
        ...actionPayload,
        conversationId: getConversationId(true),
        workspaceUri: state.workspaceUri,
      });
      const data = await res.json().catch(() => ({}));
      if (actionSeq !== state.trustActionSeq) {
        return;
      }
      if (!res.ok) {
        showToast(data?.error || `Settings update failed (${res.status})`);
        if (!state.pollInFlight) scheduleNextPoll();
        return;
      }
      if (data?.trust) {
        applyTrustPatchToSnapshot(data.trust);
      }
      if (successMsg) showToast(successMsg);
      state.etag = "";
      await poll({ force: true });
    } catch {
      if (actionSeq !== state.trustActionSeq) return;
      showToast("Could not update trust settings");
      if (!state.pollInFlight) scheduleNextPoll();
    } finally {
      if (actionSeq === state.trustActionSeq) {
        state.beast.pendingOn = false;
      }
    }
  }

  function releaseArtifactObjectUrl() {
    if (state.artifact?.objectUrl) {
      URL.revokeObjectURL(state.artifact.objectUrl);
      state.artifact.objectUrl = null;
    }
  }

  function buildArtifactQuery(name, raw = false) {
    const convId = getConversationId(true);
    const qs = new URLSearchParams();
    if (convId) qs.set("conversationId", convId);
    qs.set("name", name);
    if (raw) qs.set("raw", "1");
    const token = params.get("token");
    if (token) qs.set("token", token);
    return `/api/artifact?${qs.toString()}`;
  }

  function appendInlineMarkdown(parent, text) {
    const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
    let lastIndex = 0;
    for (const match of text.matchAll(tokenRe)) {
      const idx = match.index ?? 0;
      if (idx > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, idx)));
      }
      const token = match[0];
      if (token.startsWith("`")) {
        parent.appendChild(el("code", "md-inline-code", token.slice(1, -1)));
      } else if (token.startsWith("**")) {
        parent.appendChild(el("strong", "", token.slice(2, -2)));
      } else {
        const label = token.slice(1, token.indexOf("]("));
        const a = el("a", "md-link", label);
        a.href = match[2];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        parent.appendChild(a);
      }
      lastIndex = idx + token.length;
    }
    if (lastIndex < text.length) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderMarkdownArticle(markdown) {
    const doc = el("article", "md-doc");
    const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        i += 1;
        continue;
      }
      if (/^```/.test(line)) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^```/.test(lines[i])) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        const pre = el("pre", "md-pre");
        pre.appendChild(el("code", "", codeLines.join("\n")));
        doc.appendChild(pre);
        continue;
      }
      const heading = line.match(/^(#{1,4})\s+(.+)$/);
      if (heading) {
        const tag = `h${Math.min(heading[1].length, 4)}`;
        const h = el(tag, "md-heading");
        appendInlineMarkdown(h, heading[2].trim());
        doc.appendChild(h);
        i += 1;
        continue;
      }
      if (/^(?:---|\*\*\*|___)\s*$/.test(line)) {
        doc.appendChild(el("hr", "md-hr"));
        i += 1;
        continue;
      }
      if (/^>\s?/.test(line)) {
        const quote = el("blockquote", "md-quote");
        const quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^>\s?/, ""));
          i += 1;
        }
        const qp = el("p", "");
        appendInlineMarkdown(qp, quoteLines.join(" "));
        quote.appendChild(qp);
        doc.appendChild(quote);
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        const ul = el("ul", "md-list");
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          const li = el("li", "");
          appendInlineMarkdown(li, lines[i].replace(/^\s*[-*]\s+/, ""));
          ul.appendChild(li);
          i += 1;
        }
        doc.appendChild(ul);
        continue;
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        const ol = el("ol", "md-list");
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          const li = el("li", "");
          appendInlineMarkdown(li, lines[i].replace(/^\s*\d+\.\s+/, ""));
          ol.appendChild(li);
          i += 1;
        }
        doc.appendChild(ol);
        continue;
      }
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(?:```|#{1,4}\s|>\s?|\s*[-*]\s+|\s*\d+\.\s+|(?:---|\*\*\*|___)\s*$)/.test(lines[i])
      ) {
        paraLines.push(lines[i].trim());
        i += 1;
      }
      const p = el("p", "md-p");
      appendInlineMarkdown(p, paraLines.join(" "));
      doc.appendChild(p);
    }
    return doc;
  }

  function renderArtifactView() {
    const container = document.getElementById("artifact-view");
    if (!container || !state.artifact) return;
    const art = state.artifact;
    const variants = Array.isArray(art.variants) ? art.variants : [];
    const activeIdx = variants.length > 0 ? Math.min(Math.max(0, art.activeVariantIndex || 0), variants.length - 1) : 0;
    const activeVariant = variants.length > 0 ? variants[activeIdx] : null;
    const activeName = activeVariant?.name || art.name;
    const activeUri = activeVariant?.uri || art.uri;

    const header = el("header", "artifact-header");
    const navRow = el("div", "artifact-nav-row");
    const backBtn = el("button", "back-btn");
    backBtn.type = "button";
    backBtn.id = "back-from-artifact";
    backBtn.dataset.testid = "back-from-artifact";
    backBtn.appendChild(svgIcon("back", 14));
    backBtn.appendChild(el("span", "", "Timeline"));
    backBtn.addEventListener("click", () => switchView("timeline", true));
    navRow.appendChild(backBtn);

    const navActions = el("div", "artifact-nav-actions");
    if (activeUri && typeof window.sidecar?.ui?.toggleAuxPane === "function") {
      const editorBtn = el("button", "artifact-editor-btn", "Open in editor");
      editorBtn.type = "button";
      editorBtn.dataset.testid = "artifact-open-in-editor";
      editorBtn.appendChild(svgIcon("external", 10));
      editorBtn.addEventListener("click", async () => {
        try {
          await window.sidecar.ui.toggleAuxPane({ tabType: "fileView", uri: activeUri });
        } catch {
          showToast(`File path: ${activeName || activeUri}`);
        }
      });
      navActions.appendChild(editorBtn);
    }
    if (art.rawUrl) {
      const rawLink = el("a", "artifact-raw-link");
      rawLink.href = art.rawUrl;
      rawLink.target = "_blank";
      rawLink.rel = "noopener noreferrer";
      rawLink.appendChild(el("span", "", "Open raw"));
      rawLink.appendChild(svgIcon("external", 10));
      navActions.appendChild(rawLink);
    }
    if (navActions.children.length > 0) navRow.appendChild(navActions);
    header.appendChild(navRow);

    const titleRow = el("div", "artifact-title-row");
    titleRow.appendChild(el("h1", "title", art.label || activeName));
    if (activeName) {
      titleRow.appendChild(el("span", "artifact-filename", activeName));
    }
    header.appendChild(titleRow);

    if (variants.length > 1) {
      const bar = el("div", "artifact-variant-bar");
      bar.setAttribute("role", "tablist");
      bar.setAttribute("aria-label", "Visual capture variants");
      bar.dataset.testid = "artifact-variant-bar";
      variants.forEach((v, idx) => {
        const chip = el("button", "artifact-variant-btn", v.variantLabel || v.label || v.name);
        chip.type = "button";
        chip.setAttribute("role", "tab");
        chip.setAttribute("aria-selected", String(idx === activeIdx));
        chip.setAttribute("aria-pressed", String(idx === activeIdx));
        chip.dataset.variantName = v.name;
        chip.addEventListener("click", () => selectArtifactVariant(idx));
        bar.appendChild(chip);
      });
      header.appendChild(bar);
    }

    const body = el("main", "artifact-body");
    if (art.loading) {
      body.appendChild(el("p", "artifact-status", `Opening ${activeName || art.label}...`));
    } else if (art.error) {
      body.appendChild(el("p", "artifact-status error", art.error));
    } else if (art.data?.kind === "markdown") {
      body.appendChild(renderMarkdownArticle(art.data.content));
    } else if (art.data?.kind === "image") {
      const imgSrc = art.objectUrl || art.rawUrl;
      if (imgSrc) {
        const frame = el("div", "artifact-img-frame");
        const img = el("img", "artifact-viewer-img");
        img.src = imgSrc;
        img.alt = activeVariant?.label || art.label || activeName;
        frame.appendChild(img);
        body.appendChild(frame);
      } else {
        body.appendChild(el("p", "artifact-status error", `Could not load image preview for ${activeName}.`));
      }
    } else if (art.data?.kind === "pdf") {
      if (art.rawUrl) {
        const note = el("p", "artifact-status", `PDF preview ready for ${activeName}. `);
        const pdfLink = el("a", "md-link", "Open PDF in browser tab");
        pdfLink.href = art.rawUrl;
        pdfLink.target = "_blank";
        pdfLink.rel = "noopener noreferrer";
        note.appendChild(pdfLink);
        body.appendChild(note);
      } else {
        body.appendChild(el("p", "artifact-status", `Open ${activeName} inside Antigravity to view the PDF.`));
      }
    } else if (art.data) {
      body.appendChild(el("pre", "artifact-viewer-pre", art.data.content || ""));
    }

    container.replaceChildren(header, body);
  }

  function openDossierAtAxis(axisKey = "all", blockingOnly = false) {
    state.dossier.axisTab = axisKey || "all";
    state.dossier.blockingOnly = Boolean(blockingOnly);
    switchView("dossier");
  }

  async function loadArtifactPreview(targetName) {
    if (!targetName || !state.artifact) return;
    const convId = getConversationId(true);
    try {
      const res = await apiFetch("/api/artifact", { conversationId: convId, name: targetName, raw: false });
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(errPayload.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!state.artifact || state.artifact.name !== targetName) return;
      if (data?.kind === "image") {
        const rawRes = await apiFetch("/api/artifact", { conversationId: convId, name: targetName, raw: true });
        if (!rawRes.ok) {
          throw new Error(`HTTP ${rawRes.status}`);
        }
        const blob = await rawRes.blob();
        if (!state.artifact || state.artifact.name !== targetName) return;
        state.artifact.objectUrl = URL.createObjectURL(blob);
      }
      state.artifact.loading = false;
      state.artifact.data = data;
      renderArtifactView();
    } catch (err) {
      if (!state.artifact || state.artifact.name !== targetName) return;
      state.artifact.loading = false;
      state.artifact.error = `Could not open ${targetName} (${err?.message || "request failed"}).`;
      renderArtifactView();
    }
  }

  async function selectArtifactVariant(index) {
    const art = state.artifact;
    const variants = Array.isArray(art?.variants) ? art.variants : [];
    if (index < 0 || index >= variants.length || index === art.activeVariantIndex) return;
    const chosen = variants[index];
    if (!chosen?.name) return;
    releaseArtifactObjectUrl();
    art.activeVariantIndex = index;
    art.name = chosen.name;
    art.uri = chosen.uri || null;
    art.rawUrl = isSdkHost() ? null : buildArtifactQuery(chosen.name, true);
    art.loading = true;
    art.error = null;
    art.data = null;
    renderArtifactView();
    await loadArtifactPreview(chosen.name);
  }

  async function openArtifact(artifact, triggerEl = null) {
    if (!artifact) return;
    if (artifact.id === "review") {
      openDossierAtAxis("all", false);
      return;
    }
    const variants = Array.isArray(artifact.variants) ? artifact.variants : [];
    const hasMultiVariants = variants.length > 1;
    if (!hasMultiVariants && artifact.kind !== "pr" && artifact.uri && typeof window.sidecar?.ui?.toggleAuxPane === "function") {
      try {
        await window.sidecar.ui.toggleAuxPane({ tabType: "fileView", uri: artifact.uri });
        return;
      } catch {
      }
    }
    if (artifact.kind === "pr") {
      if (artifact.uri && /^https?:\/\//i.test(artifact.uri)) {
        window.open(artifact.uri, "_blank", "noopener,noreferrer");
        return;
      }
      showToast(`${artifact.label || artifact.name} has no PR URL yet`);
      return;
    }
    const initial = hasMultiVariants ? variants[0] : artifact;
    const initialName = initial?.name || artifact.name;
    if (!initialName) return;
    releaseArtifactObjectUrl();
    state.artifactReturnEl = triggerEl || document.activeElement;
    const rawUrl = isSdkHost() ? null : buildArtifactQuery(initialName, true);
    state.artifact = {
      label: artifact.label || initialName,
      name: initialName,
      uri: initial?.uri || artifact.uri || null,
      variants,
      activeVariantIndex: 0,
      loading: true,
      error: null,
      data: null,
      rawUrl,
      objectUrl: null,
    };
    switchView("artifact");
    await loadArtifactPreview(initialName);
  }

  async function openTaskLog(job, triggerEl = null) {
    if (!job) return;
    releaseArtifactObjectUrl();
    state.artifactReturnEl = triggerEl || document.activeElement;
    const convId = getConversationId(true);
    const title = job.title || job.summary || job.taskSlug || "Background Task";
    const logName = job.logFile || job.taskSlug || "task";
    let rawUrl = null;
    if (!isSdkHost() && job.logFile) {
      const qs = new URLSearchParams();
      if (convId) qs.set("conversationId", convId);
      qs.set("taskLog", job.logFile);
      qs.set("raw", "1");
      const token = params.get("token");
      if (token) qs.set("token", token);
      rawUrl = `/api/artifact?${qs.toString()}`;
    }
    state.artifact = {
      label: title,
      name: `${logName} · ${job.status || "done"}`,
      uri: null,
      loading: Boolean(job.logFile),
      error: null,
      data: job.logFile
        ? null
        : {
            kind: "text",
            content: job.command ? `$ ${job.command}\n\n(No task log file on disk for ${logName})` : `(No task log file on disk for ${logName})`,
          },
      rawUrl,
      objectUrl: null,
    };
    switchView("artifact");
    if (!job.logFile) return;
    try {
      const res = await apiFetch("/api/artifact", { conversationId: convId, taskLog: job.logFile, raw: false });
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(errPayload.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!state.artifact || state.artifact.label !== title) return;
      const prefix = job.command ? `$ ${job.command}\n${"─".repeat(48)}\n` : "";
      state.artifact.loading = false;
      state.artifact.data = { kind: "text", content: `${prefix}${data?.content || "(empty log)"}` };
      renderArtifactView();
    } catch (err) {
      if (!state.artifact || state.artifact.label !== title) return;
      state.artifact.loading = false;
      state.artifact.error = `Could not open ${logName} (${err?.message || "request failed"}).`;
      renderArtifactView();
    }
  }

  function formatSec(sec) {
    const v = Math.max(0, Math.floor(sec));
    const h = Math.floor(v / 3600);
    const m = Math.floor((v % 3600) / 60);
    const ss = String(v % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }

  function formatElapsedText(isoStart, isoEnd, prefix = "") {
    const startMs = Date.parse(isoStart || "");
    if (!Number.isFinite(startMs)) return prefix ? prefix.trim() : "0:00";
    const endMs = isoEnd ? Date.parse(isoEnd) : Date.now();
    const sec = Number.isFinite(endMs) ? (endMs - startMs) / 1000 : 0;
    return `${prefix}${formatSec(sec)}`;
  }

  function formatCountdownText(isoNext, prefix = "") {
    const nextMs = Date.parse(isoNext || "");
    if (!Number.isFinite(nextMs)) return "";
    const diff = (nextMs - Date.now()) / 1000;
    if (diff <= 0) return `${prefix}due`;
    return `${prefix}${formatSec(diff)}`;
  }

  function tickTimers() {
    if (document.hidden || state.view !== "timeline") return;
    const nodes = document.querySelectorAll("[data-timer-kind]");
    for (const node of nodes) {
      const kind = node.dataset.timerKind;
      const prefix = node.dataset.timerPrefix || "";
      if (kind === "elapsed") {
        node.textContent = formatElapsedText(node.dataset.startedAt, node.dataset.completedAt, prefix);
      } else if (kind === "countdown") {
        const nextAt = node.dataset.nextAt || "";
        const txt = formatCountdownText(nextAt, prefix);
        node.textContent = txt;
        const nextMs = Date.parse(nextAt);
        if (Number.isFinite(nextMs) && nextMs <= Date.now() && !state.pulsedTimers.has(nextAt)) {
          state.pulsedTimers.add(nextAt);
        }
      }
    }
  }

  function cancelHidePopover() {
    if (state.popoverHideTimer) {
      clearTimeout(state.popoverHideTimer);
      state.popoverHideTimer = null;
    }
  }

  function hideCommandPopover() {
    cancelHidePopover();
    const pop = document.getElementById("cmd-popover");
    if (!pop) return;
    pop.classList.add("hidden");
    pop.replaceChildren();
    if (state.popoverAnchor) {
      state.popoverAnchor.removeAttribute("aria-describedby");
      state.popoverAnchor = null;
    }
  }

  function scheduleHidePopover() {
    cancelHidePopover();
    state.popoverHideTimer = setTimeout(hideCommandPopover, 180);
  }

  function lookupCommandMeta(snap, command) {
    const sections = [snap?.setup, ...(snap?.stages || [])];
    for (const sec of sections) {
      if (!sec) continue;
      for (const list of [sec.commands, sec.autoSubCommands, sec.moreCommands]) {
        const found = list?.find((c) => c.command === command);
        if (found) return found;
      }
    }
    const doc = window.ASTACK_CATALOG?.commandDocs?.[command];
    if (!doc) return null;
    const invocable = doc.invocable !== false;
    return { command, invocable, copyText: invocable ? command : null, ...doc };
  }

  function positionCommandPopover(pop, anchorEl) {
    const pad = 12;
    const anchorRect = anchorEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const maxLeft = Math.max(pad, window.innerWidth - popRect.width - pad);
    const left = Math.min(Math.max(pad, anchorRect.left), maxLeft);
    const fitsBelow = anchorRect.bottom + 6 + popRect.height <= window.innerHeight - pad;
    const top = fitsBelow
      ? anchorRect.bottom + 6
      : Math.max(pad, anchorRect.top - popRect.height - 6);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function showCommandPopover(anchorEl, item) {
    if (!item?.description) return;
    const pop = document.getElementById("cmd-popover");
    if (!pop) return;
    cancelHidePopover();
    if (state.popoverAnchor && state.popoverAnchor !== anchorEl) {
      state.popoverAnchor.removeAttribute("aria-describedby");
    }
    state.popoverAnchor = anchorEl;
    anchorEl.setAttribute("aria-describedby", "cmd-popover");

    const head = el("div", "cmd-popover-head");
    head.appendChild(el("span", "cmd-popover-name", item.command));
    if (item.invocable === false) {
      const kindLabel = item.kind === "agent" ? "internal agent" : item.kind === "script" ? "internal script" : "internal";
      head.appendChild(el("span", "cmd-popover-kind", kindLabel));
    }
    if (typeof item.docsUrl === "string" && item.docsUrl.startsWith(DOCS_URL_PREFIX)) {
      const link = el("a", "cmd-popover-doc");
      link.href = item.docsUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.appendChild(el("span", "", "Docs"));
      link.appendChild(svgIcon("external", 11));
      head.appendChild(link);
    }

    const footText = item.invocable === false
      ? (item.invokedBy ? `Runs automatically via ${item.invokedBy} (not a slash command)` : "Internal step (not a slash command)")
      : `Click to copy and focus chat (${PASTE_SHORTCUT})`;

    pop.replaceChildren(
      head,
      el("p", "cmd-popover-desc", item.description),
      el("div", "cmd-popover-foot", footText),
    );
    pop.classList.remove("hidden");
    positionCommandPopover(pop, anchorEl);
  }

  function showStatusPopover(anchorEl, title, statusText, mode, description) {
    if (!description) return;
    const pop = document.getElementById("cmd-popover");
    if (!pop) return;
    cancelHidePopover();
    if (state.popoverAnchor && state.popoverAnchor !== anchorEl) {
      state.popoverAnchor.removeAttribute("aria-describedby");
    }
    state.popoverAnchor = anchorEl;
    anchorEl.setAttribute("aria-describedby", "cmd-popover");

    const head = el("div", "cmd-popover-head");
    head.appendChild(el("span", "cmd-popover-name", title));
    if (statusText) {
      head.appendChild(el("span", `cmd-popover-status ${mode}`, statusText));
    }

    pop.replaceChildren(head, el("p", "cmd-popover-desc", description));
    pop.classList.remove("hidden");
    positionCommandPopover(pop, anchorEl);
  }

  function attachStatusPopover(elNode, title, statusText, mode, description) {
    if (!description) return;
    elNode.addEventListener("mouseenter", () => showStatusPopover(elNode, title, statusText, mode, description));
    elNode.addEventListener("mouseleave", scheduleHidePopover);
    elNode.addEventListener("focus", () => showStatusPopover(elNode, title, statusText, mode, description));
    elNode.addEventListener("blur", scheduleHidePopover);
  }

  function attachCommandPopover(elNode, item) {
    if (!item?.description) return;
    elNode.addEventListener("mouseenter", () => showCommandPopover(elNode, item));
    elNode.addEventListener("mouseleave", () => {
      if (state.suppressedPopoverEl === elNode) state.suppressedPopoverEl = null;
      scheduleHidePopover();
    });
    elNode.addEventListener("focus", () => {
      if (state.suppressedPopoverEl === elNode) {
        state.suppressedPopoverEl = null;
        return;
      }
      showCommandPopover(elNode, item);
    });
    elNode.addEventListener("blur", () => {
      if (state.suppressedPopoverEl === elNode) state.suppressedPopoverEl = null;
      scheduleHidePopover();
    });
  }

  function wireCommandAction(node, itemOrText, stopPropagation = true) {
    const displayCmd = typeof itemOrText === "string" ? itemOrText : itemOrText?.command ?? "";
    const item = typeof itemOrText === "object" && itemOrText !== null ? itemOrText : null;
    if (item?.description) {
      node.setAttribute("aria-label", `Copy ${displayCmd}`);
      attachCommandPopover(node, item);
    } else if (displayCmd) {
      node.title = `Copy ${displayCmd}`;
    }
    node.addEventListener("click", (ev) => {
      if (stopPropagation) ev.stopPropagation();
      copyCommand(item || displayCmd, node);
    });
  }

  function buildCommandChip(item, classNameOverride) {
    const cls = classNameOverride || (item.optional ? `chip optional ${item.state}` : `chip ${item.state}`);
    const chip = el("button", cls);
    chip.type = "button";
    wireCommandAction(chip, item);
    if (item.state === "done") {
      const ic = svgIcon("check-sm", 11);
      ic.classList.add("chip-icon");
      chip.appendChild(ic);
    } else if (item.state === "stale") {
      const ic = svgIcon("warn", 11);
      ic.classList.add("chip-icon");
      chip.appendChild(ic);
    } else if (item.state === "active") {
      const dot = el("span", "chip-active-dot");
      dot.setAttribute("aria-hidden", "true");
      chip.appendChild(dot);
    }
    chip.appendChild(el("span", "", item.command));
    return chip;
  }

  function appendSubCommands(container, sectionId, autoSubCommands, moreCommands) {
    if (Array.isArray(autoSubCommands) && autoSubCommands.length > 0) {
      const subWrap = el("div", "subcmd-section");
      const beastOn = isBeastActive(state.snap, state.snap?.trust?.scopeKind === "non_repo");
      const labelText = beastOn && autoSubCommands.some((s) => s.ran) ? "Ran automatically" : "Triggered automatically";
      subWrap.appendChild(el("div", "subcmd-label", labelText));
      const subList = el("div", "subcmd-list");
      for (const sub of autoSubCommands) {
        if (sub.invocable === false) {
          const pill = el("span", sub.ran ? "subcmd-pill is-internal ran" : "subcmd-pill is-internal");
          pill.tabIndex = 0;
          pill.setAttribute("role", "status");
          pill.dataset.kind = sub.kind || "script";
          attachCommandPopover(pill, sub);
          if (sub.ran) {
            const ic = svgIcon("check-sm", 11);
            ic.classList.add("chip-icon");
            pill.appendChild(ic);
          } else {
            pill.appendChild(el("span", "subcmd-dot", "·"));
          }
          pill.appendChild(el("span", "", sub.command));
          pill.appendChild(el("span", "subcmd-tag", sub.kind === "agent" ? "agent" : "script"));
          subList.appendChild(pill);
        } else {
          const pill = el("button", sub.ran ? "subcmd-pill ran" : "subcmd-pill");
          pill.type = "button";
          wireCommandAction(pill, sub);
          if (sub.ran) {
            const ic = svgIcon("check-sm", 11);
            ic.classList.add("chip-icon");
            pill.appendChild(ic);
          } else {
            pill.appendChild(el("span", "subcmd-dot", "·"));
          }
          pill.appendChild(el("span", "", sub.command));
          subList.appendChild(pill);
        }
      }
      subWrap.appendChild(subList);
      container.appendChild(subWrap);
    }

    if (Array.isArray(moreCommands) && moreCommands.length > 0) {
      const isMoreOpen = state.moreExpanded.has(sectionId);
      const ranCount = moreCommands.filter((c) => c.state === "done").length;
      const moreWrap = el("div", "more-section");
      const toggle = el("button", "more-toggle");
      toggle.type = "button";
      toggle.dataset.testid = `more-toggle-${sectionId}`;
      toggle.setAttribute("aria-expanded", String(isMoreOpen));
      const chev = svgIcon("chevron", 12);
      chev.classList.add("chev");
      toggle.appendChild(chev);
      toggle.appendChild(el("span", "", `More commands (${moreCommands.length})`));
      if (ranCount > 0) {
        toggle.appendChild(el("span", "more-ran", `· ${ranCount} ran`));
      }
      toggle.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (state.moreExpanded.has(sectionId)) state.moreExpanded.delete(sectionId);
        else state.moreExpanded.add(sectionId);
        render(state.snap);
      });
      moreWrap.appendChild(toggle);

      if (isMoreOpen) {
        const moreChips = el("div", "more-chips");
        moreChips.dataset.testid = `more-chips-${sectionId}`;
        for (const item of moreCommands) {
          moreChips.appendChild(buildCommandChip(item));
        }
        moreWrap.appendChild(moreChips);
      }
      container.appendChild(moreWrap);
    }
  }

  function applyLiveStatus(snap) {
    const live = document.getElementById("live");
    const liveMode = !snap.hasConversation ? "idle" : snap.liveState;
    live.className = `live ${liveMode}`;
    live.title = snap.liveLabel || "";
    document.getElementById("live-label").textContent = snap.liveLabel;
  }

  function selectPrimaryRunningStage(stages, liveIds = null) {
    if (!Array.isArray(stages) || stages.length === 0) return null;
    const liveSet = Array.isArray(liveIds) ? new Set(liveIds) : null;
    const matching = stages.filter((s) => (liveSet ? liveSet.has(s.id) : s.railState === "running"));
    if (matching.length === 0) return null;
    const unfinished = matching.filter((s) => s.status !== "done");
    const pool = unfinished.length > 0 ? unfinished : matching;
    return pool[pool.length - 1];
  }

  function stageStatusLabel(stage, stages) {
    const rs = stage?.railState;
    if (rs === "running") return { text: "Running", cls: "running" };
    if (rs === "done") return { text: "Done", cls: "done" };
    if (rs === "yourturn") return { text: "Your turn", cls: "yourturn" };
    if (rs === "stale") {
      return { text: "Needs re-run", cls: "stale" };
    }
    if (rs === "error") return { text: "Escalated", cls: "error" };
    if (rs === "queued") {
      const idx = Array.isArray(stages) ? stages.findIndex((s) => s.id === stage.id) : -1;
      const earlierBusy =
        idx > 0 &&
        stages
          .slice(0, idx)
          .some((s) => s.status !== "done" && (s.railState === "running" || s.railState === "yourturn"));
      if (earlierBusy) return { text: "Queued", cls: "queued" };
      if (stage?.id === "build" && stage.status === "active") {
        const editsDone = stage.subChecks?.some((c) => c.id === "edits" && c.status === "done");
        const cleanSub = stage.subChecks?.find((c) => c.id === "clean");
        const cleanPendingRequired = cleanSub?.status === "pending" && !cleanSub?.optional;
        const cleanDoneOrOptional =
          cleanSub?.status === "done" || (cleanSub?.status === "pending" && Boolean(cleanSub?.optional));
        const verifyStatus = stage.subChecks?.find((c) => c.id === "verify")?.status;
        if (editsDone && verifyStatus === "done" && cleanPendingRequired) {
          return { text: "Cleanup left", cls: "queued" };
        }
        if (editsDone && cleanDoneOrOptional && verifyStatus === "pending") {
          return { text: "Verify left", cls: "queued" };
        }
        if (editsDone && cleanPendingRequired && verifyStatus === "pending") {
          return { text: "2 steps left", cls: "queued" };
        }
        return { text: "In progress", cls: "queued" };
      }
      if (stage?.status === "active") return { text: "In progress", cls: "queued" };
      return { text: "Idle", cls: "queued" };
    }
    if (rs === "suggested") return { text: "Suggested", cls: "muted" };
    if (rs === "skipped") {
      return { text: stage?.skippedReason === "earlier" ? "Earlier" : "Skipped", cls: "faint" };
    }
    return null;
  }

  function prefillAskBar(question) {
    const input = document.getElementById("astk-btw");
    if (!input) return;
    if (state.view !== "timeline") switchView("timeline");
    input.value = question;
    input.focus();
  }

  function makeSubAccordionHeader(key, iconName, titleText, metaNode, isAccent = false, defaultOpen = false) {
    const isOpen = state.subExpanded[key] !== undefined ? Boolean(state.subExpanded[key]) : Boolean(defaultOpen);
    const btn = el("button", isAccent ? "sub-accordion-btn is-accent" : "sub-accordion-btn");
    btn.type = "button";
    btn.setAttribute("aria-expanded", String(isOpen));
    const icWrap = el("span", "sub-accordion-icon");
    if (isAccent) icWrap.style.color = "currentColor";
    icWrap.appendChild(svgIcon(iconName, 13));
    btn.appendChild(icWrap);
    btn.appendChild(el("span", "sub-accordion-title", titleText));
    if (metaNode) btn.appendChild(metaNode);
    const chev = svgIcon("chevron", 12);
    chev.classList.add("chev");
    btn.appendChild(chev);
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      state.subExpanded[key] = !isOpen;
      render(state.snap);
    });
    return { btn, isOpen };
  }

  function buildStageSubagentsSection(stageId, act) {
    const stageSubagents = (act?.subagents || []).filter((a) => (a.stageId || "build") === stageId);
    if (stageSubagents.length === 0) return null;

    const testId = `stage-subagents-${stageId}`;
    const wrap = el("div", state.highlightTarget === testId ? "subagents-section is-highlighted" : "subagents-section");
    wrap.dataset.testid = testId;

    const runningN = stageSubagents.filter((a) => a.status === "running").length;
    const failedN = stageSubagents.filter((a) => a.status === "failed").length;
    const doneN = stageSubagents.filter((a) => a.status === "done").length;
    const metaText =
      runningN > 0
        ? `${runningN}/${stageSubagents.length} running`
        : failedN > 0
          ? `${doneN} done, ${failedN} failed`
          : `${doneN} done`;
    const meta = el("span", "sub-accordion-meta", metaText);
    const { btn, isOpen } = makeSubAccordionHeader(
      `subagents:${stageId}`,
      "orbit",
      "Subagents",
      meta,
      false,
      runningN > 0,
    );
    btn.dataset.testid = `accordion-subagents-${stageId}`;
    wrap.appendChild(btn);

    if (isOpen) {
      const ul = el("ul", "sub-accordion-list");
      stageSubagents.forEach((a, idx) => {
        const rowKey = a.id || `${stageId}-${idx}`;
        const childConvId = typeof a.childConvId === "string" ? a.childConvId.trim() : "";
        const displayName = String(a.role || a.type || "Subagent").trim();
        const desc = String(a.task || "").trim();
        const hasDesc = Boolean(desc && desc.toLowerCase() !== displayName.toLowerCase());

        const li = el("li", childConvId ? "sub-row is-subagent is-clickable" : "sub-row is-subagent");
        li.dataset.testid = `subagent-row-${rowKey}`;
        if (childConvId) li.dataset.childConvId = childConvId;

        const head = el("div", "sub-row-head");
        const dw = el("span", "sub-row-dot-wrap");
        if (a.status === "done") {
          const chk = svgIcon("check-sm", 10);
          chk.style.color = "var(--tl-done)";
          dw.appendChild(chk);
        } else if (a.status === "failed") {
          const errIc = svgIcon("warn", 10);
          errIc.style.color = "var(--tl-error)";
          dw.appendChild(errIc);
        } else {
          dw.appendChild(el("span", "sub-row-dot active"));
        }

        const titleEl = el("span", "sub-row-title", displayName);
        if (!childConvId) titleEl.title = displayName;

        const timerEl = el("span", "sub-row-timer", formatElapsedText(a.startedAt, a.completedAt));
        if (a.status === "running" && a.startedAt) {
          timerEl.dataset.timerKind = "elapsed";
          timerEl.dataset.startedAt = a.startedAt;
        }

        const rowTarget = childConvId ? el("button", "sub-row-open-btn") : head;
        if (childConvId) {
          rowTarget.type = "button";
          rowTarget.dataset.testid = `subagent-open-${rowKey}`;
          rowTarget.setAttribute("aria-label", `Open subagent ${displayName}`);
          rowTarget.title = hasDesc ? `${displayName}\n${desc}\nClick to open` : `Open ${displayName}`;
          rowTarget.addEventListener("click", (ev) => {
            ev.stopPropagation();
            openSubagentConversation(childConvId, displayName);
          });
        }

        rowTarget.appendChild(dw);
        rowTarget.appendChild(titleEl);
        if (a.type && a.type !== "self" && a.type.toLowerCase() !== displayName.toLowerCase()) {
          rowTarget.appendChild(el("span", "sub-row-badge", a.type));
        }
        if (a.workspace && a.workspace !== "inherit") {
          rowTarget.appendChild(el("span", "sub-row-badge", a.workspace));
        }
        rowTarget.appendChild(timerEl);

        if (childConvId) {
          const chev = svgIcon("chevron", 10);
          chev.classList.add("sub-row-chev");
          rowTarget.appendChild(chev);
          head.appendChild(rowTarget);
        }

        appendAskButton(head, `What is ${displayName} finding?`, `Ask /btw about ${displayName}`);
        li.appendChild(head);

        if (hasDesc) {
          const descEl = el("div", "sub-row-desc", desc);
          if (!childConvId) descEl.title = desc;
          li.appendChild(descEl);
        }
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
    }

    return wrap;
  }

  function appendAskButton(row, question, ariaLabel) {
    const askBtn = el("button", "row-ask-btn");
    askBtn.type = "button";
    askBtn.setAttribute("aria-label", ariaLabel);
    askBtn.title = "Ask /btw";
    askBtn.appendChild(svgIcon("fork", 12));
    askBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      prefillAskBar(question);
    });
    row.appendChild(askBtn);
  }

  function buildSubChecksBar(stage) {
    const subChecks = stage.subChecks || [];
    if (subChecks.length === 0) return null;
    const segGrid = el("div", subChecks.length === 2 ? "progress-segments is-two" : "progress-segments");
    segGrid.setAttribute("role", "list");
    segGrid.setAttribute("aria-label", "Progress");
    let activeAssigned = false;
    for (const sub of subChecks) {
      const seg = el("div", "progress-seg");
      seg.setAttribute("role", "listitem");
      let mode = sub.status;
      if (mode === "pending" && stage.status === "active" && !activeAssigned && stage.id !== "plan") {
        mode = "run";
        activeAssigned = true;
      }
      const bar = el("span", `progress-seg-bar ${mode}`);
      if (mode === "run") bar.classList.add("pulse");
      const title = sub.label.charAt(0).toUpperCase() + sub.label.slice(1);
      const labelText =
        mode === "done"
          ? `✓ ${title}`
          : mode === "stale"
            ? `! ${title}`
            : mode === "run"
              ? `${title}…`
              : mode === "optional"
                ? `${title} (opt)`
                : title;
      const statusText =
        mode === "done"
          ? "Done"
          : mode === "stale"
            ? "Stale"
            : mode === "run"
              ? "In progress"
              : mode === "optional"
                ? "Optional"
                : "Pending";
      if (sub.detail) {
        seg.tabIndex = 0;
        attachStatusPopover(seg, title, statusText, mode, sub.detail);
      }
      seg.appendChild(bar);
      seg.appendChild(el("span", `progress-seg-label ${mode}`, labelText));
      segGrid.appendChild(seg);
    }
    return segGrid;
  }

  function buildBuildStageDetail(stage, snap) {
    const detail = el("div", "detail");
    const act = snap.activity || {};

    const subChecks = stage.subChecks || [];
    const segGrid = buildSubChecksBar(stage);
    if (segGrid) detail.appendChild(segGrid);

    if (stage.status === "active" && stage.railState !== "running") {
      const editsDone = subChecks.some((c) => c.id === "edits" && c.status === "done");
      const pendingSubs = subChecks.filter((c) => c.status === "pending" && c.id !== "edits" && !c.optional);
      if (editsDone && pendingSubs.length > 0) {
        const callout = el("div", "subcheck-callout is-info");
        callout.dataset.testid = "build-remaining-callout";
        const msgRow = el("div", "subcheck-callout-msg");
        const dot = el("span", "status-banner-dot");
        dot.style.marginTop = "4px";
        dot.setAttribute("aria-hidden", "true");
        msgRow.append(dot, el("span", "", `Still left in Build & Prove: ${pendingSubs.map((s) => s.detail).join(" ")}`));
        callout.appendChild(msgRow);

        const actionCmds = [];
        if (pendingSubs.some((s) => s.id === "clean")) actionCmds.push("/deslop", "/no-comments");
        if (pendingSubs.some((s) => s.id === "verify")) actionCmds.push("/astack-mode");
        if (actionCmds.length > 0) {
          const actionRow = el("div", "subcheck-callout-actions");
          for (const cmd of actionCmds) {
            const meta = lookupCommandMeta(snap, cmd);
            const btn = el("button", "subcmd-pill");
            btn.type = "button";
            btn.appendChild(el("span", "", cmd));
            wireCommandAction(btn, meta ? { ...meta, command: cmd } : cmd);
            actionRow.appendChild(btn);
          }
          callout.appendChild(actionRow);
        }
        detail.appendChild(callout);
      }
    }
    const accGroup = el("div", "accordion-group");
    const swarm = act.swarm || {};
    if (swarm.active || (swarm.members && swarm.members.length > 0)) {
      const wrap = el("div", state.highlightTarget === "accordion-swarm" ? "subagents-section is-highlighted" : "");
      const meta = el("span", "sub-accordion-meta", `${swarm.workingCount || 0} of ${swarm.totalCount || 0} working`);
      const { btn, isOpen } = makeSubAccordionHeader("swarm", "swarm", "Swarm", meta);
      btn.dataset.testid = "accordion-swarm";
      wrap.appendChild(btn);
      if (isOpen) {
        const ul = el("ul", "sub-accordion-list");
        for (const m of swarm.members || []) {
          const li = el("li", "sub-row");
          const dw = el("span", "sub-row-dot-wrap");
          const dotCls = m.role === "verifier" ? "sub-row-dot ring" : "sub-row-dot";
          const d = el("span", m.status === "working" ? `${dotCls} active` : dotCls);
          dw.appendChild(d);
          li.appendChild(dw);
          li.appendChild(el("span", "sub-row-name", m.name));
          li.appendChild(el("span", "sub-row-task", m.task));
          li.appendChild(el("span", m.status === "working" ? "sub-row-stat active" : "sub-row-stat", m.status));
          appendAskButton(li, `What is ${m.name} working on right now?`, `Ask /btw about ${m.name}`);
          ul.appendChild(li);
        }
        wrap.appendChild(ul);
      }
      accGroup.appendChild(wrap);
    }

    const buildSubagentsEl = buildStageSubagentsSection("build", act);
    if (buildSubagentsEl) {
      accGroup.appendChild(buildSubagentsEl);
    }

    const goal = act.goal || {};
    const teamwork = act.teamwork || {};
    if (goal.detected || teamwork.detected) {
      const wrap = el("div", "");
      const labelTitle = goal.detected ? "Goal" : "Teamwork";
      const meta = el("span", "sub-accordion-meta");
      if (goal.active && goal.startedAt) {
        meta.textContent = formatElapsedText(goal.startedAt, null, "active ");
        meta.dataset.timerKind = "elapsed";
        meta.dataset.startedAt = goal.startedAt;
        meta.dataset.timerPrefix = "active ";
      } else {
        meta.textContent = goal.completed ? "completed" : "active";
      }
      const { btn, isOpen } = makeSubAccordionHeader("goal", goal.detected ? "loop" : "milestone", labelTitle, meta);
      btn.dataset.testid = "accordion-goal";
      wrap.appendChild(btn);
      if (isOpen) {
        const note = el("p", "goal-detail-note");
        const predText = goal.predicate || "Keeps working until verified checks pass.";
        note.appendChild(document.createTextNode(predText));
        if (goal.checkInNextAt) {
          note.appendChild(document.createTextNode(" Next check-in "));
          const cd = el("span", "", formatCountdownText(goal.checkInNextAt));
          cd.dataset.timerKind = "countdown";
          cd.dataset.nextAt = goal.checkInNextAt;
          note.appendChild(cd);
          note.appendChild(document.createTextNode("."));
        }
        wrap.appendChild(note);
      }
      accGroup.appendChild(wrap);
    }

    const menuItems = window.ASTACK_CATALOG?.delegateGuide?.delegateMenu || [];
    const runningSet = new Set();
    if (swarm.active) runningSet.add("swarm");
    if (goal.active) runningSet.add("goal");
    if (act.boost?.active) runningSet.add("boost");
    if (act.workflow?.active) runningSet.add("rw");
    if (act.teamwork?.active) runningSet.add("teamwork");
    if ((act.schedules || []).some((s) => s.active)) runningSet.add("schedule");
    const filteredMenu = menuItems.filter((item) => !runningSet.has(item.id));

    if (filteredMenu.length > 0) {
      const moreMenuWrap = el("div", "");
      const { btn, isOpen } = makeSubAccordionHeader("more", "plus", "Delegate more work", null, true);
      btn.dataset.testid = "delegate-more-toggle";
      moreMenuWrap.appendChild(btn);
      if (isOpen) {
        const list = el("div", "delegate-menu-list");
        list.dataset.testid = "delegate-more-menu";
        list.appendChild(el("p", "delegate-menu-caption", "Pick one to copy a ready prompt, then paste it in the chat."));
        for (const item of filteredMenu) {
          const row = el("button", "delegate-menu-row");
          row.type = "button";
          const docMeta = lookupCommandMeta(snap, item.command);
          if (docMeta) {
            attachCommandPopover(row, docMeta);
          }
          const ic = el("span", "delegate-menu-icon");
          ic.appendChild(svgIcon(item.icon, 13));
          row.appendChild(ic);
          row.appendChild(el("span", "delegate-menu-cmd", item.command));
          row.appendChild(el("span", "delegate-menu-desc", item.summary));
          const cp = el("span", "delegate-menu-copy");
          cp.appendChild(svgIcon("copy", 12));
          row.appendChild(cp);
          row.addEventListener("click", (ev) => {
            ev.stopPropagation();
            copyCommand({ command: item.command, copyText: item.prompt }, row, true);
          });
          list.appendChild(row);
        }
        const guideBtn = el("button", "delegate-menu-guide");
        guideBtn.type = "button";
        guideBtn.dataset.testid = "delegate-more-guide-link";
        guideBtn.appendChild(el("span", "", "All commands in the Guide"));
        guideBtn.appendChild(svgIcon("chevron", 10));
        guideBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          switchView("delegate");
        });
        list.appendChild(guideBtn);
        moreMenuWrap.appendChild(list);
      }
      accGroup.appendChild(moreMenuWrap);
    }

    detail.appendChild(accGroup);
    detail.appendChild(buildCommandChips(stage.commands));
    appendStageTail(detail, stage);
    return detail;
  }

  function formatSecondarySummary(counts, fallbackCount) {
    if (!counts) return `${fallbackCount} more`;
    const parts = [];
    if (counts.blockers > 0) parts.push(`${counts.blockers} blocker${counts.blockers === 1 ? "" : "s"}`);
    if (counts.gates > 0) parts.push(`${counts.gates} review gate${counts.gates === 1 ? "" : "s"}`);
    if (counts.notes > 0) parts.push(`${counts.notes} note${counts.notes === 1 ? "" : "s"}`);
    return parts.join(", ") || `${fallbackCount} more`;
  }

  function buildRiskCard(snap, stage) {
    const ra = snap.trust.riskAssessment;
    const rp = snap.trust.riskPresentation || null;
    const cardTone = rp?.tone
      ? rp.tone === "done"
        ? "risk-card is-done"
        : rp.tone === "err"
          ? "risk-card is-err"
          : rp.tone === "warn"
            ? "risk-card is-warn"
            : "risk-card"
      : ra.residual === "blocked"
        ? "risk-card is-err"
        : ra.residual !== "low"
          ? "risk-card is-warn"
          : "risk-card";
    const rc = el("div", cardTone);
    rc.dataset.testid = "timeline-risk-card";

    const head = el("div", "risk-card-head");
    const headLeft = el("div", "risk-card-head-left");
    headLeft.appendChild(el("span", "risk-card-dot"));
    const lead = el("p", "risk-card-lead");
    const headlineText = rp?.headline || ra.summary || `${ra.residual} risk (R ${(ra.score ?? 0).toFixed(2)})`;
    const riskMarker = " · Risk ";
    const markerIdx = headlineText.indexOf(riskMarker);
    if (markerIdx >= 0) {
      lead.appendChild(document.createTextNode(headlineText.slice(0, markerIdx)));
      lead.appendChild(el("span", "risk-card-score", headlineText.slice(markerIdx)));
    } else {
      lead.textContent = headlineText;
    }
    headLeft.appendChild(lead);
    head.appendChild(headLeft);

    const primaryFix = rp?.primaryFix || null;
    if (primaryFix && rp?.mode !== "resolved_merged") {
      const blockers = rp?.counts?.blockers ?? 0;
      const gates = rp?.counts?.gates ?? 0;
      const counterText =
        blockers > 1
          ? `1 of ${blockers} blockers`
          : blockers === 1 && gates > 0
            ? "1 blocker"
            : "";
      if (counterText) {
        head.appendChild(el("span", "risk-card-counter", counterText));
      }
    }
    rc.appendChild(head);

    if (primaryFix && rp?.mode !== "resolved_merged") {
      const issueRow = el("div", "risk-card-issue");
      const issueTitle = el("p", "risk-card-issue-title", primaryFix.title);
      issueTitle.dataset.testid = "risk-card-issue-title";
      issueRow.appendChild(issueTitle);
      const fixFiles = Array.isArray(primaryFix.files) ? primaryFix.files : [];
      if (fixFiles.length > 0) {
        const filesBtn = el("button", "risk-card-files-btn", `${fixFiles.length} file${fixFiles.length === 1 ? "" : "s"}`);
        filesBtn.type = "button";
        filesBtn.dataset.testid = "risk-card-files-toggle";
        filesBtn.setAttribute("aria-expanded", String(Boolean(state.riskCardExpanded.files)));
        filesBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          state.riskCardExpanded.files = !state.riskCardExpanded.files;
          render(state.snap);
        });
        issueRow.appendChild(filesBtn);
      }
      rc.appendChild(issueRow);

      if (state.riskCardExpanded.files && fixFiles.length > 0) {
        const filesList = el("div", "risk-card-files-list");
        filesList.dataset.testid = "risk-card-files-list";
        for (const f of fixFiles) {
          const fBtn = el("button", "risk-card-file-btn", f);
          fBtn.type = "button";
          fBtn.setAttribute("aria-label", `Copy path ${f}`);
          fBtn.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            const ok = await writeClipboard(f);
            showToast(ok ? `Path copied: ${f}` : f);
          });
          filesList.appendChild(fBtn);
        }
        rc.appendChild(filesList);
      }

      const tray = el("div", "risk-card-tray");
      const trayInner = el("div", "risk-card-tray-inner");
      const trayTop = el("div", "risk-card-tray-top");
      const cmdCode = el("code", "risk-card-cmd", primaryFix.command);
      cmdCode.dataset.testid = "risk-card-command";
      trayTop.appendChild(cmdCode);

      const copyBtn = el("button", "risk-card-copy-btn");
      copyBtn.type = "button";
      copyBtn.dataset.testid = "risk-card-copy-prompt";
      const copyLabel = el("span", "risk-card-copy-label", "Copy prompt");
      const copyIc = el("span", "risk-card-copy-ic");
      copyIc.setAttribute("aria-hidden", "true");
      copyIc.appendChild(svgIcon("external", 10));
      copyBtn.append(copyLabel, copyIc);
      copyBtn.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const ok = await copyCommand({ command: primaryFix.command, copyText: primaryFix.prompt || primaryFix.command }, copyBtn, true);
        if (!ok) return;
        if (copyBtn._labelTimer) clearTimeout(copyBtn._labelTimer);
        copyLabel.textContent = "Copied";
        copyBtn._labelTimer = setTimeout(() => {
          copyLabel.textContent = "Copy prompt";
          copyBtn._labelTimer = null;
        }, 1400);
      });
      trayTop.appendChild(copyBtn);
      trayInner.appendChild(trayTop);

      if (primaryFix.summary) {
        trayInner.appendChild(el("p", "risk-card-tray-summary", primaryFix.summary));
      }
      tray.appendChild(trayInner);
      rc.appendChild(tray);
    } else if (rp?.nextHint) {
      rc.appendChild(el("p", "risk-card-next", rp.nextHint));
    }

    const secondaryItems = Array.isArray(rp?.secondaryItems) ? rp.secondaryItems : [];
    const rollbackCmd = rp?.rollbackCommand || (ra.rollback?.kind && ra.rollback.kind !== "none" ? ra.rollback.plan : null);
    const showOutcome = Boolean(
      snap.trust.enrolled &&
      snap.fullHeadSha &&
      (rp?.mode === "resolved_merged" || stage.status === "waiting_gate" || stage.status === "done"),
    );

    if (secondaryItems.length > 0 || rollbackCmd || showOutcome) {
      const footer = el("div", "risk-card-footer");
      const footerBar = el("div", "risk-card-footer-bar");
      const footerLeft = el("div", "risk-card-footer-left");

      if (secondaryItems.length > 0) {
        const isMoreOpen = Boolean(state.riskCardExpanded.more);
        const moreBtn = el("button", isMoreOpen ? "risk-card-footer-toggle is-open" : "risk-card-footer-toggle");
        moreBtn.type = "button";
        moreBtn.dataset.testid = "risk-card-more-toggle";
        moreBtn.setAttribute("aria-expanded", String(isMoreOpen));
        moreBtn.appendChild(el("span", "", formatSecondarySummary(rp?.secondaryCounts, secondaryItems.length)));
        const chev = svgIcon("chevron", 10);
        chev.classList.add("risk-card-footer-chev");
        moreBtn.appendChild(chev);
        moreBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          state.riskCardExpanded.more = !state.riskCardExpanded.more;
          render(state.snap);
        });
        footerLeft.appendChild(moreBtn);
      }

      if (showOutcome) {
        const isOutOpen = Boolean(state.riskCardExpanded.outcome);
        const outBtn = el("button", isOutOpen ? "risk-card-footer-toggle is-open" : "risk-card-footer-toggle", "Record outcome");
        outBtn.type = "button";
        outBtn.dataset.testid = "risk-card-outcome-toggle";
        outBtn.setAttribute("aria-expanded", String(isOutOpen));
        outBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          state.riskCardExpanded.outcome = !state.riskCardExpanded.outcome;
          render(state.snap);
        });
        footerLeft.appendChild(outBtn);
      }

      footerBar.appendChild(footerLeft);

      if (rollbackCmd) {
        const rbDetails = el("details", "risk-card-rollback-details");
        rbDetails.dataset.testid = "risk-card-rollback";
        if (state.riskCardExpanded.rollback) rbDetails.open = true;
        rbDetails.addEventListener("toggle", () => {
          state.riskCardExpanded.rollback = rbDetails.open;
        });
        rbDetails.appendChild(el("summary", "risk-card-rollback-sum", "Rollback"));
        const rbBody = el("div", "risk-card-rollback-body");
        rbBody.appendChild(el("p", "risk-card-rb-note", "Safety reset after commit or merge."));
        const rbRow = el("div", "risk-card-rollback");
        rbRow.appendChild(el("code", "risk-card-rb-code", rollbackCmd));
        const cpBtn = el("button", "subcmd-pill is-sans", "Copy");
        cpBtn.type = "button";
        cpBtn.setAttribute("aria-label", `Copy rollback command ${rollbackCmd}`);
        cpBtn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          const ok = await writeClipboard(rollbackCmd);
          showToast(ok ? `Copied "${rollbackCmd}"` : rollbackCmd);
        });
        rbRow.appendChild(cpBtn);
        rbBody.appendChild(rbRow);
        rbDetails.appendChild(rbBody);
        footerBar.appendChild(rbDetails);
      }

      footer.appendChild(footerBar);

      if (state.riskCardExpanded.more && secondaryItems.length > 0) {
        const secWrap = el("div", "risk-card-secondary");
        secWrap.dataset.testid = "risk-card-secondary";
        for (const item of secondaryItems) {
          const row = el("div", "risk-card-sec-row");
          const titleCls =
            item.kind === "blocker"
              ? "risk-card-sec-title is-err"
              : item.kind === "gate"
                ? "risk-card-sec-title is-warn"
                : "risk-card-sec-title";
          row.appendChild(el("span", titleCls, item.title || item.id));
          if (item.command) {
            const cmdBtn = el("button", "risk-card-sec-copy", item.command);
            cmdBtn.type = "button";
            cmdBtn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              copyCommand({ command: item.command, copyText: item.prompt || item.command }, cmdBtn, true);
            });
            row.appendChild(cmdBtn);
          }
          secWrap.appendChild(row);
        }
        footer.appendChild(secWrap);
      }

      if (state.riskCardExpanded.outcome && showOutcome) {
        const outWrap = el("div", "risk-card-outcome");
        outWrap.dataset.testid = "risk-card-outcome";
        for (const [outcomeKey, lbl] of [
          ["clean", "Clean"],
          ["approved_with_edits", "With edits"],
          ["reverted", "Reverted"],
        ]) {
          const btn = el("button", outcomeKey === "reverted" ? "subcmd-pill is-sans is-warn-action" : "subcmd-pill is-sans", lbl);
          btn.type = "button";
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            updateTrustSettings(
              {
                recordOutcome: {
                  category: ra.category || snap.trust.activeCategory,
                  outcome: outcomeKey,
                  headSha: snap.fullHeadSha,
                  predictedR: ra.score ?? 0,
                },
              },
              `Recorded ${outcomeKey} for ${ra.category || snap.trust.activeCategory}`,
            );
          });
          outWrap.appendChild(btn);
        }
        footer.appendChild(outWrap);
      }

      rc.appendChild(footer);
    }

    return rc;
  }

  function buildCommandChips(commands) {
    const chips = el("div", "chips");
    for (const item of commands || []) {
      chips.appendChild(buildCommandChip(item));
    }
    return chips;
  }

  function appendStageTail(detail, stage) {
    if (Array.isArray(stage.artifacts) && stage.artifacts.length > 0) {
      detail.appendChild(buildArtifactButtons(stage.artifacts));
    }
    appendSubCommands(detail, stage.id, stage.autoSubCommands, stage.moreCommands);
  }

  function buildArtifactButtons(artifacts) {
    const row = el("div", "artifact-row");
    for (const art of artifacts) {
      const btn = el("button", "artifact-btn");
      btn.type = "button";
      const isPr = art.kind === "pr";
      const ic = svgIcon(isPr ? (art.status === "merged" ? "pr-merged" : "pr") : "diamond", isPr ? 12 : 10);
      if (art.status === "updating") {
        ic.classList.add("pulse");
        ic.style.color = "var(--tl-primary)";
      } else if (art.status === "stale") {
        ic.style.color = "var(--tl-warning)";
      } else if (art.status === "merged") {
        ic.style.color = isPr ? "var(--tl-merged)" : "var(--tl-done)";
      } else if (art.status === "open" && isPr) {
        ic.style.color = "var(--tl-done)";
      }
      btn.appendChild(ic);
      btn.appendChild(el("span", "", art.label || art.name));
      if (art.badge) {
        btn.appendChild(el("span", `artifact-badge ${art.status || ""}`, art.badge));
      }
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openArtifact(art, btn);
      });
      row.appendChild(btn);
    }
    return row;
  }

  function buildGenericStageDetail(stage, snap) {
    const detail = el("div", "detail");
    const act = snap.activity || {};
    if (stage.id === "plan") {
      const segGrid = buildSubChecksBar(stage);
      if (segGrid) detail.appendChild(segGrid);
      if (stage.readOnlyActive) {
        const roBadge = el("span", "stage-readonly-pill", "Read-only");
        roBadge.dataset.testid = "plan-readonly-pill";
        detail.appendChild(roBadge);
      }
    }
    const beastOn = isBeastActive(snap, snap.trust?.scopeKind === "non_repo");
    const liveSub = beastOn
      ? (act.subagents || []).find((a) => a.status === "running" && a.stageId === stage.id)
      : null;
    if (liveSub) {
      const liveConvId = typeof liveSub.childConvId === "string" ? liveSub.childConvId.trim() : "";
      const liveName = String(liveSub.role || liveSub.type || "Subagent").trim();
      const aRow = el(liveConvId ? "button" : "div", liveConvId ? "stage-agent-row is-clickable" : "stage-agent-row");
      if (liveConvId) {
        aRow.type = "button";
        aRow.dataset.testid = `stage-agent-open-${stage.id}`;
        aRow.dataset.childConvId = liveConvId;
        aRow.setAttribute("aria-label", `Open subagent ${liveName}`);
        aRow.title = `Open ${liveName}`;
        aRow.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openSubagentConversation(liveConvId, liveName);
        });
      }
      aRow.appendChild(el("span", "stage-agent-avatar", (liveSub.type || "A").charAt(0).toUpperCase()));
      const aCopy = el("span", "stage-agent-copy");
      aCopy.appendChild(el("strong", "", `${liveSub.type} `));
      aCopy.appendChild(document.createTextNode(liveSub.task || "running"));
      aRow.appendChild(aCopy);
      if (liveSub.startedAt) {
        const tmr = el("span", "sub-row-timer", formatElapsedText(liveSub.startedAt, liveSub.completedAt));
        tmr.dataset.timerKind = "elapsed";
        tmr.dataset.startedAt = liveSub.startedAt;
        aRow.appendChild(tmr);
      }
      if (liveConvId) {
        const chev = svgIcon("chevron", 10);
        chev.classList.add("sub-row-chev");
        aRow.appendChild(chev);
      }
      detail.appendChild(aRow);
    }
    detail.appendChild(el("p", "detail-text", stage.detail));
    if (stage.id === "build" && stage.remediationBanner) {
      const remBtn = el("button", "stage-remediation-btn");
      remBtn.type = "button";
      remBtn.dataset.testid = "build-remediation-btn";
      remBtn.appendChild(el("span", "dossier-badge err", "Stage 5"));
      remBtn.appendChild(el("span", "", `${stage.remediationBanner.label} · View Findings`));
      remBtn.appendChild(svgIcon("chevron", 10));
      remBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openDossierAtAxis("all", true);
      });
      detail.appendChild(remBtn);
    }
    if (stage.id === "review" && stage.reviewSummary) {
      const strip = el("div", "stage-review-strip");
      strip.dataset.testid = "review-stage-summary";
      for (const ax of stage.reviewSummary.axes || []) {
        if (!ax.attached) continue;
        const chip = el("button", `stage-review-chip ${dossierToneClass(ax.tone)}`.trim());
        chip.type = "button";
        chip.dataset.axis = ax.key;
        const countPart = ax.blockingCount > 0 ? ` · ${ax.blockingCount}` : ax.totalCount > 0 ? ` · ${ax.totalCount}` : "";
        chip.textContent = `${ax.label}: ${ax.status}${countPart}${ax.stale ? " (stale)" : ""}`;
        chip.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openDossierAtAxis(ax.key, false);
        });
        strip.appendChild(chip);
      }
      const openBtn = el("button", "stage-review-open-btn", "Review Findings");
      openBtn.type = "button";
      openBtn.dataset.testid = "open-review-findings-btn";
      openBtn.appendChild(svgIcon("chevron", 10));
      openBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openDossierAtAxis("all", false);
      });
      strip.appendChild(openBtn);
      detail.appendChild(strip);
    }
    if (stage.id === "review" && stage.status === "pending") {
      const buildStage = (snap.stages || []).find((s) => s.id === "build");
      if (buildStage?.status === "active" || buildStage?.status === "stale") {
        const prereq = el(
          "p",
          "detail-note",
          "Finish Step 2 (Build & Prove) first, or run /pre-pr now to check HEAD immediately.",
        );
        prereq.dataset.testid = "review-prerequisite-note";
        detail.appendChild(prereq);
      }
    }
    const stageSubagentsEl = buildStageSubagentsSection(stage.id, act);
    if (stageSubagentsEl) {
      const accGroup = el("div", "accordion-group");
      accGroup.appendChild(stageSubagentsEl);
      detail.appendChild(accGroup);
    }
    detail.appendChild(buildCommandChips(stage.commands));

    if (stage.id === "review" && snap.trust?.riskAssessment && snap.trust.scopeKind !== "non_repo") {
      detail.appendChild(buildRiskCard(snap, stage));
    }

    if (
      stage.id === "review" &&
      act.workflow?.suggestedReview &&
      (stage.status === "next" || stage.status === "stale" || stage.status === "active")
    ) {
      const sug = act.workflow.suggestedReview;
      const box = el("div", "faster-workflow");
      const p = el("p", "faster-workflow-text");
      p.appendChild(el("span", "faster-workflow-lead", "Optional alternative: "));
      p.appendChild(document.createTextNode(`${sug.summary} `));
      p.appendChild(el("span", "faster-workflow-cmd", sug.command));
      p.appendChild(document.createTextNode(" (instead of single-pass /pre-pr)."));
      box.appendChild(p);
      const copyBtn = el("button", "subcmd-pill is-sans", "Copy");
      copyBtn.type = "button";
      copyBtn.setAttribute("aria-label", "Copy the /run-workflow prompt");
      copyBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        copyCommand({ command: sug.command, copyText: sug.prompt }, copyBtn, true);
      });
      box.appendChild(copyBtn);
      detail.appendChild(box);
    }

    if (stage.id === "ship") {
      const activeScheds = (act.schedules || []).filter((s) => s.active);
      const shipOnly = activeScheds.filter((s) => s.stageId === "ship");
      const shipScheds = shipOnly.length > 0 ? shipOnly : activeScheds;
      const shipAutos = (act.automations || []).filter((a) => a.active);
      if (shipScheds.length > 0 || shipAutos.length > 0) {
        const jobsWrap = el("div", "ship-jobs");
        for (const s of shipScheds) {
          const row = el("div", "ship-job-row");
          const ic = el("span", "ship-job-icon");
          ic.appendChild(svgIcon("clock", 12));
          row.appendChild(ic);
          const text = el("span", "ship-job-text");
          text.appendChild(document.createTextNode(`${s.label} (${s.cadence}) `));
          text.appendChild(el("span", "ship-job-cmd", "/schedule"));
          row.appendChild(text);
          if (s.nextAt) {
            const cd = el("span", "sub-row-timer", formatCountdownText(s.nextAt));
            cd.dataset.timerKind = "countdown";
            cd.dataset.nextAt = s.nextAt;
            row.appendChild(cd);
          }
          jobsWrap.appendChild(row);
        }
        for (const au of shipAutos) {
          const row = el("div", "ship-job-row");
          const ic = el("span", "ship-job-icon");
          ic.appendChild(svgIcon("cycle", 12));
          row.appendChild(ic);
          const text = el("span", "ship-job-text");
          text.appendChild(document.createTextNode(`${au.label} `));
          text.appendChild(el("span", "ship-job-cmd", "/automation"));
          row.appendChild(text);
          jobsWrap.appendChild(row);
        }
        detail.appendChild(jobsWrap);
      }
    }

    appendStageTail(detail, stage);
    return detail;
  }

  function jumpToAgentsSection(snap) {
    state.solo = null;
    if (state.view !== "timeline") switchView("timeline");
    if (state.panelMode !== "build") state.panelMode = "build";

    const act = snap?.activity || {};
    const subagents = act.subagents || [];
    const swarmMembers = act.swarm?.members || [];
    if (subagents.length === 0 && swarmMembers.length === 0) {
      showToast("No subagents or swarm workers executed yet.");
      renderTotalsStrip(state.snap);
      return;
    }

    let targetTestId = null;
    if (subagents.length > 0) {
      const stages = snap?.stages || [];
      const runningStage = stages.find((s) =>
        subagents.some((a) => (a.stageId || "build") === s.id && a.status === "running"),
      );
      const latestStage = [...stages]
        .reverse()
        .find((s) => subagents.some((a) => (a.stageId || "build") === s.id));
      const targetStageId = runningStage?.id || latestStage?.id || subagents[0]?.stageId || "build";
      state.expanded.add(targetStageId);
      state.subExpanded[`subagents:${targetStageId}`] = true;
      targetTestId = `stage-subagents-${targetStageId}`;
    } else {
      state.expanded.add("build");
      state.subExpanded.swarm = true;
      targetTestId = "accordion-swarm";
    }

    state.highlightTarget = targetTestId;
    render(state.snap);
    state.highlightTarget = null;
    const targetEl = typeof document.querySelector === "function"
      ? document.querySelector(`[data-testid="${targetTestId}"]`)
      : null;
    targetEl?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }

  function renderTotalsStrip(snap) {
    const act = snap.activity || {};

    const strip = document.getElementById("focus-strip");
    strip.replaceChildren();
    const agentsWorking = act.agentsWorkingCount ?? 0;
    const agentsTotal = act.agentsTotalCount ?? ((act.subagents || []).length + (act.swarm?.totalCount || 0));
    const agentsDone = Math.max(0, agentsTotal - agentsWorking);
    const prsInfo = act.prs || { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] };
    const prTotal = prsInfo.totalCount ?? 0;
    const schedCount = act.scheduledCount ?? 0;
    const bgCount = act.backgroundJobs?.count ?? 0;
    const runningTasks = act.runningTasksCount ?? ((act.backgroundJobs?.runningCount || 0) + schedCount);
    const tasksTotal = act.tasksTotalCount ?? (bgCount + schedCount);
    const artCount = act.artifactCount ?? 0;

    const prParts = [];
    if (prsInfo.openCount > 0) prParts.push(`${prsInfo.openCount} open`);
    if (prsInfo.mergedCount > 0) prParts.push(`${prsInfo.mergedCount} merged`);
    if (prsInfo.closedCount > 0) prParts.push(`${prsInfo.closedCount} closed`);
    const prBreakdown = prParts.length > 0 ? prParts.join(", ") : "none yet";

    const focusDefs = [
      {
        key: "agents",
        countText: agentsWorking > 0 ? `${agentsWorking}/${agentsTotal}` : String(agentsTotal),
        label: agentsWorking > 0 ? "active" : agentsTotal === 1 ? "agent" : "agents",
        icon: "dot",
        dotMode: agentsWorking > 0 ? "pulse" : agentsTotal > 0 ? "done" : "idle",
        popTitle: "Subagents & Swarm",
        popStatus: agentsWorking > 0 ? `${agentsWorking} running` : agentsTotal > 0 ? `${agentsDone} done` : "Idle",
        popMode: agentsWorking > 0 ? "active" : agentsTotal > 0 ? "done" : "",
        popDesc:
          agentsTotal > 0
            ? `${agentsTotal} total executed (${agentsDone} done, ${agentsWorking} running). Click to jump to its stage.`
            : "No subagents or swarm workers executed in this conversation yet.",
      },
      {
        key: "prs",
        countText: String(prTotal),
        label: prTotal === 1 ? "PR" : "PRs",
        icon: prsInfo.openCount === 0 && prsInfo.mergedCount > 0 ? "pr-merged" : "pr",
        iconTone: prsInfo.openCount > 0 ? "open" : prsInfo.mergedCount > 0 ? "merged" : "",
        popTitle: "Pull Requests",
        popStatus: prTotal > 0 ? prBreakdown : "None",
        popMode: prsInfo.openCount > 0 ? "done" : "",
        popDesc:
          prTotal > 0
            ? `${prTotal} pull request${prTotal === 1 ? "" : "s"} tracked in this conversation (${prBreakdown}). Click to open list.`
            : "No pull requests opened in this conversation yet.",
      },
      {
        key: "art",
        countText: String(artCount),
        label: artCount === 1 ? "artifact" : "artifacts",
        icon: "diamond",
        popTitle: "Artifacts",
        popStatus: `${artCount} file${artCount === 1 ? "" : "s"}`,
        popMode: artCount > 0 ? "done" : "",
        popDesc:
          artCount > 0
            ? `${artCount} file artifact${artCount === 1 ? "" : "s"} (excludes PRs). Click to preview in panel.`
            : "No plan, walkthrough, or review artifacts generated yet.",
      },
      {
        key: "later",
        countText: runningTasks > 0 ? `${runningTasks}/${tasksTotal}` : String(tasksTotal),
        label: runningTasks > 0 ? "running" : tasksTotal === 1 ? "task" : "tasks",
        icon: "clock",
        iconTone: runningTasks > 0 ? "active" : "",
        popTitle: "Background Tasks",
        popStatus: runningTasks > 0 ? `${runningTasks} running` : `${tasksTotal} total`,
        popMode: runningTasks > 0 ? "active" : tasksTotal > 0 ? "done" : "",
        popDesc:
          tasksTotal > 0
            ? `${bgCount} background task${bgCount === 1 ? "" : "s"}${schedCount > 0 ? ` (${schedCount} scheduled)` : ""}. Click to scroll and open task logs.`
            : "No background tasks or active schedules in this conversation yet.",
      },
    ];
    const hasBeastWork = isBeastRunning(snap, snap.trust?.scopeKind === "non_repo");
    for (const f of focusDefs) {
      const chip = el("button", "focus-chip");
      chip.type = "button";
      chip.dataset.focus = f.key;
      chip.dataset.testid = `focus-chip-${f.key}`;
      chip.setAttribute("aria-pressed", f.key === "agents" ? "false" : String(state.solo === f.key));
      if (f.icon === "dot") {
        const dotCls = hasBeastWork ? "focus-dot is-beast-pulse" : `focus-dot ${f.dotMode || ""}`.trim();
        const d = el("span", dotCls);
        chip.appendChild(d);
      } else {
        const ic = svgIcon(f.icon, f.icon === "diamond" ? 10 : 11);
        if (f.iconTone) ic.classList.add(`focus-icon-${f.iconTone}`);
        chip.appendChild(ic);
      }
      chip.appendChild(el("span", hasBeastWork && f.key === "agents" ? "focus-count is-beast-count" : "focus-count", f.countText));
      chip.appendChild(el("span", "", f.label));
      attachStatusPopover(chip, f.popTitle, f.popStatus, f.popMode, f.popDesc);
      chip.addEventListener("click", () => {
        hideCommandPopover();
        if (f.key === "agents") {
          jumpToAgentsSection(state.snap);
          return;
        }
        state.solo = state.solo === f.key ? null : f.key;
        renderTotalsStrip(state.snap);
      });
      strip.appendChild(chip);
    }
    strip.appendChild(el("span", "focus-spacer"));
    const nav = el("nav", "view-nav-group");
    nav.setAttribute("aria-label", "AStack views");

    const workbenchBtn = el("button", "guide-link-btn");
    workbenchBtn.type = "button";
    workbenchBtn.id = "open-workbench-view";
    workbenchBtn.dataset.testid = "open-workbench-view";
    workbenchBtn.appendChild(el("span", "", "Workbench"));
    workbenchBtn.appendChild(svgIcon("chevron", 10));
    workbenchBtn.addEventListener("click", () => switchView("workbench"));
    nav.appendChild(workbenchBtn);

    const dossierBtn = el("button", "guide-link-btn");
    dossierBtn.type = "button";
    dossierBtn.id = "open-dossier-view";
    dossierBtn.dataset.testid = "open-dossier-view";
    dossierBtn.appendChild(el("span", "", "Dossier"));
    dossierBtn.appendChild(svgIcon("chevron", 10));
    dossierBtn.addEventListener("click", () => switchView("dossier"));
    nav.appendChild(dossierBtn);

    const auditBtn = el("button", "guide-link-btn");
    auditBtn.type = "button";
    auditBtn.id = "open-audit-view";
    auditBtn.dataset.testid = "open-audit-view";
    auditBtn.appendChild(el("span", "", "Audit"));
    auditBtn.appendChild(svgIcon("chevron", 10));
    auditBtn.addEventListener("click", () => switchView("audit"));
    nav.appendChild(auditBtn);

    if (snap.trust?.enrolled) {
      const trustBtn = el("button", "guide-link-btn");
      trustBtn.type = "button";
      trustBtn.id = "open-trust-view";
      trustBtn.dataset.testid = "open-trust-view";
      const activeLvl = snap.trust.activeCatState?.level ?? 0;
      trustBtn.appendChild(el("span", "", `Trust · L${activeLvl}`));
      trustBtn.appendChild(svgIcon("chevron", 10));
      trustBtn.addEventListener("click", () => switchView("trust"));
      nav.appendChild(trustBtn);
    }
    const guideBtn = el("button", "guide-link-btn");
    guideBtn.type = "button";
    guideBtn.id = "open-delegate-guide";
    guideBtn.dataset.testid = "open-delegate-guide";
    guideBtn.appendChild(el("span", "", "Guide"));
    guideBtn.appendChild(svgIcon("chevron", 10));
    guideBtn.addEventListener("click", () => switchView("delegate"));
    nav.appendChild(guideBtn);
    strip.appendChild(nav);

    const focusDrawer = document.getElementById("focus-artifacts");
    if (focusDrawer) {
      renderFocusDrawer(focusDrawer, snap, act);
    }
  }

  function renderFocusDrawer(container, snap, act) {
    if (!state.solo) {
      container.replaceChildren();
      container.classList.add("hidden");
      return;
    }

    if (state.solo === "art") {
      const box = el("div", "focus-drawer");
      box.dataset.testid = "focus-drawer-artifacts";
      const fileArtifacts = (snap.stages || []).flatMap((s) => (s.artifacts || []).filter((a) => a.kind !== "pr"));
      if (fileArtifacts.length === 0) {
        box.appendChild(el("p", "focus-empty", "No file artifacts generated in this conversation yet."));
      } else {
        const ul = el("ul", "sub-accordion-list focus-drawer-list");
        for (const art of fileArtifacts) {
          const li = el("li", "drawer-item-row");
          const btn = el("button", "drawer-select-btn");
          btn.type = "button";
          const ic = svgIcon("diamond", 10);
          if (art.status === "updating") {
            ic.classList.add("pulse");
            ic.style.color = "var(--tl-primary)";
          } else if (art.status === "stale") {
            ic.style.color = "var(--tl-warning)";
          } else {
            ic.style.color = "var(--tl-done)";
          }
          btn.appendChild(ic);
          btn.appendChild(el("span", "drawer-item-title", art.label || art.name));
          if (art.badge) {
            btn.appendChild(el("span", `artifact-badge ${art.status || ""}`, art.badge));
          }
          const chev = svgIcon("chevron", 11);
          chev.classList.add("drawer-item-chev");
          btn.appendChild(chev);
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            openArtifact(art, btn);
          });
          li.appendChild(btn);
          ul.appendChild(li);
        }
        box.appendChild(ul);
      }
      container.replaceChildren(box);
      container.classList.remove("hidden");
      return;
    }

    if (state.solo === "prs") {
      const box = el("div", "focus-drawer");
      box.dataset.testid = "focus-drawer-prs";
      const prItems = act.prs?.items || [];
      if (prItems.length === 0) {
        box.appendChild(el("p", "focus-empty", "No pull requests opened in this conversation yet."));
      } else {
        const ul = el("ul", "sub-accordion-list focus-drawer-list");
        for (const p of prItems) {
          const li = el("li", "sub-row pr-row");
          const st = p.state || "open";
          const icWrap = el("span", `pr-icon ${st}`);
          icWrap.appendChild(svgIcon(st === "merged" ? "pr-merged" : "pr", 12));
          li.appendChild(icWrap);
          const label = `#${p.number}`;
          if (p.url) {
            const link = el("a", "pr-link");
            link.href = p.url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.appendChild(el("span", "pr-num", label));
            if (p.title) link.appendChild(el("span", "pr-title", p.title));
            link.appendChild(svgIcon("external", 10));
            li.appendChild(link);
          } else {
            li.appendChild(el("span", "pr-num", label));
            if (p.title) li.appendChild(el("span", "pr-title", p.title));
          }
          li.appendChild(el("span", `pr-badge ${st}`, st));
          ul.appendChild(li);
        }
        box.appendChild(ul);
      }
      container.replaceChildren(box);
      container.classList.remove("hidden");
      return;
    }

    if (state.solo === "later") {
      const box = el("div", "focus-drawer");
      box.dataset.testid = "focus-drawer-tasks";
      const bgItems = act.backgroundJobs?.items || [];
      const bgTaskIds = new Set(bgItems.map((j) => j.taskId).filter(Boolean));
      const activeScheds = (act.schedules || []).filter((s) => s.active && (!s.taskId || !bgTaskIds.has(s.taskId)));
      const activeAutos = (act.automations || []).filter((a) => a.active);
      if (activeScheds.length === 0 && activeAutos.length === 0 && bgItems.length === 0) {
        box.appendChild(el("p", "focus-empty", "No background tasks or active schedules yet."));
      } else {
        const ul = el("ul", "sub-accordion-list focus-drawer-list");
        for (const s of activeScheds) {
          const li = el("li", "sub-row");
          const dw = el("span", "sub-row-dot-wrap");
          dw.appendChild(el("span", "sub-row-dot active"));
          li.appendChild(dw);
          li.appendChild(el("span", "sub-row-name", s.cadence || "timer"));
          li.appendChild(el("span", "sub-row-task", s.label));
          if (s.nextAt) {
            const cd = el("span", "sub-row-timer", formatCountdownText(s.nextAt));
            cd.dataset.timerKind = "countdown";
            cd.dataset.nextAt = s.nextAt;
            li.appendChild(cd);
          }
          ul.appendChild(li);
        }
        for (const a of activeAutos) {
          const li = el("li", "sub-row");
          const dw = el("span", "sub-row-dot-wrap");
          dw.appendChild(el("span", "sub-row-dot active"));
          li.appendChild(dw);
          li.appendChild(el("span", "sub-row-name", "auto"));
          li.appendChild(el("span", "sub-row-task", a.label));
          li.appendChild(el("span", "sub-row-stat active", a.cadence || "on"));
          ul.appendChild(li);
        }
        for (const job of [...bgItems].reverse()) {
          const li = el("li", "drawer-item-row task-item-row");
          const btn = el("button", "drawer-select-btn");
          btn.type = "button";
          const title = job.title || job.summary || job.taskSlug || "Task";
          btn.title = job.command ? `${title}\n${job.command}` : title;
          const dw = el("span", "sub-row-dot-wrap");
          if (job.status === "running") {
            dw.appendChild(el("span", "sub-row-dot active"));
          } else if (job.status === "stopped") {
            const stIc = svgIcon("stop", 11);
            stIc.style.color = "var(--tl-fg-muted)";
            dw.appendChild(stIc);
          } else if (job.status === "failed") {
            const failIc = svgIcon("warn", 11);
            failIc.style.color = "var(--tl-error)";
            dw.appendChild(failIc);
          } else {
            const chk = svgIcon("check-sm", 10);
            chk.style.color = "var(--tl-done)";
            dw.appendChild(chk);
          }
          btn.appendChild(dw);
          btn.appendChild(el("span", "drawer-item-title", title));
          if (job.startedAt) {
            const timerEl = el("span", "sub-row-timer", formatElapsedText(job.startedAt, job.completedAt));
            if (job.status === "running") {
              timerEl.dataset.timerKind = "elapsed";
              timerEl.dataset.startedAt = job.startedAt;
            }
            btn.appendChild(timerEl);
          }
          const chev = svgIcon("chevron", 10);
          chev.classList.add("drawer-item-chev");
          btn.appendChild(chev);
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            openTaskLog(job, btn);
          });
          li.appendChild(btn);
          appendAskButton(li, `What happened in background task "${title}"?`, `Ask /btw about ${title}`);
          ul.appendChild(li);
        }
        box.appendChild(ul);
      }
      container.replaceChildren(box);
      container.classList.remove("hidden");
      return;
    }

    container.replaceChildren();
    container.classList.add("hidden");
  }

  function isBeastActive(snap, isNonRepo) {
    return Boolean(!isNonRepo && snap?.trust?.enrolled && snap?.trust?.beastOn);
  }

  function hasRunningWork(snap) {
    const act = snap?.activity;
    if (Array.isArray(act?.liveStageIds) && act.liveStageIds.length > 0) return true;
    if (Number(act?.agentsWorkingCount ?? 0) > 0) return true;
    if (Number(act?.runningTasksCount ?? 0) > 0) return true;
    if (Number(act?.backgroundJobs?.runningCount ?? 0) > 0) return true;
    if (act?.workflow?.active) return true;
    if (snap?.colleagueReview?.running) return true;
    if (Array.isArray(snap?.stages) && snap.stages.some((s) => s?.railState === "running")) return true;
    return false;
  }

  function isBeastRunning(snap, isNonRepo) {
    return isBeastActive(snap, isNonRepo) && hasRunningWork(snap);
  }

  function computeBeastStopChips(snap) {
    const cat = snap?.trust?.activeCatState;
    const lvl = Number(cat?.level ?? 0);
    const maxCap = Number(cat?.maxCeiling ?? 2);
    if (lvl <= 0) return ["Plan / risky writes", "Failing checks", "Risky diff", "Merge"];
    if (lvl >= 3 && maxCap >= 3) return ["Failing checks", "Risky diff", "Sampled merge"];
    return ["Failing checks", "Risky diff", "Merge"];
  }

  function computeBeastStageMeta(stage, snap, stages, beastActive, beastLive = beastActive) {
    const rs = stage?.railState || "pending";
    if (!beastActive) {
      return { railState: rs, pilotScale: 0.52, pilotAlpha: 1, pillKind: null, pillText: "", note: "" };
    }
    if (rs === "running" || rs === "done" || rs === "yourturn" || rs === "stale" || rs === "error" || rs === "skipped") {
      return { railState: rs, pilotScale: 0.52, pilotAlpha: 1, pillKind: null, pillText: "", note: "" };
    }
    const useFlame = Boolean(beastLive);
    const cat = snap?.trust?.activeCatState;
    const lvl = Number(cat?.level ?? 0);
    const maxCap = Number(cat?.maxCeiling ?? 2);
    const residual = snap?.trust?.riskAssessment?.residual;
    if (stage.id === "ship") {
      const autoMerge = lvl >= 3 && maxCap >= 3 && residual === "low";
      if (autoMerge) {
        return {
          railState: useFlame ? "pilot" : rs,
          pilotScale: 0.44,
          pilotAlpha: 0.72,
          pillKind: "auto",
          pillText: "Auto · low risk",
          note: "Auto-merges low-risk diffs at L3; pauses on high risk.",
        };
      }
      return {
        railState: useFlame ? "lock" : rs,
        pilotScale: 0.44,
        pilotAlpha: 0.72,
        pillKind: "gate",
        pillText: "Needs you · merge",
        note: "Agents open the PR and watch CI. You press merge.",
      };
    }
    const idx = Array.isArray(stages) ? stages.findIndex((s) => s.id === stage.id) : -1;
    const primaryRunning = selectPrimaryRunningStage(stages);
    const runningIdx = primaryRunning && Array.isArray(stages) ? stages.findIndex((s) => s.id === primaryRunning.id) : -1;
    const isNext =
      rs === "queued" ||
      rs === "suggested" ||
      (runningIdx >= 0 && idx === runningIdx + 1);
    if (stage.id === "build") {
      return {
        railState: useFlame ? "pilot" : rs,
        pilotScale: isNext ? 0.54 : 0.46,
        pilotAlpha: isNext ? 1 : 0.78,
        pillKind: isNext ? "auto-next" : "auto",
        pillText: isNext ? "Auto · next" : "Auto",
        note: isNext ? "Starts automatically once the plan lands." : "",
      };
    }
    if (stage.id === "review") {
      return {
        railState: useFlame ? "pilot" : rs,
        pilotScale: isNext ? 0.52 : 0.42,
        pilotAlpha: isNext ? 0.95 : 0.65,
        pillKind: isNext ? "auto-next" : "auto",
        pillText: isNext ? "Auto · next" : "Auto",
        note: "Always runs in Auto mode (optional in Manual)",
      };
    }
    return {
      railState: useFlame ? "pilot" : rs,
      pilotScale: 0.5,
      pilotAlpha: 0.9,
      pillKind: "auto",
      pillText: "Auto",
      note: "",
    };
  }

  function resetExpansionState() {
    state.expansion = {
      initialized: false,
      lastFocusId: null,
      lastCompleted: false,
      lastRailStates: new Map(),
    };
  }

  function clearCompletionFadeTimer() {
    if (state.completion.fadeTimer) {
      clearTimeout(state.completion.fadeTimer);
      state.completion.fadeTimer = null;
    }
    state.completion.fading = false;
  }

  function isWorkflowCompleted(snap) {
    if (!snap || !snap.hasConversation) return false;
    if (hasRunningWork(snap)) return false;
    if (snap.nextAction) return false;
    const stages = Array.isArray(snap.stages) ? snap.stages : [];
    if (stages.length === 0) return false;
    if (
      stages.some(
        (s) =>
          s.status === "error" ||
          s.status === "stale" ||
          s.status === "waiting_gate" ||
          s.status === "active",
      )
    ) {
      return false;
    }
    const byId = new Map(stages.map((s) => [s.id, s]));
    const plan = byId.get("plan");
    const build = byId.get("build");
    const review = byId.get("review");
    const ship = byId.get("ship");
    const fullWorkflowDone =
      ship?.status === "done" ||
      stages.every((s) => s.status === "done" || s.status === "skipped");
    const readOnlyDone = Boolean(
      plan?.readOnlyComplete &&
        build?.status === "pending" &&
        review?.status === "pending" &&
        ship?.status === "pending",
    );
    return fullWorkflowDone || readOnlyDone;
  }

  function computeAutoFocusStageId(snap) {
    const stages = Array.isArray(snap?.stages) ? snap.stages : [];
    if (stages.length === 0 || isWorkflowCompleted(snap)) return null;
    const focus =
      stages.find((s) => s.railState === "error") ||
      selectPrimaryRunningStage(stages) ||
      stages.find((s) => s.railState === "stale") ||
      stages.find((s) => s.railState === "yourturn") ||
      stages.find(
        (s) =>
          s.id === snap.nextAction?.stageId &&
          s.status !== "pending" &&
          s.status !== "done" &&
          s.status !== "skipped",
      ) ||
      stages.find((s) => s.railState === "suggested" && s.status !== "pending");
    return focus ? focus.id : null;
  }

  function syncStageExpansion(snap) {
    const stages = Array.isArray(snap?.stages) ? snap.stages : [];
    const exp = state.expansion;
    const completed = isWorkflowCompleted(snap);
    const focusId = completed ? null : computeAutoFocusStageId(snap);
    const isTerminal = (rs) => rs === "done" || rs === "skipped";

    if (!exp.initialized) {
      state.expanded.clear();
      if (focusId) state.expanded.add(focusId);
      exp.initialized = true;
    } else if (completed && !exp.lastCompleted) {
      state.expanded.clear();
    } else if (!completed) {
      for (const s of stages) {
        const prevRs = exp.lastRailStates.get(s.id);
        const curRs = s.railState || "pending";
        if (prevRs && !isTerminal(prevRs) && isTerminal(curRs)) {
          state.expanded.delete(s.id);
        }
      }
      if (focusId !== exp.lastFocusId) {
        for (const s of stages) {
          if (isTerminal(s.railState || "pending")) {
            state.expanded.delete(s.id);
          }
        }
        if (exp.lastFocusId) {
          state.expanded.delete(exp.lastFocusId);
        }
        if (focusId) {
          state.expanded.add(focusId);
        }
      }
    }

    exp.lastFocusId = focusId;
    exp.lastCompleted = completed;
    exp.lastRailStates = new Map(stages.map((s) => [s.id, s.railState || "pending"]));
  }

  function buildGreenCheckIconDataUrl() {
    if (state.completion.checkIconUrl) return state.completion.checkIconUrl;
    let url = "/logo.png";
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext?.("2d");
      if (ctx && typeof canvas.toDataURL === "function") {
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(32, 32, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(19, 33);
        ctx.lineTo(28, 42);
        ctx.lineTo(46, 23);
        ctx.stroke();
        url = canvas.toDataURL("image/png") || url;
      }
    } catch {
    }
    state.completion.checkIconUrl = url;
    return url;
  }

  function playCompletionAlert() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume?.().catch?.(() => {});
      }
      const now = Number(ctx.currentTime) || 0;
      const notes = [
        { freq: 1046.5, start: 0, dur: 0.16 },
        { freq: 1318.5, start: 0.11, dur: 0.28 },
      ];
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(note.freq, now + note.start);
        gain.gain.setValueAtTime(0.0001, now + note.start);
        gain.gain.exponentialRampToValueAtTime(0.08, now + note.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + note.start);
        osc.stop(now + note.start + note.dur);
      }
      setTimeout(() => {
        try {
          ctx.close?.();
        } catch {
        }
      }, 550);
    } catch {
    }
  }

  function sendCompletionNotification(snap) {
    if (typeof Notification === "undefined") return;
    const stages = Array.isArray(snap?.stages) ? snap.stages : [];
    const ship = stages.find((s) => s.id === "ship");
    const plan = stages.find((s) => s.id === "plan");
    const summary = ship?.collapsedSummary || plan?.collapsedSummary || "All workflow stages complete.";
    const body = [snap?.workspaceName, summary].filter(Boolean).join(" · ");
    const icon = buildGreenCheckIconDataUrl();
    const tag = `astack-complete-${snap?.conversationId || "session"}`;
    const dispatch = () => {
      try {
        const note = new Notification("✅ AStack · Task completed", {
          body,
          icon,
          tag,
          silent: false,
        });
        note.onclick = () => {
          try {
            window.focus?.();
          } catch {
          }
          focusActiveChat();
          try {
            note.close?.();
          } catch {
          }
        };
      } catch {
      }
    };
    if (Notification.permission === "granted") {
      dispatch();
    } else if (Notification.permission === "default" && typeof Notification.requestPermission === "function") {
      Promise.resolve(Notification.requestPermission())
        .then((perm) => {
          if (perm === "granted") dispatch();
        })
        .catch(() => {});
    }
  }

  function buildBeastGlowFrame({ mode = "running", igniting = false } = {}) {
    const cls =
      mode === "done"
        ? "beast-glow-frame is-complete is-fading"
        : igniting
          ? "beast-glow-frame is-igniting"
          : "beast-glow-frame";
    const frame = el("div", cls);
    frame.dataset.testid = "beast-glow-frame";
    frame.setAttribute("aria-hidden", "true");

    const corners = [
      ["beast-bloom is-tl", "top:-200px;left:-200px"],
      ["beast-bloom is-tr", "top:-200px;right:-200px"],
      ["beast-bloom beast-bloom-lg is-bl", "bottom:-240px;left:-240px"],
      ["beast-bloom beast-bloom-lg is-br", "bottom:-240px;right:-240px"],
    ];
    for (const [bloomCls, css] of corners) {
      const b = el("div", bloomCls);
      b.style.cssText = css;
      frame.appendChild(b);
    }
    frame.appendChild(el("div", "beast-ring"));
    if (mode === "done") return frame;

    const halo = el("div", "beast-sweep beast-sweep-halo");
    const haloMask = el("div", "beast-sweep-mask");
    haloMask.appendChild(el("div", "beast-sweep-rotor"));
    halo.appendChild(haloMask);

    const core = el("div", "beast-sweep beast-sweep-core");
    core.appendChild(el("div", "beast-sweep-rotor"));

    frame.append(halo, core);
    const rnd = (s) => {
      const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let j = 0; j < 10; j++) {
      const a = rnd(41 + j * 2.7);
      const b = rnd(53 + j * 3.9);
      const c = rnd(67 + j * 5.1);
      const left = j % 2 === 0;
      const em = el("div", left ? "beast-ember e-l" : "beast-ember e-r");
      em.style[left ? "left" : "right"] = `${Math.round(4 + a * 34)}px`;
      em.style.animationDuration = `${(2.6 + b * 2).toFixed(2)}s`;
      em.style.animationDelay = `${(-c * 5).toFixed(2)}s`;
      frame.appendChild(em);
    }
    return frame;
  }

  function buildBeastActivationToast() {
    const wrap = el("div", "beast-activation-toast");
    wrap.dataset.testid = "beast-activation-toast";
    wrap.setAttribute("role", "status");
    const card = el("div", "beast-activation-card");
    const ic = svgIcon("flame-color", 22);
    ic.classList.add("beast-lick");
    ic.style.flexShrink = "0";
    const copy = el("div", "beast-hero-copy");
    copy.appendChild(el("div", "beast-activation-title", "Auto mode is on"));
    copy.appendChild(
      el(
        "div",
        "beast-activation-body",
        "Agents will run Plan → Build → Pre-PR → Ship back to back. You're pulled in only for failing checks, risky diffs and the merge.",
      ),
    );
    card.append(ic, copy);
    wrap.appendChild(card);
    return wrap;
  }

  function clearBeastTimers() {
    if (state.beast.igniteTimer) {
      clearTimeout(state.beast.igniteTimer);
      state.beast.igniteTimer = null;
    }
    if (state.beast.toastTimer) {
      clearTimeout(state.beast.toastTimer);
      state.beast.toastTimer = null;
    }
  }

  function syncBeastChrome(snap, isNonRepo) {
    const beastOn = isBeastActive(snap, isNonRepo);
    const activePanel = !isNonRepo && state.panelMode !== "review_pr";
    const beastLive = activePanel && isBeastRunning(snap, isNonRepo);
    const completed = activePanel && isWorkflowCompleted(snap);
    const viewEl = document.getElementById("timeline-view");
    const glowSlot = document.getElementById("beast-glow-slot");
    const toastSlot = document.getElementById("beast-toast-slot");
    const btwInput = document.getElementById("astk-btw");

    if (state.completion.initialized && !state.completion.lastCompleted && completed) {
      clearCompletionFadeTimer();
      state.completion.fading = true;
      state.completion.fadeTimer = setTimeout(() => {
        state.completion.fadeTimer = null;
        state.completion.fading = false;
        if (state.snap) syncBeastChrome(state.snap, isNonRepo);
      }, COMPLETE_HALO_MS);
      const stages = Array.isArray(snap?.stages) ? snap.stages : [];
      const ship = stages.find((s) => s.id === "ship");
      const plan = stages.find((s) => s.id === "plan");
      const completionKey = `${snap?.conversationId || ""}:${snap?.cycles?.currentNumber || 1}:${snap?.doneCount || 0}/${snap?.totalCount || 0}:${ship?.collapsedSummary || plan?.collapsedSummary || ""}`;
      if (completionKey !== state.completion.lastNotifiedKey) {
        state.completion.lastNotifiedKey = completionKey;
        playCompletionAlert();
        sendCompletionNotification(snap);
      }
    } else if (!completed) {
      clearCompletionFadeTimer();
      if (hasRunningWork(snap)) {
        state.completion.lastNotifiedKey = "";
      }
    }
    state.completion.initialized = true;
    state.completion.lastCompleted = completed;

    const haloMode = beastLive ? "running" : state.completion.fading && completed ? "done" : "none";

    if (viewEl) {
      viewEl.classList.toggle("is-beast", haloMode === "running");
      viewEl.classList.toggle("is-beast-done", haloMode === "done");
      viewEl.dataset.beast = haloMode === "running" ? "on" : beastOn ? "idle" : "off";
      viewEl.dataset.halo = haloMode;
    }
    if (btwInput) {
      btwInput.placeholder = haloMode === "running"
        ? "Nudge the agents without stopping them"
        : "Ask a side question without interrupting the agents";
    }
    rail?.setBeastMode?.(haloMode === "running");

    const turnedOn = state.beast.initialized && !state.beast.prevOn && beastOn;
    state.beast.initialized = true;
    state.beast.prevOn = beastOn;

    if (haloMode === "none") {
      clearBeastTimers();
      state.beast.igniting = false;
      state.beast.haloMode = "none";
      glowSlot?.replaceChildren();
      toastSlot?.replaceChildren();
      return;
    }

    if (haloMode === "done") {
      clearBeastTimers();
      state.beast.igniting = false;
      toastSlot?.replaceChildren();
      if (state.beast.haloMode !== "done") {
        glowSlot?.replaceChildren(buildBeastGlowFrame({ mode: "done" }));
        state.beast.haloMode = "done";
      }
      return;
    }

    if (turnedOn) {
      clearBeastTimers();
      state.beast.igniting = true;
      rail?.triggerIgnition?.();
      state.beast.igniteTimer = setTimeout(() => {
        state.beast.igniting = false;
        state.beast.igniteTimer = null;
        const gf = glowSlot?.children?.[0];
        gf?.classList?.remove("is-igniting");
      }, 1600);
      if (toastSlot) {
        toastSlot.replaceChildren(buildBeastActivationToast());
        state.beast.toastTimer = setTimeout(() => {
          state.beast.toastTimer = null;
          toastSlot.replaceChildren();
        }, 6600);
      }
    }

    if (state.beast.haloMode !== "running") {
      glowSlot?.replaceChildren(buildBeastGlowFrame({ mode: "running", igniting: state.beast.igniting }));
      state.beast.haloMode = "running";
    } else if (turnedOn) {
      const gf = glowSlot?.children?.[0];
      gf?.classList?.add("is-igniting");
    }
  }

  function renderStatusBanner(snap, isNonRepo) {
    const wrap = document.getElementById("status-banner-wrap");
    const banner = document.getElementById("status-banner");
    if (!wrap || !banner) return;
    banner.replaceChildren();
    if (isNonRepo || snap.setup?.status === "needs_setup" || (!snap.hasConversation && !snap.nextAction)) {
      wrap.classList.add("hidden");
      return;
    }

    const beastOn = isBeastActive(snap, isNonRepo);
    const stages = snap.stages || [];
    const byId = new Map(stages.map((s) => [s.id, s]));
    const plan = byId.get("plan");
    const build = byId.get("build");
    const review = byId.get("review");
    const ship = byId.get("ship");
    const liveIds = snap.activity?.liveStageIds || [];

    if (beastOn && liveIds.length > 0 && state.panelMode !== "review_pr") {
      const liveStage = selectPrimaryRunningStage(stages, liveIds);
      const liveText = liveStage
        ? `${liveStage.label} · ${liveStage.collapsedSummary || liveStage.detail}`
        : "Agents running.";
      wrap.classList.remove("hidden");
      banner.className = "status-banner is-autopilot";
      banner.dataset.testid = "beast-autopilot-card";

      const lead = el("div", "status-banner-lead");
      const badgeEl = el("span", "beast-autopilot-badge");
      badgeEl.appendChild(svgIcon("bolt", 13));
      badgeEl.appendChild(el("span", "", "Autopilot"));
      lead.appendChild(badgeEl);
      lead.appendChild(el("span", "status-banner-copy", liveText));
      banner.appendChild(lead);

      const primaryRunning = liveStage || selectPrimaryRunningStage(stages);
      const runningPos = Math.max(1, primaryRunning ? stages.findIndex((s) => s.id === primaryRunning.id) + 1 : 0);
      const progBar = el("div", "beast-prog-bar");
      progBar.setAttribute("role", "img");
      progBar.setAttribute("aria-label", `Step ${runningPos} of ${stages.length || 4} running, the rest will start automatically`);
      for (const s of stages) {
        const cls =
          s.railState === "done"
            ? "beast-seg is-done"
            : s.railState === "running"
              ? "beast-seg is-run"
              : "beast-seg";
        progBar.appendChild(el("div", cls));
      }
      banner.appendChild(progBar);

      const stopsRow = el("div", "beast-stops-row");
      stopsRow.appendChild(el("span", "", "Stops for you only on"));
      for (const stopLabel of computeBeastStopChips(snap)) {
        stopsRow.appendChild(el("span", "beast-stop-chip", stopLabel));
      }
      banner.appendChild(stopsRow);
      return;
    }

    let tone = "is-idle";
    let iconKind = "dot";
    let badge = "Next";
    let text = "";
    let guided = false;
    let title = "";
    let instruction = "";
    let cmdPrompt = null;
    let cmdLabel = null;
    let secondaryAction = null;
    let manualHint = "";
    const alternative = snap.nextAction?.alternative || null;

    if (state.panelMode === "review_pr" && snap.colleagueReview?.detected) {
      tone = snap.colleagueReview.running ? "is-running" : "is-done";
      iconKind = snap.colleagueReview.running ? "dot" : "check";
      badge = snap.colleagueReview.running ? "Working" : "Reviewing";
      const cmds = snap.colleagueReview.detectedCommands || [];
      text = cmds.length > 0
        ? `Colleague PR review active (${cmds.join(", ")}).`
        : "Colleague PR review mode active.";
    } else if (state.panelMode === "review_pr") {
      wrap.classList.add("hidden");
      return;
    } else if (liveIds.length > 0) {
      const liveStage = selectPrimaryRunningStage(stages, liveIds);
      tone = "is-running";
      iconKind = "dot";
      badge = "Working";
      text = liveStage ? `${liveStage.label} · ${liveStage.collapsedSummary || liveStage.detail}` : "Agents running.";
      manualHint = "You start each step";
    } else if (
      plan?.readOnlyComplete &&
      !snap.nextAction &&
      build?.status === "pending" &&
      review?.status === "pending" &&
      ship?.status === "pending"
    ) {
      tone = "is-done";
      iconKind = "check";
      badge = "Done";
      text = plan.collapsedSummary || "Investigation complete (read-only).";
    } else if (ship?.status === "done" && !snap.nextAction) {
      tone = "is-done";
      iconKind = "check";
      badge = "All done";
      text = ship.collapsedSummary || "All workflow stages complete.";
    } else if (review?.status === "error") {
      guided = true;
      tone = "is-err";
      iconKind = "warn";
      badge = "Needs attention";
      title = snap.nextAction?.title || "Resolve escalated Pre-PR findings";
      instruction = snap.nextAction?.instruction || review.detail || "Remediation round cap reached.";
      cmdLabel = snap.nextAction?.command || "/pre-pr";
      cmdPrompt = snap.nextAction?.prompt || "/pre-pr";
    } else if (review?.status === "stale") {
      guided = true;
      tone = "is-yourturn";
      iconKind = "warn";
      badge = "Needs attention";
      title = snap.nextAction?.title || "Re-run Pre-PR Check on updated HEAD";
      instruction = snap.nextAction?.instruction || snap.nextAction?.hint || "New edits invalidated the PR check. Re-run /pre-pr.";
      cmdLabel = snap.nextAction?.command || "/pre-pr";
      cmdPrompt = snap.nextAction?.prompt || cmdLabel;
    } else if (plan?.status === "waiting_gate") {
      guided = true;
      tone = "is-yourturn";
      iconKind = "dot";
      badge = "Your turn";
      if (plan.waitingArtifact === "diagnosis") {
        const diagArt = (plan.artifacts || []).find((a) => a.name === "diagnosis.md") || plan.artifact;
        title = snap.nextAction?.title || "Review root-cause diagnosis";
        instruction =
          snap.nextAction?.instruction || "Review diagnosis.md, then run /plan to draft a fix or close read-only.";
        cmdLabel = "/plan";
        cmdPrompt = snap.nextAction?.prompt || "/plan";
        if (diagArt) {
          secondaryAction = { type: "artifact", label: "Open Diagnosis", artifact: diagArt };
        }
      } else {
        const planArt = (plan.artifacts || []).find((a) => a.name === "implementation_plan.md") || plan.artifact;
        title =
          snap.nextAction?.title ||
          (plan.combinedGate ? "Approve combined diagnosis and plan" : "Approve implementation plan");
        instruction =
          snap.nextAction?.instruction ||
          (plan.combinedGate
            ? "Review diagnosis and implementation plan, then click Proceed."
            : "Review implementation_plan.md, then click Proceed.");
        cmdLabel = "Proceed";
        cmdPrompt = snap.nextAction?.prompt || "Proceed";
        if (planArt) {
          secondaryAction = { type: "artifact", label: "Open Plan", artifact: planArt };
        }
      }
    } else if (review?.status === "waiting_gate") {
      guided = true;
      tone = "is-yourturn";
      iconKind = "dot";
      badge = "Your turn";
      title = snap.nextAction?.title || "Inspect PR dossier, then open PR";
      instruction = snap.nextAction?.instruction || "Review the PR dossier, then open or merge the PR.";
      cmdLabel = snap.nextAction?.command || "/astack-mode open the pr";
      cmdPrompt = snap.nextAction?.prompt || "/astack-mode open the pr";
      secondaryAction = { type: "view", label: "Open Dossier", view: "dossier" };
    } else if (snap.nextAction) {
      guided = true;
      tone = "is-idle";
      iconKind = "dot";
      badge = "Recommended next";
      title = snap.nextAction.title || snap.nextAction.stageLabel || "Next step";
      instruction = snap.nextAction.instruction || snap.nextAction.hint || "Ready to start.";
      cmdLabel = snap.nextAction.command || null;
      cmdPrompt = snap.nextAction.prompt || cmdLabel;
    } else {
      wrap.classList.add("hidden");
      return;
    }

    const appendIcon = (parent) => {
      if (iconKind === "check") {
        const ic = svgIcon("check-sm", 12);
        ic.classList.add("status-banner-icon");
        parent.appendChild(ic);
      } else if (iconKind === "warn") {
        const ic = svgIcon("warn", 12);
        ic.classList.add("status-banner-icon");
        parent.appendChild(ic);
      } else {
        const dot = el("span", tone === "is-running" ? "status-banner-dot pulse" : "status-banner-dot");
        dot.setAttribute("aria-hidden", "true");
        parent.appendChild(dot);
      }
    };

    wrap.classList.remove("hidden");
    banner.dataset.testid = "timeline-status-banner";
    if (!guided) {
      banner.className = `status-banner ${tone}`;
      const lead = el("div", "status-banner-lead");
      appendIcon(lead);
      lead.appendChild(el("span", "status-banner-badge", badge));
      lead.appendChild(el("span", "status-banner-copy", text));
      banner.appendChild(lead);
      if (manualHint) {
        banner.appendChild(el("span", "status-banner-manual-hint", manualHint));
      }
      return;
    }

    banner.className = `status-banner is-guided ${tone}`;
    const head = el("div", "status-banner-head");
    appendIcon(head);
    head.appendChild(el("span", "status-banner-badge", badge));
    if (title) head.appendChild(el("span", "status-banner-title", title));
    banner.appendChild(head);

    if (instruction) {
      banner.appendChild(el("p", "status-banner-instruction", instruction));
    }

    if (cmdPrompt || secondaryAction) {
      const cmdRow = el("div", "status-banner-cmd-row");
      if (cmdPrompt) {
        const codeEl = el("code", "status-banner-cmd", cmdPrompt);
        codeEl.dataset.testid = "status-banner-cmd";
        cmdRow.appendChild(codeEl);
      }
      const actions = el("div", "status-banner-actions");
      if (secondaryAction) {
        const secBtn = el("button", "status-banner-action", secondaryAction.label);
        secBtn.type = "button";
        if (secondaryAction.type === "artifact") {
          secBtn.addEventListener("click", () => openArtifact(secondaryAction.artifact, secBtn));
        } else if (secondaryAction.type === "view") {
          secBtn.addEventListener("click", () => switchView(secondaryAction.view));
        }
        actions.appendChild(secBtn);
      }
      if (cmdPrompt) {
        const isProceed = cmdPrompt === "Proceed";
        const copyBtn = el("button", "status-banner-action is-primary");
        copyBtn.type = "button";
        copyBtn.dataset.testid = "status-banner-copy";
        if (!isProceed) {
          copyBtn.appendChild(svgIcon("copy", 11));
        }
        copyBtn.appendChild(el("span", "", isProceed ? "Proceed" : "Copy command"));
        const meta = cmdLabel ? lookupCommandMeta(snap, cmdLabel) : null;
        copyBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          copyCommand(
            { ...(meta || {}), command: cmdLabel || cmdPrompt, copyText: cmdPrompt },
            copyBtn,
            cmdPrompt !== (cmdLabel || cmdPrompt),
          );
        });
        actions.appendChild(copyBtn);
      }
      cmdRow.appendChild(actions);
      banner.appendChild(cmdRow);
    }

    if (alternative && alternative.prompt) {
      const altRow = el("div", "status-banner-alt");
      altRow.appendChild(el("span", "status-banner-alt-label", "Optional:"));
      const altBtn = el("button", "subcmd-pill is-sans", alternative.label || alternative.command);
      altBtn.type = "button";
      altBtn.dataset.testid = "status-banner-alt";
      if (alternative.summary) {
        attachStatusPopover(altBtn, alternative.label || alternative.command, alternative.command, "", alternative.summary);
      }
      altBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        copyCommand({ command: alternative.command, copyText: alternative.prompt }, altBtn, true);
      });
      altRow.appendChild(altBtn);
      banner.appendChild(altRow);
    }
  }

  function renderPriorCycles(snap) {
    const wrap = document.getElementById("prior-cycles-wrap");
    if (!wrap) return;
    const prior = Array.isArray(snap?.cycles?.prior) ? snap.cycles.prior : [];
    if (state.panelMode === "review_pr" || prior.length === 0) {
      wrap.replaceChildren();
      wrap.classList.add("hidden");
      return;
    }
    wrap.classList.remove("hidden");

    const latestPrior = prior[prior.length - 1];
    const latestPrs = Array.isArray(latestPrior?.prs) ? latestPrior.prs : [];
    const mergedPr = latestPrs.find((p) => p.state === "merged") || latestPrs[0] || null;
    const summaryTail = mergedPr
      ? `PR #${mergedPr.number} ${mergedPr.state || "open"}`
      : latestPrior?.outcome || "completed";
    const toggleLabel = prior.length === 1
      ? `1 earlier cycle · ${summaryTail}`
      : `${prior.length} earlier cycles · latest ${summaryTail}`;

    const toggle = el("button", "prior-cycles-toggle");
    toggle.type = "button";
    toggle.dataset.testid = "prior-cycles-toggle";
    toggle.setAttribute("aria-expanded", String(state.priorCyclesExpanded));
    if (latestPrior?.shipped) {
      const ic = svgIcon("check-sm", 11);
      ic.classList.add("prior-cycles-check");
      toggle.appendChild(ic);
    }
    toggle.appendChild(el("span", "prior-cycles-toggle-label", toggleLabel));
    const chev = svgIcon("chevron", 12);
    chev.classList.add("chev");
    toggle.appendChild(chev);
    toggle.addEventListener("click", () => {
      state.priorCyclesExpanded = !state.priorCyclesExpanded;
      renderPriorCycles(state.snap);
    });

    const nodes = [toggle];
    if (state.priorCyclesExpanded) {
      const ul = el("ul", "prior-cycles-list");
      ul.dataset.testid = "prior-cycles-list";
      for (const cyc of [...prior].reverse()) {
        const li = el("li", "prior-cycle-row");
        const head = el("div", "prior-cycle-head");
        head.appendChild(el("span", "prior-cycle-num", `Cycle ${cyc.cycleNumber}`));
        head.appendChild(el("span", `prior-cycle-outcome ${cyc.outcome || "built"}`, cyc.outcome || "completed"));
        const metaParts = [];
        if (cyc.agentsCount > 0) metaParts.push(`${cyc.agentsCount} ${cyc.agentsCount === 1 ? "agent" : "agents"}`);
        if (cyc.tasksCount > 0) metaParts.push(`${cyc.tasksCount} ${cyc.tasksCount === 1 ? "task" : "tasks"}`);
        if (metaParts.length > 0) {
          head.appendChild(el("span", "prior-cycle-meta", metaParts.join(" · ")));
        }
        li.appendChild(head);

        const prs = Array.isArray(cyc.prs) ? cyc.prs : [];
        if (prs.length > 0) {
          const prRow = el("div", "prior-cycle-prs");
          for (const p of prs) {
            const st = p.state || "open";
            if (p.url) {
              const link = el("a", "pr-link prior-cycle-pr");
              link.href = p.url;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              link.appendChild(svgIcon(st === "merged" ? "pr-merged" : "pr", 11));
              link.appendChild(el("span", "pr-num", `#${p.number}`));
              link.appendChild(el("span", `pr-badge ${st}`, st));
              prRow.appendChild(link);
            } else {
              const tag = el("span", "prior-cycle-pr");
              tag.appendChild(svgIcon(st === "merged" ? "pr-merged" : "pr", 11));
              tag.appendChild(el("span", "pr-num", `#${p.number}`));
              tag.appendChild(el("span", `pr-badge ${st}`, st));
              prRow.appendChild(tag);
            }
          }
          li.appendChild(prRow);
        }
        ul.appendChild(li);
      }
      nodes.push(ul);
    }
    wrap.replaceChildren(...nodes);
  }

  function renderFooter(snap) {
    const footer = document.getElementById("panel-footer");
    if (!footer) return;
    const helpMeta = (snap && lookupCommandMeta(snap, "/astack-help")) || {
      command: "/astack-help",
      copyText: "/astack-help",
      state: "pending",
      optional: true,
    };
    const helpChip = buildCommandChip(helpMeta);
    const refLink = el("a", "footer-link");
    refLink.href = `${DOCS_URL_PREFIX}blob/main/docs/user-guide.md`;
    refLink.target = "_blank";
    refLink.rel = "noopener noreferrer";
    refLink.appendChild(el("span", "", "Full timeline reference"));
    refLink.appendChild(svgIcon("external", 10));
    footer.replaceChildren(helpChip, refLink);
  }

  function resolveDefaultGuideStage(snap, stages) {
    if (snap?.setup?.status === "needs_setup") return "setup";
    const targetId = snap?.activity?.liveStageIds?.[0] || snap?.activity?.suggestedStageId;
    if (targetId && Array.isArray(stages) && stages.some((s) => s.id === targetId)) {
      return targetId;
    }
    return "plan";
  }

  function resolveStageGuideBadge(stageId, snap) {
    if (!snap) return null;
    if (stageId === "setup") {
      return snap.setup?.status === "needs_setup" ? { text: "needed", cls: "warn" } : null;
    }
    const stage = snap.stages?.find((s) => s.id === stageId);
    const act = snap.activity || {};
    if (stage?.status === "error") return { text: "escalated", cls: "warn" };
    if (stage?.status === "stale") return { text: "re-run", cls: "warn" };
    if (stage?.status === "waiting_gate") return { text: "review", cls: "warn" };
    if (
      stageId === "build" &&
      (act.agentsWorkingCount > 0 || act.boost?.active || act.goal?.active || act.teamwork?.active)
    ) {
      return {
        text: act.agentsWorkingCount > 0 ? `${act.agentsWorkingCount} live` : "active",
        cls: "active",
      };
    }
    if (stageId === "ship") {
      const count = (act.schedules || []).filter((s) => s.active).length;
      if (count > 0) {
        return { text: `${count} timer${count === 1 ? "" : "s"}`, cls: "active" };
      }
    }
    if (stage?.status === "active") return { text: "running", cls: "active" };
    if (stage?.status === "next") return { text: "next", cls: "active" };
    return null;
  }

  const COMMAND_GUIDE_BADGES = {
    "/swarm": (act) => {
      const sw = act.swarm || {};
      if (!sw.active) return "";
      return sw.totalCount > 0 ? `${sw.workingCount || 0}/${sw.totalCount} live` : "active";
    },
    "/browser": (act) =>
      (act.subagents || []).some((a) => a.type === "browser" && a.status === "running") ? "in use" : "",
    "/run-workflow": (act) =>
      act.workflow?.active ? "running" : act.workflow?.suggestedReview ? "for Pre-PR Check" : "",
    "/boost": (act) => (act.boost?.active ? "active" : ""),
    "/goal": (act) => (act.goal?.active ? "active" : ""),
    "/teamwork": (act) => (act.teamwork?.active ? "active" : ""),
    "/schedule": (act) => {
      const count = (act.schedules || []).filter((s) => s.active).length;
      return count > 0 ? `${count} timer${count === 1 ? "" : "s"}` : "";
    },
    "/automation": (act) => {
      const count = (act.automations || []).filter((a) => a.active).length;
      return count > 0 ? `${count} on` : "";
    },
    subagents: (act) => {
      const count = act.runningSubagentsCount || 0;
      return count > 0 ? `${count} live` : "";
    },
  };

  function resolveCommandGuideBadge(cmd, snap) {
    const resolver = COMMAND_GUIDE_BADGES[cmd];
    return resolver ? resolver(snap?.activity || {}) : "";
  }

  const GUIDE_STAGE_STATUS = {
    active: { word: "running", cls: "" },
    waiting_gate: { word: "review", cls: "warn" },
    error: { word: "escalated", cls: "warn" },
    stale: { word: "re-run", cls: "warn" },
    done: { word: "done", cls: "done" },
  };

  function resolveGuideHeaderStatus(snap) {
    if (snap?.setup?.status === "needs_setup") {
      return { text: "Setup needed", cls: "warn" };
    }
    const stages = snap?.stages || [];
    const liveIds = snap?.activity?.liveStageIds || [];
    const focalStage =
      selectPrimaryRunningStage(stages, liveIds) ||
      stages.find((s) => s.railState === "error" || s.railState === "stale" || s.railState === "yourturn") ||
      stages.find((s) => s.id === snap?.activity?.suggestedStageId) ||
      stages.find((s) => s.railState === "done");
    if (focalStage) {
      const mapped = GUIDE_STAGE_STATUS[focalStage.status];
      return {
        text: `${focalStage.label} ${mapped ? mapped.word : focalStage.status}`,
        cls: mapped ? mapped.cls : "",
      };
    }
    return { text: "Ready", cls: "" };
  }

  function buildGuideCommandChip(cmd, snap, liveText = "") {
    const meta = lookupCommandMeta(snap, cmd);
    const isInternal = meta?.invocable === false;
    const chip = el(isInternal ? "span" : "button", isInternal ? "guide-cmd-chip is-internal" : "guide-cmd-chip");
    if (isInternal) {
      chip.tabIndex = 0;
      chip.setAttribute("role", "status");
      attachCommandPopover(chip, meta);
    } else {
      chip.type = "button";
      wireCommandAction(chip, meta || cmd);
    }
    chip.appendChild(el("span", "", cmd));
    if (liveText) {
      chip.appendChild(el("span", "guide-cmd-live", liveText));
    }
    return chip;
  }

  function buildGuidePromptCard(selected, snap) {
    const card = el("div", "prompt-card");
    card.dataset.testid = "guide-prompt-card";

    const cardHead = el("div", "prompt-card-head");
    cardHead.appendChild(el("span", "prompt-card-kicker", selected.kicker));
    const copyBtn = el("button", "copy-inline-btn");
    copyBtn.type = "button";
    copyBtn.setAttribute("aria-label", `Copy ${selected.label} prompt`);
    copyBtn.appendChild(svgIcon("copy", 12));
    copyBtn.appendChild(el("span", "", "Copy"));
    copyBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      copyCommand({ command: selected.commands[0] || selected.label, copyText: selected.prompt }, copyBtn, true);
    });
    cardHead.appendChild(copyBtn);
    card.appendChild(cardHead);

    card.appendChild(el("p", "prompt-card-code", selected.prompt));
    card.appendChild(el("p", "prompt-card-how", selected.how));

    const foot = el("div", "prompt-card-foot");
    const tags = el("div", "prompt-cmd-tags");
    for (const cmd of selected.commands || []) {
      tags.appendChild(buildGuideCommandChip(cmd, snap));
    }
    foot.appendChild(tags);
    if (selected.ownership) {
      foot.appendChild(el("span", "guide-owner-note", selected.ownership));
    }
    card.appendChild(foot);
    return card;
  }

  function renderDelegateGuide(snap) {
    const container = document.getElementById("delegate-view");
    const guide = window.ASTACK_CATALOG?.delegateGuide;
    const stages = guide?.stages || [];
    if (!container || stages.length === 0) return;

    const activeEl = container.contains(document.activeElement) ? document.activeElement : null;
    const activeTestId = activeEl?.dataset?.testid || null;
    const restoreFocusVisible = Boolean(activeTestId && activeEl?.matches?.(":focus-visible"));

    const contextStageId = resolveDefaultGuideStage(snap, stages);
    if (!state.guideUserToggled) {
      state.guideExpandedStage = contextStageId;
    }

    const header = el("header", "delegate-header");
    const backBtn = el("button", "back-btn");
    backBtn.type = "button";
    backBtn.id = "back-to-timeline";
    backBtn.dataset.testid = "back-to-timeline";
    backBtn.appendChild(svgIcon("back", 12));
    backBtn.appendChild(el("span", "", "Timeline"));
    backBtn.addEventListener("click", () => switchView("timeline", true));
    header.appendChild(backBtn);

    const pillInfo = resolveGuideHeaderStatus(snap);
    const titleRow = el("div", "delegate-title-row");
    titleRow.appendChild(el("h1", "title", "Command Guide"));
    const statusPill = el("span", pillInfo.cls ? `delegate-status-pill ${pillInfo.cls}` : "delegate-status-pill");
    const pDot = el("span", "live-dot");
    pDot.style.background = "currentColor";
    statusPill.appendChild(pDot);
    statusPill.appendChild(el("span", "", pillInfo.text));
    titleRow.appendChild(statusPill);
    header.appendChild(titleRow);
    header.appendChild(
      el("p", "delegate-lead", "Pick a stage to see combined prompts and commands you can copy straight into chat."),
    );

    const groupsWrap = el("div", "guide-stage-groups");
    groupsWrap.dataset.testid = "guide-stage-groups";

    for (const stage of stages) {
      const isOpen = state.guideExpandedStage === stage.id;
      const isContext = stage.id === contextStageId;
      const sec = el("section", isContext ? "guide-stage-group is-context" : "guide-stage-group");
      sec.setAttribute("aria-label", stage.title);

      const heading = el("h2", "guide-acc-heading");
      const accBtn = el("button", "guide-acc-btn");
      accBtn.type = "button";
      accBtn.dataset.testid = `guide-stage-${stage.id}`;
      accBtn.setAttribute("aria-expanded", String(isOpen));
      accBtn.addEventListener("click", () => {
        state.guideUserToggled = true;
        state.guideExpandedStage = state.guideExpandedStage === stage.id ? null : stage.id;
        state.guideCmdDrawerOpen = false;
        renderDelegateGuide(state.snap);
      });

      const iconWrap = el("span", "guide-acc-icon");
      iconWrap.appendChild(svgIcon(stage.icon, 14));
      accBtn.appendChild(iconWrap);

      const copyWrap = el("span", "guide-acc-copy");
      copyWrap.appendChild(el("span", "guide-acc-title", stage.title));
      copyWrap.appendChild(el("span", "guide-acc-sub", stage.subtitle));
      accBtn.appendChild(copyWrap);

      const badge = resolveStageGuideBadge(stage.id, snap);
      if (badge) {
        accBtn.appendChild(el("span", `guide-live-badge ${badge.cls}`.trim(), badge.text));
      }

      const chev = svgIcon("chevron", 13);
      chev.classList.add("chev");
      accBtn.appendChild(chev);
      heading.appendChild(accBtn);
      sec.appendChild(heading);

      if (isOpen) {
        const panel = el("div", "guide-stage-panel");
        panel.dataset.testid = `guide-panel-${stage.id}`;
        const selectedId = state.guideSelectedExampleByStage[stage.id] || stage.examples[0].id;
        const selected = stage.examples.find((e) => e.id === selectedId) || stage.examples[0];

        const chipsRow = el("div", "guide-example-chips");
        chipsRow.setAttribute("role", "group");
        chipsRow.setAttribute("aria-label", `${stage.title} examples`);
        for (const ex of stage.examples) {
          const chip = el("button", "pick-chip", ex.label);
          chip.type = "button";
          chip.dataset.testid = `guide-example-${ex.id}`;
          chip.setAttribute("aria-pressed", String(ex.id === selected.id));
          chip.addEventListener("click", () => {
            state.guideSelectedExampleByStage[stage.id] = ex.id;
            renderDelegateGuide(state.snap);
          });
          chipsRow.appendChild(chip);
        }
        panel.appendChild(chipsRow);
        panel.appendChild(buildGuidePromptCard(selected, snap));

        const drawer = el("div", "guide-cmd-drawer");
        const toggle = el("button", "guide-cmd-drawer-btn");
        toggle.type = "button";
        toggle.dataset.testid = `guide-cmds-toggle-${stage.id}`;
        toggle.setAttribute("aria-expanded", String(state.guideCmdDrawerOpen));
        const dChev = svgIcon("chevron", 11);
        dChev.classList.add("chev");
        toggle.appendChild(dChev);
        toggle.appendChild(el("span", "", `Commands (${stage.commands.length})`));
        toggle.addEventListener("click", () => {
          state.guideCmdDrawerOpen = !state.guideCmdDrawerOpen;
          renderDelegateGuide(state.snap);
        });
        drawer.appendChild(toggle);

        if (state.guideCmdDrawerOpen) {
          const drawerChips = el("div", "guide-cmd-drawer-chips");
          for (const cmd of stage.commands) {
            drawerChips.appendChild(buildGuideCommandChip(cmd, snap, resolveCommandGuideBadge(cmd, snap)));
          }
          drawer.appendChild(drawerChips);
        }
        panel.appendChild(drawer);
        sec.appendChild(panel);
      }

      groupsWrap.appendChild(sec);
    }

    const footerClone = el("footer", "panel-footer");
    footerClone.dataset.testid = "delegate-footer";
    const fLeft = el("a", "footer-link");
    fLeft.href = "https://antigravity.google/docs/commands/";
    fLeft.target = "_blank";
    fLeft.rel = "noopener noreferrer";
    fLeft.appendChild(el("span", "", "Antigravity commands"));
    fLeft.appendChild(svgIcon("external", 10));
    const fRight = el("a", "footer-link");
    fRight.href = `${DOCS_URL_PREFIX}blob/main/docs/agent-timeline.md`;
    fRight.target = "_blank";
    fRight.rel = "noopener noreferrer";
    fRight.appendChild(el("span", "", "agent-timeline.md"));
    fRight.appendChild(svgIcon("external", 10));
    footerClone.replaceChildren(fLeft, fRight);

    container.replaceChildren(header, groupsWrap, footerClone);
    if (state.popoverAnchor && !document.contains(state.popoverAnchor)) {
      hideCommandPopover();
    }
    if (restoreFocusVisible && activeTestId) {
      const replacement = container.querySelector(`[data-testid="${CSS.escape(activeTestId)}"]`);
      replacement?.focus({ preventScroll: true });
    }
  }

  function renderTrustView(snap) {
    const container = document.getElementById("trust-view");
    const trust = snap?.trust;
    if (!container || !trust) return;

    const header = el("header", "delegate-header");
    const backBtn = el("button", "back-btn");
    backBtn.type = "button";
    backBtn.id = "back-from-trust";
    backBtn.dataset.testid = "back-from-trust";
    backBtn.appendChild(svgIcon("back", 10));
    backBtn.appendChild(el("span", "", "Timeline"));
    backBtn.addEventListener("click", () => switchView("timeline", true));
    header.appendChild(backBtn);

    const titleRow = el("div", "delegate-title-row");
    titleRow.appendChild(el("h1", "title", "Trust & Autonomy"));
    const statusPill = el("span", "delegate-status-pill");
    const pDot = el("span", "live-dot");
    pDot.style.background = "currentColor";
    statusPill.appendChild(pDot);
    statusPill.appendChild(
      el(
        "span",
        "",
        trust.frozen
          ? "Frozen (ledger invalid)"
          : trust.beastOn
            ? `Auto On · ${trust.promotionMode === "auto" ? "Auto-promote On" : "Auto-promote Off"}`
            : "Auto Off",
      ),
    );
    titleRow.appendChild(statusPill);
    header.appendChild(titleRow);
    header.appendChild(
      el("p", "delegate-lead", "Earned per (repo, category) from graded outcomes (clean 1, edited 0.5, reverted 0). Plain code routes; human ceilings always cap autonomy."),
    );

    const picker = el("section", "delegate-picker");
    picker.appendChild(el("span", "delegate-picker-label", "Autonomy & Promotion Settings (Auto Mode is per chat; promotion and ceilings are per repo)"));
    const row1 = el("div", "delegate-pick-chips");
    for (const [val, lbl] of [[false, "Auto Mode: Off"], [true, "Auto Mode: On"]]) {
      const b = el("button", "pick-chip", lbl);
      b.type = "button";
      b.setAttribute("aria-pressed", String(Boolean(trust.beastOn) === val));
      b.addEventListener("click", () => updateTrustSettings({ beastOn: val }, `Auto Mode ${val ? "On" : "Off"}`));
      row1.appendChild(b);
    }
    for (const [val, lbl] of [["manual", "Auto-promote: Off (default)"], ["auto", "Auto-promote: On up to Ceiling"]]) {
      const b = el("button", "pick-chip", lbl);
      b.type = "button";
      b.disabled = val === "auto" && Boolean(trust.promotionLockedByPolicy);
      b.setAttribute("aria-pressed", String(trust.promotionMode === val));
      b.addEventListener("click", () => updateTrustSettings({ promotionMode: val }, `Auto-promote ${val === "auto" ? "On" : "Off"}`));
      row1.appendChild(b);
    }
    picker.appendChild(row1);

    const secWrap = el("div", "guide-sections");
    const sec = el("section", "guide-section");
    const head = el("div", "guide-section-head");
    head.append(
      el("span", "guide-section-title", "Categories"),
      el("span", "guide-section-sub", `Active: ${trust.activeCategory}`),
      el("span", trust.chainValid ? "guide-section-stat active" : "guide-section-stat", trust.chainValid ? "Ledger hash chain valid" : "Ledger broken (L0 frozen)"),
    );
    sec.appendChild(head);

    for (const cat of trust.categories || []) {
      const row = el("div", cat.id === trust.activeCategory ? "trust-cat-row is-active-cat" : "trust-cat-row");
      const top = el("div", "trust-cat-top");
      top.appendChild(el("span", "trust-cat-name", cat.id));
      top.appendChild(el("span", cat.level >= 2 ? "guide-status-pill done" : "guide-status-pill", `L${cat.level}`));
      top.appendChild(el("span", "guide-badge", `T ${Number(cat.score ?? 0).toFixed(2)}`));
      top.appendChild(el("span", "guide-badge", `Brier ${Number(cat.brier ?? 0).toFixed(2)}`));
      top.appendChild(el("span", "trust-cat-spacer"));
      top.appendChild(el("span", "beast-ctrl-label", cat.maxCeiling < 3 ? "Cap (L2 max):" : "Ceiling:"));
      for (const cap of [1, 2, 3]) {
        const locked = cap > cat.maxCeiling;
        const btn = el("button", locked ? "subcmd-pill is-sans is-locked" : "subcmd-pill is-sans", `L${cap}`);
        btn.type = "button";
        btn.disabled = locked;
        btn.setAttribute("aria-pressed", String(cat.ceiling === cap));
        btn.title = locked ? `${cat.id} is capped at L${cat.maxCeiling}` : `Set ${cat.id} ceiling to L${cap}`;
        btn.addEventListener("click", () => updateTrustSettings({ setCeiling: { category: cat.id, ceiling: cap } }, `${cat.id} ceiling set to L${cap}`));
        top.appendChild(btn);
      }

      const bar = el("div", "trust-ema-bar");
      const fill = el("div", "trust-ema-fill");
      fill.style.width = `${Math.round(Number(cat.score ?? 0) * 100)}%`;
      bar.appendChild(fill);

      const meta = el("div", "trust-cat-meta");
      meta.appendChild(el("span", "", `${cat.label} · ${cat.clean} clean · ${cat.edited} edited · ${cat.reverted} reverted`));
      if (cat.promoReady && cat.eligibleNextLevel !== null) {
        const pBtn = el("button", "subcmd-pill is-sans ran", `Promote -> L${cat.eligibleNextLevel}`);
        pBtn.type = "button";
        pBtn.addEventListener("click", () => updateTrustSettings({ promoteCategory: cat.id }, `${cat.id} promoted to L${cat.eligibleNextLevel}`));
        meta.appendChild(pBtn);
      }

      row.append(top, bar, meta);
      sec.appendChild(row);
    }
    secWrap.appendChild(sec);
    container.replaceChildren(header, picker, secWrap);
  }

  function buildSubViewHeader({ backId, refreshId, title, pillText, pillClass = "", leadText, loading = false, onRefresh }) {
    const header = el("header", "delegate-header");
    const navRow = el("div", "artifact-nav-row");
    const backBtn = el("button", "back-btn");
    backBtn.type = "button";
    backBtn.id = backId;
    backBtn.dataset.testid = backId;
    backBtn.appendChild(svgIcon("back", 10));
    backBtn.appendChild(el("span", "", "Timeline"));
    backBtn.addEventListener("click", () => switchView("timeline", true));
    navRow.appendChild(backBtn);

    if (onRefresh) {
      const refBtn = el("button", "refresh-btn");
      refBtn.type = "button";
      refBtn.id = refreshId;
      refBtn.dataset.testid = refreshId;
      refBtn.disabled = Boolean(loading);
      refBtn.textContent = loading ? "Refreshing..." : "Refresh";
      refBtn.addEventListener("click", onRefresh);
      navRow.appendChild(refBtn);
    }
    header.appendChild(navRow);

    const titleRow = el("div", "delegate-title-row");
    titleRow.appendChild(el("h1", "title", title));
    if (pillText) {
      const statusPill = el("span", pillClass ? `delegate-status-pill ${pillClass}` : "delegate-status-pill");
      const pDot = el("span", "live-dot");
      pDot.style.background = "currentColor";
      statusPill.appendChild(pDot);
      statusPill.appendChild(el("span", "", pillText));
      titleRow.appendChild(statusPill);
    }
    header.appendChild(titleRow);
    if (leadText) {
      header.appendChild(el("p", "delegate-lead", leadText));
    }
    return header;
  }

  function buildCopyActionPill(label, copyText, extraClass = "") {
    const btn = el("button", `subcmd-pill is-sans ${extraClass}`.trim(), label);
    btn.type = "button";
    btn.addEventListener("click", () => copyCommand({ command: label, copyText }, btn, copyText !== label));
    return btn;
  }

  async function loadPanelEndpoint(slotKey, endpoint, renderFn) {
    const slot = state[slotKey];
    const reqSeq = ++slot.reqSeq;
    slot.loading = true;
    slot.error = null;
    renderFn();
    try {
      const res = await apiFetch(endpoint, {
        conversationId: getConversationId(false),
        workspaceUri: state.workspaceUri,
      });
      if (reqSeq !== slot.reqSeq) return;
      if (!res.ok) {
        slot.error = `Request failed (${res.status})`;
      } else {
        slot.data = await res.json();
      }
    } catch (err) {
      if (reqSeq !== slot.reqSeq) return;
      slot.error = err?.message || "Could not load view.";
    } finally {
      if (reqSeq === slot.reqSeq) {
        slot.loading = false;
        renderFn();
      }
    }
  }

  function loadDossierView() {
    return loadPanelEndpoint("dossier", "/api/dossier", renderDossierView);
  }

  function loadAuditView() {
    return loadPanelEndpoint("audit", "/api/arch-audit", renderAuditView);
  }

  async function loadWorkbenchView(paramsOverride = {}) {
    const slot = state.workbench;
    const reqSeq = ++slot.reqSeq;
    slot.loading = true;
    slot.error = null;
    renderWorkbenchView();
    try {
      const res = await apiFetch("/api/workbench", {
        conversationId: getConversationId(false),
        workspaceUri: state.workspaceUri,
        ...(paramsOverride.stage ? { stage: paramsOverride.stage } : {}),
        ...(paramsOverride.tab ? { tab: paramsOverride.tab } : {}),
      });
      if (reqSeq !== slot.reqSeq) return null;
      if (!res.ok) {
        slot.error = `Request failed (${res.status})`;
        return null;
      }
      const data = await res.json();
      slot.data = data;
      return data;
    } catch (err) {
      if (reqSeq !== slot.reqSeq) return null;
      slot.error = err?.message || "Could not load AStack Workbench.";
      return null;
    } finally {
      if (reqSeq === slot.reqSeq) {
        slot.loading = false;
        renderWorkbenchView();
      }
    }
  }

  function dossierToneClass(tone) {
    if (tone === "err") return "err";
    if (tone === "warn") return "warn";
    if (tone === "ok") return "done";
    return "";
  }

  function pluralFiles(count) {
    return `${count} ${count === 1 ? "file" : "files"}`;
  }

  function makeDossierFileBtn(filePath, line, uri) {
    const btn = el("button", "audit-file-btn", `${filePath}:${line || 1}`);
    btn.type = "button";
    btn.addEventListener("click", () => openWorkspaceFile(uri, `${filePath}:${line || 1}`));
    return btn;
  }

  function renderDossierView() {
    const container = document.getElementById("dossier-view");
    if (!container) return;
    const slot = state.dossier;
    const res = slot.data;
    const ev = res?.ok ? res.evidence : null;
    const vm = res?.ok ? res.viewModel : null;

    let pillText = slot.loading ? "Compiling..." : "Idle";
    let pillClass = "";
    let leadText = "Branch diff blast radius, guided reading clusters, and PR verifier findings for the active repository.";

    if (vm) {
      const h = vm.header;
      pillText = `Tier ${h.riskTier} (${h.riskLabel})`;
      pillClass = h.riskTier >= 3 ? "err" : h.riskTier === 2 ? "warn" : h.riskTier === 0 ? "done" : "";
      leadText = `${h.freshness} · ${h.shortHead} · Round ${h.reviewRound}/${h.maxReviewRounds} (${h.roundState})`;
    } else if (slot.error || (res && !res.ok)) {
      pillText = res?.reason === "non_repo" || res?.reason === "no_workspace" ? "Unavailable" : "Error";
      pillClass = res?.reason === "non_repo" || res?.reason === "no_workspace" ? "warn" : "err";
    }

    const header = buildSubViewHeader({
      backId: "back-from-dossier",
      refreshId: "refresh-dossier",
      title: "PR Dossier",
      pillText,
      pillClass,
      leadText,
      loading: slot.loading,
      onRefresh: () => loadDossierView(),
    });

    const body = el("div", "dossier-sections");

    if (!res && slot.loading) {
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", "Compiling PR review dossier..."));
      body.appendChild(sec);
    } else if (slot.error || (res && !res.ok)) {
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", slot.error || res.message || "Could not compile PR dossier."));
      const acts = el("div", "dossier-actions");
      if (slot.error) {
        const retryBtn = el("button", "subcmd-pill is-sans", "Retry");
        retryBtn.type = "button";
        retryBtn.addEventListener("click", () => loadDossierView());
        acts.appendChild(retryBtn);
      }
      acts.appendChild(buildCopyActionPill("/pre-pr", "/pre-pr"));
      sec.appendChild(acts);
      body.appendChild(sec);
    } else if (vm) {
      const dec = vm.decision;
      const banner = el("section", `dossier-banner ${dossierToneClass(dec.tone)}`.trim());
      banner.dataset.testid = "dossier-decision-banner";
      const bHead = el("div", "dossier-banner-head");
      const bLeft = el("div", "dossier-banner-left");
      bLeft.appendChild(el("span", "dossier-banner-tag", dec.badge));
      bLeft.appendChild(el("h2", "dossier-banner-title", dec.headline));
      bHead.appendChild(bLeft);
      bHead.appendChild(
        el(
          "span",
          `dossier-badge ${dossierToneClass(dec.tone)}`.trim(),
          `Inherent ${dec.inherentScore.toFixed(2)} -> Residual ${dec.residualScore.toFixed(2)} (${dec.residual})`,
        ),
      );
      banner.appendChild(bHead);

      const whyLine = el("p", "dossier-banner-line");
      whyLine.append(el("strong", "", "Why: "), document.createTextNode(dec.why));
      const nextLine = el("p", "dossier-banner-line");
      nextLine.append(el("strong", "", "Next: "), document.createTextNode(dec.next));
      banner.append(whyLine, nextLine);
      body.appendChild(banner);

      const intentSec = el("section", "dossier-intent");
      const intentLeft = el("div", "dossier-intent-left");
      const intentBadgeText = !vm.intentStrip.declared
        ? "No Intent Card"
        : vm.intentStrip.inScope
          ? "In Scope"
          : `Scope Drift (${vm.intentStrip.driftedCount})`;
      const intentBadgeCls = !vm.intentStrip.declared ? "" : vm.intentStrip.inScope ? "done" : "err";
      intentLeft.appendChild(el("span", `dossier-badge ${intentBadgeCls}`.trim(), intentBadgeText));
      if (vm.intentStrip.goal) {
        intentLeft.appendChild(el("span", "dossier-intent-goal", vm.intentStrip.goal));
      }
      const rbWrap = el("div", "dossier-rollback");
      rbWrap.appendChild(el("code", "dossier-rollback-code", vm.intentStrip.rollbackPlan));
      const cpBtn = el("button", "copy-inline-btn", "Copy");
      cpBtn.type = "button";
      cpBtn.addEventListener("click", async () => {
        const ok = await writeClipboard(vm.intentStrip.rollbackPlan);
        showToast(ok ? `Copied rollback: ${vm.intentStrip.rollbackPlan}` : vm.intentStrip.rollbackPlan);
      });
      rbWrap.appendChild(cpBtn);
      intentSec.append(intentLeft, rbWrap);
      body.appendChild(intentSec);

      const ver = vm.verifier || {};
      const crit = vm.critic || {};
      const secAx = vm.security || {};
      const proveAx = vm.proveTest || {};
      const rSum = vm.reviewSummary || { blockingCount: 0, totalCount: 0, axes: {}, items: [] };

      const wbSec = el("section", "dossier-section");
      wbSec.dataset.testid = "dossier-review-workbench";
      const wbHead = el("div", "dossier-section-head");
      wbHead.appendChild(el("h2", "dossier-section-title", "Review Findings"));
      const totalLabel = rSum.blockingCount > 0
        ? `${rSum.blockingCount} blocking · ${rSum.totalCount} total`
        : `${rSum.totalCount} item${rSum.totalCount === 1 ? "" : "s"} · 0 blocking`;
      wbHead.appendChild(el("span", `dossier-badge ${rSum.blockingCount > 0 ? "err" : "done"}`, totalLabel));
      wbSec.appendChild(wbHead);

      const axisGrid = el("div", "dossier-axis-grid");
      axisGrid.dataset.testid = "dossier-multi-axis-strip";
      axisGrid.setAttribute("aria-label", "Multi-Axis Review Strip");
      for (const axisKey of ["verifier", "critic", "security"]) {
        const ax = rSum.axes?.[axisKey] || {};
        const toneCls = ax.attached ? dossierToneClass(ax.tone) : "";
        const card = el("button", `dossier-axis-card ${toneCls}${slot.axisTab === axisKey ? " is-selected" : ""}`.trim());
        card.type = "button";
        card.dataset.axis = axisKey;
        card.setAttribute("aria-pressed", String(slot.axisTab === axisKey));
        const head = el("div", "dossier-axis-head");
        head.appendChild(el("span", "dossier-axis-label", ax.label || axisKey));
        head.appendChild(el("span", `dossier-badge ${toneCls}`.trim(), ax.status || "NOT RUN"));
        card.appendChild(head);
        const subText = ax.attached
          ? `${ax.blockingCount ?? 0} blocking · ${ax.totalCount ?? 0} total${ax.stale ? " (stale)" : ""}`
          : ax.summary || "Not run yet";
        card.appendChild(el("div", "dossier-axis-sub", subText));
        card.addEventListener("click", () => {
          slot.axisTab = slot.axisTab === axisKey ? "all" : axisKey;
          renderDossierView();
        });
        axisGrid.appendChild(card);
      }
      wbSec.appendChild(axisGrid);

      for (const [label, isStale, commitSha, cmd] of [
        ["findings.json", ver.stale, ver.verifiedHead, "/pre-pr"],
        ["critique.json", crit.stale, crit.headSha, "design-critic"],
        ["security-findings.json", secAx.stale, secAx.headSha, "security-auditor"],
      ]) {
        if (isStale) {
          wbSec.appendChild(
            el(
              "div",
              "dossier-stale-alert",
              `Stale ${label}: audited ${commitSha || "an older commit"}, current HEAD is ${vm.header.shortHead}. Re-run ${cmd}.`,
            ),
          );
        }
      }

      const itemsList = Array.isArray(rSum.items) ? rSum.items : [];
      const tabBar = el("div", "dossier-workbench-bar");
      const tabs = el("div", "guide-example-chips");
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "Filter review items by axis");
      const axisCounts = {
        all: itemsList.length,
        verifier: itemsList.filter((i) => i.axis === "verifier").length,
        critic: itemsList.filter((i) => i.axis === "critic").length,
        security: itemsList.filter((i) => i.axis === "security").length,
      };
      for (const [tabKey, tabLabel] of [
        ["all", "All"],
        ["verifier", "Verifier"],
        ["critic", "Critique"],
        ["security", "Security"],
      ]) {
        const btn = el("button", "pick-chip", `${tabLabel} (${axisCounts[tabKey]})`);
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", String(slot.axisTab === tabKey));
        btn.setAttribute("aria-pressed", String(slot.axisTab === tabKey));
        btn.addEventListener("click", () => {
          slot.axisTab = tabKey;
          renderDossierView();
        });
        tabs.appendChild(btn);
      }
      const blkBtn = el("button", "pick-chip", `Blocking only (${rSum.blockingCount})`);
      blkBtn.type = "button";
      blkBtn.dataset.testid = "dossier-blocking-toggle";
      blkBtn.setAttribute("aria-pressed", String(Boolean(slot.blockingOnly)));
      blkBtn.addEventListener("click", () => {
        slot.blockingOnly = !slot.blockingOnly;
        renderDossierView();
      });
      tabBar.append(tabs, blkBtn);
      wbSec.appendChild(tabBar);

      if (crit.attached && (slot.axisTab === "all" || slot.axisTab === "critic")) {
        const critBox = el("div", "dossier-critic-summary");
        const critMeta = el("div", "dossier-pill-strip");
        critMeta.appendChild(el("span", `dossier-badge ${dossierToneClass(crit.tone)}`.trim(), `Position: ${crit.position || "concerns"}`));
        if (crit.maintainabilityCost) {
          critMeta.appendChild(el("span", "dossier-badge", `Maintainability: ${crit.maintainabilityCost}`));
        }
        if (typeof crit.wouldStrangerUnderstand === "boolean") {
          critMeta.appendChild(el("span", `dossier-badge ${crit.wouldStrangerUnderstand ? "done" : "warn"}`, `Stranger clarity: ${crit.wouldStrangerUnderstand ? "yes" : "no"}`));
        }
        critBox.appendChild(critMeta);
        if (crit.strongestObjection) {
          const p = el("p", "dossier-banner-line");
          p.append(el("strong", "", "Strongest objection: "), document.createTextNode(crit.strongestObjection));
          critBox.appendChild(p);
        }
        if (crit.simplerAlternative) {
          const p = el("p", "dossier-banner-line");
          p.append(el("strong", "", "Simpler alternative: "), document.createTextNode(crit.simplerAlternative));
          critBox.appendChild(p);
        }
        if (Array.isArray(crit.assumptionsIntroduced) && crit.assumptionsIntroduced.length > 0) {
          const det = el("details", "dossier-item-details");
          det.appendChild(el("summary", "dossier-item-details-sum", `Assumptions introduced (${crit.assumptionsIntroduced.length})`));
          const ul = el("ul", "dossier-dropped-list");
          for (const a of crit.assumptionsIntroduced) ul.appendChild(el("li", "", a));
          det.appendChild(ul);
          critBox.appendChild(det);
        }
        wbSec.appendChild(critBox);
      }

      const visibleItems = itemsList.filter((item) => {
        if (slot.axisTab !== "all" && item.axis !== slot.axisTab) return false;
        if (slot.blockingOnly && !item.blocking) return false;
        return true;
      });
      if (rSum.attachedAxesCount === 0) {
        wbSec.appendChild(el("p", "audit-empty", "No review reports attached yet. Run /pre-pr to audit HEAD."));
      } else if (visibleItems.length === 0) {
        wbSec.appendChild(el("p", "audit-empty", "No matching items in this view."));
      } else {
        for (const item of visibleItems) {
          const card = el("div", "dossier-finding-card");
          const fh = el("div", "dossier-finding-head");
          const meta = el("div", "dossier-finding-meta");
          meta.appendChild(el("span", "dossier-badge", item.axisLabel || item.axis));
          meta.appendChild(el("span", `dossier-badge ${item.blocking ? "err" : "warn"}`, item.severity));
          meta.appendChild(el("span", "", `${item.id} · ${item.category}`));
          fh.appendChild(meta);
          if (item.ruleRef) fh.appendChild(el("span", "dossier-section-sub", item.ruleRef));
          card.appendChild(fh);
          card.appendChild(el("div", "dossier-item-title", item.title));
          if (item.detail) card.appendChild(el("div", "audit-detail", item.detail));
          if (item.uri || item.file) card.appendChild(makeDossierFileBtn(item.file, item.line, item.uri));
          if (item.evidence || item.suggestedFix) {
            const det = el("details", "dossier-item-details");
            det.appendChild(el("summary", "dossier-item-details-sum", "Evidence & fix"));
            if (item.evidence) det.appendChild(el("div", "dossier-section-sub", `Evidence: ${item.evidence}`));
            if (item.suggestedFix) det.appendChild(el("div", "audit-detail", `Suggested fix: ${item.suggestedFix}`));
            card.appendChild(det);
          }
          wbSec.appendChild(card);
        }
      }

      if (ver.attached) {
        const compStrip = el("div", "dossier-pill-strip");
        const vCount = (ver.reviewMdViolations || []).length;
        compStrip.appendChild(
          el(
            "span",
            `dossier-badge ${vCount > 0 ? "err" : "done"}`,
            vCount > 0 ? `Base REVIEW.md: ${vCount} violation(s)` : "Base REVIEW.md: checked, 0 violations",
          ),
        );
        wbSec.appendChild(compStrip);
      }

      if (Array.isArray(ver.dropped) && ver.dropped.length > 0 && (slot.axisTab === "all" || slot.axisTab === "verifier")) {
        const det = el("details", "dossier-cluster");
        const sum = el("summary", "dossier-cluster-sum");
        sum.appendChild(
          el("span", "", `Checked & ruled out (${ver.dropped.length} dropped ${ver.dropped.length === 1 ? "claim" : "claims"})`),
        );
        sum.appendChild(el("span", "dossier-section-sub", "Expand"));
        det.appendChild(sum);
        const list = el("ul", "dossier-dropped-list");
        for (const d of ver.dropped) {
          const li = el("li");
          li.append(el("strong", "", d.claim), document.createTextNode(`: ${d.reason}`));
          list.appendChild(li);
        }
        det.appendChild(list);
        wbSec.appendChild(det);
      }
      if (proveAx.attached || vm.backPressure?.queueFull) {
        const metaRow = el("div", "dossier-pill-strip");
        if (proveAx.attached) {
          const pTone = dossierToneClass(proveAx.tone);
          metaRow.appendChild(
            el(
              "span",
              `dossier-badge ${pTone}`.trim(),
              `Prove-Test: ${proveAx.status || "PENDING"}${proveAx.stale ? " (stale)" : ""}`,
            ),
          );
        }
        if (vm.backPressure?.queueFull) {
          metaRow.appendChild(
            el(
              "span",
              "dossier-badge err",
              `Review queue full (${vm.backPressure.pendingHumanReviews}/${vm.backPressure.maxPendingHumanReviews})`,
            ),
          );
        }
        wbSec.appendChild(metaRow);
      }
      if (proveAx.stale) {
        wbSec.appendChild(
          el(
            "div",
            "dossier-stale-alert",
            `Stale prove-test: verified ${proveAx.headSha || "an older commit"}, current HEAD is ${vm.header.shortHead}.`,
          ),
        );
      }
      body.appendChild(wbSec);

      const sigSec = el("section", "dossier-section");
      const sigHead = el("div", "dossier-section-head");
      sigHead.appendChild(el("h2", "dossier-section-title", "Signals & Guardrails"));
      const delta = vm.assertionSummary;
      const netSign = delta.net >= 0 ? "+" : "";
      sigHead.appendChild(
        el(
          "span",
          `dossier-badge ${delta.flagged ? "err" : "done"}`,
          `Assertions +${delta.added} / -${delta.removed} (net ${netSign}${delta.net}) · ${delta.flagged ? "FLAGGED" : "Safe"}`,
        ),
      );
      sigSec.appendChild(sigHead);

      if (delta.flagged && delta.flaggedFiles.length > 0) {
        const ratioPct = Math.round((delta.weakeningRatio || 0) * 100);
        const capPct = Math.round((delta.maxAllowedRatio || 0.25) * 100);
        const flagBox = el("div", "dossier-stale-alert");
        flagBox.appendChild(document.createTextNode(`Weakening ratio ${ratioPct}% exceeds ${capPct}% cap in `));
        delta.flaggedFiles.forEach((f, idx) => {
          if (idx > 0) flagBox.appendChild(document.createTextNode(", "));
          flagBox.appendChild(makeDossierFileBtn(f.path, f.line, f.uri));
        });
        sigSec.appendChild(flagBox);
      }

      for (const sig of vm.signals) {
        const row = el("div", "dossier-signal-row");
        const info = el("div", "dossier-signal-info");
        const sHead = el("div", "dossier-signal-head");
        sHead.appendChild(el("span", `dossier-badge ${dossierToneClass(sig.tone)}`.trim(), sig.badge));
        sHead.appendChild(el("span", "dossier-section-sub", sig.id));
        info.appendChild(sHead);
        if (sig.evidence) info.appendChild(el("div", "audit-detail", sig.evidence));
        row.appendChild(info);
        if (sig.file) row.appendChild(makeDossierFileBtn(sig.file, sig.line, sig.uri));
        sigSec.appendChild(row);
      }

      if (vm.guardrails.length > 0) {
        const strip = el("div", "dossier-pill-strip");
        for (const g of vm.guardrails) {
          const pill = el("span", `dossier-badge ${dossierToneClass(g.tone)}`.trim(), `${g.label}: ${g.status}`);
          pill.title = g.detail || "";
          strip.appendChild(pill);
        }
        sigSec.appendChild(strip);
      }
      if (vm.trustSummary?.line) {
        sigSec.appendChild(el("p", "audit-detail", vm.trustSummary.line));
        if (vm.trustSummary.autoMergeReason) {
          sigSec.appendChild(el("p", "dossier-section-sub", vm.trustSummary.autoMergeReason));
        }
      }
      body.appendChild(sigSec);

      const read = vm.reading;
      const clSec = el("section", "dossier-section");
      const clHead = el("div", "dossier-section-head");
      clHead.appendChild(
        el("h2", "dossier-section-title", `Guided Reading (${pluralFiles(read.totalFiles)} · +${read.totalAdditions}/-${read.totalDeletions})`),
      );
      clHead.appendChild(el("span", "dossier-section-sub", read.reviewFirst.length > 0 ? "Review First pinned" : "All low-risk"));
      clSec.appendChild(clHead);

      if (read.totalFiles === 0) {
        clSec.appendChild(el("p", "audit-empty", "No changed files against base ref."));
      } else {
        if (read.reviewFirst.length > 0) {
          const pin = el("div", "dossier-pin");
          pin.appendChild(el("div", "dossier-pin-title", `Review First (${pluralFiles(read.reviewFirst.length)} flagged Tier 2/3)`));
          for (const f of read.reviewFirst) {
            const row = el("div", "dossier-file-row");
            const left = el("div", "dossier-file-left");
            const tCls = f.tier >= 3 ? "err" : f.tier === 2 ? "warn" : f.tier === 0 ? "done" : "";
            left.appendChild(el("span", `dossier-badge ${tCls}`.trim(), `Tier ${f.tier}`));
            for (const s of f.signals || []) {
              left.appendChild(el("span", `dossier-badge ${dec.tone === "err" ? "err" : "warn"}`, s));
            }
            left.appendChild(makeDossierFileBtn(f.path, f.line, f.uri));
            row.appendChild(left);
            row.appendChild(el("span", "dossier-section-sub", `+${f.additions}/-${f.deletions}`));
            pin.appendChild(row);
          }
          clSec.appendChild(pin);
        }

        if (read.remainingClusters.length > 0) {
          const det = el("details", "dossier-cluster");
          if (read.reviewFirst.length === 0) det.open = true;
          const sum = el("summary", "dossier-cluster-sum");
          sum.appendChild(el("span", "", `Other ${pluralFiles(read.remainingFileCount)} across ${read.remainingClusters.length} clusters`));
          sum.appendChild(el("span", "dossier-section-sub", "Expand"));
          det.appendChild(sum);
          for (const cl of read.remainingClusters) {
            const sub = el("div", "dossier-cluster-sub");
            sub.appendChild(
              el("div", "dossier-cluster-sub-title", `${cl.title} (${pluralFiles(cl.files.length)} · +${cl.additions}/-${cl.deletions})`),
            );
            for (const f of cl.files) {
              const row = el("div", "dossier-file-row");
              row.appendChild(makeDossierFileBtn(f.path, f.line, f.uri));
              row.appendChild(el("span", "dossier-section-sub", `+${f.additions}/-${f.deletions}`));
              sub.appendChild(row);
            }
            det.appendChild(sub);
          }
          clSec.appendChild(det);
        }
      }
      body.appendChild(clSec);

      const acts = el("div", "dossier-actions");
      if (vm.actions.canOpenPrReview && vm.actions.prReviewUri) {
        const openBtn = el("button", "subcmd-pill is-sans", "Open pr-review.md");
        openBtn.type = "button";
        openBtn.addEventListener("click", () => openWorkspaceFile(vm.actions.prReviewUri, "pr-review.md"));
        acts.appendChild(openBtn);
      }
      acts.appendChild(buildCopyActionPill("/pre-pr", "/pre-pr"));
      if (vm.actions.canFixImportant) {
        acts.appendChild(
          buildCopyActionPill(
            `Fix ${ver.counts?.important ?? 0} important`,
            "/astack-mode Fix the verified important findings from findings.json and re-verify on HEAD.",
          ),
        );
      }
      body.appendChild(acts);
    } else if (res?.ok) {
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", "Dossier view model unavailable. Re-run /pre-pr."));
      body.appendChild(sec);
    }

    container.replaceChildren(header, body);
  }

  function buildAuditListSection(title, items, renderItem) {
    const sec = el("section", "dossier-section");
    const head = el("div", "dossier-section-head");
    head.appendChild(el("h2", "dossier-section-title", `${title} (${items.length})`));
    sec.appendChild(head);
    if (items.length === 0) {
      sec.appendChild(el("p", "audit-empty", "None detected."));
    } else {
      items.slice(0, 25).forEach((item) => sec.appendChild(renderItem(item)));
    }
    return sec;
  }

  function renderAuditView() {
    const container = document.getElementById("audit-view");
    if (!container) return;
    const slot = state.audit;
    const res = slot.data;
    const report = res?.ok ? res.report : null;
    const s = report?.summary;

    let pillText = slot.loading ? "Scanning..." : "Idle";
    let pillClass = "";
    let leadText = "Scans .agents/boundaries.json import rules, banned patterns, shallow modules, and gardening hits.";

    if (report && s) {
      pillText = report.ok ? "PASS" : "VIOLATIONS";
      pillClass = report.ok ? "done" : "err";
      leadText = `${s.filesScanned} files scanned · ${report.boundariesPresent ? "boundaries.json active" : "no boundaries.json"} · ${s.shallowModules} shallow · ${s.gardeningHits} gardening`;
    } else if (slot.error || (res && !res.ok)) {
      pillText = res?.reason === "no_workspace" ? "Unavailable" : "Error";
      pillClass = res?.reason === "no_workspace" ? "warn" : "err";
    }

    const header = buildSubViewHeader({
      backId: "back-from-audit",
      refreshId: "refresh-audit",
      title: "Architecture Audit",
      pillText,
      pillClass,
      leadText,
      loading: slot.loading,
      onRefresh: () => loadAuditView(),
    });

    const body = el("div", "dossier-sections");

    if (!res && slot.loading) {
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", "Scanning repository architecture..."));
      body.appendChild(sec);
    } else if (slot.error || (res && !res.ok)) {
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", slot.error || res.message || "Architecture audit failed."));
      const acts = el("div", "dossier-actions");
      if (slot.error) {
        const retryBtn = el("button", "subcmd-pill is-sans", "Retry");
        retryBtn.type = "button";
        retryBtn.addEventListener("click", () => loadAuditView());
        acts.appendChild(retryBtn);
      }
      acts.appendChild(buildCopyActionPill("/audit-architecture", "/audit-architecture"));
      sec.appendChild(acts);
      body.appendChild(sec);
    } else if (report && s) {
      const boundaryAndBanned = [
        ...(report.boundaryViolations || []),
        ...(report.bannedHits || []),
      ];
      body.appendChild(
        buildAuditListSection("Boundary & Banned Pattern Hits", boundaryAndBanned, (hit) => {
          const row = el("div", "audit-row");
          const btn = el("button", "audit-file-btn", hit.file);
          btn.type = "button";
          btn.addEventListener("click", () => openWorkspaceFile(hit.uri, hit.file));
          row.append(btn, el("div", "audit-detail", hit.detail));
          return row;
        }),
      );

      body.appendChild(
        buildAuditListSection("Shallow Module Warnings", report.shallowModules || [], (mod) => {
          const row = el("div", "audit-row");
          const btn = el("button", "audit-file-btn", mod.file);
          btn.type = "button";
          btn.addEventListener("click", () => openWorkspaceFile(mod.uri, mod.file));
          row.append(btn, el("div", "audit-detail", mod.reason));
          return row;
        }),
      );

      body.appendChild(
        buildAuditListSection("Gardening Hits", report.gardeningHits || [], (hit) => {
          const row = el("div", "audit-row");
          const btn = el("button", "audit-file-btn", `${hit.file}:${hit.line}`);
          btn.type = "button";
          btn.addEventListener("click", () => openWorkspaceFile(hit.uri, `${hit.file}:${hit.line}`));
          row.append(btn, el("div", "audit-detail mono", `[${hit.id}] ${hit.snippet}`));
          return row;
        }),
      );

      const hasIssues =
        !report.ok ||
        s.boundaryViolations > 0 ||
        s.bannedHits > 0 ||
        s.shallowModules > 0 ||
        s.gardeningHits > 0;
      const acts = el("div", "dossier-actions");
      acts.appendChild(buildCopyActionPill("/audit-architecture", "/audit-architecture"));
      if (!report.boundariesPresent) {
        acts.appendChild(buildCopyActionPill("/setup-astack", "/setup-astack"));
      }
      if (hasIssues) {
        acts.appendChild(
          buildCopyActionPill(
            "Run /correct",
            "/correct Review architecture audit findings and encode structural guards in types, lints, or .agents/boundaries.json.",
          ),
        );
      }
      body.appendChild(acts);
    }

    container.replaceChildren(header, body);
  }

  function syncWorkbenchTheme() {
    const hostEl = state.workbench?.hostEl;
    if (!hostEl) return;
    hostEl.dataset.theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  }

  function ensureWorkbenchHost() {
    const slot = state.workbench;
    if (slot.hostEl && slot.mountEl) return slot;
    const host = el("div", "workbench-shadow-host");
    host.dataset.testid = "workbench-shadow-host";
    host.dataset.theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = [
      ":host {",
      "  --color-background-primary: var(--tl-bg);",
      "  --color-background-secondary: var(--tl-card);",
      "  --color-background-tertiary: var(--tl-fill);",
      "  --color-text-primary: var(--tl-fg);",
      "  --color-text-secondary: var(--tl-fg-muted);",
      "  --color-text-tertiary: var(--tl-fg-faint);",
      "  --color-border-primary: var(--tl-border);",
      "  --color-ring-primary: var(--tl-primary);",
      "  --color-text-success: var(--tl-success);",
      "  --color-background-success: color-mix(in srgb, var(--tl-success) 13%, transparent);",
      "  --color-text-warning: var(--tl-warning);",
      "  --color-background-warning: color-mix(in srgb, var(--tl-warning) 13%, transparent);",
      "  --color-text-danger: var(--tl-error);",
      "  --color-background-danger: color-mix(in srgb, var(--tl-error) 13%, transparent);",
      "  --font-sans: var(--tl-font);",
      "  --font-mono: var(--tl-mono);",
      "}",
      window.AStackWorkbench?.BASE_THEME_CSS || "",
      ".shell { padding: 0; }",
    ].join("\n");
    const mountEl = document.createElement("div");
    shadow.append(style, mountEl);
    slot.hostEl = host;
    slot.mountEl = mountEl;
    return slot;
  }

  function renderWorkbenchView() {
    const container = document.getElementById("workbench-view");
    if (!container) return;
    const slot = state.workbench;
    const res = slot.data;
    const okData = res?.ok ? res : null;
    syncWorkbenchTheme();

    let pillText = slot.loading ? "Loading..." : "Idle";
    let pillClass = "";
    let leadText = "6-stage pipeline rail, direct commands, PR findings, boundaries topology, and workspace doctor.";

    if (okData) {
      const blocking = okData.dossier?.viewModel?.reviewSummary?.blockingCount ?? 0;
      const auditOk = okData.audit?.ok ?? true;
      pillText = blocking > 0 || !auditOk ? "Attention" : "Ready";
      pillClass = blocking > 0 || !auditOk ? "warn" : "done";
      if (typeof okData.latencyMs === "number") {
        leadText = `${okData.latencyMs.toFixed(1)} ms (${okData.cacheHit ? "warm" : "cold"})${okData.stage ? ` · ${okData.stage}` : ""}`;
      }
    } else if (slot.error || (res && !res.ok)) {
      pillText = res?.reason === "no_workspace" ? "Unavailable" : "Error";
      pillClass = res?.reason === "no_workspace" ? "warn" : "err";
    }

    const header = buildSubViewHeader({
      backId: "back-from-workbench",
      refreshId: "refresh-workbench",
      title: "AStack Workbench",
      pillText,
      pillClass,
      leadText,
      loading: slot.loading,
      onRefresh: () => loadWorkbenchView(),
    });

    let headerSlot = container.querySelector(".workbench-header-slot");
    let bodySlot = container.querySelector(".workbench-body-slot");
    if (!headerSlot || !bodySlot) {
      headerSlot = el("div", "workbench-header-slot");
      bodySlot = el("div", "dossier-sections workbench-body-slot");
      container.replaceChildren(headerSlot, bodySlot);
    }
    headerSlot.replaceChildren(header);

    if (!res && slot.loading) {
      slot.renderedData = null;
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", "Loading AStack Workbench..."));
      bodySlot.replaceChildren(sec);
    } else if (slot.error || (res && !res.ok)) {
      slot.renderedData = null;
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", slot.error || res?.message || "Could not load AStack Workbench."));
      if (slot.error) {
        const acts = el("div", "dossier-actions");
        const retryBtn = el("button", "subcmd-pill is-sans", "Retry");
        retryBtn.type = "button";
        retryBtn.addEventListener("click", () => loadWorkbenchView());
        acts.appendChild(retryBtn);
        sec.appendChild(acts);
      }
      bodySlot.replaceChildren(sec);
    } else if (okData && typeof window.AStackWorkbench?.render === "function") {
      const { hostEl, mountEl } = ensureWorkbenchHost();
      if (hostEl.parentNode !== bodySlot) {
        bodySlot.replaceChildren(hostEl);
      }
      if (slot.renderedData !== okData) {
        window.AStackWorkbench.render(mountEl, okData, {
          mode: "sidecar",
          readOnly: true,
          embedHeader: false,
          hostCaps: { message: false, updateModelContext: false },
          openFile: (uri, label, line) => openWorkspaceFile(uri, label ? (line ? `${label}:${line}` : label) : uri),
          setStatus: (msg) => {
            if (msg) showToast(msg);
          },
        });
        slot.renderedData = okData;
      }
    } else {
      slot.renderedData = null;
      const sec = el("section", "dossier-section");
      sec.appendChild(el("p", "audit-empty", "Workbench renderer bundle unavailable."));
      bodySlot.replaceChildren(sec);
    }
  }

  function switchView(nextView, restoreFocus = false) {
    const prevView = state.view;
    state.view = nextView;
    state.suppressedPopoverEl = null;
    hideCommandPopover();
    const tlView = document.getElementById("timeline-view");
    const trView = document.getElementById("trust-view");
    const dsView = document.getElementById("dossier-view");
    const auView = document.getElementById("audit-view");
    const wbView = document.getElementById("workbench-view");
    const dgView = document.getElementById("delegate-view");
    const artView = document.getElementById("artifact-view");
    if (!tlView || !dgView || !artView) return;

    const views = [
      { key: "timeline", el: tlView },
      ...(trView ? [{ key: "trust", el: trView }] : []),
      ...(dsView ? [{ key: "dossier", el: dsView }] : []),
      ...(auView ? [{ key: "audit", el: auView }] : []),
      ...(wbView ? [{ key: "workbench", el: wbView }] : []),
      { key: "delegate", el: dgView },
      { key: "artifact", el: artView },
    ];
    for (const v of views) {
      const active = v.key === nextView;
      v.el.classList.toggle("hidden", !active);
      if (active) v.el.removeAttribute("aria-hidden");
      else v.el.setAttribute("aria-hidden", "true");
    }

    if (nextView !== "artifact" && prevView === "artifact") {
      releaseArtifactObjectUrl();
    }

    if (nextView !== "timeline") {
      rail?.setVisible(false);
    }

    if (nextView === "trust") {
      renderTrustView(state.snap);
      document.getElementById("back-from-trust")?.focus();
    } else if (nextView === "dossier") {
      renderDossierView();
      loadDossierView();
      document.getElementById("back-from-dossier")?.focus();
    } else if (nextView === "audit") {
      renderAuditView();
      loadAuditView();
      document.getElementById("back-from-audit")?.focus();
    } else if (nextView === "workbench") {
      renderWorkbenchView();
      loadWorkbenchView();
      document.getElementById("back-from-workbench")?.focus();
    } else if (nextView === "delegate") {
      state.guideUserToggled = false;
      state.guideCmdDrawerOpen = false;
      renderDelegateGuide(state.snap);
      document.getElementById("back-to-timeline")?.focus();
    } else if (nextView === "artifact") {
      renderArtifactView();
      document.getElementById("back-from-artifact")?.focus();
    } else {
      renderFooter(state.snap);
      rail?.setVisible(!document.hidden && state.panelMode === "build");
      layoutRail();
      if (restoreFocus) {
        if (prevView === "artifact" && state.artifactReturnEl && document.contains(state.artifactReturnEl)) {
          state.artifactReturnEl.focus();
        } else if (prevView === "trust") {
          document.getElementById("open-trust-view")?.focus();
        } else if (prevView === "dossier") {
          document.getElementById("open-dossier-view")?.focus();
        } else if (prevView === "audit") {
          document.getElementById("open-audit-view")?.focus();
        } else if (prevView === "workbench") {
          document.getElementById("open-workbench-view")?.focus();
        } else if (prevView === "delegate") {
          document.getElementById("open-delegate-guide")?.focus();
        }
        state.artifactReturnEl = null;
      }
    }
  }

  function layoutRail() {
    if (!rail || !railWrap || !railList || state.view !== "timeline") return;
    const height = railList.scrollHeight;
    if (!height) return;
    const top = railWrap.getBoundingClientRect().top;
    const ys = [...railList.querySelectorAll("[data-rail-node]")].map((nodeEl) => {
      const r = nodeEl.getBoundingClientRect();
      return r.top + r.height / 2 - top + PAD_TOP;
    });
    rail.resize(height + PAD_TOP);
    rail.setNodes(
      railStages.map((s, i) => ({
        state: s.railState,
        agents: s.agents,
        pilotScale: s.pilotScale,
        pilotAlpha: s.pilotAlpha,
        y: ys[i] ?? PAD_TOP,
      })),
    );
  }

  function scheduleRailAnnouncement(snap) {
    const liveIds = new Set(snap?.activity?.liveStageIds || []);
    if (!railAnnounceReady) {
      railAnnounceReady = true;
      prevLiveIds = liveIds;
      return;
    }
    const labelsById = new Map((snap?.stages || []).map((s) => [s.id, s.label]));
    const started = [...liveIds]
      .filter((id) => !prevLiveIds.has(id))
      .map((id) => `${labelsById.get(id) || id} started running`);
    const stopped = [...prevLiveIds]
      .filter((id) => !liveIds.has(id))
      .map((id) => `${labelsById.get(id) || id} stopped running`);
    prevLiveIds = liveIds;
    const msgs = [...started, ...stopped];
    if (msgs.length === 0) return;
    pendingAnnouncements.push(...msgs);
    if (railAnnounceTimer) clearTimeout(railAnnounceTimer);
    railAnnounceTimer = setTimeout(() => {
      const announcer = document.getElementById("rail-announcer");
      if (announcer && pendingAnnouncements.length > 0) {
        announcer.textContent = pendingAnnouncements.join(". ");
      }
      pendingAnnouncements = [];
      railAnnounceTimer = null;
    }, 2000);
  }

  function updateRail(snap) {
    const setupReady = snap?.setup?.status === "ready";
    const isNonRepo = snap?.trust?.scopeKind === "non_repo" && Boolean(snap?.workspace) && !setupReady;
    const beastOn = isBeastActive(snap, isNonRepo);
    const beastLive = isBeastRunning(snap, isNonRepo);
    const stages = snap?.stages || [];
    railStages = stages.map((s) => {
      const meta = computeBeastStageMeta(s, snap, stages, beastOn, beastLive);
      return {
        railState: meta.railState,
        agents: snap?.activity?.liveAgentsByStage?.[s.id] ?? 0,
        pilotScale: meta.pilotScale,
        pilotAlpha: meta.pilotAlpha,
      };
    });
    layoutRail();
    scheduleRailAnnouncement(snap);
  }

  function railNodeAriaLabel(stage, stLabel, liveAgents) {
    const stateWord = (stLabel?.text || (stage.railState === "pending" ? "Not started" : stage.railState)).toLowerCase();
    if (stage.railState === "running" && liveAgents > 0) {
      return `${stage.label}, ${stateWord}, ${liveAgents} ${liveAgents === 1 ? "subagent" : "subagents"}`;
    }
    return `${stage.label}, ${stateWord}`;
  }

  function buildStageStatsRow(stage) {
    const st = stage?.stats;
    if (!st) return null;
    const items = [];
    if (st.agents?.total > 0) {
      const running = st.agents.running || 0;
      const total = st.agents.total;
      const done = Math.max(0, total - running);
      items.push({
        key: "agents",
        icon: "dot",
        dotMode: running > 0 ? "pulse" : "done",
        countText: running > 0 ? `${running}/${total}` : String(total),
        label: running > 0 ? "active" : total === 1 ? "agent" : "agents",
        popTitle: `${stage.label} · Agents`,
        popStatus: running > 0 ? `${running} running` : `${done} done`,
        popMode: running > 0 ? "active" : "done",
        popDesc: `${total} agent${total === 1 ? "" : "s"} in ${stage.label} (${done} done, ${running} running). Click to toggle stage details.`,
      });
    }
    const prOpen = st.prs?.open || 0;
    const prMerged = st.prs?.merged || 0;
    const prClosed = st.prs?.closed || 0;
    const prTotal = prOpen + prMerged + prClosed;
    if (prTotal > 0) {
      const prParts = [];
      if (prOpen > 0) prParts.push(`${prOpen} open`);
      if (prMerged > 0) prParts.push(`${prMerged} merged`);
      if (prClosed > 0) prParts.push(`${prClosed} closed`);
      const breakdown = prParts.join(", ");
      items.push({
        key: "prs",
        icon: prOpen === 0 && prMerged > 0 ? "pr-merged" : "pr",
        iconTone: prOpen > 0 ? "open" : prMerged > 0 ? "merged" : "",
        countText: String(prTotal),
        label: prTotal === 1 ? "PR" : "PRs",
        popTitle: `${stage.label} · Pull Requests`,
        popStatus: breakdown,
        popMode: prOpen > 0 ? "done" : "",
        popDesc: `${prTotal} pull request${prTotal === 1 ? "" : "s"} (${breakdown}). Click to toggle stage details.`,
      });
    }
    if (st.artifacts?.total > 0) {
      const total = st.artifacts.total;
      const updating = st.artifacts.updating || 0;
      items.push({
        key: "artifacts",
        icon: "diamond",
        pulseIcon: updating > 0,
        iconTone: updating > 0 ? "active" : "",
        countText: String(total),
        label: total === 1 ? "artifact" : "artifacts",
        popTitle: `${stage.label} · Artifacts`,
        popStatus: updating > 0 ? `${updating} updating` : `${total} file${total === 1 ? "" : "s"}`,
        popMode: updating > 0 ? "active" : "done",
        popDesc: `${total} artifact${total === 1 ? "" : "s"} in ${stage.label}${updating > 0 ? ` (${updating} updating)` : ""}. Click to toggle stage details.`,
      });
    }
    if (st.tasks?.total > 0) {
      const total = st.tasks.total;
      const running = st.tasks.running || 0;
      items.push({
        key: "tasks",
        icon: "clock",
        iconTone: running > 0 ? "active" : "",
        countText: running > 0 ? `${running}/${total}` : String(total),
        label: running > 0 ? "running" : total === 1 ? "task" : "tasks",
        popTitle: `${stage.label} · Tasks`,
        popStatus: running > 0 ? `${running} running` : `${total} total`,
        popMode: running > 0 ? "active" : "done",
        popDesc: `${total} task${total === 1 ? "" : "s"} in ${stage.label}${running > 0 ? ` (${running} running)` : ""}. Click to toggle stage details.`,
      });
    }
    if (items.length === 0) return null;

    const isExpanded = state.expanded.has(stage.id);
    const row = el("div", "stage-stats");
    row.dataset.testid = `stage-stats-${stage.id}`;
    for (const item of items) {
      const chip = el("button", "focus-chip stage-stat-chip");
      chip.type = "button";
      chip.dataset.testid = `stage-stat-${stage.id}-${item.key}`;
      chip.setAttribute("aria-expanded", String(isExpanded));
      if (item.icon === "dot") {
        chip.appendChild(el("span", `focus-dot ${item.dotMode}`.trim()));
      } else {
        const ic = svgIcon(item.icon, item.icon === "diamond" ? 10 : 11);
        if (item.pulseIcon) ic.classList.add("pulse");
        if (item.iconTone) ic.classList.add(`focus-icon-${item.iconTone}`);
        chip.appendChild(ic);
      }
      chip.appendChild(el("span", "focus-count", item.countText));
      chip.appendChild(el("span", "", item.label));
      attachStatusPopover(chip, item.popTitle, item.popStatus, item.popMode, item.popDesc);
      chip.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hideCommandPopover();
        if (state.expanded.has(stage.id)) state.expanded.delete(stage.id);
        else {
          state.expanded.add(stage.id);
          if (item.key === "agents") state.subExpanded[`subagents:${stage.id}`] = true;
        }
        render(state.snap);
      });
      row.appendChild(chip);
    }
    return row;
  }

  function syncPanelMode(snap) {
    const convKey = snap?.conversationId || "";
    if (convKey !== state.lastConversationId) {
      state.lastConversationId = convKey;
      state.lastCycleNumber = snap?.cycles?.currentNumber || 1;
      state.priorCyclesExpanded = false;
      state.panelModeUserToggled = false;
      state.reviewPrManualOpen = false;
      state.riskCardExpanded = { files: false, more: false, rollback: false, outcome: false };
      state.beastDrawerOpen = false;
      clearBeastTimers();
      state.beast.initialized = false;
      state.beast.igniting = false;
      state.beast.haloMode = "none";
      state.beast.prevOn = false;
      state.beast.pendingOn = false;
      resetExpansionState();
      clearCompletionFadeTimer();
      state.completion.initialized = false;
      state.completion.lastCompleted = false;
      state.completion.lastNotifiedKey = "";
    }
    if (!state.panelModeUserToggled) {
      state.panelMode = snap?.panelDefaultMode === "review_pr" ? "review_pr" : "build";
    }
    const buildBtn = document.getElementById("mode-btn-build");
    const reviewBtn = document.getElementById("mode-btn-review");
    if (buildBtn) buildBtn.setAttribute("aria-pressed", String(state.panelMode === "build"));
    if (reviewBtn) reviewBtn.setAttribute("aria-pressed", String(state.panelMode === "review_pr"));
  }

  function popSfIcon(sfSvg) {
    if (!sfSvg) return;
    if (sfSvg._popTimer) clearTimeout(sfSvg._popTimer);
    sfSvg.classList.remove("is-popping");
    void sfSvg.getBoundingClientRect?.();
    sfSvg.classList.add("is-popping");
    sfSvg._popTimer = setTimeout(() => {
      sfSvg.classList.remove("is-popping");
      sfSvg._popTimer = null;
    }, 480);
  }

  function renderColleagueReviewStep(step, snap, detectedSet, idx) {
    const card = el("div", detectedSet.has(step.command) ? "cr-step-card is-active" : "cr-step-card");
    card.dataset.testid = `cr-step-${step.command.replace(/[^a-z0-9_-]/gi, "")}-${idx}`;

    const sfSvg = step.icon ? reviewSfIcon(step.icon, 22) : null;
    if (sfSvg) {
      const iconWell = el("span", "cr-step-icon");
      iconWell.dataset.testid = `cr-step-icon-${step.icon}`;
      iconWell.appendChild(sfSvg);
      card.appendChild(iconWell);
    }

    const body = el("div", "cr-step-body");
    const head = el("div", "cr-step-head");
    head.appendChild(el("span", "cr-step-title", step.title));
    if (detectedSet.has(step.command)) {
      head.appendChild(el("span", "cr-badge is-ran", "Ran"));
    }
    body.appendChild(head);

    if (step.condition) {
      body.appendChild(el("p", "cr-step-cond", step.condition));
    }

    const actions = el("div", "cr-step-actions");
    actions.appendChild(buildGuideCommandChip(step.command, snap));
    const copyBtn = el("button", "copy-inline-btn");
    copyBtn.type = "button";
    copyBtn.setAttribute("aria-label", `Copy ${step.command} prompt`);
    copyBtn.appendChild(svgIcon("copy", 11));
    copyBtn.appendChild(el("span", "", "Copy prompt"));
    copyBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      popSfIcon(sfSvg);
      copyCommand({ command: step.command, copyText: step.prompt }, copyBtn, true);
    });
    actions.appendChild(copyBtn);
    body.appendChild(actions);

    if (step.prompt) {
      body.appendChild(el("p", "cr-step-prompt", step.prompt));
    }
    card.appendChild(body);
    return card;
  }

  function renderColleagueReviewPanel(snap) {
    const container = document.getElementById("colleague-review-panel");
    if (!container) return;
    const activeEl = container.contains(document.activeElement) ? document.activeElement : null;
    const activeTestId = activeEl?.dataset?.testid || null;
    const restoreFocusVisible = Boolean(activeTestId && activeEl?.matches?.(":focus-visible"));

    const guide = window.ASTACK_CATALOG?.colleagueReviewGuide || {};
    const primary = guide.primary || null;
    const autoRoutes = Array.isArray(guide.autoRoutes) ? guide.autoRoutes : [];
    const manualChecks = Array.isArray(guide.manualChecks) ? guide.manualChecks : [];
    const cr = snap?.colleagueReview || {};
    const detectedSet = new Set(Array.isArray(cr.detectedCommands) ? cr.detectedCommands : []);
    const plannedSet = new Set(Array.isArray(cr.plannedCommands) ? cr.plannedCommands : []);

    const intro = el("div", "cr-intro");
    const introTop = el("div", "cr-intro-top");
    const introCopy = el("div", "cr-intro-copy");
    introCopy.appendChild(el("div", "cr-intro-title", "Review a Colleague's PR"));
    introCopy.appendChild(
      el(
        "p",
        "cr-intro-sub",
        "One command inspects PR count, stack links, and diff risk to run the right sequence automatically.",
      ),
    );
    introTop.appendChild(introCopy);

    if (snap?.hasConversation && snap?.workspace) {
      const dossierBtn = el("button", "subcmd-pill is-sans", "PR Dossier");
      dossierBtn.type = "button";
      dossierBtn.dataset.testid = "cr-open-dossier";
      dossierBtn.addEventListener("click", () => switchView("dossier"));
      introTop.appendChild(dossierBtn);
    }
    intro.appendChild(introTop);

    const targetPrs = Array.isArray(cr.targetPrs) ? cr.targetPrs : [];
    if (targetPrs.length > 0) {
      const prRow = el("div", "cr-pr-row");
      for (const item of targetPrs.slice(0, 5)) {
        const label = `PR #${item.number}${item.state ? ` · ${item.state}` : ""}`;
        if (item.url) {
          const a = el("a", "meta-pill cr-pr-link", label);
          a.href = item.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          prRow.appendChild(a);
        } else {
          prRow.appendChild(el("span", "meta-pill", label));
        }
      }
      intro.appendChild(prRow);
    }

    const nodes = [intro];

    if (primary) {
      const primaryCard = el(
        "section",
        detectedSet.has(primary.command) ? "cr-primary-card is-active" : "cr-primary-card",
      );
      primaryCard.dataset.testid = "cr-primary-card";

      const primaryHead = el("div", "cr-primary-head");
      const primarySf = primary.icon ? reviewSfIcon(primary.icon, 22) : null;
      if (primarySf) {
        const iconWell = el("span", "cr-step-icon");
        iconWell.dataset.testid = "cr-primary-icon";
        iconWell.appendChild(primarySf);
        primaryHead.appendChild(iconWell);
      }

      const primaryBody = el("div", "cr-step-body");
      const titleRow = el("div", "cr-step-head");
      titleRow.appendChild(el("span", "cr-step-title", primary.title));
      if (primary.badge) {
        titleRow.appendChild(el("span", "cr-badge is-default", primary.badge));
      }
      if (detectedSet.has(primary.command)) {
        titleRow.appendChild(el("span", "cr-badge is-ran", cr.running ? "Running" : "Ran"));
      }
      primaryBody.appendChild(titleRow);
      if (primary.subtitle) {
        primaryBody.appendChild(el("p", "cr-step-cond", primary.subtitle));
      }

      const actions = el("div", "cr-step-actions");
      actions.appendChild(buildGuideCommandChip(primary.command, snap));
      const copyBtn = el("button", "copy-inline-btn");
      copyBtn.type = "button";
      copyBtn.dataset.testid = "cr-primary-copy";
      copyBtn.setAttribute("aria-label", `Copy ${primary.command} prompt`);
      copyBtn.appendChild(svgIcon("copy", 11));
      copyBtn.appendChild(el("span", "", "Copy prompt"));
      copyBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        popSfIcon(primarySf);
        copyCommand({ command: primary.command, copyText: primary.prompt }, copyBtn, true);
      });
      actions.appendChild(copyBtn);
      primaryBody.appendChild(actions);

      const presets = Array.isArray(primary.presets) ? primary.presets : [];
      if (presets.length > 0) {
        const presetRow = el("div", "cr-preset-row");
        for (const preset of presets) {
          const btn = el("button", "cr-preset-btn");
          btn.type = "button";
          btn.dataset.testid = `cr-preset-${preset.id}`;
          btn.appendChild(svgIcon("copy", 10));
          btn.appendChild(el("span", "", preset.label));
          btn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            popSfIcon(primarySf);
            copyCommand({ command: primary.command, copyText: preset.prompt }, btn, true);
          });
          presetRow.appendChild(btn);
        }
        primaryBody.appendChild(presetRow);
      }

      primaryHead.appendChild(primaryBody);
      primaryCard.appendChild(primaryHead);
      nodes.push(primaryCard);
    }

    if (cr.detected && (cr.routeReason || cr.activeIntent)) {
      const banner = el("div", "cr-route-banner");
      banner.dataset.testid = "cr-route-banner";
      banner.appendChild(el("span", "guide-live-badge active", cr.running ? "running" : "active"));
      const fallbackText =
        cr.activeIntent === "stack"
          ? "PR stack detected: routing through /swarm with an independent @verifier."
          : cr.activeIntent === "queue"
            ? "PR queue detected: scaling automatically by PR count."
            : "Single PR detected: running /interrogate plus triggered risk checks.";
      banner.appendChild(el("span", "cr-route-banner-text", cr.routeReason || fallbackText));
      nodes.push(banner);
    }

    if (autoRoutes.length > 0) {
      const routesWrap = el("section", "cr-routes-wrap");
      routesWrap.dataset.testid = "cr-auto-routes";
      routesWrap.appendChild(el("div", "cr-routes-heading", "Automatic routing by observed facts"));

      for (const route of autoRoutes) {
        const isActive = Boolean(cr.detected && cr.activeIntent === route.id);
        const card = el("div", isActive ? "cr-route-card is-active" : "cr-route-card");
        card.dataset.testid = `cr-route-${route.id}`;

        const head = el("div", "cr-route-head");
        const routeSvg = route.icon ? reviewSfIcon(route.icon, 20) : null;
        if (routeSvg) {
          const iconWrap = el("span", "cr-intent-icon");
          iconWrap.dataset.testid = `cr-route-icon-${route.id}`;
          iconWrap.appendChild(routeSvg);
          head.appendChild(iconWrap);
        }
        const copyWrap = el("div", "cr-route-copy");
        copyWrap.appendChild(el("div", "cr-step-title", route.title));
        if (route.summary) {
          copyWrap.appendChild(el("div", "cr-step-cond", route.summary));
        }
        head.appendChild(copyWrap);
        if (isActive) {
          head.appendChild(el("span", "guide-live-badge active", cr.running ? "running" : "active"));
        }
        card.appendChild(head);

        const steps = Array.isArray(route.steps) ? route.steps : [];
        if (steps.length > 0) {
          const stepsRow = el("div", "cr-route-steps");
          steps.forEach((step, idx) => {
            const isRan = detectedSet.has(step.command);
            const isPlanned = !isRan && isActive && plannedSet.has(step.command);
            const pillCls = isRan
              ? "cr-route-step-pill is-ran"
              : isPlanned
                ? "cr-route-step-pill is-planned"
                : "cr-route-step-pill";
            const pill = el("div", pillCls);
            pill.dataset.testid = `cr-route-step-${route.id}-${idx}`;

            const stepSvg = step.icon ? reviewSfIcon(step.icon, 16) : null;
            if (stepSvg) {
              const iconSlot = el("span", "cr-route-step-icon");
              iconSlot.dataset.testid = `cr-route-step-icon-${route.id}-${step.icon}`;
              iconSlot.appendChild(stepSvg);
              pill.appendChild(iconSlot);
            }
            pill.appendChild(el("span", "cr-route-step-cmd", step.command));
            if (step.when) {
              pill.appendChild(el("span", "cr-route-step-when", step.when));
            }
            if (isRan) {
              pill.appendChild(el("span", "cr-badge is-ran", "Ran"));
            } else if (isPlanned) {
              pill.appendChild(el("span", "cr-badge is-default", "Planned"));
            }
            stepsRow.appendChild(pill);
          });
          card.appendChild(stepsRow);
        }
        routesWrap.appendChild(card);
      }
      nodes.push(routesWrap);
    }

    if (manualChecks.length > 0) {
      const moreWrap = el("div", "more-section");
      moreWrap.dataset.testid = "cr-manual-section";
      const moreBtn = el("button", "more-toggle");
      moreBtn.type = "button";
      moreBtn.dataset.testid = "cr-manual-toggle";
      moreBtn.setAttribute("aria-expanded", String(state.reviewPrManualOpen));
      const mChev = svgIcon("chevron", 11);
      mChev.classList.add("chev");
      moreBtn.appendChild(mChev);
      moreBtn.appendChild(el("span", "", `Run one check manually (${manualChecks.length})`));
      moreBtn.addEventListener("click", () => {
        state.reviewPrManualOpen = !state.reviewPrManualOpen;
        renderColleagueReviewPanel(state.snap);
      });
      moreWrap.appendChild(moreBtn);
      if (state.reviewPrManualOpen) {
        const list = el("div", "cr-intent-body");
        list.dataset.testid = "cr-manual-list";
        manualChecks.forEach((chk, idx) => {
          list.appendChild(renderColleagueReviewStep(chk, snap, detectedSet, idx));
        });
        moreWrap.appendChild(list);
      }
      nodes.push(moreWrap);
    }

    container.replaceChildren(...nodes);

    if (restoreFocusVisible && activeTestId && typeof container.querySelector === "function") {
      const escapeId = (id) => (typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(id) : id);
      const target = container.querySelector(`[data-testid="${escapeId(activeTestId)}"]`);
      if (target && !target.disabled) target.focus({ preventScroll: true });
    }
  }

  function clearLoadingTimer() {
    if (state.loadingTimer) {
      clearTimeout(state.loadingTimer);
      state.loadingTimer = null;
    }
  }

  function scheduleLoadingState() {
    if (state.snap || state.loadingTimer) return;
    state.loadingTimer = setTimeout(() => {
      state.loadingTimer = null;
      renderLoadingState();
    }, LOADING_GRACE_MS);
  }

  function renderLoadingState() {
    if (state.snap) return;
    const live = document.getElementById("live");
    const liveLabel = document.getElementById("live-label");
    if (live) {
      live.className = "live idle";
      live.title = "Loading…";
    }
    if (liveLabel) liveLabel.textContent = "Loading…";
    const list = document.getElementById("timeline");
    if (!list || list.children.length > 0) return;
    const card = el("li", "timeline-loading");
    card.dataset.testid = "timeline-loading";
    card.setAttribute("role", "status");
    const dot = el("span", "timeline-loading-dot");
    dot.setAttribute("aria-hidden", "true");
    card.appendChild(dot);
    card.appendChild(el("span", "timeline-loading-text", "Loading AStack Timeline…"));
    list.replaceChildren(card);
  }

  const RISK_TITLES = ["Low risk", "Medium risk", "High risk", "Critical risk"];

  function computeHeaderAlerts(snap) {
    if (!snap) return [];
    const alerts = [];
    const rp = snap.trust?.riskPresentation || null;
    const showRisk =
      rp?.mode === "defect_blocked" ||
      rp?.mode === "human_gate" ||
      (!rp && snap?.riskTier !== null && snap?.riskTier !== undefined && snap.riskTier >= 1);

    if (showRisk && rp?.mode !== "resolved_merged" && rp?.mode !== "low_ok") {
      const tierNum =
        snap?.riskTier !== null && snap?.riskTier !== undefined
          ? snap.riskTier
          : snap?.trust?.riskAssessment?.tier ?? (rp?.mode === "defect_blocked" ? 3 : 2);
      const riskWord = RISK_TITLES[tierNum] || `Tier ${tierNum}`;
      const raScore = typeof snap?.trust?.riskAssessment?.score === "number" ? snap.trust.riskAssessment.score : null;
      const riskPct = raScore !== null ? Math.round(raScore * 100) : null;
      const riskLabel = rp?.headerBadge || (riskPct !== null ? `${riskWord} · ${riskPct}%` : riskWord);
      const descParts = [];
      if (rp) {
        if (rp.headline) descParts.push(rp.headline);
        if (rp.primaryFix?.title) {
          descParts.push(rp.primaryFix.title);
          if (rp.primaryFix.summary) descParts.push(rp.primaryFix.summary);
        } else {
          for (const w of rp.whyItems || []) {
            if (w.title) descParts.push(w.title);
            else if (w.evidence) descParts.push(`${w.id}: ${w.evidence}`);
          }
          if (rp.nextHint) descParts.push(rp.nextHint);
        }
      } else if (snap?.trust?.riskAssessment?.summary) {
        descParts.push(snap.trust.riskAssessment.summary);
      } else {
        if (snap?.riskDescription) {
          const cleanDesc = snap.riskDescription.trim().replace(/\.+$/, "");
          descParts.push(`${cleanDesc}.`);
        }
        if (Array.isArray(snap?.riskMatchedGlobs) && snap.riskMatchedGlobs.length > 0) {
          descParts.push(`Matched: ${snap.riskMatchedGlobs.join(", ")}.`);
        }
        if (tierNum >= 1) descParts.push("Requires human PR review.");
      }
      const riskCls =
        rp?.mode === "defect_blocked"
          ? "meta-pill meta-risk is-error"
          : `meta-pill meta-risk tier-${tierNum}`;
      alerts.push({
        text: riskLabel,
        cls: riskCls,
        testId: "timeline-risk-badge",
        popTitle: raScore !== null ? `Risk Score · ${riskWord}` : `Blast-Radius Risk · Tier ${tierNum}`,
        popStatus: raScore !== null ? `Risk ${riskPct}% (R ${raScore.toFixed(2)})` : riskWord,
        popMode: rp?.mode === "defect_blocked" || tierNum >= 3 ? "stale" : "",
        popDesc: descParts.filter(Boolean).join(" ") || "Requires human review before merging.",
      });
    }

    const hasStageError =
      Array.isArray(snap?.stages) && snap.stages.some((s) => s?.status === "error" || s?.railState === "error");
    if (hasStageError) {
      alerts.push({
        text: "Verification failed",
        cls: "meta-pill meta-fresh error",
        testId: "timeline-freshness",
        popTitle: "Verification Failed",
        popStatus: "Action required",
        popMode: "stale",
        popDesc: "Verification failed or escalated. Inspect the flagged stage and re-run checks on HEAD.",
      });
    } else if (snap?.freshness === "dirty_after_verify") {
      alerts.push({
        text: "Checks stale",
        cls: "meta-pill meta-fresh warn",
        testId: "timeline-freshness",
        popTitle: "Receipt Freshness",
        popStatus: "dirty_after_verify",
        popMode: "stale",
        popDesc: "Files changed after the last verification run. Re-run tests or /pre-pr on current HEAD.",
      });
    } else if (snap?.freshness === "stale_sha") {
      alerts.push({
        text: "Checks outdated",
        cls: "meta-pill meta-fresh warn",
        testId: "timeline-freshness",
        popTitle: "Receipt Freshness",
        popStatus: "stale_sha",
        popMode: "stale",
        popDesc: "Verification receipts belong to an older commit. Re-run tests or /pre-pr on current HEAD.",
      });
    }

    if (snap?.trust?.enrolled && (snap.trust.frozen || snap.trust.chainValid === false)) {
      alerts.push({
        text: snap.trust.chainValid === false ? "Ledger check failed" : "Trust frozen",
        cls: "meta-pill meta-risk is-error",
        testId: "timeline-trust-alert",
        popTitle: "Trust Ledger",
        popStatus: "Action required",
        popMode: "stale",
        popDesc: "Trust ledger verification failed or is frozen. Open Trust to inspect and recover.",
      });
    }

    return alerts;
  }

  function render(snap) {
    if (!snap) return;
    clearLoadingTimer();
    syncPanelMode(snap);
    const progressEl = document.getElementById("progress");
    const WORKFLOW_MODE_COPY = {
      investigation: {
        title: "Investigation",
        status: "Read-only",
        desc: "Isolating root cause or exploring read-only before planning any edits.",
      },
      pr_iteration: {
        title: "PR Iteration",
        status: "Advisory",
        desc: "Iterating on an existing PR. Earlier stages are optional. Jump straight to Build, Pre-PR Check, or Ship.",
      },
      pr_review: {
        title: "Pre-PR Check",
        status: "Advisory",
        desc: "Checking an existing branch before opening or updating a PR. Plan and Build are optional when work was completed earlier.",
      },
      direct_build: {
        title: "Direct Flow",
        status: "Advisory",
        desc: "Jumped directly to implementation. Plan is optional and stages act as advisory checkpoints.",
      },
    };
    const modeInfo = WORKFLOW_MODE_COPY[snap.workflowMode];
    if (progressEl) {
      if (state.panelMode === "review_pr") {
        progressEl.textContent = "";
        progressEl.className = "progress hidden";
        state.progressPopover = null;
      } else if (snap.workflowLabel && modeInfo) {
        progressEl.textContent = snap.workflowLabel;
        progressEl.className = "progress is-mode";
        progressEl.classList.remove("hidden");
        state.progressPopover = { title: modeInfo.title, statusText: modeInfo.status, mode: "", desc: modeInfo.desc };
      } else {
        const cycleNum = snap.cycles?.currentNumber || 1;
        progressEl.textContent = cycleNum > 1 ? `Cycle ${cycleNum} · ${snap.doneCount} / ${snap.totalCount}` : `${snap.doneCount} / ${snap.totalCount}`;
        progressEl.className = "progress";
        progressEl.classList.remove("hidden");
        state.progressPopover = {
          title: cycleNum > 1 ? `Cycle ${cycleNum} Workflow` : "Advisory Workflow Guide",
          statusText: `${snap.doneCount} / ${snap.totalCount}`,
          mode: "",
          desc: cycleNum > 1
            ? "Stages reset for this new plan while earlier completed cycles remain collapsed below."
            : "Stages are advisory guidelines, not mandatory gates. Enter at any stage or skip steps already completed.",
        };
      }
      progressEl.tabIndex = 0;
    }
    applyLiveStatus(snap);

    const metaParts = computeHeaderAlerts(snap);
    const setupReady = snap.setup?.status === "ready";
    const isNonRepo = snap.trust?.scopeKind === "non_repo" && Boolean(snap.workspace) && !setupReady;
    const hasTrustBadge = Boolean(snap.trust?.enrolled || snap.trust?.scopeKind === "git_unregistered");
    const metaRow = document.getElementById("meta-row");
    metaRow.replaceChildren();
    if (!isNonRepo && (metaParts.length > 0 || hasTrustBadge)) {
      metaRow.classList.remove("hidden");
      if (metaParts.length > 0) {
        const alertsWrap = el("div", "meta-alerts");
        alertsWrap.dataset.testid = "timeline-alerts";
        metaParts.forEach((part, idx) => {
          if (idx > 0) alertsWrap.appendChild(el("span", "meta-sep", "·"));
          const node = el("span", part.cls || "", part.text);
          if (part.testId) node.dataset.testid = part.testId;
          if (part.popDesc) {
            node.tabIndex = 0;
            attachStatusPopover(node, part.popTitle, part.popStatus, part.popMode, part.popDesc);
          }
          alertsWrap.appendChild(node);
        });
        metaRow.appendChild(alertsWrap);
      }
      if (snap.trust?.enrolled) {
        const activeCat = snap.trust.activeCatState;
        const beastOn = Boolean(snap.trust.beastOn);
        if (!beastOn) {
          state.beastDrawerOpen = false;
        }
        const rmGroup = el("div", "run-mode-switch");
        rmGroup.setAttribute("role", "group");
        rmGroup.setAttribute("aria-label", "Run mode");
        rmGroup.dataset.testid = "timeline-run-mode";

        const manualBtn = el("button", "run-mode-btn is-manual", "Manual");
        manualBtn.type = "button";
        manualBtn.dataset.testid = "timeline-mode-manual";
        manualBtn.setAttribute("aria-pressed", String(!beastOn));
        manualBtn.addEventListener("click", () => {
          if (beastOn || state.beast.pendingOn) {
            updateTrustSettings({ beastOn: false }, "Manual mode · current step finishes, next steps wait for you");
          }
        });

        const beastToggle = el("button", beastOn ? "run-mode-btn is-beast" : "run-mode-btn is-beast-idle");
        beastToggle.type = "button";
        beastToggle.dataset.testid = "timeline-beast-toggle";
        beastToggle.setAttribute("aria-pressed", String(beastOn));
        if (beastOn) {
          beastToggle.setAttribute("aria-expanded", String(state.beastDrawerOpen));
        }
        const flameIc = svgIcon(beastOn ? "flame-solid" : "flame-outline", 12);
        const beastLive = isBeastRunning(snap, isNonRepo);
        if (beastLive) flameIc.classList.add("beast-lick");
        beastToggle.appendChild(flameIc);
        beastToggle.appendChild(
          el("span", "", beastOn ? `Auto · L${activeCat?.level ?? 0}` : "Auto"),
        );
        beastToggle.addEventListener("click", () => {
          if (!beastOn) {
            const msg = hasRunningWork(state.snap)
              ? ""
              : "Auto mode on · flame and autopilot visuals activate while work is running";
            updateTrustSettings({ beastOn: true }, msg);
            return;
          }
          state.beastDrawerOpen = !state.beastDrawerOpen;
          render(state.snap);
        });
        rmGroup.append(manualBtn, beastToggle);
        metaRow.appendChild(rmGroup);
      } else if (snap.trust?.scopeKind === "git_unregistered") {
        const offBtn = el("button", "meta-btn is-neutral", "Trust: Off");
        offBtn.type = "button";
        offBtn.dataset.testid = "timeline-trust-off";
        offBtn.setAttribute("aria-expanded", String(state.beastDrawerOpen));
        const offDesc = "Auto Mode is enabled per repository. Click to see how to enroll this repo.";
        attachStatusPopover(offBtn, "Earned Trust", "Off", "", offDesc);
        offBtn.addEventListener("click", () => {
          hideCommandPopover();
          state.beastDrawerOpen = !state.beastDrawerOpen;
          render(state.snap);
        });
        metaRow.appendChild(offBtn);
      }
    } else {
      metaRow.classList.add("hidden");
    }

    const setupDrawer = document.getElementById("setup-drawer");
    setupDrawer.replaceChildren();
    setupDrawer.classList.add("hidden");

    const beastDrawer = document.getElementById("beast-drawer");
    if (beastDrawer) {
      beastDrawer.replaceChildren();
      if (snap.trust?.enrolled && state.beastDrawerOpen) {
        const activeCat = snap.trust.activeCatState || { id: snap.trust.activeCategory, level: 0, ceiling: 2, maxCeiling: 3, score: 0, brier: 0 };
        beastDrawer.classList.remove("hidden");

        const r1 = el("div", "beast-ctrl-row");
        r1.appendChild(el("span", "beast-ctrl-label", "Auto Mode (this chat)"));
        const g1 = el("div", "beast-seg-group");
        for (const [val, lbl] of [[false, "Off"], [true, "On"]]) {
          const b = el("button", "subcmd-pill is-sans", lbl);
          b.type = "button";
          b.setAttribute("aria-pressed", String(Boolean(snap.trust.beastOn) === val));
          b.addEventListener("click", () => updateTrustSettings({ beastOn: val }, `Auto Mode ${val ? "On" : "Off"}`));
          g1.appendChild(b);
        }
        r1.appendChild(g1);

        const r2 = el("div", "beast-ctrl-row");
        r2.appendChild(el("span", "beast-ctrl-label", "Auto-promote"));
        const g2 = el("div", "beast-seg-group");
        for (const [val, lbl] of [["manual", "Off"], ["auto", "On"]]) {
          const b = el("button", "subcmd-pill is-sans", lbl);
          b.type = "button";
          b.disabled = val === "auto" && Boolean(snap.trust.promotionLockedByPolicy);
          b.setAttribute("aria-pressed", String(snap.trust.promotionMode === val));
          b.addEventListener("click", () => updateTrustSettings({ promotionMode: val }, `Auto-promote ${val === "auto" ? "On" : "Off"}`));
          g2.appendChild(b);
        }
        r2.appendChild(g2);

        const r3 = el("div", "beast-ctrl-row");
        r3.appendChild(el("span", "beast-ctrl-label", `Ceiling (${activeCat.id})`));
        const g3 = el("div", "beast-seg-group");
        for (const cap of [1, 2, 3]) {
          const locked = cap > activeCat.maxCeiling;
          const b = el("button", locked ? "subcmd-pill is-sans is-locked" : "subcmd-pill is-sans", `L${cap}`);
          b.type = "button";
          b.disabled = locked;
          b.setAttribute("aria-pressed", String(activeCat.ceiling === cap));
          b.addEventListener("click", () => updateTrustSettings({ setCeiling: { category: activeCat.id, ceiling: cap } }, `${activeCat.id} ceiling set to L${cap}`));
          g3.appendChild(b);
        }
        r3.appendChild(g3);

        const foot = el("div", "beast-foot-row");
        foot.appendChild(el("span", "", `Enrolled · T ${Number(activeCat.score ?? 0).toFixed(2)} · Brier ${Number(activeCat.brier ?? 0).toFixed(2)}`));
        const openTrust = el("button", "guide-link-btn", "Open Trust");
        openTrust.type = "button";
        openTrust.style.height = "20px";
        openTrust.appendChild(svgIcon("chevron", 10));
        openTrust.addEventListener("click", () => switchView("trust"));
        foot.appendChild(openTrust);

        beastDrawer.append(r1, r2, r3, foot);
      } else if (snap.trust?.scopeKind === "git_unregistered" && state.beastDrawerOpen) {
        const enr = snap.trust.enrollment || null;
        const reason = enr?.reason || "missing_policy";
        const baseLabel = enr?.baseRef || snap.trust.baseRef || "main";
        const targetBranch = enr?.localBaseRef || baseLabel;
        const isOriginBase = Boolean(enr?.baseRef && enr.baseRef.startsWith("origin/"));
        beastDrawer.classList.remove("hidden");
        beastDrawer.dataset.enrollmentReason = reason;
        const detail = el(
          "p",
          "setup-drawer-detail",
          enr?.hint ||
            `Auto Mode is enabled per repository. Add .agents/risk-policy.json on your base branch (${baseLabel}) to enroll this repo.`,
        );
        beastDrawer.appendChild(detail);
        const chips = el("div", "chips");
        const addSetupChip = () => {
          const setupMeta = lookupCommandMeta(snap, "/setup-astack") || {
            command: "/setup-astack",
            copyText: "/setup-astack",
            state: "next",
          };
          chips.appendChild(buildCommandChip({ ...setupMeta, command: "/setup-astack", copyText: "/setup-astack", state: "next" }));
        };
        if (!enr || reason === "missing_policy") {
          addSetupChip();
        } else if (reason === "pending_remote_sync") {
          if (enr.localBaseRef) {
            chips.appendChild(buildCopyActionPill(`git push origin ${enr.localBaseRef}`, `git push origin ${enr.localBaseRef}`));
          }
          chips.appendChild(buildCopyActionPill("git fetch origin", "git fetch origin"));
        } else if (reason === "uncommitted_policy") {
          if (enr.workingTreeError) {
            chips.appendChild(
              buildCopyActionPill(
                "Copy fix prompt",
                `Fix invalid JSON in .agents/risk-policy.json (${enr.workingTreeError}) and commit it to ${targetBranch}.`,
              ),
            );
          } else if (enr.currentBranch && (enr.currentBranch === enr.baseRef || enr.currentBranch === enr.localBaseRef)) {
            const commitCmd = `git add .agents/risk-policy.json && git commit -m "chore: enroll repo in AStack trust"${isOriginBase ? ` && git push origin ${enr.localBaseRef || enr.currentBranch}` : ""}`;
            chips.appendChild(buildCopyActionPill("Copy commit command", commitCmd));
          } else {
            chips.appendChild(
              buildCopyActionPill(
                "Copy enrollment prompt",
                `Commit .agents/risk-policy.json and merge/push it to ${targetBranch}${isOriginBase ? ` (then sync ${enr.baseRef})` : ""} so Auto Mode enrolls this repo.`,
              ),
            );
            if (isOriginBase) {
              chips.appendChild(buildCopyActionPill("git fetch origin", "git fetch origin"));
            }
          }
        } else if (reason === "branch_only_policy") {
          chips.appendChild(
            buildCopyActionPill(
              "Copy merge prompt",
              `Merge .agents/risk-policy.json from ${enr.currentBranch || "this branch"} into ${targetBranch}${isOriginBase ? ` and sync ${enr.baseRef}` : ""} to enroll this repo.`,
            ),
          );
          if (isOriginBase) {
            chips.appendChild(buildCopyActionPill("git fetch origin", "git fetch origin"));
          }
        } else if (reason === "invalid_base_policy") {
          chips.appendChild(
            buildCopyActionPill(
              "Copy fix prompt",
              `Fix invalid JSON in .agents/risk-policy.json on ${baseLabel} (${enr.baseError || "parse error"}) and commit it so Auto Mode enrolls this repo.`,
            ),
          );
        } else if (reason === "no_base_ref") {
          chips.appendChild(buildCopyActionPill("git remote set-head origin -a", "git remote set-head origin -a"));
          if (!enr.workingTreePresent) {
            addSetupChip();
          }
        } else {
          addSetupChip();
        }
        beastDrawer.appendChild(chips);
      } else {
        delete beastDrawer.dataset.enrollmentReason;
        beastDrawer.classList.add("hidden");
      }
    }

    const promoWrap = document.getElementById("promo-wrap");
    const promoCard = document.getElementById("promo-card");
    if (promoWrap && promoCard) {
      promoCard.replaceChildren();
      const banner = snap.trust?.enrolled ? snap.trust.promoBanner : null;
      if (banner) {
        promoWrap.classList.remove("hidden");
        promoCard.className = "setup-card is-info";
        const copy = el("div", "setup-card-copy");
        if (banner.kind === "auto") {
          copy.appendChild(el("div", "setup-card-kicker", `Auto promoted · ${banner.catId}`));
          copy.appendChild(el("p", "setup-card-hint", `${banner.catId} moved L${banner.fromLvl} -> L${banner.toLvl} (T ${Number(banner.score ?? 0).toFixed(2)} · cap L${banner.ceiling}).`));
          const undoBtn = el("button", "chip next", "Undo");
          undoBtn.type = "button";
          undoBtn.dataset.testid = "timeline-promo-undo";
          undoBtn.addEventListener("click", () => updateTrustSettings({ undoAutoPromo: true }, `Reverted ${banner.catId} · Promotion set to Manual`));
          promoCard.append(copy, undoBtn);
        } else {
          copy.appendChild(el("div", "setup-card-kicker", `Ready for L${banner.toLvl} · ${banner.catId}`));
          copy.appendChild(el("p", "setup-card-hint", `${banner.count} graded outcomes · T ${Number(banner.score ?? 0).toFixed(2)} · Brier ${Number(banner.brier ?? 0).toFixed(2)}.`));
          const promoteBtn = el("button", "chip next", `Promote L${banner.toLvl}`);
          promoteBtn.type = "button";
          promoteBtn.dataset.testid = "timeline-promo-confirm";
          promoteBtn.addEventListener("click", () => updateTrustSettings({ promoteCategory: banner.catId }, `${banner.catId} promoted to L${banner.toLvl}`));
          promoCard.append(copy, promoteBtn);
        }
      } else {
        promoWrap.classList.add("hidden");
        promoCard.className = "setup-card hidden";
      }
    }

    const setupWrap = document.getElementById("setup-wrap");
    const setupCard = document.getElementById("setup-card");
    setupCard.replaceChildren();
    if (isNonRepo) {
      setupWrap.classList.remove("hidden");
      setupCard.className = "setup-card is-muted";
      const copyWrap = el("div", "setup-card-copy");
      copyWrap.appendChild(el("div", "setup-card-kicker", "Not a git repository (AStack inactive)"));
      copyWrap.appendChild(el("p", "setup-card-hint", "Media, slide deck, and scratch conversations write zero receipts and never affect software engineering trust."));
      setupCard.appendChild(copyWrap);
    } else if (snap.setup?.status === "needs_setup") {
      setupWrap.classList.remove("hidden");
      setupCard.className = "setup-card";
      const copyWrap = el("div", "setup-card-copy");
      copyWrap.appendChild(el("div", "setup-card-kicker", "First-time setup · Once per repo"));
      copyWrap.appendChild(el("p", "setup-card-hint", snap.setup.summary));
      setupCard.appendChild(copyWrap);
      const setupItem = snap.setup.commands?.[0];
      if (setupItem) {
        setupCard.appendChild(buildCommandChip(setupItem, "chip next"));
      }
    } else {
      setupWrap.classList.add("hidden");
      setupCard.className = "setup-card hidden";
    }

    syncBeastChrome(snap, isNonRepo);
    renderTotalsStrip(snap);
    renderStatusBanner(snap, isNonRepo);

    const cycleNum = snap.cycles?.currentNumber || 1;
    if (cycleNum > state.lastCycleNumber) {
      resetExpansionState();
      clearCompletionFadeTimer();
      state.completion.lastCompleted = false;
    }
    state.lastCycleNumber = cycleNum;

    syncStageExpansion(snap);

    const list = document.getElementById("timeline");
    const tlWrapEl = document.getElementById("timeline-wrap") || railWrap;
    const crPanel = document.getElementById("colleague-review-panel");
    if (state.panelMode === "review_pr") {
      tlWrapEl?.classList.add("hidden");
      crPanel?.classList.remove("hidden");
      renderColleagueReviewPanel(snap);
      rail?.setVisible(false);
    } else {
      crPanel?.classList.add("hidden");
      tlWrapEl?.classList.remove("hidden");
      rail?.setVisible(!document.hidden && state.view === "timeline");

      list.replaceChildren();
      list.classList.toggle("is-dimmed", isNonRepo);
      railWrap?.classList.toggle("is-dimmed", isNonRepo);
      const liveIds = snap.activity?.liveStageIds || [];
      const beastActive = isBeastActive(snap, isNonRepo);
      const beastLive = isBeastRunning(snap, isNonRepo);

      snap.stages.forEach((stage, idx) => {
        const isLast = idx === snap.stages.length - 1;
        const isExpanded = state.expanded.has(stage.id);
        const rs = stage.railState || "pending";
        const beastMeta = computeBeastStageMeta(stage, snap, snap.stages, beastActive, beastLive);
        const stLabel = stageStatusLabel(stage, snap.stages);
        const liveAgents = snap.activity?.liveAgentsByStage?.[stage.id] ?? 0;

        const li = el("li", `step ${rs}`);
        li.dataset.testid = `timeline-step-${stage.id}`;
        if (
          rs === "running" ||
          (liveIds.length === 0 && (rs === "yourturn" || rs === "suggested"))
        ) {
          li.setAttribute("aria-current", "step");
        }

        const railEl = el("div", "rail");
        const node = el("span", `node ${rs}`);
        node.dataset.railNode = "1";
        node.setAttribute("role", "img");
        node.setAttribute("aria-label", railNodeAriaLabel(stage, stLabel, liveAgents));
        railEl.appendChild(node);
        if (!isLast) {
          const stem = el("span", "stem");
          stem.setAttribute("aria-hidden", "true");
          railEl.appendChild(stem);
        }
        li.appendChild(railEl);

        const body = el("div", "step-body");
        const stepBtn = el("button", "step-btn");
        stepBtn.type = "button";
        stepBtn.setAttribute("aria-expanded", String(isExpanded));
        stepBtn.addEventListener("click", () => {
          if (state.expanded.has(stage.id)) state.expanded.delete(stage.id);
          else state.expanded.add(stage.id);
          render(state.snap);
        });

        stepBtn.appendChild(el("span", "step-title", `${stage.number}. ${stage.label}`));
        if (beastActive && rs === "running") {
          const runAuto = el("span", "status-text running-auto");
          runAuto.appendChild(el("span", "beast-spin"));
          runAuto.appendChild(el("span", "", "Running · auto"));
          stepBtn.appendChild(runAuto);
        } else if (beastMeta.pillKind) {
          const pill = el("span", `beast-stage-pill is-${beastMeta.pillKind}`);
          pill.appendChild(svgIcon(beastMeta.pillKind === "gate" ? "lock" : "bolt", 10));
          pill.appendChild(el("span", "", beastMeta.pillText));
          stepBtn.appendChild(pill);
        } else if (stLabel) {
          stepBtn.appendChild(el("span", `status-text ${stLabel.cls}`, stLabel.text));
        } else if (stage.id === "plan" && rs === "pending") {
          stepBtn.appendChild(el("span", "status-text muted", "Optional"));
        }
        const chev = svgIcon("chevron", 14);
        chev.classList.add("chev");
        stepBtn.appendChild(chev);
        body.appendChild(stepBtn);

        const summaryText = isExpanded ? stage.summary : stage.collapsedSummary || stage.summary;
        if (summaryText) {
          body.appendChild(el("p", "stage-summary", summaryText));
        }
        if (beastMeta.note) {
          body.appendChild(el("p", "stage-beast-note", beastMeta.note));
        }

        const statsRow = buildStageStatsRow(stage);
        if (statsRow) {
          body.appendChild(statsRow);
        }

        if (isExpanded) {
          body.appendChild(
            stage.id === "build" ? buildBuildStageDetail(stage, snap) : buildGenericStageDetail(stage, snap),
          );
        }

        li.appendChild(body);
        list.appendChild(li);
      });

      updateRail(snap);
    }

    renderPriorCycles(snap);
    renderFooter(snap);
    if (state.view === "trust") {
      renderTrustView(snap);
    }
    if (state.view === "delegate") {
      renderDelegateGuide(snap);
    }
    if (state.popoverAnchor && !document.contains(state.popoverAnchor)) {
      hideCommandPopover();
    }
  }

  function scheduleNextPoll() {
    if (state.pollTimer) {
      clearTimeout(state.pollTimer);
      state.pollTimer = null;
    }
    state.pollTimer = setTimeout(() => {
      state.pollTimer = null;
      poll();
    }, POLL_MS);
  }

  function renderLoadFallback(title, detail) {
    clearLoadingTimer();
    if (state.snap) return;
    const list = document.getElementById("timeline");
    if (!list) return;
    const card = el("li", "timeline-fallback");
    card.dataset.testid = "timeline-fallback";
    card.appendChild(el("div", "timeline-fallback-title", title));
    if (detail) {
      card.appendChild(el("p", "timeline-fallback-detail", detail));
    }
    const actions = el("div", "timeline-fallback-actions");
    const retryBtn = el("button", "chip next", "Retry");
    retryBtn.type = "button";
    retryBtn.dataset.testid = "timeline-retry";
    retryBtn.addEventListener("click", () => poll({ force: true }));
    actions.appendChild(retryBtn);
    card.appendChild(actions);
    list.replaceChildren(card);
    renderFooter(null);
  }

  async function poll({ force = false } = {}) {
    if (state.pollTimer) {
      clearTimeout(state.pollTimer);
      state.pollTimer = null;
    }
    if (document.hidden && state.snap && !force) {
      scheduleNextPoll();
      return;
    }
    if (state.pollInFlight) {
      if (!force) return;
      state.pollAbort?.abort();
    }
    const reqSeq = ++state.pollSeq;
    state.pollInFlight = true;
    if (!state.snap) scheduleLoadingState();
    const convId = getConversationId(false);
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    state.pollAbort = ctrl;
    const timeoutId = ctrl ? setTimeout(() => ctrl.abort(), POLL_TIMEOUT_MS) : null;
    try {
      const res = await apiFetch(
        "/api/timeline",
        {
          conversationId: convId,
          workspaceUri: state.workspaceUri,
          etag: state.etag,
        },
        ctrl ? { signal: ctrl.signal } : {},
      );
      if (reqSeq !== state.pollSeq) return;
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        if (reqSeq !== state.pollSeq) return;
        const msg = errBody?.error || `HTTP ${res.status}`;
        state.lastPollError = { status: res.status, message: msg };
        const live = document.getElementById("live");
        const liveLabel = document.getElementById("live-label");
        const statusText = res.status === 401 ? "Auth error" : "Error";
        if (live) {
          live.className = res.status === 401 || res.status === 503 ? "live idle" : "live error";
          live.title = statusText;
        }
        if (liveLabel) liveLabel.textContent = statusText;
        if (!state.snap) {
          renderLoadFallback(
            "Could not load AStack Timeline",
            `${msg} (HTTP ${res.status}). Check that the sidecar is running or retry.`,
          );
        }
        return;
      }
      const data = await res.json();
      if (reqSeq !== state.pollSeq) return;
      state.lastPollError = null;
      if (data.unchanged) {
        if (state.snap) applyLiveStatus(state.snap);
        return;
      }
      const prevSnap = state.snap;
      const prevEtag = state.etag;
      state.etag = data.etag || "";
      state.snap = data;
      try {
        render(data);
      } catch (renderErr) {
        state.snap = prevSnap;
        state.etag = prevEtag;
        throw renderErr;
      }
    } catch (err) {
      if (reqSeq !== state.pollSeq) return;
      const live = document.getElementById("live");
      const liveLabel = document.getElementById("live-label");
      if (live) {
        live.className = "live idle";
        live.title = "Offline";
      }
      if (liveLabel) liveLabel.textContent = "Offline";
      if (!state.snap) {
        const reason =
          err?.name === "AbortError"
            ? "Timeline request timed out. Retrying automatically."
            : "Could not reach the AStack sidecar. Retrying automatically.";
        renderLoadFallback("AStack Timeline unavailable", reason);
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (reqSeq === state.pollSeq) {
        state.pollInFlight = false;
        state.pollAbort = null;
        scheduleNextPoll();
      }
    }
  }

  function applyWorkspaceUris(uris, allowEmpty) {
    const first = Array.isArray(uris) && typeof uris[0] === "string" ? uris[0].trim() : "";
    if ((allowEmpty || first) && first !== state.workspaceUri) {
      state.workspaceUri = first;
      state.etag = "";
      state.dossier.data = null;
      state.dossier.error = null;
      state.audit.data = null;
      state.audit.error = null;
      state.workbench.data = null;
      state.workbench.error = null;
      state.workbench.renderedData = null;
      state.workbench.reqSeq += 1;
      poll({ force: true });
      if (state.view === "dossier") loadDossierView();
      else if (state.view === "audit") loadAuditView();
      else if (state.view === "workbench") loadWorkbenchView();
    }
  }

  async function syncWorkspaceUri() {
    if (typeof window.sidecar?.getWorkspaceUris !== "function") return;
    try {
      applyWorkspaceUris(await window.sidecar.getWorkspaceUris(), false);
    } catch {
    }
  }

  if (typeof window.sidecar?.onWorkspaceChange === "function") {
    try {
      window.sidecar.onWorkspaceChange((uris) => applyWorkspaceUris(uris, true));
    } catch {
    }
  }

  const railCanvas = document.getElementById("living-rail");
  railList = document.getElementById("timeline");
  railWrap = railCanvas?.parentElement || null;
  if (window.createLivingRail && railCanvas) {
    rail = window.createLivingRail(railCanvas);
  }
  if (railList && typeof ResizeObserver === "function") {
    new ResizeObserver(layoutRail).observe(railList);
  }
  document.fonts?.ready?.then(layoutRail);
  if (railWrap && typeof IntersectionObserver === "function") {
    new IntersectionObserver(([entry]) => {
      rail?.setVisible(Boolean(entry?.isIntersecting) && state.view === "timeline" && state.panelMode === "build" && !document.hidden);
    }).observe(railWrap);
  }
  new MutationObserver(() => {
    rail?.refreshTheme();
    syncWorkbenchTheme();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const askIcon = document.getElementById("askbar-icon");
  if (askIcon) askIcon.appendChild(svgIcon("fork", 14));
  const btwSubmit = document.getElementById("btw-submit");
  if (btwSubmit) btwSubmit.appendChild(svgIcon("arrow-return", 11));
  const btwForm = document.getElementById("btw-form");
  if (btwForm) {
    btwForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const input = document.getElementById("astk-btw");
      const raw = (input?.value || "").trim();
      if (!raw) {
        input?.focus();
        return;
      }
      const cleanQ = raw.replace(/^\/btw\s+/i, "").trim();
      const payload = `/btw ${cleanQ}`;
      if (input) input.value = "";
      copyCommand({ command: "/btw", copyText: payload }, btwSubmit);
    });
  }

  const modeBuildBtn = document.getElementById("mode-btn-build");
  const modeReviewBtn = document.getElementById("mode-btn-review");
  for (const [btn, mode] of [[modeBuildBtn, "build"], [modeReviewBtn, "review_pr"]]) {
    btn?.addEventListener("click", () => {
      state.panelMode = mode;
      state.panelModeUserToggled = true;
      if (state.snap) {
        render(state.snap);
      } else {
        modeBuildBtn?.setAttribute("aria-pressed", String(mode === "build"));
        modeReviewBtn?.setAttribute("aria-pressed", String(mode === "review_pr"));
      }
    });
  }

  const popEl = document.getElementById("cmd-popover");
  if (popEl) {
    popEl.addEventListener("mouseenter", cancelHidePopover);
    popEl.addEventListener("mouseleave", scheduleHidePopover);
    popEl.addEventListener("focusin", cancelHidePopover);
    popEl.addEventListener("focusout", scheduleHidePopover);
  }

  const progressElInit = document.getElementById("progress");
  if (progressElInit) {
    const openProgressPopover = () => {
      const info = state.progressPopover;
      if (info?.desc) showStatusPopover(progressElInit, info.title, info.statusText, info.mode, info.desc);
    };
    progressElInit.addEventListener("mouseenter", openProgressPopover);
    progressElInit.addEventListener("mouseleave", scheduleHidePopover);
    progressElInit.addEventListener("focus", openProgressPopover);
    progressElInit.addEventListener("blur", scheduleHidePopover);
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      if (popEl && !popEl.classList.contains("hidden")) {
        const returnTarget = state.popoverAnchor;
        const focusWasInside = Boolean(returnTarget && popEl.contains(document.activeElement));
        hideCommandPopover();
        if (focusWasInside) {
          state.suppressedPopoverEl = returnTarget;
          returnTarget.focus();
        }
        return;
      }
      if (state.view === "delegate" || state.view === "artifact" || state.view === "trust" || state.view === "dossier" || state.view === "audit" || state.view === "workbench") {
        const targetEl = ev.composedPath?.()?.[0] || ev.target;
        if (targetEl && ["INPUT", "TEXTAREA", "SELECT"].includes(targetEl.tagName)) return;
        switchView("timeline", true);
      }
    }
  });
  document.addEventListener("scroll", hideCommandPopover, { capture: true, passive: true });
  document.addEventListener("click", (ev) => {
    if (!popEl || popEl.classList.contains("hidden")) return;
    if (popEl.contains(ev.target)) return;
    if (state.popoverAnchor && state.popoverAnchor.contains(ev.target)) return;
    hideCommandPopover();
  });

  if (state.view === "delegate" || state.view === "dossier" || state.view === "audit" || state.view === "trust" || state.view === "workbench") {
    switchView(state.view);
  }

  if (!state.workspaceUri && typeof window.sidecar?.getWorkspaceUris === "function") {
    Promise.race([
      syncWorkspaceUri(),
      new Promise((resolve) => setTimeout(resolve, INITIAL_WS_WAIT_MS)),
    ]).then(() => {
      if (!state.pollInFlight && !state.snap) {
        poll();
      }
    });
  } else {
    syncWorkspaceUri();
    poll();
  }
  setInterval(tickTimers, 1000);
  document.getElementById("timeline-view")?.classList.toggle("is-paused", Boolean(document.hidden));
  document.addEventListener("visibilitychange", () => {
    document.getElementById("timeline-view")?.classList.toggle("is-paused", Boolean(document.hidden));
    rail?.setVisible(!document.hidden && state.view === "timeline" && state.panelMode === "build");
    if (!document.hidden) {
      poll();
      tickTimers();
    }
  });
  window.addEventListener("focus", () => {
    if (!document.hidden) poll();
  });
  window.addEventListener("pageshow", () => {
    poll();
  });
})();
