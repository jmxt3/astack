import { domEl, renderStatus, toneClass } from "../dom.js";

const CAT_ORDER = ["docs", "tests", "ui", "skills", "tooling", "core", "governance"];

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;

  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const hostCaps = actions?.hostCaps || {};
  const repos = Array.isArray(data?.repos) ? data.repos : [];
  let selectedId = data?.selectedRepoId && repos.some((r) => r.repoId === data.selectedRepoId)
    ? data.selectedRepoId
    : repos[0]?.repoId || null;

  const draw = () => {
    const shell = domEl("div", "shell");
    const hdr = domEl("div", "hdr");
    hdr.appendChild(domEl("h2", "title", "AStack Control Tower"));
    const badges = domEl("div", "badges");
    badges.appendChild(domEl("span", "pill warn", "Read-Only (Gate H1)"));
    if (typeof data?.latencyMs === "number") {
      badges.appendChild(domEl("span", "pill", `${data.latencyMs.toFixed(1)} ms (${data.cacheHit ? "warm" : "cold"})`));
    }
    if (typeof actions?.callTool === "function") {
      const refBtn = domEl("button", "btn btn-sm", "Refresh");
      refBtn.type = "button";
      refBtn.addEventListener("click", async () => {
        refBtn.disabled = true;
        setStatus("Refreshing Control Tower state...");
        try {
          const res = await actions.callTool("get_control_tower_state", { repoId: selectedId || undefined });
          if (res?.structuredContent) {
            render(targetRoot, { ...res.structuredContent, selectedRepoId: selectedId }, actions);
            setStatus("Control Tower refreshed.");
          }
        } catch (err) {
          refBtn.disabled = false;
          setStatus(`Refresh failed: ${err.message}`);
        }
      });
      badges.appendChild(refBtn);
    }
    hdr.appendChild(badges);
    shell.appendChild(hdr);

    const healthyCount = repos.filter((r) => r.chainValid !== false).length;
    const totalOutcomes = repos.reduce((sum, r) => sum + (Number(r.outcomeCount) || 0), 0);
    const maxLevel = repos.reduce((mx, r) => {
      const levels = Object.values(r.confirmedLevels || {});
      return Math.max(mx, ...levels.map((n) => Number(n) || 0));
    }, 0);

    const kpi = domEl("div", "kpi-grid");
    for (const [label, val, tone] of [
      ["Enrolled Repos", String(repos.length), ""],
      ["Chain Health", repos.length ? `${healthyCount}/${repos.length}` : "0/0", healthyCount === repos.length ? "ok" : "err"],
      ["Logged Outcomes", String(totalOutcomes), ""],
      ["Peak Autonomy", `L${maxLevel}`, maxLevel >= 2 ? "ok" : ""],
    ]) {
      const card = domEl("div", "kpi-card");
      card.appendChild(domEl("span", "kpi-label", label));
      const vEl = domEl("span", "kpi-value", val);
      if (tone) vEl.style.color = `var(--${tone})`;
      card.appendChild(vEl);
      kpi.appendChild(card);
    }
    shell.appendChild(kpi);

    if (repos.length === 0) {
      const emptyCard = domEl("div", "card");
      emptyCard.appendChild(domEl("h3", "card-title", "No Enrolled Repositories"));
      emptyCard.appendChild(
        domEl(
          "p",
          "banner-line",
          "No repositories are enrolled in your local trust store yet. Run /setup-astack inside a git repository and commit .agents/risk-policy.json to start calibrating Earned Trust.",
        ),
      );
      if (hostCaps?.message && typeof actions?.sendMessage === "function") {
        const setupBtn = domEl("button", "btn primary", "Run /setup-astack in Chat");
        setupBtn.type = "button";
        setupBtn.addEventListener("click", () =>
          actions.sendMessage("/setup-astack Inspect this repository and scaffold AStack trust policies."),
        );
        emptyCard.appendChild(setupBtn);
      }
      shell.appendChild(emptyCard);
    } else {
      const bar = domEl("div", "workbench-bar");
      const selWrap = domEl("label", "badges");
      selWrap.appendChild(domEl("span", "muted", "Repository:"));
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Select repository");
      for (const r of repos) {
        const opt = document.createElement("option");
        opt.value = r.repoId;
        opt.textContent = `${r.name} (${r.repoId})${r.chainValid ? "" : " [BROKEN CHAIN]"}`;
        select.appendChild(opt);
      }
      select.value = selectedId || repos[0].repoId;
      select.addEventListener("change", () => {
        selectedId = select.value;
        draw();
      });
      selWrap.appendChild(select);
      bar.appendChild(selWrap);
      shell.appendChild(bar);

      const repo = repos.find((r) => r.repoId === selectedId) || repos[0];
      const metaCard = domEl("div", "card");
      const mHead = domEl("div", "card-head");
      mHead.appendChild(domEl("h3", "card-title", `${repo.name} (${repo.repoId})`));
      const mBadges = domEl("div", "badges");
      mBadges.appendChild(domEl("span", `pill ${repo.ledgerChainValid ? "ok" : "err"}`, `ledger: ${repo.ledgerChainValid ? "valid" : "BROKEN"}`));
      mBadges.appendChild(
        domEl(
          "span",
          `pill ${repo.settingsAuditChainValid !== false ? "ok" : "err"}`,
          `settings-audit: ${repo.settingsAuditPresent ? (repo.settingsAuditChainValid ? "valid" : "BROKEN") : "clean"}`,
        ),
      );
      if (repo.commonDirExists === false && repo.rootMissing) {
        mBadges.appendChild(domEl("span", "pill warn", "commonDir missing"));
      }
      mHead.appendChild(mBadges);
      metaCard.appendChild(mHead);
      metaCard.appendChild(domEl("div", "row mono", `Active Root: ${repo.activeRoot || "(ephemeral worktrees cleaned; commonDir active)"}`));
      metaCard.appendChild(domEl("div", "row mono muted", `Common Dir: ${repo.commonDir || "unknown"}`));
      metaCard.appendChild(domEl("div", "row", `Promotion Mode: ${repo.promotionMode || "manual"} · Outcomes: ${repo.outcomeCount ?? 0}`));
      shell.appendChild(metaCard);

      const matrixCard = domEl("div", "card");
      matrixCard.appendChild(domEl("h3", "card-title", "L0-L3 Category Trust & Ceiling Matrix (Read-Only)"));
      const table = domEl("table", "matrix-table");
      const thead = document.createElement("thead");
      const htr = document.createElement("tr");
      for (const h of ["Category", "Confirmed Level", "Ceiling", "Policy Cap", "EMA Score"]) {
        htr.appendChild(domEl("th", "", h));
      }
      thead.appendChild(htr);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      const evalCats = repo.evaluation?.categories || {};
      for (const catId of CAT_ORDER) {
        const evalCat = evalCats[catId];
        const lvl = evalCat?.level ?? repo.confirmedLevels?.[catId] ?? 0;
        const ceil = evalCat?.ceiling ?? repo.ceilings?.[catId] ?? 2;
        const cap = catId === "governance" ? 2 : (evalCat?.maxCeiling ?? 3);
        const tr = document.createElement("tr");
        tr.appendChild(domEl("td", "mono", catId));
        tr.appendChild(domEl("td", "", `L${lvl}`));
        tr.appendChild(domEl("td", "", `L${ceil}`));
        tr.appendChild(domEl("td", "muted", `L${cap}${catId === "governance" ? " (locked)" : ""}`));
        tr.appendChild(domEl("td", "num", evalCat ? Number(evalCat.score ?? 0).toFixed(2) : "—"));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      matrixCard.appendChild(table);
      shell.appendChild(matrixCard);

      if (hostCaps?.message && typeof actions?.sendMessage === "function") {
        const actionRow = domEl("div", "actions");
        const statusBtn = domEl("button", "btn", `Inspect ${repo.name} in Chat`);
        statusBtn.type = "button";
        statusBtn.addEventListener("click", () =>
          actions.sendMessage(`/pre-pr Compile dossier and inspect ${repo.name} readiness.`),
        );
        actionRow.appendChild(statusBtn);
        shell.appendChild(actionRow);
      }
    }

    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
    targetRoot.replaceChildren(shell);
  };

  draw();
}
