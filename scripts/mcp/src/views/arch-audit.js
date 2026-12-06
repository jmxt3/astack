import { copyText, domEl, renderErrorCard, renderStatus } from "../dom.js";
import { renderTopology } from "./topology.js";

function addSection(shell, title, items, renderItem) {
  const card = domEl("div", "card");
  card.appendChild(domEl("h3", "card-title", `${title} (${items.length})`));
  if (items.length === 0) {
    card.appendChild(domEl("p", "empty", "None detected."));
  } else {
    items.slice(0, 25).forEach((item) => card.appendChild(renderItem(item)));
  }
  shell.appendChild(card);
}

function makeFileLink(actions, label, uri, setStatus) {
  const btn = domEl("button", "link-btn", label);
  btn.type = "button";
  btn.addEventListener("click", () => {
    if (uri && typeof actions?.openFile === "function") {
      actions.openFile(uri, label);
    } else {
      copyText(label, "file path", setStatus);
    }
  });
  return btn;
}

export function render(root, report, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;
  if (!report?.summary) {
    renderErrorCard("AStack Architecture Audit", "Architecture audit failed.", targetRoot);
    return;
  }

  const s = report.summary;
  const hostCaps = actions?.hostCaps || {};
  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));

  const shell = domEl("div", "shell");
  const hdr = domEl("div", "hdr");
  hdr.appendChild(domEl("h2", "title", "AStack Architecture Audit"));
  const badges = domEl("div", "badges");
  badges.appendChild(domEl("span", `pill ${report.ok ? "ok" : "err"}`, report.ok ? "PASS" : "VIOLATIONS"));
  badges.appendChild(domEl("span", "pill", `${s.filesScanned} files`));
  badges.appendChild(domEl("span", `pill ${s.shallowModules > 0 ? "warn" : ""}`, `${s.shallowModules} shallow`));
  badges.appendChild(domEl("span", `pill ${s.gardeningHits > 0 ? "warn" : ""}`, `${s.gardeningHits} gardening`));
  hdr.appendChild(badges);
  shell.appendChild(hdr);

  if (report.topology?.zones?.length > 0) {
    shell.appendChild(renderTopology(report.topology, { ...actions, setStatus }, targetRoot));
  }

  addSection(shell, "Boundary & Banned Pattern Hits", [
    ...(report.boundaryViolations || []),
    ...(report.bannedHits || []),
  ], (hit) => {
    const row = domEl("div", "row");
    const box = domEl("div");
    box.append(makeFileLink(actions, hit.file, hit.uri, setStatus), domEl("div", "muted", hit.detail));
    row.appendChild(box);
    return row;
  });

  addSection(shell, "Shallow Module Warnings", report.shallowModules || [], (mod) => {
    const row = domEl("div", "row");
    const box = domEl("div");
    box.append(makeFileLink(actions, mod.file, mod.uri, setStatus), domEl("div", "muted", mod.reason));
    row.appendChild(box);
    return row;
  });

  addSection(shell, "Gardening Hits", report.gardeningHits || [], (hit) => {
    const row = domEl("div", "row");
    const box = domEl("div");
    box.append(makeFileLink(actions, `${hit.file}:${hit.line}`, hit.uri, setStatus), domEl("div", "muted mono", `[${hit.id}] ${hit.snippet}`));
    row.appendChild(box);
    return row;
  });

  const hasIssues =
    !report.ok ||
    s.boundaryViolations > 0 ||
    s.bannedHits > 0 ||
    s.shallowModules > 0 ||
    s.gardeningHits > 0;
  const actionRow = domEl("div", "actions");
  if (hostCaps?.message && hasIssues && typeof actions?.sendMessage === "function") {
    const correctBtn = domEl("button", "btn primary", "Run /correct");
    correctBtn.type = "button";
    correctBtn.addEventListener("click", async () => {
      try {
        await actions.sendMessage(
          "/correct Review architecture audit findings and encode structural guards in types, lints, or .agents/boundaries.json.",
        );
        setStatus("Sent /correct prompt.");
      } catch (err) {
        setStatus(`Could not send message: ${err.message}`);
      }
    });
    actionRow.appendChild(correctBtn);
  }
  if (hostCaps?.updateModelContext && typeof actions?.updateModelContext === "function") {
    const ctxBtn = domEl("button", "btn", "Attach audit context");
    ctxBtn.type = "button";
    ctxBtn.addEventListener("click", async () => {
      const txt = `Architecture Audit (${report.ok ? "PASS" : "FAIL"}): files=${s.filesScanned}, boundaries=${s.boundaryViolations}, banned=${s.bannedHits}, shallow=${s.shallowModules}, gardening=${s.gardeningHits}.`;
      try {
        await actions.updateModelContext(txt);
        setStatus("Attached audit context.");
      } catch (err) {
        setStatus(`Could not attach context: ${err.message}`);
      }
    });
    actionRow.appendChild(ctxBtn);
  }
  if (actionRow.children.length > 0) shell.appendChild(actionRow);

  if (!actions?.nested) {
    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
  }
  targetRoot.replaceChildren(shell);
}
