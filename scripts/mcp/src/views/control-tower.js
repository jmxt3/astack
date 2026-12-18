import { copyText, domEl, renderStatus } from "../dom.js";
import { dispatchSlashPrompt } from "./commands.js";
import {
  CT_CONFIG,
  buildHeroCopy,
  computeNextProgress,
  ctVisuals,
  estimateScoreCleanGrades,
  formatRelativeTime,
  getCategoryState,
  joinNatural,
  predictGradeEffect,
} from "./control-tower-model.js";

const { CAT_ORDER, LEVEL_THRESHOLDS, LEVEL_META, AREA_META, OUTCOME_GROUPS, OUTCOME_LABELS } = CT_CONFIG;
const ctStateMap = new WeakMap();

function getUiState(stateKey) {
  let state = ctStateMap.get(stateKey);
  if (!state) {
    state = {
      selectedRepoId: null,
      view: "overview",
      activeCategory: "tests",
      gradeModalOpen: false,
      gradeCategory: "tests",
      gradeGroup: "clean",
      gradeOutcome: "clean",
      gradeNote: "",
      modalError: null,
      focusModalOnOpen: false,
      mutating: false,
      trustGateHelpOpen: false,
      autoModeHelpOpen: false,
      verifyInfoOpen: false,
      expandedGrades: new Set(),
      escCleanup: null,
    };
    ctStateMap.set(stateKey, state);
  }
  return state;
}

