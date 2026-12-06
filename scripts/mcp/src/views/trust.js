import { domEl, renderErrorCard, renderStatus } from "../dom.js";

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;
  if (!data || !data.scope) {
    renderErrorCard("AStack Trust Status", "Trust diagnostics unavailable.", targetRoot);
    return;
  }

  const scope = data.scope;
  const trust = data.trust;
  const cal = data.calibration;
  const shell = domEl("div", "shell");

  const hdr = domEl("div", "hdr");
  hdr.appendChild(domEl("h2", "title", "AStack Trust & Pipeline Status"));
  const badges = domEl("div", "badges");
  const scopeTone = scope.kind === "enrolled_repo" ? "ok" : scope.kind === "git_unregistered" ? "warn" : "";
  badges.appendChild(domEl("span", `pill ${scopeTone}`.trim(), scope.kind));
  if (data.freshness) {
    badges.appendChild(domEl("span", `pill ${data.freshness === "fresh" ? "ok" : "warn"}`, `Freshness: ${data.freshness}`));
  }
  badges.appendChild(domEl("span", "pill", `${data.receiptCount ?? 0} receipt(s)`));
  hdr.appendChild(badges);
  shell.appendChild(hdr);

  if (scope.kind === "non_repo") {
    const emptyCard = domEl("div", "card");
    emptyCard.appendChild(domEl("p", "empty", "Non-git workspace: AStack Earned Trust and receipt gates are inactive."));
    shell.appendChild(emptyCard);
  } else {
    const summaryCard = domEl("div", "card");
    summaryCard.appendChild(domEl("h3", "card-title", "Repository Trust Summary"));
    if (trust) {
      summaryCard.appendChild(domEl("div", "row", `Repo ID: ${scope.repoId || "unknown"}`));
      summaryCard.appendChild(domEl("div", "row", `Auto Mode (Beast): ${trust.beastOn ? "ON" : "OFF"} · Promotion: ${trust.promotionMode || "manual"}`));
      summaryCard.appendChild(domEl("div", "row", `Chain Valid: ${trust.chainValid ? "valid" : "BROKEN"}${trust.frozen ? " (FROZEN at L0)" : ""}`));
    } else {
      summaryCard.appendChild(domEl("div", "row muted", `Git repository (${scope.repoId || "unregistered"}) · Policy present: ${data.policyPresent ? "yes" : "no"}`));
    }
    shell.appendChild(summaryCard);

    if (cal?.byCategory && Object.keys(cal.byCategory).length > 0) {
      const matrixCard = domEl("div", "card");
      matrixCard.appendChild(domEl("h3", "card-title", "Category Trust Matrix"));
      const table = domEl("table", "matrix-table");
      const thead = document.createElement("thead");
      const htr = document.createElement("tr");
      for (const h of ["Category", "Level", "Ceiling", "EMA", "Brier", "Clean/Edit/Revert"]) {
        htr.appendChild(domEl("th", "", h));
      }
      thead.appendChild(htr);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      for (const [catId, rowData] of Object.entries(cal.byCategory)) {
        const tr = document.createElement("tr");
        tr.appendChild(domEl("td", "mono", catId));
        tr.appendChild(domEl("td", "", `L${rowData.level}`));
        tr.appendChild(domEl("td", "", `L${rowData.ceiling}`));
        tr.appendChild(domEl("td", "num", Number(rowData.score ?? 0).toFixed(2)));
        tr.appendChild(domEl("td", "num", Number(rowData.brier ?? 0).toFixed(3)));
        tr.appendChild(domEl("td", "num", `${rowData.clean ?? 0}/${rowData.edited ?? 0}/${rowData.reverted ?? 0}`));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      matrixCard.appendChild(table);
      shell.appendChild(matrixCard);
    }
  }

  if (!actions?.nested) {
    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    renderStatus("", targetRoot);
    shell.appendChild(statusLine);
  }
  targetRoot.replaceChildren(shell);
}
