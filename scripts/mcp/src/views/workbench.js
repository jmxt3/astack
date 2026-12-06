import { domEl, renderStatus, toneClass } from "../dom.js";
import { render as renderArchAudit } from "./arch-audit.js";
import { render as renderCommands } from "./commands.js";
import { render as renderDoctor } from "./doctor.js";
import { render as renderIntent } from "./intent.js";
import { render as renderPrDossier } from "./pr-dossier.js";
import { render as renderTrust } from "./trust.js";

const TABS = [
  { id: "rail", label: "Rail & Intent" },
  { id: "commands", label: "Commands" },
  { id: "findings", label: "PR Findings" },
  { id: "topology", label: "Boundaries Topology" },
  { id: "doctor", label: "Doctor & Trust" },
];
const VALID_TABS = new Set(TABS.map((t) => t.id));

function isStageActive(pipelineLabel, currentStage) {
  if (!currentStage) return false;
  const pl = pipelineLabel.toLowerCase();
  const cs = String(currentStage).trim().toLowerCase();
  if (!cs) return false;
  if (pl === cs) return true;
  const idxMatch = cs.match(/^([1-6])\b/);
  if (idxMatch) return pl.startsWith(`${idxMatch[1]}.`);
  if (cs === "plan" || cs.includes("investigate") || cs.includes("understand")) return pl.startsWith("2.");
  if (cs === "build") return pl.startsWith("3.");
  if (cs === "review" || cs === "pre-pr") return pl.startsWith("5.");
  if (cs === "ship" || cs.includes("merge")) return pl.startsWith("6.");
  return pl.includes(cs);
}

const PIPELINE_STAGES = [
  "1. Understand & Align",
  "2. Implementation Plan",
  "3. Build & Guard",
  "4. Clean & Harden",
  "5. Live Proof & AI Review",
  "6. Visual PR Review & Merge",
];

