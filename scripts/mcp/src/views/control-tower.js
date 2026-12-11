import { domEl, renderStatus } from "../dom.js";
import { dispatchSlashPrompt } from "./commands.js";

const CAT_ORDER = ["docs", "tests", "ui", "skills", "tooling", "core", "governance"];
const ctSelectedRepoMap = new WeakMap();
const OUTCOME_VALUES = [
  "clean",
  "plan_accepted",
  "approved_with_edits",
  "plan_revised",
  "follow_up_fix",
  "human_override",
  "reverted",
  "trunk_broken",
];

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;

  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const canMutate = typeof actions?.callTool === "function";
  const trustGateEnabled = data?.trustGateEnabled === true;
  const repos = Array.isArray(data?.repos) ? data.repos : [];
  const stateKey = actions?.stateKey || targetRoot;
  const storedRepoId = ctSelectedRepoMap.get(stateKey);
  let selectedId = data?.selectedRepoId && repos.some((r) => r.repoId === data.selectedRepoId)
    ? data.selectedRepoId
    : storedRepoId && repos.some((r) => r.repoId === storedRepoId)
      ? storedRepoId
      : repos[0]?.repoId || null;
  if (selectedId) ctSelectedRepoMap.set(stateKey, selectedId);

  const runMutation = async (toolName, toolArgs, pendingMsg, doneMsg) => {
    if (!canMutate) return;
    setStatus(pendingMsg);
    try {
      const res = await actions.callTool(toolName, toolArgs);
      if (res?.isError === true) {
        const errText = res?.content?.[0]?.text || "Host rejected mutation";
        throw new Error(errText);
      }
      const nextPayload = res?.structuredContent?.controlTower;
      if (nextPayload) {
        render(targetRoot, { ...nextPayload, selectedRepoId: toolArgs.repoId || selectedId }, actions);
        setStatus(doneMsg);
        return;
      }
      const refreshed = await actions.callTool("get_control_tower_state", { repoId: toolArgs.repoId || selectedId || undefined });
      if (refreshed?.structuredContent) {
        render(targetRoot, { ...refreshed.structuredContent, selectedRepoId: toolArgs.repoId || selectedId }, actions);
      }
      setStatus(doneMsg);
    } catch (err) {
      draw();
      setStatus(`Update failed: ${err?.message || "unknown error"}`);
    }
  };

  const draw = () => {
    const shell = domEl("div", "shell");
    const hdr = domEl("div", "hdr");
    hdr.appendChild(domEl("h2", "title", "AStack Control Tower"));
    const badges = domEl("div", "badges");
    badges.appendChild(domEl("span", `pill ${canMutate ? "ok" : "warn"}`, canMutate ? "Interactive (Gate H1)" : "Read-Only (Gate H1)"));
    badges.appendChild(
      domEl("span", `pill ${trustGateEnabled ? "ok" : "warn"}`, trustGateEnabled ? "trust-gate on" : "trust-gate off"),
    );
    if (typeof data?.latencyMs === "number") {
      badges.appendChild(domEl("span", "pill", `${data.latencyMs.toFixed(1)} ms (${data.cacheHit ? "warm" : "cold"})`));
    }
    if (canMutate) {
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
          } else {
            refBtn.disabled = false;
            setStatus("Control Tower refresh returned empty state.");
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
      const setupBtn = domEl("button", "btn primary", "Copy /setup-astack");
      setupBtn.type = "button";
      setupBtn.addEventListener("click", () =>
        dispatchSlashPrompt("/setup-astack Inspect this repository and scaffold AStack trust policies.", {
          actions,
          setStatus,
          label: "/setup-astack",
          manualOnly: true,
        }),
      );
      emptyCard.appendChild(setupBtn);
      shell.appendChild(emptyCard);
    } else {
      const bar = domEl("div", "workbench-bar");
      const selWrap = domEl("label", "badges");
      selWrap.setAttribute("for", "ct-repo-select");
      selWrap.appendChild(domEl("span", "muted", "Repository:"));
      const select = document.createElement("select");
      select.id = "ct-repo-select";
      select.name = "repoId";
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
        ctSelectedRepoMap.set(stateKey, selectedId);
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

      const promoRow = domEl("div", "row");
      promoRow.appendChild(domEl("span", "", `Promotion Mode: ${repo.promotionMode || "manual"} · Outcomes: ${repo.outcomeCount ?? 0}`));
      if (canMutate) {
        const ctrlGroup = domEl("div", "badges");
        ctrlGroup.appendChild(
          domEl("span", `pill ${trustGateEnabled ? "ok" : "warn"}`, trustGateEnabled ? "trust-gate on" : "trust-gate off"),
        );
        const promoSel = document.createElement("select");
        promoSel.id = "ct-promotion-mode";
        promoSel.name = "promotionMode";
        promoSel.setAttribute("aria-label", "Promotion mode");
        for (const modeOpt of ["manual", "auto"]) {
          const opt = document.createElement("option");
          opt.value = modeOpt;
          opt.textContent = `mode: ${modeOpt}`;
          promoSel.appendChild(opt);
        }
        promoSel.value = repo.promotionMode === "auto" ? "auto" : "manual";
        promoSel.disabled = Boolean(repo.evaluation?.promotionLockedByPolicy);
        promoSel.addEventListener("change", () => {
          promoSel.disabled = true;
          runMutation(
            "apply_trust_settings",
            { repoId: repo.repoId, promotionMode: promoSel.value },
            `Setting promotionMode=${promoSel.value}...`,
            `Promotion mode updated to ${promoSel.value}.`,
          );
        });
        ctrlGroup.appendChild(promoSel);

        if (repo.evaluation?.lastAutoPromo) {
          const undoBtn = domEl("button", "btn btn-sm", "Undo Auto Promo");
          undoBtn.type = "button";
          undoBtn.addEventListener("click", () => {
            undoBtn.disabled = true;
            runMutation(
              "apply_trust_settings",
              { repoId: repo.repoId, undoAutoPromo: true },
              "Undoing last auto-promotion...",
              "Reverted last auto-promotion and switched to manual.",
            );
          });
          ctrlGroup.appendChild(undoBtn);
        }
        promoRow.appendChild(ctrlGroup);
      }
      metaCard.appendChild(promoRow);
      shell.appendChild(metaCard);

      const matrixCard = domEl("div", "card");
      const matHead = domEl("div", "card-head");
      matHead.appendChild(domEl("h3", "card-title", canMutate ? "L0-L3 Category Trust & Ceiling Matrix" : "L0-L3 Category Trust & Ceiling Matrix (Read-Only)"));
      if (canMutate && !trustGateEnabled) {
        matHead.appendChild(domEl("span", "pill warn", "trust-gate off (opt-in hook disabled)"));
      }
      matrixCard.appendChild(matHead);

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

        const lvlTd = document.createElement("td");
        lvlTd.appendChild(domEl("span", "", `L${lvl}`));
        if (canMutate && evalCat?.promoReady && evalCat.eligibleNextLevel !== null) {
          const promBtn = domEl("button", "btn btn-sm", `Promote -> L${Math.min(ceil, evalCat.eligibleNextLevel)}`);
          promBtn.type = "button";
          promBtn.style.marginLeft = "6px";
          promBtn.addEventListener("click", () => {
            promBtn.disabled = true;
            runMutation(
              "apply_trust_settings",
              { repoId: repo.repoId, promoteCategory: catId },
              `Promoting ${catId}...`,
              `Promoted ${catId}.`,
            );
          });
          lvlTd.appendChild(promBtn);
        }
        tr.appendChild(lvlTd);

        const ceilTd = document.createElement("td");
        if (canMutate && catId !== "governance") {
          const cSel = document.createElement("select");
          cSel.id = `ct-ceiling-${catId}`;
          cSel.name = `ceiling-${catId}`;
          cSel.setAttribute("aria-label", `${catId} ceiling`);
          for (const optLvl of [1, 2, 3]) {
            if (optLvl > cap) continue;
            const opt = document.createElement("option");
            opt.value = String(optLvl);
            opt.textContent = `L${optLvl}`;
            cSel.appendChild(opt);
          }
          cSel.value = String(ceil);
          cSel.addEventListener("change", () => {
            const nextCeiling = Number.parseInt(cSel.value, 10);
            cSel.disabled = true;
            runMutation(
              "apply_trust_settings",
              { repoId: repo.repoId, setCeiling: { category: catId, ceiling: nextCeiling } },
              `Updating ${catId} ceiling to L${nextCeiling}...`,
              `${catId} ceiling set to L${nextCeiling}.`,
            );
          });
          ceilTd.appendChild(cSel);
        } else {
          ceilTd.appendChild(domEl("span", "", `L${ceil}${catId === "governance" ? " (locked)" : ""}`));
        }
        tr.appendChild(ceilTd);

        tr.appendChild(domEl("td", "muted", `L${cap}${catId === "governance" ? " (locked)" : ""}`));
        tr.appendChild(domEl("td", "num", evalCat ? Number(evalCat.score ?? 0).toFixed(2) : "-"));
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      matrixCard.appendChild(table);
      shell.appendChild(matrixCard);

      if (canMutate) {
        const recCard = domEl("div", "card");
        const rHead = domEl("div", "card-head");
        rHead.appendChild(domEl("h3", "card-title", "Record Trust Outcome"));
        if (!trustGateEnabled) {
          rHead.appendChild(domEl("span", "pill warn", "trust-gate off"));
        }
        recCard.appendChild(rHead);

        const formRow = domEl("div", "actions");
        const catSel = document.createElement("select");
        catSel.id = "ct-outcome-category";
        catSel.name = "outcomeCategory";
        catSel.setAttribute("aria-label", "Outcome category");
        for (const catId of CAT_ORDER) {
          const opt = document.createElement("option");
          opt.value = catId;
          opt.textContent = catId;
          catSel.appendChild(opt);
        }

        const outSel = document.createElement("select");
        outSel.id = "ct-outcome-value";
        outSel.name = "outcomeValue";
        outSel.setAttribute("aria-label", "Outcome value");
        for (const val of OUTCOME_VALUES) {
          const opt = document.createElement("option");
          opt.value = val;
          opt.textContent = val;
          outSel.appendChild(opt);
        }

        const noteIn = document.createElement("input");
        noteIn.id = "ct-outcome-note";
        noteIn.name = "outcomeNote";
        noteIn.type = "text";
        noteIn.className = "cmd-input";
        noteIn.style.maxWidth = "220px";
        noteIn.setAttribute("aria-label", "Outcome note");
        noteIn.placeholder = "Optional note";

        const recBtn = domEl("button", "btn primary btn-sm", "Record Outcome");
        recBtn.type = "button";
        recBtn.addEventListener("click", () => {
          recBtn.disabled = true;
          const noteVal = noteIn.value.trim();
          runMutation(
            "record_trust_outcome",
            {
              repoId: repo.repoId,
              category: catSel.value,
              outcome: outSel.value,
              ...(noteVal ? { note: noteVal } : {}),
            },
            `Recording ${outSel.value} for ${catSel.value}...`,
            `Recorded ${outSel.value} for ${catSel.value}.`,
          );
        });

        formRow.append(catSel, outSel, noteIn, recBtn);
        recCard.appendChild(formRow);
        shell.appendChild(recCard);
      }

      const actionRow = domEl("div", "actions");
      const statusBtn = domEl("button", "btn", `Copy /pre-pr for ${repo.name}`);
      statusBtn.type = "button";
      statusBtn.addEventListener("click", () =>
        dispatchSlashPrompt(`/pre-pr Compile dossier and inspect ${repo.name} readiness.`, {
          actions,
          setStatus,
          label: "/pre-pr",
          manualOnly: true,
        }),
      );
      actionRow.appendChild(statusBtn);
      shell.appendChild(actionRow);
    }

    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
    targetRoot.replaceChildren(shell);
  };

  draw();
}