function resolveEffectivePromotionMode(repo) {
  if (repo?.evaluation?.promotionLockedByPolicy) return "manual";
  const raw = repo?.evaluation?.promotionMode || repo?.promotionMode;
  return raw === "auto" ? "auto" : "manual";
}

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;

  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const canMutate = typeof actions?.callTool === "function";
  const trustGateEnabled = data?.trustGateEnabled === true;
  const hooksPath =
    typeof data?.hooksPath === "string" && data.hooksPath.trim()
      ? data.hooksPath.trim()
      : "~/.gemini/config/plugins/astack/hooks.json";
  const hooksUri = typeof data?.hooksUri === "string" && data.hooksUri.trim() ? data.hooksUri.trim() : null;
  const repos = Array.isArray(data?.repos) ? data.repos : [];
  const stateKey = actions?.stateKey || targetRoot;
  const ui = getUiState(stateKey);

  let selectedId =
    data?.selectedRepoId && repos.some((r) => r.repoId === data.selectedRepoId)
      ? data.selectedRepoId
      : ui.selectedRepoId && repos.some((r) => r.repoId === ui.selectedRepoId)
        ? ui.selectedRepoId
        : repos[0]?.repoId || null;
  if (selectedId) ui.selectedRepoId = selectedId;

  const clearEscListener = () => {
    if (typeof ui.escCleanup === "function") {
      ui.escCleanup();
      ui.escCleanup = null;
    }
  };

  const closeModal = () => {
    ui.gradeModalOpen = false;
    ui.modalError = null;
    ui.focusModalOnOpen = false;
    clearEscListener();
    draw();
  };

  const runMutation = async (toolName, toolArgs, pendingMsg, doneMsg, opts = {}) => {
    if (!canMutate || ui.mutating) return;
    ui.mutating = true;
    ui.modalError = null;
    setStatus(pendingMsg);
    try {
      const res = await actions.callTool(toolName, toolArgs);
      if (res?.isError === true) {
        const errText = res?.content?.[0]?.text || "Host rejected mutation";
        throw new Error(errText);
      }
      ui.mutating = false;
      if (opts.closeModal) {
        ui.gradeModalOpen = false;
        ui.gradeNote = "";
        ui.modalError = null;
        clearEscListener();
      }
      const nextPayload = res?.structuredContent?.controlTower;
      if (nextPayload) {
        const merged = { ...nextPayload, selectedRepoId: toolArgs.repoId || selectedId };
        actions?.onDataUpdate?.(merged);
        render(targetRoot, merged, actions);
        setStatus(doneMsg);
        return;
      }
      const refreshed = await actions.callTool("get_control_tower_state", { repoId: toolArgs.repoId || selectedId || undefined });
      if (refreshed?.structuredContent) {
        const merged = { ...refreshed.structuredContent, selectedRepoId: toolArgs.repoId || selectedId };
        actions?.onDataUpdate?.(merged);
        render(targetRoot, merged, actions);
      } else {
        draw();
      }
      setStatus(doneMsg);
    } catch (err) {
      ui.mutating = false;
      const errMsg = `Update failed: ${err?.message || "unknown error"}`;
      if (opts.modal) {
        ui.modalError = errMsg;
      }
      draw();
      setStatus(errMsg);
    }
  };

  const makePromotionSelect = (repo) => {
    const promoSel = document.createElement("select");
    promoSel.id = "ct-promotion-mode";
    promoSel.name = "promotionMode";
    promoSel.className = "ct-inline-select";
    promoSel.setAttribute("aria-label", "Promotion mode");
    for (const [val, label] of [
      ["manual", "Manual promotion"],
      ["auto", "Automatic promotion"],
    ]) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = label;
      promoSel.appendChild(opt);
    }
    promoSel.value = resolveEffectivePromotionMode(repo);
    promoSel.disabled = !canMutate || ui.mutating || Boolean(repo.evaluation?.promotionLockedByPolicy);
    promoSel.addEventListener("change", () => {
      promoSel.disabled = true;
      runMutation(
        "apply_trust_settings",
        { repoId: repo.repoId, promotionMode: promoSel.value },
        `Setting promotionMode=${promoSel.value}...`,
        `Promotion mode updated to ${promoSel.value}.`,
      );
    });
    return promoSel;
  };

  const renderTopBar = (repo) => {
    const bar = domEl("header", "ct-topbar");
    const left = domEl("div", "ct-topbar-left");
    left.appendChild(domEl("h1", "ct-brand", "Control Tower"));

    if (repos.length > 0) {
      const select = document.createElement("select");
      select.id = "ct-repo-select";
      select.name = "repoId";
      select.className = "ct-select-pill";
      select.setAttribute("aria-label", "Select repository");
      for (const r of repos) {
        const opt = document.createElement("option");
        opt.value = r.repoId;
        const label = r.name && r.name !== r.repoId ? `${r.name} · ${r.repoId.slice(0, 8)}` : r.repoId;
        opt.textContent = `${label}${r.chainValid === false ? " [BROKEN]" : ""}`;
        select.appendChild(opt);
      }
      select.value = selectedId || repos[0].repoId;
      select.addEventListener("change", () => {
        selectedId = select.value;
        ui.selectedRepoId = selectedId;
        ui.gradeNote = "";
        ui.modalError = null;
        ui.expandedGrades.clear();
        actions?.onDataUpdate?.({ ...data, selectedRepoId: selectedId });
        draw();
      });
      left.appendChild(select);
    }
    bar.appendChild(left);

    const right = domEl("div", "ct-topbar-right");
    if (repo) {
      const verified = repo.chainValid !== false;
      const vBtn = domEl("button", "ct-verify-btn");
      vBtn.type = "button";
      vBtn.setAttribute("aria-expanded", String(ui.verifyInfoOpen));
      vBtn.appendChild(domEl("span", `ct-dot ${verified ? "ok" : "err"}`));
      vBtn.appendChild(domEl("span", "", verified ? "Verified" : "Chain broken"));
      vBtn.addEventListener("click", () => {
        ui.verifyInfoOpen = !ui.verifyInfoOpen;
        draw();
      });
      right.appendChild(vBtn);
    }

    if (canMutate) {
      const refBtn = domEl("button", "ct-icon-btn");
      refBtn.type = "button";
      refBtn.disabled = ui.mutating;
      refBtn.setAttribute("aria-label", "Refresh Control Tower");
      refBtn.title = "Refresh Control Tower";
      refBtn.appendChild(ctVisuals.refreshIcon());
      refBtn.addEventListener("click", async () => {
        if (ui.mutating) return;
        refBtn.disabled = true;
        setStatus("Refreshing Control Tower state...");
        try {
          const res = await actions.callTool("get_control_tower_state", { repoId: selectedId || undefined });
          if (res?.structuredContent) {
            const merged = { ...res.structuredContent, selectedRepoId: selectedId };
            actions?.onDataUpdate?.(merged);
            render(targetRoot, merged, actions);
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
      right.appendChild(refBtn);
    }

    if (repo) {
      const gradeBtn = domEl("button", "ct-grade-btn");
      gradeBtn.type = "button";
      gradeBtn.id = "ct-open-grade-modal";
      gradeBtn.disabled = !canMutate || ui.mutating;
      gradeBtn.appendChild(ctVisuals.checkCircleIcon(14, false));
      gradeBtn.appendChild(domEl("span", "", "Grade a change"));
      gradeBtn.addEventListener("click", () => {
        ui.gradeCategory = ui.view === "detail" ? ui.activeCategory : ui.gradeCategory || "tests";
        ui.modalError = null;
        ui.gradeModalOpen = true;
        ui.focusModalOnOpen = true;
        draw();
      });
      right.appendChild(gradeBtn);
    }

    bar.appendChild(right);
    return bar;
  };

  const renderVerifyDetails = (repo) => {
    const box = domEl("div", "card");
    const head = domEl("div", "card-head");
    head.appendChild(domEl("h3", "card-title", `${repo.name} (${repo.repoId}) — Integrity & Paths`));
    const badges = domEl("div", "badges");
    badges.appendChild(
      domEl("span", `pill ${repo.ledgerChainValid !== false ? "ok" : "err"}`, `ledger: ${repo.ledgerChainValid !== false ? "valid" : "BROKEN"}`),
    );
    badges.appendChild(
      domEl(
        "span",
        `pill ${repo.settingsAuditChainValid !== false ? "ok" : "err"}`,
        `settings-audit: ${repo.settingsAuditPresent ? (repo.settingsAuditChainValid ? "valid" : "BROKEN") : "clean"}`,
      ),
    );
    if (repo.commonDirExists === false && repo.rootMissing) {
      badges.appendChild(domEl("span", "pill warn", "commonDir missing"));
    }
    if (typeof data?.latencyMs === "number") {
      badges.appendChild(domEl("span", "pill", `${data.latencyMs.toFixed(1)} ms (${data.cacheHit ? "warm" : "cold"})`));
    }
    head.appendChild(badges);
    box.appendChild(head);
    box.appendChild(domEl("div", "row mono", `Active Root: ${repo.activeRoot || "(ephemeral worktrees cleaned; commonDir active)"}`));
    box.appendChild(domEl("div", "row mono muted", `Common Dir: ${repo.commonDir || "unknown"}`));
    return box;
  };

  const renderIntegrityBanners = (repo) => {
    const frag = document.createDocumentFragment();
    if (repo.settingsAuditChainValid === false) {
      const auditBar = domEl("div", "ct-gate-banner");
      const left = domEl("div", "ct-gate-left");
      left.appendChild(domEl("span", "ct-dot err"));
      const txt = domEl("span");
      txt.appendChild(domEl("strong", "", "Settings audit chain broken."));
      txt.appendChild(document.createTextNode(" Settings updates are paused until repaired from CLI."));
      left.appendChild(txt);
      const repairCmd = `node scripts/trust/cli.mjs repair-audit --repo ${repo.repoId}`;
      const repairBtn = domEl("button", "btn btn-sm", "Copy repair-audit");
      repairBtn.type = "button";
      repairBtn.id = "ct-repair-audit-btn";
      repairBtn.addEventListener("click", () => copyText(repairCmd, "repair-audit", setStatus));
      auditBar.append(left, repairBtn);
      frag.appendChild(auditBar);
    }
    if (repo.commonDirExists === false && repo.rootMissing) {
      const missBar = domEl("div", "ct-gate-banner");
      const left = domEl("div", "ct-gate-left");
      left.appendChild(domEl("span", "ct-dot warn"));
      left.appendChild(
        domEl("span", "", "Repository checkout path and commonDir are missing on disk; writes are disabled until restored."),
      );
      missBar.appendChild(left);
      frag.appendChild(missBar);
    }
    return frag;
  };

  const appendHookActionButtons = (container) => {
    if (hooksUri && typeof actions?.openFile === "function") {
      const openBtn = domEl("button", "btn btn-sm", "Open hooks.json");
      openBtn.type = "button";
      openBtn.id = "ct-open-hooks-btn";
      openBtn.addEventListener("click", () => actions.openFile(hooksUri, "hooks.json"));
      container.appendChild(openBtn);
    }
    const copyPathBtn = domEl("button", "btn btn-sm", "Copy hooks.json path");
    copyPathBtn.type = "button";
    copyPathBtn.id = "ct-copy-hooks-path-btn";
    copyPathBtn.addEventListener("click", () => copyText(hooksPath, "hooks.json path", setStatus));
    container.appendChild(copyPathBtn);
  };

  const renderTrustGateBanner = () => {
    const wrap = document.createDocumentFragment();
    const banner = domEl("div", "ct-gate-banner");
    const left = domEl("div", "ct-gate-left");
    const icon = domEl("span", "ct-gate-icon");
    icon.appendChild(ctVisuals.shieldIcon());
    left.appendChild(icon);
    const copy = domEl("span");
    copy.appendChild(domEl("strong", "", "Trust gate is off."));
    copy.appendChild(document.createTextNode(" Levels are tracked, but they don't pause risky actions yet."));
    left.appendChild(copy);
    banner.appendChild(left);

    const turnOnBtn = domEl("button", "btn btn-sm", ui.trustGateHelpOpen ? "Hide steps" : "Turn on");
    turnOnBtn.type = "button";
    turnOnBtn.id = "ct-trust-gate-help-btn";
    turnOnBtn.setAttribute("aria-expanded", String(ui.trustGateHelpOpen));
    turnOnBtn.addEventListener("click", () => {
      ui.trustGateHelpOpen = !ui.trustGateHelpOpen;
      if (ui.trustGateHelpOpen) ui.autoModeHelpOpen = false;
      draw();
    });
    banner.appendChild(turnOnBtn);
    wrap.appendChild(banner);

    if (ui.trustGateHelpOpen) {
      const help = domEl("div", "ct-help-box");
      help.id = "ct-trust-gate-help";
      help.appendChild(
        domEl(
          "div",
          "",
          "Control Tower cannot rewrite hooks.json directly because lifecycle hooks are a protected governance surface. To enforce ceilings and activate Auto Mode:",
        ),
      );
      const list = domEl("ol", "ct-help-list");

      const li1 = document.createElement("li");
      li1.append(
        domEl("strong", "", "Enable astack-trust-gate in hooks.json: "),
        document.createTextNode(
          "In Antigravity App, the Plugins sidebar manages whole plugins rather than individual hooks. Open ",
        ),
        domEl("code", "ct-help-code", hooksPath),
        document.createTextNode(" and set "),
        domEl("code", "ct-help-code", '"astack-trust-gate"'),
        document.createTextNode(" to "),
        domEl("code", "ct-help-code", '"enabled": true'),
        document.createTextNode(", then start a new chat or reload."),
        domEl(
          "div",
          "ct-help-note",
          "Antigravity IDE: open … > Customizations > Hooks in the agent side panel. Antigravity CLI: run /hooks to inspect active hooks.",
        ),
      );

      const li2 = document.createElement("li");
      li2.append(
        domEl("strong", "", "Turn Auto Mode on for a chat: "),
        document.createTextNode(
          "Auto Mode is per conversation (separate from repo-wide Manual / Automatic promotion below). Click ",
        ),
        domEl("strong", "", "Auto"),
        document.createTextNode(" in the "),
        domEl("strong", "", "AStack Timeline"),
        document.createTextNode(" side panel header or run "),
        domEl("code", "ct-help-code", "node scripts/trust/cli.mjs auto on --conversation <id>"),
        document.createTextNode(", then invoke "),
        domEl("code", "ct-help-code", "/auto-mode"),
        document.createTextNode("."),
      );

      const li3 = document.createElement("li");
      li3.append(
        domEl("strong", "", "Build trust past Observe (L0): "),
        document.createTextNode("Click "),
        domEl("strong", "", "Grade a change"),
        document.createTextNode(" after merges (3 clean grades unlock "),
        domEl("strong", "", "Assist (L1)"),
        document.createTextNode("). Keep "),
        domEl("strong", "", "Manual promotion"),
        document.createTextNode(" to approve each level-up yourself, or switch to "),
        domEl("strong", "", "Automatic promotion"),
        document.createTextNode(" to advance automatically up to your ceilings."),
      );

      list.append(li1, li2, li3);
      help.appendChild(list);

      const act = domEl("div", "actions");
      appendHookActionButtons(act);
      const setupBtn = domEl("button", "btn btn-sm", "Copy /setup-astack");
      setupBtn.type = "button";
      setupBtn.addEventListener("click", () =>
        dispatchSlashPrompt("/setup-astack Review split lifecycle hooks and check astack-trust-gate status.", {
          actions,
          setStatus,
          label: "/setup-astack",
          manualOnly: true,
        }),
      );
      const closeBtn = domEl("button", "btn btn-sm", "Dismiss");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", () => {
        ui.trustGateHelpOpen = false;
        draw();
      });
      act.append(setupBtn, closeBtn);
      help.appendChild(act);
      wrap.appendChild(help);
    }
    return wrap;
  };

  const renderAutoModeHelp = (repo) => {
    const help = domEl("div", "ct-help-box info");
    help.id = "ct-auto-mode-help";
    help.appendChild(
      domEl(
        "div",
        "",
        "Auto Mode combines repository trust levels (configured here) with a per-chat switch:",
      ),
    );
    const list = domEl("ol", "ct-help-list");

    const li1 = document.createElement("li");
    li1.append(
      domEl("strong", "", "Repository enrolled (done): "),
      domEl("code", "ct-help-code", ".agents/risk-policy.json"),
      document.createTextNode(" is committed on your base branch ("),
      domEl("code", "ct-help-code", repo.baseRef || "main"),
      document.createTextNode(")."),
    );

    const li2 = document.createElement("li");
    if (trustGateEnabled) {
      li2.append(
        domEl("strong", "", "Trust gate hook (astack-trust-gate): "),
        domEl("strong", "", "On"),
        document.createTextNode(" — ceilings and verification gates are active."),
      );
    } else {
      li2.append(
        domEl("strong", "", "Trust gate hook (astack-trust-gate): "),
        domEl("strong", "", "Off"),
        document.createTextNode(" — edit "),
        domEl("code", "ct-help-code", hooksPath),
        document.createTextNode(" and set "),
        domEl("code", "ct-help-code", '"astack-trust-gate"'),
        document.createTextNode(" to "),
        domEl("code", "ct-help-code", '"enabled": true'),
        document.createTextNode(
          " (Antigravity App's Plugins sidebar toggles whole plugins; IDE uses … > Customizations > Hooks; CLI uses /hooks).",
        ),
      );
    }

    const li3 = document.createElement("li");
    li3.append(
      domEl("strong", "", "Enable Auto Mode for a chat: "),
      document.createTextNode("open the "),
      domEl("strong", "", "AStack Timeline"),
      document.createTextNode(" side panel and click "),
      domEl("strong", "", "Auto"),
      document.createTextNode(" in the header, or run "),
      domEl("code", "ct-help-code", "node scripts/trust/cli.mjs auto on --conversation <id>"),
      document.createTextNode(", then run "),
      domEl("code", "ct-help-code", "/auto-mode"),
      document.createTextNode("."),
    );

    const li4 = document.createElement("li");
    li4.append(
      domEl("strong", "", "Earn levels & set promotion mode: "),
      document.createTextNode("grade completed changes with "),
      domEl("strong", "", "Grade a change"),
      document.createTextNode(" to move past "),
      domEl("strong", "", "Observe (L0)"),
      document.createTextNode(". "),
      domEl("strong", "", "Manual promotion"),
      document.createTextNode(" asks before leveling up; "),
      domEl("strong", "", "Automatic promotion"),
      document.createTextNode(" advances automatically up to each area's ceiling (governance stays capped at L2)."),
    );

    list.append(li1, li2, li3, li4);
    help.appendChild(list);

    const act = domEl("div", "actions");
    if (!trustGateEnabled) {
      appendHookActionButtons(act);
    }
    const autoCmdBtn = domEl("button", "btn btn-sm", "Copy /auto-mode");
    autoCmdBtn.type = "button";
    autoCmdBtn.id = "ct-copy-auto-mode-btn";
    autoCmdBtn.addEventListener("click", () =>
      dispatchSlashPrompt("/auto-mode", {
        actions,
        setStatus,
        label: "/auto-mode",
        manualOnly: true,
      }),
    );
    const closeBtn = domEl("button", "btn btn-sm", "Dismiss");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", () => {
      ui.autoModeHelpOpen = false;
      draw();
    });
    act.append(autoCmdBtn, closeBtn);
    help.appendChild(act);
    return help;
  };

  const renderOverview = (repo, cats, maxBrier) => {
    const frag = document.createDocumentFragment();
    frag.appendChild(renderIntegrityBanners(repo));
    if (!trustGateEnabled) {
      frag.appendChild(renderTrustGateBanner());
    }

    if (canMutate && repo.evaluation?.lastAutoPromo) {
      const lp = repo.evaluation.lastAutoPromo;
      const undoBar = domEl("div", "ct-gate-banner");
      const undoCopy = domEl("div", "ct-gate-left");
      undoCopy.appendChild(
        domEl("span", "", `Auto-promoted ${AREA_META[lp.catId]?.short || lp.catId} from L${lp.fromLvl} to L${lp.toLvl}.`),
      );
      const undoBtn = domEl("button", "btn btn-sm", "Undo Auto Promo");
      undoBtn.type = "button";
      undoBtn.disabled = ui.mutating;
      undoBtn.addEventListener("click", () => {
        undoBtn.disabled = true;
        runMutation(
          "apply_trust_settings",
          { repoId: repo.repoId, undoAutoPromo: true },
          "Undoing last auto-promotion...",
          "Reverted last auto-promotion and switched to manual.",
        );
      });
      undoBar.append(undoCopy, undoBtn);
      frag.appendChild(undoBar);
    }

    const heroCopy = buildHeroCopy(cats, maxBrier);
    const hero = domEl("section", "ct-hero");
    hero.appendChild(domEl("h2", "ct-hero-title", heroCopy.title));
    hero.appendChild(domEl("p", "ct-hero-sub", heroCopy.sub));

    const meta = domEl("div", "ct-hero-meta");
    const totalGrades = Number(repo.outcomeCount ?? repo.evaluation?.totalOutcomes ?? 0);
    meta.appendChild(domEl("span", "num", `${totalGrades} ${totalGrades === 1 ? "grade" : "grades"}`));
    meta.appendChild(domEl("span", "", "·"));
    meta.appendChild(makePromotionSelect(repo));
    meta.appendChild(domEl("span", "", "·"));
    meta.appendChild(domEl("span", "num", `${repos.length} ${repos.length === 1 ? "repository" : "repositories"}`));
    meta.appendChild(domEl("span", "", "·"));
    const howBtn = domEl(
      "button",
      "ct-inline-link",
      ui.autoModeHelpOpen ? "Hide Auto Mode steps" : "How Auto Mode works",
    );
    howBtn.type = "button";
    howBtn.id = "ct-auto-mode-help-btn";
    howBtn.setAttribute("aria-expanded", String(ui.autoModeHelpOpen));
    howBtn.addEventListener("click", () => {
      ui.autoModeHelpOpen = !ui.autoModeHelpOpen;
      if (ui.autoModeHelpOpen) ui.trustGateHelpOpen = false;
      draw();
    });
    meta.appendChild(howBtn);
    hero.appendChild(meta);
    frag.appendChild(hero);
    if (ui.autoModeHelpOpen) {
      frag.appendChild(renderAutoModeHelp(repo));
    }

    const card = domEl("section", "ct-table-card");
    const head = domEl("div", "ct-matrix-head");
    head.appendChild(domEl("span", "", "Area"));
    const stages = domEl("div", "ct-stage-labels");
    for (const st of ["Observe", "Assist", "Ship", "Auto-merge"]) {
      stages.appendChild(domEl("span", "", st));
    }
    head.appendChild(stages);
    const trustHead = domEl("span", "", "Trust");
    trustHead.style.textAlign = "right";
    head.appendChild(trustHead);
    head.appendChild(domEl("span", "", "Next"));
    head.appendChild(domEl("span", "", ""));
    card.appendChild(head);

    for (const cat of cats) {
      const next = computeNextProgress(cat, maxBrier);
      const row = domEl("div", "ct-matrix-row");
      row.dataset.category = cat.id;

      const openDetail = () => {
        ui.activeCategory = cat.id;
        ui.gradeCategory = cat.id;
        ui.view = "detail";
        draw();
      };
      row.addEventListener("click", (evt) => {
        if (evt.target?.closest?.("button")) return;
        openDetail();
      });

      const areaBtn = domEl("button", "ct-row-open-btn");
      areaBtn.type = "button";
      areaBtn.dataset.openCategory = cat.id;
      areaBtn.setAttribute("aria-label", `Inspect ${cat.label}`);
      areaBtn.appendChild(domEl("span", "ct-area-name", cat.label));
      areaBtn.appendChild(domEl("span", "ct-area-id", cat.id));
      areaBtn.addEventListener("click", openDetail);
      row.appendChild(areaBtn);

      row.appendChild(ctVisuals.levelTrack(cat));
      row.appendChild(domEl("span", "ct-score-cell", cat.score.toFixed(2)));

      const nextCell = domEl("div", "ct-next-cell");
      if (next.status === "promo_ready" && canMutate) {
        const promBtn = domEl("button", "btn btn-sm primary", `Promote → L${next.targetLevel}`);
        promBtn.type = "button";
        promBtn.dataset.promoteCategory = cat.id;
        promBtn.disabled = ui.mutating;
        promBtn.addEventListener("click", (evt) => {
          evt.stopPropagation?.();
          promBtn.disabled = true;
          runMutation(
            "apply_trust_settings",
            { repoId: repo.repoId, promoteCategory: cat.id },
            `Promoting ${cat.short}...`,
            `Promoted ${cat.short}.`,
          );
        });
        nextCell.appendChild(promBtn);
      } else {
        if (next.status !== "at_ceiling" && next.status !== "frozen") {
          const bar = domEl("span", "ct-mini-bar");
          const fill = domEl("span", "ct-mini-fill");
          fill.style.width = `${Math.round(next.ratio * 100)}%`;
          bar.appendChild(fill);
          nextCell.appendChild(bar);
        }
        nextCell.appendChild(domEl("span", "", next.text));
      }
      row.appendChild(nextCell);
      row.appendChild(domEl("span", "ct-chev", "›"));
      card.appendChild(row);
    }
    frag.appendChild(card);

    const foot = domEl("footer", "ct-footer-bar");
    const legend = domEl("div", "ct-legend");
    const legCur = domEl("span", "ct-legend-item");
    legCur.append(domEl("span", "ct-dot accent"), domEl("span", "", "Current level"));
    const legCeil = domEl("span", "ct-legend-item");
    legCeil.append(domEl("span", "ct-legend-tick"), domEl("span", "", "Your ceiling"));
    const legRoom = domEl("span", "ct-legend-item");
    legRoom.append(domEl("span", "ct-legend-dots"), domEl("span", "", "Room allowed by policy"));
    const legLock = domEl("span", "ct-legend-item");
    legLock.append(ctVisuals.lockIcon(11), domEl("span", "", "Fixed by policy"));
    legend.append(legCur, legCeil, legRoom, legLock);
    foot.appendChild(legend);

    const footRight = domEl("div", "badges");
    footRight.appendChild(
      domEl(
        "span",
        "",
        repo.chainValid !== false
          ? "Ledger and settings audit verified"
          : repo.ledgerChainValid === false
            ? "Outcome ledger chain broken"
            : "Settings audit chain broken",
      ),
    );
    const prePrBtn = domEl("button", "btn btn-sm", `Copy /pre-pr for ${repo.name}`);
    prePrBtn.type = "button";
    prePrBtn.addEventListener("click", () =>
      dispatchSlashPrompt(`/pre-pr Compile dossier and inspect ${repo.name} readiness.`, {
        actions,
        setStatus,
        label: "/pre-pr",
        manualOnly: true,
      }),
    );
    footRight.appendChild(prePrBtn);
    foot.appendChild(footRight);
    frag.appendChild(foot);

    return frag;
  };

  const renderDetail = (repo, cats, maxBrier) => {
    const frag = document.createDocumentFragment();
    frag.appendChild(renderIntegrityBanners(repo));

    const activeCat = cats.find((c) => c.id === ui.activeCategory) || cats[0];
    const grid = domEl("div", "ct-detail-grid");

    const sidebar = domEl("aside", "ct-sidebar");
    const backBtn = domEl("button", "ct-back-btn");
    backBtn.type = "button";
    backBtn.id = "ct-back-overview";
    backBtn.textContent = "‹ Overview";
    backBtn.addEventListener("click", () => {
      ui.view = "overview";
      draw();
    });
    sidebar.appendChild(backBtn);

    const nav = domEl("nav", "ct-nav-list");
    nav.setAttribute("aria-label", "Codebase areas");
    for (const c of cats) {
      const item = domEl("button", `ct-nav-item${c.id === activeCat.id ? " active" : ""}`);
      item.type = "button";
      item.dataset.navCategory = c.id;
      const left = domEl("span", "ct-nav-left");
      const bars = domEl("span", "ct-bars");
      for (const [lvlReq, h] of [
        [1, 5],
        [2, 8],
        [3, 11],
      ]) {
        const b = domEl("span", `ct-bar${c.level >= lvlReq ? " on" : ""}`);
        b.style.height = `${h}px`;
        bars.appendChild(b);
      }
      left.append(bars, domEl("span", "", c.short));
      item.append(left, domEl("span", "mono num", c.score.toFixed(2)));
      item.addEventListener("click", () => {
        ui.activeCategory = c.id;
        ui.gradeCategory = c.id;
        draw();
      });
      nav.appendChild(item);
    }
    sidebar.appendChild(nav);

    const sideMeta = domEl("div", "ct-sidebar-meta");
    sideMeta.appendChild(makePromotionSelect(repo));
    sideMeta.appendChild(
      domEl("span", "", repo.ledgerChainValid !== false ? "Ledger verified" : "Ledger chain broken"),
    );
    sidebar.appendChild(sideMeta);
    grid.appendChild(sidebar);

    const main = domEl("div", "ct-detail-main");
    const heading = domEl("div");
    heading.append(domEl("div", "ct-detail-kicker", activeCat.id), domEl("h2", "ct-detail-title", activeCat.label));
    main.appendChild(heading);

    const strip = domEl("div", "ct-summary-strip");

    const lvlCell = domEl("div", "ct-summary-cell");
    lvlCell.appendChild(domEl("span", "ct-summary-label", "Level"));
    const lvlVal = domEl("div", "ct-summary-value");
    lvlVal.appendChild(domEl("span", "", LEVEL_META[activeCat.level]?.full || `L${activeCat.level}`));
    if (canMutate && activeCat.promoReady && activeCat.eligibleNextLevel !== null) {
      const targetLvl = Math.min(activeCat.ceiling, activeCat.eligibleNextLevel);
      const pBtn = domEl("button", "btn btn-sm primary", `Promote → L${targetLvl}`);
      pBtn.type = "button";
      pBtn.disabled = ui.mutating;
      pBtn.addEventListener("click", () => {
        pBtn.disabled = true;
        runMutation(
          "apply_trust_settings",
          { repoId: repo.repoId, promoteCategory: activeCat.id },
          `Promoting ${activeCat.short}...`,
          `Promoted ${activeCat.short}.`,
        );
      });
      lvlVal.appendChild(pBtn);
    }
    lvlCell.append(lvlVal, domEl("span", "ct-summary-sub", `L${activeCat.level} · ${LEVEL_META[activeCat.level]?.desc || ""}`));
    strip.appendChild(lvlCell);

    const trustCell = domEl("div", "ct-summary-cell");
    trustCell.append(
      domEl("span", "ct-summary-label", "Trust"),
      domEl("div", "ct-summary-value", activeCat.score.toFixed(2)),
      domEl(
        "span",
        "ct-summary-sub",
        Math.abs(activeCat.weeklyDelta) < 0.005
          ? "No change this week"
          : `${activeCat.weeklyDelta > 0 ? "+" : ""}${activeCat.weeklyDelta.toFixed(2)} this week`,
      ),
    );
    strip.appendChild(trustCell);

    const ceilCell = domEl("div", "ct-summary-cell");
    ceilCell.appendChild(domEl("span", "ct-summary-label", "Ceiling"));
    if (activeCat.id === "governance") {
      const lockVal = domEl("div", "ct-summary-value");
      lockVal.append(ctVisuals.lockIcon(15), domEl("span", "", `L${activeCat.ceiling}`));
      ceilCell.append(lockVal, domEl("span", "ct-summary-sub", "Fixed by policy (max L2)"));
    } else {
      const seg = domEl("div", "ct-seg");
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", `${activeCat.short} ceiling`);
      for (const lvlOpt of [1, 2, 3]) {
        if (lvlOpt > activeCat.maxCeiling) continue;
        const b = domEl("button", `ct-seg-btn${activeCat.ceiling === lvlOpt ? " active" : ""}`, `L${lvlOpt}`);
        b.type = "button";
        b.dataset.ceilingLevel = String(lvlOpt);
        b.disabled = !canMutate || ui.mutating;
        b.setAttribute("aria-pressed", String(activeCat.ceiling === lvlOpt));
        b.addEventListener("click", () => {
          if (lvlOpt === activeCat.ceiling) return;
          b.disabled = true;
          runMutation(
            "apply_trust_settings",
            { repoId: repo.repoId, setCeiling: { category: activeCat.id, ceiling: lvlOpt } },
            `Updating ${activeCat.short} ceiling to L${lvlOpt}...`,
            `${activeCat.short} ceiling set to L${lvlOpt}.`,
          );
        });
        seg.appendChild(b);
      }
      ceilCell.append(seg, domEl("span", "ct-summary-sub", `Policy allows up to L${activeCat.maxCeiling}`));
    }
    strip.appendChild(ceilCell);
    main.appendChild(strip);

    const nextTarget = activeCat.level < activeCat.ceiling ? activeCat.level + 1 : null;
    const pathSection = domEl("section");
    if (nextTarget) {
      const th = LEVEL_THRESHOLDS[nextTarget];
      const desc = LEVEL_META[nextTarget].desc;
      pathSection.append(
        domEl("h3", "ct-section-title", `Path to ${LEVEL_META[nextTarget].full}`),
        domEl("p", "ct-section-sub", `At L${nextTarget}, ${desc.charAt(0).toLowerCase()}${desc.slice(1)}`),
      );
      const listCard = domEl("div", "ct-list-card");
      const scoreCleanNeed = estimateScoreCleanGrades(activeCat.score, nextTarget);
      const rows = [
        nextTarget === 3
          ? { done: activeCat.merges >= th.minMerges, left: `At least ${th.minMerges} merged changes`, right: `${activeCat.merges} so far` }
          : { done: activeCat.totalOutcomes >= th.minOutcomes, left: `At least ${th.minOutcomes} grades`, right: `${activeCat.totalOutcomes} so far` },
        {
          done: activeCat.score >= th.minScore,
          left: `Trust of ${th.minScore.toFixed(2)} or higher`,
          right:
            activeCat.score >= th.minScore
              ? `${activeCat.score.toFixed(2)} met`
              : `${activeCat.score.toFixed(2)} now · about ${Math.max(1, scoreCleanNeed)} clean ${scoreCleanNeed === 1 ? "grade" : "grades"}`,
        },
      ];
      if (nextTarget >= 2) {
        const rem = activeCat.revertCooldownDaysRemaining;
        rows.push({
          done: rem === 0,
          left: "No reverts for 14 days",
          right: rem === 0 ? "Clear" : `${rem} ${rem === 1 ? "day" : "days"} to go`,
        });
      }
      if (nextTarget === 3) {
        rows.push({
          done: activeCat.brier <= maxBrier,
          left: `Risk calibration (Brier) ≤ ${maxBrier.toFixed(2)}`,
          right: `${activeCat.brier.toFixed(2)} now`,
        });
        if (activeCat.missedAudit) {
          rows.push({ done: false, left: "Complete sampled audit", right: "Pending audit" });
        }
      }
      for (const r of rows) {
        const rowEl = domEl("div", "ct-check-row");
        const leftEl = domEl("span", "ct-check-left");
        leftEl.append(r.done ? ctVisuals.checkCircleIcon(15, true) : ctVisuals.openCircleIcon(15), domEl("span", "", r.left));
        rowEl.append(leftEl, domEl("span", "ct-check-right", r.right));
        listCard.appendChild(rowEl);
      }
      pathSection.appendChild(listCard);
    } else {
      pathSection.append(
        domEl("h3", "ct-section-title", `At ${LEVEL_META[activeCat.level].full}`),
        domEl(
          "p",
          "ct-section-sub",
          activeCat.ceiling < activeCat.maxCeiling
            ? `This area has reached your L${activeCat.ceiling} ceiling. Raise the ceiling above to unlock ${LEVEL_META[activeCat.ceiling + 1].full}.`
            : `This area has reached the maximum autonomy allowed by policy (L${activeCat.maxCeiling}).`,
        ),
      );
    }
    main.appendChild(pathSection);

    const chartSection = domEl("section");
    const cHead = domEl("div", "ct-section-head");
    cHead.appendChild(domEl("h3", "ct-section-title", "Trust over time"));
    const cLeg = domEl("div", "ct-legend");
    for (const [cls, txt] of [
      ["", "Clean"],
      ["warn", "Edited"],
      ["err", "Reverted"],
    ]) {
      const item = domEl("span", "ct-legend-item");
      const dot = domEl("span", `ct-dot ${cls}`);
      if (!cls) dot.style.background = "var(--fg)";
      item.append(dot, domEl("span", "", txt));
      cLeg.appendChild(item);
    }
    cHead.appendChild(cLeg);
    chartSection.append(cHead, ctVisuals.trustChart(activeCat, nextTarget));
    main.appendChild(chartSection);

    const gradesSection = domEl("section");
    gradesSection.appendChild(domEl("h3", "ct-section-title", "Recent grades"));
    const gradesCard = domEl("div", "ct-list-card");
    gradesCard.style.marginTop = "8px";
    const recentDesc = [...activeCat.history].reverse();
    if (recentDesc.length === 0) {
      const emptyRow = domEl("div", "ct-grade-row");
      emptyRow.appendChild(domEl("span", "muted", "No grades logged for this area yet."));
      gradesCard.appendChild(emptyRow);
    } else {
      const isExpanded = ui.expandedGrades.has(activeCat.id);
      const visible = isExpanded ? recentDesc : recentDesc.slice(0, 4);
      for (const entry of visible) {
        const meta = OUTCOME_LABELS[entry.outcome] || { label: entry.outcome, tone: "warn" };
        const gRow = domEl("div", "ct-grade-row");
        const gLeft = domEl("div", "ct-grade-left");
        const gDot = domEl("span", `ct-dot ${meta.tone === "ok" ? "" : meta.tone}`);
        if (meta.tone === "ok") gDot.style.background = "var(--fg)";
        gLeft.append(
          gDot,
          domEl("span", "ct-grade-label", meta.label),
          domEl("span", `ct-grade-note${entry.note ? "" : " muted"}`, entry.note || "No note"),
        );
        gRow.append(gLeft, domEl("span", "ct-grade-time", formatRelativeTime(entry.ts)));
        gradesCard.appendChild(gRow);
      }
      if (recentDesc.length > 4) {
        const toggleBtn = domEl("button", "ct-show-all", isExpanded ? "Show fewer" : `Show all ${recentDesc.length}`);
        toggleBtn.type = "button";
        toggleBtn.addEventListener("click", () => {
          if (isExpanded) ui.expandedGrades.delete(activeCat.id);
          else ui.expandedGrades.add(activeCat.id);
          draw();
        });
        gradesCard.appendChild(toggleBtn);
      }
    }
    gradesSection.appendChild(gradesCard);
    main.appendChild(gradesSection);

    const patterns = Array.isArray(repo.evaluation?.recurringPatterns) ? repo.evaluation.recurringPatterns : [];
    const matchedPattern =
      patterns.find((p) => Array.isArray(p.categories) && p.categories.includes(activeCat.id)) || null;
    if (matchedPattern) {
      const rec = domEl("div", "ct-recurring");
      const recText = domEl("span");
      const areaNames = joinNatural((matchedPattern.categories || []).map((id) => AREA_META[id]?.short || id));
      recText.append(
        domEl("strong", "", "⇄ Recurring: "),
        document.createTextNode(
          `${matchedPattern.phrase} came up in ${matchedPattern.count} notes${areaNames ? `, in ${areaNames}` : ""}.`,
        ),
      );
      const fixBtn = domEl("button", "btn btn-sm", "Fix with /correct");
      fixBtn.type = "button";
      fixBtn.id = "ct-fix-recurring-btn";
      fixBtn.addEventListener("click", () =>
        dispatchSlashPrompt(
          `/correct Prevent recurring issue (${matchedPattern.phrase}) seen in ${matchedPattern.count} graded notes${areaNames ? ` across ${areaNames}` : ""}.`,
          { actions, setStatus, label: "/correct", manualOnly: false },
        ),
      );
      rec.append(recText, fixBtn);
      main.appendChild(rec);
    }

    grid.appendChild(main);
    frag.appendChild(grid);
    return frag;
  };

  const renderGradeModal = (repo, cats, maxBrier) => {
    const cat = cats.find((c) => c.id === ui.gradeCategory) || cats[0];
    const effectivePromoMode = resolveEffectivePromotionMode(repo);
    const activeGroup = OUTCOME_GROUPS.find((g) => g.id === ui.gradeGroup) || OUTCOME_GROUPS[0];
    if (!activeGroup.subtypes.some((s) => s.value === ui.gradeOutcome)) {
      ui.gradeOutcome = activeGroup.defaultOutcome;
    }
    const activeSubtype = activeGroup.subtypes.find((s) => s.value === ui.gradeOutcome) || activeGroup.subtypes[0];

    const backdrop = domEl("div", "ct-modal-backdrop");
    backdrop.addEventListener("click", (evt) => {
      if (evt.target === backdrop) closeModal();
    });

    const modal = domEl("div", "ct-modal");
    modal.tabIndex = -1;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "ct-grade-modal-title");

    const head = domEl("div", "ct-modal-head");
    const headCopy = domEl("div");
    const titleEl = domEl("h2", "ct-modal-title", "Grade a change");
    titleEl.id = "ct-grade-modal-title";
    headCopy.append(
      titleEl,
      domEl(
        "p",
        "ct-modal-sub",
        "Your grades decide how much freedom agents earn in each area. Honest grades mean fewer interruptions where agents are reliable.",
      ),
    );
    const closeBtn = domEl("button", "ct-icon-btn", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close dialog");
    closeBtn.addEventListener("click", closeModal);
    head.append(headCopy, closeBtn);
    modal.appendChild(head);

    if (ui.modalError) {
      const errBox = domEl("div", "stale-alert", ui.modalError);
      errBox.id = "ct-modal-error";
      errBox.setAttribute("role", "alert");
      modal.appendChild(errBox);
    }

    const areaField = domEl("div", "ct-field");
    const areaHead = domEl("div", "ct-field-head");
    const areaLbl = domEl("label", "", "Area");
    areaLbl.setAttribute("for", "ct-outcome-category");
    areaHead.append(
      areaLbl,
      domEl("span", "num", `${LEVEL_META[cat.level]?.short || `L${cat.level}`} · trust ${cat.score.toFixed(2)}`),
    );
    const catSel = document.createElement("select");
    catSel.id = "ct-outcome-category";
    catSel.name = "outcomeCategory";
    catSel.className = "ct-field-select";
    catSel.setAttribute("aria-label", "Area");
    for (const c of cats) {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = `${c.short} · ${c.label}`;
      catSel.appendChild(opt);
    }
    catSel.value = cat.id;
    catSel.addEventListener("change", () => {
      ui.gradeCategory = catSel.value;
      ui.modalError = null;
      draw();
    });
    areaField.append(areaHead, catSel);
    modal.appendChild(areaField);

    const nextCallout = domEl("div", "ct-next-callout");
    nextCallout.appendChild(ctVisuals.upCircleIcon());
    const callBody = domEl("div");
    if (cat.level < cat.ceiling) {
      const nextLvl = cat.level + 1;
      const nextProg = computeNextProgress(cat, maxBrier);
      callBody.appendChild(domEl("div", "ct-next-callout-title", `Next for ${cat.short}: ${LEVEL_META[nextLvl].full}`));
      const parts = [LEVEL_META[nextLvl].desc];
      if (nextProg.status === "in_progress" && nextProg.cleanNeeded > 0) {
        parts.push(`About ${nextProg.cleanNeeded} clean ${nextProg.cleanNeeded === 1 ? "grade" : "grades"} away`);
      } else if (nextProg.status === "audit") {
        parts.push("Waiting on a sampled audit");
      } else if (nextProg.status === "brier") {
        parts.push(`Risk calibration needs Brier ≤ ${maxBrier.toFixed(2)}`);
      } else {
        parts.push("Score threshold met");
      }
      if (nextLvl >= 2 && cat.revertCooldownDaysRemaining > 0) {
        const d = cat.revertCooldownDaysRemaining;
        parts[parts.length - 1] += `, plus ${d} ${d === 1 ? "day" : "days"} without a revert.`;
      } else {
        parts[parts.length - 1] += ".";
      }
      callBody.appendChild(domEl("div", "ct-next-callout-desc", parts.join(" ")));
    } else {
      callBody.append(
        domEl("div", "ct-next-callout-title", `${cat.short} is at your ceiling (${LEVEL_META[cat.ceiling].full})`),
        domEl(
          "div",
          "ct-next-callout-desc",
          cat.ceiling < cat.maxCeiling
            ? "New grades keep trust calibrated. Raise the ceiling in Area Detail if you want higher autonomy."
            : "This area is already at the highest autonomy allowed by repository policy.",
        ),
      );
    }
    nextCallout.appendChild(callBody);
    modal.appendChild(nextCallout);

    const outcomeField = domEl("div", "ct-field");
    outcomeField.appendChild(domEl("div", "ct-field-head", `How did the agent's ${cat.short} change go?`));
    const cardsWrap = domEl("div", "ct-outcome-cards");
    for (const grp of OUTCOME_GROUPS) {
      const isSel = grp.id === activeGroup.id;
      const outcomeForPreview = isSel ? ui.gradeOutcome : grp.defaultOutcome;
      const preview = predictGradeEffect(cat, outcomeForPreview, effectivePromoMode, maxBrier);
      const cardBtn = domEl("button", `ct-outcome-card${isSel ? " active" : ""}`);
      cardBtn.type = "button";
      cardBtn.dataset.outcomeGroup = grp.id;
      cardBtn.setAttribute("aria-pressed", String(isSel));
      const top = domEl("div", "ct-outcome-top");
      const name = domEl("span", "ct-outcome-name");
      name.append(domEl("span", `ct-dot ${grp.tone}`), domEl("span", "", grp.label));
      top.append(name, domEl("span", "ct-outcome-delta", `trust ${cat.score.toFixed(2)} → ${preview.nextScore.toFixed(2)}`));
      cardBtn.append(top, domEl("div", "ct-outcome-desc", AREA_META[cat.id]?.examples?.[grp.id] || grp.subtypes[0].desc));
      cardBtn.addEventListener("click", () => {
        ui.gradeGroup = grp.id;
        ui.gradeOutcome = grp.defaultOutcome;
        ui.modalError = null;
        draw();
      });
      cardsWrap.appendChild(cardBtn);
    }
    outcomeField.append(
      cardsWrap,
      domEl("p", "ct-hint", "Rule of thumb: grade what you had to do, not how good the idea was."),
    );

    const subWrap = domEl("div", "ct-subtypes");
    for (const st of activeGroup.subtypes) {
      const pill = domEl("button", `ct-subtype-pill${st.value === ui.gradeOutcome ? " active" : ""}`, st.label);
      pill.type = "button";
      pill.dataset.outcomeValue = st.value;
      pill.setAttribute("aria-pressed", String(st.value === ui.gradeOutcome));
      pill.addEventListener("click", () => {
        ui.gradeOutcome = st.value;
        ui.modalError = null;
        draw();
      });
      subWrap.appendChild(pill);
    }
    outcomeField.append(subWrap, domEl("p", "ct-hint", activeSubtype.desc));
    modal.appendChild(outcomeField);

    const noteField = domEl("div", "ct-field");
    const noteLbl = domEl("label", "ct-field-head", "Note · optional");
    noteLbl.setAttribute("for", "ct-outcome-note");
    const noteIn = document.createElement("input");
    noteIn.id = "ct-outcome-note";
    noteIn.name = "outcomeNote";
    noteIn.type = "text";
    noteIn.className = "ct-field-input";
    noteIn.value = ui.gradeNote;
    noteIn.placeholder = AREA_META[cat.id]?.placeholder || "Short note about what happened";
    noteIn.addEventListener("input", () => {
      ui.gradeNote = noteIn.value;
    });
    noteField.append(
      noteLbl,
      noteIn,
      domEl("p", "ct-hint", "A few words help spot repeated mistakes, so you can fix them at the source."),
    );
    modal.appendChild(noteField);

    const pred = predictGradeEffect(cat, ui.gradeOutcome, effectivePromoMode, maxBrier);
    const foot = domEl("div", "ct-modal-foot");
    foot.appendChild(domEl("span", "muted", pred.message));

    const btnGroup = domEl("div", "actions");
    const cancelBtn = domEl("button", "btn", "Cancel");
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", closeModal);

    const saveBtn = domEl("button", "ct-save-btn", "Save grade");
    saveBtn.type = "button";
    saveBtn.id = "ct-save-grade-btn";
    saveBtn.disabled = !canMutate || ui.mutating;
    saveBtn.addEventListener("click", () => {
      saveBtn.disabled = true;
      const noteVal = ui.gradeNote.trim();
      runMutation(
        "record_trust_outcome",
        {
          repoId: repo.repoId,
          category: cat.id,
          outcome: ui.gradeOutcome,
          ...(noteVal ? { note: noteVal } : {}),
        },
        `Saving ${activeSubtype.label} grade for ${cat.short}...`,
        `Saved ${activeSubtype.label} grade for ${cat.short}.`,
        { closeModal: true, modal: true },
      );
    });
    btnGroup.append(cancelBtn, saveBtn);
    foot.appendChild(btnGroup);
    modal.appendChild(foot);
    backdrop.appendChild(modal);
    return { backdrop, focusTarget: catSel };
  };

  const draw = () => {
    clearEscListener();
    const shell = domEl("div", "ct-shell");
    const repo = repos.find((r) => r.repoId === selectedId) || repos[0] || null;
    shell.appendChild(renderTopBar(repo));

    let modalFocusTarget = null;
    if (!repo) {
      const emptyCard = domEl("div", "card");
      emptyCard.append(
        domEl("h2", "ct-hero-title", "No enrolled repositories yet"),
        domEl(
          "p",
          "ct-hero-sub",
          "Run /setup-astack inside a git repository and commit .agents/risk-policy.json to start tracking Earned Trust.",
        ),
      );
      const setupBtn = domEl("button", "btn primary", "Copy /setup-astack");
      setupBtn.type = "button";
      setupBtn.style.marginTop = "10px";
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
      if (ui.verifyInfoOpen) {
        shell.appendChild(renderVerifyDetails(repo));
      }
      const maxBrier = Number(repo.evaluation?.maxBrierScore ?? 0.12);
      const cats = CAT_ORDER.map((catId) => getCategoryState(repo, catId));
      shell.appendChild(ui.view === "detail" ? renderDetail(repo, cats, maxBrier) : renderOverview(repo, cats, maxBrier));
      if (ui.gradeModalOpen) {
        const renderedModal = renderGradeModal(repo, cats, maxBrier);
        shell.appendChild(renderedModal.backdrop);
        modalFocusTarget = renderedModal.focusTarget;
        if (typeof document.addEventListener === "function") {
          const onDocKey = (evt) => {
            if (evt.key === "Escape") closeModal();
          };
          document.addEventListener("keydown", onDocKey);
          ui.escCleanup = () => document.removeEventListener?.("keydown", onDocKey);
        }
      }
    }

    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
    targetRoot.replaceChildren(shell);

    if (ui.focusModalOnOpen && modalFocusTarget && typeof modalFocusTarget.focus === "function") {
      ui.focusModalOnOpen = false;
      modalFocusTarget.focus();
    }
  };

  draw();
}