let activeTab = "rail";
let lastRequestedTab = null;
let activeVisibilityHandler = null;

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;
  if (typeof data?.tab === "string" && VALID_TABS.has(data.tab) && data.tab !== lastRequestedTab) {
    activeTab = data.tab;
    lastRequestedTab = data.tab;
  }
  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const hostCaps = actions?.hostCaps || {};

  if (typeof document !== "undefined") {
    if (activeVisibilityHandler) {
      document.removeEventListener("visibilitychange", activeVisibilityHandler);
      activeVisibilityHandler = null;
    }
    if (typeof actions?.callTool === "function" && actions?.mode !== "static") {
      activeVisibilityHandler = () => {
        if (document.visibilityState === "visible") {
          const activeEl = document.activeElement;
          const isEditingInput =
            activeEl &&
            typeof targetRoot.contains === "function" &&
            targetRoot.contains(activeEl) &&
            ["INPUT", "TEXTAREA", "SELECT"].includes(activeEl.tagName);
          if (isEditingInput) return;
          actions.callTool("get_workbench_state", {
            cwd: data?.workspaceDir,
            artifactDir: data?.artifactDir,
            stage: data?.stage,
          }).then((res) => {
            if (res?.structuredContent) {
              render(targetRoot, res.structuredContent, actions);
            }
          }).catch(() => {});
        }
      };
      document.addEventListener("visibilitychange", activeVisibilityHandler);
    }
  }

  const refreshNow = async () => {
    if (typeof actions?.callTool !== "function") return;
    setStatus("Refreshing Workbench state...");
    try {
      const res = await actions.callTool("get_workbench_state", {
        cwd: data?.workspaceDir,
        artifactDir: data?.artifactDir,
        stage: data?.stage,
      });
      if (res?.structuredContent) {
        render(targetRoot, res.structuredContent, actions);
        setStatus("Workbench refreshed.");
      }
    } catch (err) {
      setStatus(`Workbench refresh failed: ${err.message}`);
    }
  };

  const draw = () => {
    const shell = domEl("div", "shell");
    const hdr = domEl("div", "hdr");
    hdr.appendChild(domEl("h2", "title", "AStack Workbench"));
    const badges = domEl("div", "badges");
    if (data?.stage) {
      badges.appendChild(domEl("span", "pill ok", String(data.stage)));
    }
    if (typeof data?.latencyMs === "number") {
      badges.appendChild(domEl("span", "pill", `${data.latencyMs.toFixed(1)} ms (${data.cacheHit ? "warm" : "cold"})`));
    }
    if (typeof actions?.callTool === "function") {
      const refBtn = domEl("button", "btn btn-sm", "Refresh");
      refBtn.type = "button";
      refBtn.addEventListener("click", refreshNow);
      badges.appendChild(refBtn);
    }
    hdr.appendChild(badges);
    shell.appendChild(hdr);

    const tabsBar = domEl("div", "tabs");
    for (const tab of TABS) {
      const btn = domEl("button", `tab ${activeTab === tab.id ? "active" : ""}`, tab.label);
      btn.type = "button";
      btn.addEventListener("click", () => {
        activeTab = tab.id;
        draw();
      });
      tabsBar.appendChild(btn);
    }
    shell.appendChild(tabsBar);

    const panel = domEl("div");
    const childActions = { ...actions, nested: true, stateKey: targetRoot, onRequestRedraw: draw, setStatus };

    if (activeTab === "rail") {
      const railCard = domEl("div", "card");
      railCard.appendChild(domEl("h3", "card-title", "6-Stage Pipeline Rail"));
      const activeStage = String(data?.stage || "");
      for (const s of PIPELINE_STAGES) {
        const isCurrent = isStageActive(s, activeStage);
        const row = domEl("div", "row");
        row.appendChild(domEl("span", isCurrent ? "banner-title" : "muted", s));
        row.appendChild(domEl("span", `pill ${toneClass(isCurrent ? "ok" : "")}`.trim(), isCurrent ? "ACTIVE" : "READY"));
        railCard.appendChild(row);
      }
      panel.appendChild(railCard);

      const cmdHost = domEl("div");
      renderCommands(cmdHost, data?.commands || {}, childActions, {
        compact: true,
        onOpenAll: () => {
          activeTab = "commands";
          draw();
        },
      });
      panel.appendChild(cmdHost);

      const intentHost = domEl("div");
      renderIntent(intentHost, data?.intent || {}, childActions);
      panel.appendChild(intentHost);
    } else if (activeTab === "commands") {
      renderCommands(panel, data?.commands || {}, childActions, { compact: false });
    } else if (activeTab === "findings") {
      renderPrDossier(panel, data?.dossier || {}, childActions);
    } else if (activeTab === "topology") {
      renderArchAudit(panel, data?.audit || {}, childActions);
    } else if (activeTab === "doctor") {
      const docHost = domEl("div");
      renderDoctor(docHost, data?.doctor || {}, childActions);
      const trustHost = domEl("div");
      renderTrust(trustHost, data?.trustStatus || {}, childActions);
      panel.append(docHost, trustHost);
    }

    shell.appendChild(panel);

    const actionRow = domEl("div", "actions");
    if (hostCaps?.updateModelContext && typeof actions?.updateModelContext === "function") {
      const ctxBtn = domEl("button", "btn", "Sync Context to Model");
      ctxBtn.type = "button";
      ctxBtn.addEventListener("click", async () => {
        const blocking = data?.dossier?.viewModel?.reviewSummary?.blockingCount ?? 0;
        const ok = data?.audit?.ok ?? true;
        try {
          const res = await actions.updateModelContext(
            `AStack Workbench: stage=${data?.stage || "active"}, blockingFindings=${blocking}, archAuditOk=${ok}`,
          );
          if (res && res.isError === true) {
            throw new Error(res.errorMessage || "Host rejected context update");
          }
          setStatus("Synced workbench summary to next chat turn.");
        } catch (err) {
          setStatus(`Could not sync context: ${err?.message || "host error"}`);
        }
      });
      actionRow.appendChild(ctxBtn);
    }
    if (typeof actions?.toggleAuxPane === "function") {
      const closeBtn = domEl("button", "btn", "Toggle Panel");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", () => actions.toggleAuxPane({ action: "toggle" }));
      actionRow.appendChild(closeBtn);
    }
    if (actionRow.children.length > 0) shell.appendChild(actionRow);

    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
    targetRoot.replaceChildren(shell);
  };

  draw();
}
