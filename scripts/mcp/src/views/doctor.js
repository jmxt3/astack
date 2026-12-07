import { domEl, renderErrorCard, renderStatus, toneClass } from "../dom.js";

function statusTone(status) {
  if (status === "pass") return "ok";
  if (status === "warn") return "warn";
  return "";
}

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;
  if (!data || !Array.isArray(data.checks)) {
    renderErrorCard("AStack Workspace Doctor", "Workspace diagnostics unavailable.", targetRoot);
    return;
  }

  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const shell = domEl("div", "shell");

  const hdr = domEl("div", "hdr");
  hdr.appendChild(domEl("h2", "title", `Workspace Doctor · ${data.workspace || "repo"}`));
  const badges = domEl("div", "badges");
  badges.appendChild(domEl("span", `pill ${data.ok ? "ok" : "warn"}`, data.ok ? "HEALTHY" : "WARNINGS"));
  badges.appendChild(domEl("span", "pill", `${data.checks.length} checks`));
  if (typeof data.staleWorktrees === "number") {
    badges.appendChild(domEl("span", `pill ${data.staleWorktrees > 0 ? "warn" : ""}`.trim(), `${data.staleWorktrees} extra worktree(s)`));
  }
  hdr.appendChild(badges);
  shell.appendChild(hdr);

  const card = domEl("div", "card");
  card.appendChild(domEl("h3", "card-title", "Diagnostic Checks"));
  for (const check of data.checks) {
    const row = domEl("div", "row");
    const left = domEl("div", "signal-info");
    const head = domEl("div", "signal-head");
    head.appendChild(domEl("span", `pill ${toneClass(statusTone(check.status))}`.trim(), String(check.status || "info").toUpperCase()));
    head.appendChild(domEl("span", "mono", check.id));
    left.appendChild(head);
    if (check.detail) {
      left.appendChild(domEl("div", "muted", check.detail));
    }
    row.appendChild(left);
    card.appendChild(row);
  }
  shell.appendChild(card);

  const scaffoldOut = domEl("div", "card");
  scaffoldOut.style.display = data._scaffoldResult ? "block" : "none";
  if (data._scaffoldResult) {
    const res = data._scaffoldResult;
    scaffoldOut.appendChild(domEl("h3", "card-title", "Scaffold Output"));
    const created = Array.isArray(res.created) ? res.created : [];
    const skipped = Array.isArray(res.skipped) ? res.skipped : [];
    scaffoldOut.appendChild(domEl("div", "row", `Created (${created.length}): ${created.join(", ") || "none"}`));
    scaffoldOut.appendChild(domEl("div", "row muted", `Skipped (${skipped.length}): ${skipped.join(", ") || "none"}`));
  }
  shell.appendChild(scaffoldOut);

  if (typeof actions?.callTool === "function" && actions?.mode !== "sidecar" && actions?.readOnly !== true) {
    const actionRow = domEl("div", "actions");
    const scaffoldBtn = domEl("button", "btn primary", "Scaffold Repo Policies");
    scaffoldBtn.type = "button";
    scaffoldBtn.addEventListener("click", async () => {
      scaffoldBtn.disabled = true;
      setStatus("Scaffolding .agents policies...");
      try {
        const res = await actions.callTool("scaffold_repo_policies", data.cwd ? { cwd: data.cwd } : {});
        if (res?.isError) {
          const errText = res.content?.find((c) => c?.type === "text")?.text || "Scaffold failed.";
          scaffoldBtn.disabled = false;
          setStatus(errText);
          return;
        }
        const sc = res?.structuredContent ?? { created: [], skipped: [] };
        render(targetRoot, { ...data, _scaffoldResult: sc }, actions);
        setStatus(`Policies scaffolded: ${(sc.created || []).length} created, ${(sc.skipped || []).length} skipped.`);
      } catch (err) {
        scaffoldBtn.disabled = false;
        setStatus(`Scaffold failed: ${err.message}`);
      }
    });
    actionRow.appendChild(scaffoldBtn);
    shell.appendChild(actionRow);
  }

  if (!actions?.nested) {
    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
  }
  targetRoot.replaceChildren(shell);
}
