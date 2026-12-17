import { copyText, domEl, renderErrorCard, renderStatus, toneClass } from "../dom.js";
import { dispatchSlashPrompt } from "./commands.js";
import {
  buildChevronSvg,
  buildDossierPresentation,
  buildHeroRingsSvg,
  buildMiniRingSvg,
} from "./pr-dossier-model.js";

const dossierRootState = new WeakMap();

/**
 * Identifies a dossier by what a person acts on: the commit, the review, its problems, and the prompt.
 * Counts such as the number of changed files can differ after a refresh without making it another dossier.
 */
function dossierIdentity(data, pres) {
  const { header, reviewSummary } = data.viewModel;
  const reports = Object.values(reviewSummary?.axes ?? {}).map((axis) => [axis?.status, axis?.verifiedHead, axis?.reportFile?.sha256]);
  return JSON.stringify([
    data.workspaceDir,
    header?.shortHead,
    header?.reviewRound,
    pres.mode,
    reports,
    pres.problems,
    pres.whatNext?.primary?.prompt,
  ]);
}

const VALID_AXES = new Set(["verifier", "critic", "security"]);

function isSafeLocalFileUri(uri) {
  if (typeof uri !== "string" || !uri.trim()) return false;
  try {
    const parsed = new URL(uri);
    return parsed.protocol === "file:" && (parsed.hostname === "" || parsed.hostname === "localhost");
  } catch {
    return false;
  }
}

function makeBtn(cls, text, onClick) {
  const btn = domEl("button", cls, text);
  btn.type = "button";
  if (typeof onClick === "function") {
    btn.addEventListener("click", onClick);
  }
  return btn;
}

function safeScrollIntoView(el) {
  if (typeof el?.scrollIntoView === "function") {
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function safeFocusByAttr(root, attr, val) {
  const btns = typeof root?.querySelectorAll === "function" ? root.querySelectorAll("button") : [];
  for (const btn of btns) {
    if (btn?.getAttribute?.(attr) === val && typeof btn.focus === "function") {
      btn.focus();
      return;
    }
  }
}

export function render(root, data, actions = {}, { snapshotBadge = null } = {}) {
  const targetRoot = root || (typeof document !== "undefined" ? document.getElementById("app") : null);
  if (!targetRoot) return;
  if (!data?.evidence) {
    renderErrorCard("AStack PR Dossier", "Could not compile PR dossier.", targetRoot);
    return;
  }
  if (!data?.viewModel) {
    renderErrorCard("AStack PR Dossier", "Dossier view model unavailable. Re-run /pre-pr.", targetRoot);
    return;
  }

  const stateKey = actions?.stateKey || targetRoot;
  let uiState = dossierRootState.get(stateKey);
  if (!uiState) {
    uiState = {
      panel: null,
      pick: -1,
      who: null,
      working: false,
      copiedKey: null,
      showAllFiles: false,
      showDropped: false,
      appliedInitialAxis: null,
      animatedHero: false,
      lastDataStamp: null,
      keyCleanup: null,
      identity: null,
      late: new Map(),
    };
    dossierRootState.set(stateKey, uiState);
  }

  const pres = buildDossierPresentation(data, { snapshotBadge });
  const dataStamp = `${data?.viewModel?.header?.shortHead || ""}:${pres.mode}:${pres.problems.length}:${actions?.mode || ""}:${snapshotBadge?.label || ""}`;
  if (uiState.lastDataStamp !== null && uiState.lastDataStamp !== dataStamp) {
    uiState.working = false;
    uiState.pick = -1;
    uiState.panel = null;
    uiState.who = null;
  }
  uiState.lastDataStamp = dataStamp;
  const identity = dossierIdentity(data, pres);
  if (uiState.identity !== null && uiState.identity !== identity) {
    uiState.working = false;
    uiState.copiedKey = null;
  }
  uiState.identity = identity;
  const late = uiState.late.get(identity);
  if (late) {
    uiState.late.delete(identity);
    Object.assign(uiState, late.change);
    // A host may build its status line only after this render.
    if (late.status) queueMicrotask(() => currentView()?.setStatus(late.status));
  }

  const canDispatchChat = !actions?.readOnly && !snapshotBadge && actions?.mode !== "static";
  const canOpenLocalFile = !snapshotBadge && actions?.mode !== "static";

  if (actions?.initialAxis && actions.initialAxis !== uiState.appliedInitialAxis) {
    uiState.appliedInitialAxis = actions.initialAxis;
    if (VALID_AXES.has(actions.initialAxis)) {
      uiState.panel = "problems";
      uiState.who = actions.initialAxis;
      uiState.pick = -1;
    }
  }

  if (typeof uiState.keyCleanup === "function") {
    uiState.keyCleanup();
    uiState.keyCleanup = null;
  }

  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const rerender = () => render(targetRoot, data, actions, { snapshotBadge });
  const card = domEl("section", "pd-card");
  uiState.view = { identity, card, targetRoot, rerender, setStatus };
  /**
   * The view that shows this dossier now, for async work that finishes late. The host may have redrawn it
   * with new actions or in a new panel. Null when another dossier, tab, or error replaced it.
   */
  const currentView = () => {
    const { view } = uiState;
    const isShown = view.card.parentNode === view.targetRoot && view.targetRoot.isConnected !== false;
    return isShown && view.identity === identity ? view : null;
  };
  /** Shows the result of async work now, or when the person comes back to this dossier. */
  const settle = (change, status) => {
    const view = currentView();
    if (!view) {
      // Keyed by dossier, so showing another one in between does not lose this result.
      uiState.late.set(identity, { change: { ...uiState.late.get(identity)?.change, ...change }, status });
      return;
    }
    Object.assign(uiState, change);
    view.rerender();
    if (status) view.setStatus(status);
  };
  const hostCaps = actions?.hostCaps || {};

  let scrollTargetPanel = null;

  const togglePanel = (panelName) => {
    const next = uiState.panel === panelName ? null : panelName;
    uiState.panel = next;
    uiState.who = null;
    uiState.pick = -1;
    uiState.copiedKey = null;
    scrollTargetPanel = next;
    rerender();
  };

  /** Always ends with every note visible, whatever filter or panel was open before. */
  const openAllNotes = () => {
    uiState.panel = "problems";
    uiState.who = null;
    uiState.pick = -1;
    uiState.copiedKey = null;
    scrollTargetPanel = "problems";
    rerender();
    safeFocusByAttr(targetRoot, "data-pd-prob-idx", "0");
  };

  /** Says "copied" on a button only after the clipboard took the text. The status line survives the redraw. */
  const showCopyResult = async (copyKey, copy) => {
    let lastStatus = "";
    const copied = await copy((msg) => {
      lastStatus = msg;
    });
    settle({ copiedKey: copied ? copyKey : null }, lastStatus);
  };

  const openReviewerProblems = (axisKey) => {
    if (uiState.panel === "problems" && uiState.who === axisKey && !uiState.working) {
      uiState.who = null;
    } else {
      uiState.panel = "problems";
      uiState.who = axisKey;
      uiState.working = false;
      scrollTargetPanel = "problems";
    }
    uiState.pick = -1;
    uiState.copiedKey = null;
    rerender();
  };

  const handleDispatchAction = async (prompt, label, copyKey) => {
    let lastStatus = "";
    const res = await dispatchSlashPrompt(prompt, {
      actions,
      setStatus: (msg) => {
        lastStatus = msg;
        currentView()?.setStatus(msg);
      },
      label,
      manualOnly: true,
    });
    if (res?.mode === "sent" && res?.ok) {
      settle({ working: true, panel: null, who: null, pick: -1, copiedKey: null }, lastStatus);
      return;
    }
    settle({ copiedKey: res?.copied ? copyKey : null }, lastStatus);
  };

  const openFileOrCopy = (uri, filePath, line, copyKey) => {
    if (canOpenLocalFile && isSafeLocalFileUri(uri) && typeof actions?.openFile === "function") {
      actions.openFile(uri, filePath, line || 1);
      return;
    }
    void showCopyResult(copyKey, (onStatus) => copyText(`${filePath}:${line || 1}`, "file path", onStatus));
  };

  card.setAttribute("aria-label", "AStack PR dossier");

  // 1. Header: Concentric 3-ring emblem + plain verdict + subtle context line
  const header = domEl("div", "pd-row pd-header");
  header.appendChild(buildHeroRingsSvg(pres, { working: uiState.working, animateDraw: !uiState.animatedHero }));
  uiState.animatedHero = true;
  const titleWrap = domEl("div", "pd-title-wrap");
  titleWrap.appendChild(domEl("h1", "pd-title", pres.headline));
  const subRow = domEl("div", "pd-subtitle");
  subRow.appendChild(domEl("span", "", pres.subtitle.prefix));
  if (pres.subtitle.detail) {
    subRow.appendChild(
      domEl("span", pres.subtitle.mono ? "pd-sub-mono" : "pd-sub-text", pres.subtitle.detail),
    );
  }
  if (pres.subtitle.snapshotBadge?.label) {
    const badgeTone = toneClass(pres.subtitle.snapshotBadge.tone);
    subRow.appendChild(
      domEl("span", `pd-snapshot-pill ${badgeTone}`.trim(), pres.subtitle.snapshotBadge.label),
    );
  }
  titleWrap.appendChild(subRow);
  header.appendChild(titleWrap);
  card.appendChild(header);

  // 2. Why (Golden Circle center)
  const whyRow = domEl("div", "pd-row");
  whyRow.appendChild(domEl("h2", "pd-label pd-label-why", "Why"));
  whyRow.appendChild(domEl("p", "pd-lead", pres.whyText));
  card.appendChild(whyRow);

  // 3. How we know (Golden Circle middle ring)
  const howRow = domEl("div", "pd-row");
  howRow.appendChild(domEl("h2", "pd-label", "How we know"));
  const howBody = domEl("div", "pd-how-body");
  howBody.appendChild(domEl("p", "pd-how-lead", pres.howLead));
  const revGrid = domEl("div", "pd-reviewers");
  for (const rev of pres.reviewers) {
    const isPressed = uiState.panel === "problems" && uiState.who === rev.key && !uiState.working;
    const textWrap = domEl("span", "pd-rev-text");
    textWrap.appendChild(domEl("span", "pd-rev-name", rev.label));
    textWrap.appendChild(domEl("span", "pd-rev-status", rev.statusText));

    if (rev.clickable) {
      const btn = makeBtn(
        `pd-soft pd-rev-btn${isPressed ? " is-active" : ""}`,
        null,
        () => openReviewerProblems(rev.key),
      );
      btn.setAttribute("data-pd-reviewer", rev.key);
      btn.setAttribute("aria-pressed", String(isPressed));
      btn.setAttribute("aria-label", `${rev.label} ${rev.statusText.toLowerCase()}. Show what it found`);
      btn.appendChild(buildMiniRingSvg(rev.ringIndex, rev.ringState, pres.mode));
      btn.appendChild(textWrap);
      revGrid.appendChild(btn);
    } else {
      const cell = domEl("div", "pd-rev-cell");
      cell.setAttribute("data-pd-reviewer", rev.key);
      cell.appendChild(buildMiniRingSvg(rev.ringIndex, rev.ringState, pres.mode));
      cell.appendChild(textWrap);
      revGrid.appendChild(cell);
    }
  }
  howBody.appendChild(revGrid);
  howRow.appendChild(howBody);
  card.appendChild(howRow);

  // 4. What next (Golden Circle outer ring)
  const nextRow = domEl("div", "pd-row");
  nextRow.appendChild(domEl("h2", "pd-label pd-label-next", "What next"));
  const nextBody = domEl("div", "pd-next-body");
  if (uiState.working) {
    const copyBox = domEl("div", "pd-next-copy");
    copyBox.setAttribute("role", "status");
    copyBox.appendChild(domEl("p", "pd-next-lead", pres.whatNext.workingLead));
    if (pres.whatNext.workingSub) {
      copyBox.appendChild(domEl("p", "pd-next-sub", pres.whatNext.workingSub));
    }
    nextBody.appendChild(copyBox);
    const btnRow = domEl("div", "pd-btn-row");
    const stopBtn = makeBtn("pd-soft pd-btn", "Stop", () => {
      uiState.working = false;
      rerender();
    });
    btnRow.appendChild(stopBtn);
    nextBody.appendChild(btnRow);
  } else {
    const copyBox = domEl("div", "pd-next-copy");
    copyBox.appendChild(domEl("p", "pd-next-lead", pres.whatNext.lead));
    if (pres.whatNext.sub) {
      copyBox.appendChild(domEl("p", "pd-next-sub", pres.whatNext.sub));
    }
    nextBody.appendChild(copyBox);

    const btnRow = domEl("div", "pd-btn-row");
    const pri = pres.whatNext.primary;
    const isPromptAction = pri.id === "fix_all" || pri.id === "check_again" || pri.id === "open_pr";
    if (canDispatchChat || !isPromptAction) {
      let priLabel = pri.label;
      if (pri.id === "fix_all" && uiState.copiedKey === "fix") priLabel = "Fix prompt copied";
      else if (pri.id === "check_again" && uiState.copiedKey === "check") priLabel = "Check prompt copied";
      else if (pri.id === "open_pr" && uiState.copiedKey === "open_pr") priLabel = "Prompt copied";

      const priBtn = makeBtn("pd-go pd-btn", priLabel, () => {
        if (pri.id === "fix_all") {
          void handleDispatchAction(
            pri.prompt || "/astack-mode Fix the verified blocking findings and re-verify on HEAD.",
            "/astack-mode fix prompt",
            "fix",
          );
        } else if (pri.id === "check_again") {
          void handleDispatchAction(
            "/pre-pr Re-compile PR dossier and verify HEAD.",
            "/pre-pr",
            "check",
          );
        } else if (pri.id === "read_files") {
          const pf = pres.footer.files.priorityFiles;
          if (canOpenLocalFile && pf.length === 1 && isSafeLocalFileUri(pf[0].uri) && typeof actions?.openFile === "function") {
            actions.openFile(pf[0].uri, pf[0].path, pf[0].line || 1);
          } else {
            uiState.panel = "files";
            uiState.who = null;
            uiState.pick = -1;
            scrollTargetPanel = "files";
            rerender();
          }
        } else if (pri.id === "read_notes") {
          openAllNotes();
        } else if (pri.id === "full_report") {
          togglePanel("report");
        } else if (pri.id === "open_pr") {
          void handleDispatchAction(
            "/astack-mode Open the pull request for this verified branch.",
            "open PR prompt",
            "open_pr",
          );
        }
      });
      priBtn.setAttribute("data-pd-action", pri.id);
      btnRow.appendChild(priBtn);
    }

    const sec = pres.whatNext.secondary;
    if (sec) {
      if (sec.id === "toggle_problems") {
        const isOpen = uiState.panel === "problems";
        const secBtn = makeBtn(
          "pd-soft pd-btn pd-btn-outline",
          isOpen ? sec.labelOpen : sec.labelClosed,
          () => togglePanel("problems"),
        );
        secBtn.setAttribute("data-pd-panel-trigger", "problems");
        secBtn.setAttribute("aria-expanded", String(isOpen));
        btnRow.appendChild(secBtn);
      } else if (sec.id === "approve" && canDispatchChat) {
        const appLabel = uiState.copiedKey === "approve" ? "Approval copied" : sec.label;
        const appBtn = makeBtn("pd-soft pd-btn pd-btn-outline", appLabel, () => {
          void handleDispatchAction(
            "Approved after reviewing the PR dossier. Ready to merge or open the pull request.",
            "PR approval",
            "approve",
          );
        });
        appBtn.setAttribute("data-pd-action", "approve");
        btnRow.appendChild(appBtn);
      }
    }
    if (btnRow.children.length > 0) {
      nextBody.appendChild(btnRow);
    }
  }
  nextRow.appendChild(nextBody);
  card.appendChild(nextRow);

  // 5. Progressive Disclosure: Problems List
  let problemsPanelEl = null;
  if (uiState.panel === "problems" && !uiState.working) {
    const listWrap = domEl("div", "pd-problems");
    listWrap.setAttribute("data-pd-panel", "problems");
    problemsPanelEl = listWrap;

    const visibleProblems = pres.problems.filter(
      (p) => !uiState.who || p.reviewerKeys.includes(uiState.who),
    );

    if (uiState.who) {
      const name = pres.reviewers.find((r) => r.key === uiState.who)?.label || uiState.who;
      const blockingCount = visibleProblems.filter((p) => p.blocking).length;
      const notes = visibleProblems.length - blockingCount;
      const filterBar = domEl("div", "pd-filter-bar");
      filterBar.appendChild(
        domEl(
          "p",
          "pd-filter-text",
          blockingCount > 0
            ? `${name} found ${blockingCount} of the ${pres.problemActionCount}`
            : `${name} left ${notes} ${notes === 1 ? "note" : "notes"}`,
        ),
      );
      const clearBtn = makeBtn("pd-quiet pd-inline-btn", "Show all", () => {
        uiState.who = null;
        uiState.pick = -1;
        rerender();
      });
      clearBtn.setAttribute("data-pd-action", "clear_filter");
      filterBar.appendChild(clearBtn);
      listWrap.appendChild(filterBar);
    }

    if (visibleProblems.length === 0) {
      listWrap.appendChild(domEl("p", "pd-empty", "No matching problems in this view."));
    } else {
      let splitNotes = visibleProblems.some((p) => p.blocking);
      pres.problems.forEach((p, idx) => {
        if (uiState.who && !p.reviewerKeys.includes(uiState.who)) return;
        if (splitNotes && !p.blocking) {
          splitNotes = false;
          listWrap.appendChild(domEl("p", "pd-prob-split", "Smaller notes. These do not block the merge."));
        }
        const isOpen = uiState.pick === idx;
        const itemWrap = domEl("div", "pd-prob-item");

        const tog = makeBtn("pd-soft pd-prob-btn", null, () => {
          uiState.pick = uiState.pick === idx ? -1 : idx;
          uiState.copiedKey = null;
          rerender();
        });
        tog.setAttribute("data-pd-prob-idx", String(idx));
        tog.setAttribute("aria-expanded", String(isOpen));
        const headText = domEl("span", "pd-prob-head");
        headText.appendChild(domEl("span", "pd-prob-title", p.title));
        headText.appendChild(domEl("span", "pd-prob-by", p.by));
        tog.appendChild(headText);
        tog.appendChild(buildChevronSvg(isOpen));
        itemWrap.appendChild(tog);

        if (isOpen) {
          const det = domEl("div", "pd-prob-detail");
          det.appendChild(domEl("span", "pd-detail-key", "The fix"));
          det.appendChild(domEl("span", "pd-detail-val", p.fix));
          det.appendChild(domEl("span", "pd-detail-key", "In the code"));
          const codeCol = domEl("span", "pd-detail-code-col");
          p.sources.forEach((source, sourceIdx) => {
            const block = domEl("span", "pd-source");
            if (source.label && p.sources.length > 1) block.appendChild(domEl("span", "pd-source-name", source.label));
            block.appendChild(domEl("span", "pd-detail-tech", source.text));
            if (source.where) {
              const cKey = `p:${p.id}:${sourceIdx}`;
              const whereLabel = uiState.copiedKey === cKey ? "Path copied" : source.where;
              const whereBtn = makeBtn("pd-quiet pd-where-btn", whereLabel, () => {
                openFileOrCopy(source.uri, source.file, source.line, cKey);
              });
              whereBtn.title = source.fullWhere || source.where;
              block.appendChild(whereBtn);
            }
            codeCol.appendChild(block);
          });
          det.appendChild(codeCol);
          itemWrap.appendChild(det);
        }

        listWrap.appendChild(itemWrap);
      });
    }
    card.appendChild(listWrap);
  }

  // 6. Minimal Footer with single-open disclosures
  const footer = domEl("footer", "pd-footer");
  const nav = domEl("nav", "pd-nav");
  nav.setAttribute("aria-label", "More about this change");

  const filesBtn = makeBtn(
    `pd-quiet pd-nav-btn${uiState.panel === "files" ? " is-active" : ""}`,
    pres.footer.files.label,
    () => togglePanel("files"),
  );
  filesBtn.setAttribute("data-pd-panel-trigger", "files");
  filesBtn.setAttribute("aria-expanded", String(uiState.panel === "files"));

  const checksBtn = makeBtn(
    `pd-quiet pd-nav-btn${uiState.panel === "checks" ? " is-active" : ""}`,
    "Checks",
    () => togglePanel("checks"),
  );
  checksBtn.setAttribute("data-pd-panel-trigger", "checks");
  checksBtn.setAttribute("aria-expanded", String(uiState.panel === "checks"));

  const undoBtn = makeBtn(
    `pd-quiet pd-nav-btn${uiState.panel === "undo" ? " is-active" : ""}`,
    "Undo",
    () => togglePanel("undo"),
  );
  undoBtn.setAttribute("data-pd-panel-trigger", "undo");
  undoBtn.setAttribute("aria-expanded", String(uiState.panel === "undo"));

  const reportBtn = makeBtn(
    `pd-quiet pd-nav-btn pd-nav-right${uiState.panel === "report" ? " is-active" : ""}`,
    "Full report",
    () => togglePanel("report"),
  );
  reportBtn.setAttribute("data-pd-panel-trigger", "report");
  reportBtn.setAttribute("aria-expanded", String(uiState.panel === "report"));

  nav.append(filesBtn, checksBtn, undoBtn, reportBtn);
  footer.appendChild(nav);

  let footerPanelEl = null;
  if (uiState.panel === "files") {
    const pan = domEl("div", "pd-drawer");
    pan.setAttribute("data-pd-panel", "files");
    footerPanelEl = pan;
    pan.appendChild(domEl("p", "pd-drawer-lead", pres.footer.files.summary));

    const { priorityFiles, otherFiles } = pres.footer.files;
    if (priorityFiles.length > 0) {
      const list = domEl("div", "pd-file-list");
      for (const f of priorityFiles) {
        const row = domEl("div", "pd-file-row");
        const fileBtn = makeBtn("pd-quiet pd-file-btn", f.name, () => {
          openFileOrCopy(f.uri, f.path, f.line, `f:${f.path}`);
        });
        fileBtn.title = f.path;
        row.appendChild(fileBtn);
        row.appendChild(domEl("span", "pd-file-note", f.note));
        list.appendChild(row);
      }
      pan.appendChild(list);
    }

    if (otherFiles.length > 0) {
      if (priorityFiles.length === 0 || uiState.showAllFiles) {
        const list = domEl("div", "pd-file-list");
        for (const f of otherFiles) {
          const row = domEl("div", "pd-file-row");
          const fileBtn = makeBtn("pd-quiet pd-file-btn", f.name, () => {
            openFileOrCopy(f.uri, f.path, f.line, `f:${f.path}`);
          });
          fileBtn.title = f.path;
          row.appendChild(fileBtn);
          row.appendChild(domEl("span", "pd-file-note", `+${f.additions}/-${f.deletions}`));
          list.appendChild(row);
        }
        pan.appendChild(list);
      }
      if (priorityFiles.length > 0) {
        const togFiles = makeBtn(
          "pd-quiet pd-inline-btn",
          uiState.showAllFiles
            ? `Hide other ${otherFiles.length} clean files`
            : `Show other ${otherFiles.length} clean files`,
          () => {
            uiState.showAllFiles = !uiState.showAllFiles;
            rerender();
          },
        );
        pan.appendChild(togFiles);
      }
    }
    footer.appendChild(pan);
  } else if (uiState.panel === "checks") {
    const pan = domEl("div", "pd-drawer");
    pan.setAttribute("data-pd-panel", "checks");
    footerPanelEl = pan;
    pan.appendChild(domEl("p", "pd-drawer-lead", pres.footer.checks.lead));
    if (pres.footer.checks.sub) {
      pan.appendChild(domEl("p", "pd-drawer-sub", pres.footer.checks.sub));
    }
    if (pres.footer.checks.trustLine) {
      pan.appendChild(domEl("p", "pd-drawer-sub", pres.footer.checks.trustLine));
    }
    if (pres.footer.checks.dropped.length > 0) {
      const dropBtn = makeBtn(
        "pd-quiet pd-inline-btn",
        uiState.showDropped
          ? `Hide ruled-out claims (${pres.footer.checks.dropped.length})`
          : `Checked and ruled out (${pres.footer.checks.dropped.length})`,
        () => {
          uiState.showDropped = !uiState.showDropped;
          rerender();
        },
      );
      dropBtn.setAttribute("aria-expanded", String(uiState.showDropped));
      pan.appendChild(dropBtn);
      if (uiState.showDropped) {
        const ul = domEl("ul", "pd-dropped-list");
        for (const d of pres.footer.checks.dropped) {
          const li = domEl("li");
          li.append(domEl("strong", "", d.claim), document.createTextNode(`: ${d.reason}`));
          ul.appendChild(li);
        }
        pan.appendChild(ul);
      }
    }
    footer.appendChild(pan);
  } else if (uiState.panel === "undo") {
    const pan = domEl("div", "pd-drawer");
    pan.setAttribute("data-pd-panel", "undo");
    footerPanelEl = pan;
    pan.appendChild(domEl("p", "pd-drawer-lead", pres.footer.undoLead));
    const box = domEl("div", "pd-undo-box");
    box.appendChild(domEl("code", "pd-undo-code", pres.footer.undo));
    const copyBtn = makeBtn(
      "pd-quiet pd-undo-copy",
      uiState.copiedKey === "undo" ? "Copied" : "Copy",
      () => {
        void showCopyResult("undo", (onStatus) => copyText(pres.footer.undo, "undo command", onStatus));
      },
    );
    box.appendChild(copyBtn);
    pan.appendChild(box);
    footer.appendChild(pan);
  } else if (uiState.panel === "report") {
    const pan = domEl("div", "pd-drawer");
    pan.setAttribute("data-pd-panel", "report");
    footerPanelEl = pan;
    const grid = domEl("div", "pd-report-grid");
    for (const m of pres.footer.fullReport.metrics) {
      grid.appendChild(domEl("span", "pd-detail-key", m.label));
      grid.appendChild(domEl("span", "pd-report-val", m.value));
    }
    pan.appendChild(grid);
    const reportBtns = domEl("div", "pd-btn-row");
    if (
      canOpenLocalFile &&
      pres.footer.fullReport.canOpenFile &&
      isSafeLocalFileUri(pres.footer.fullReport.prReviewUri) &&
      typeof actions?.openFile === "function"
    ) {
      const openDocBtn = makeBtn(
        "pd-soft pd-btn pd-btn-outline pd-btn-sm",
        "Open pr-review.md",
        () => actions.openFile(pres.footer.fullReport.prReviewUri, "pr-review.md"),
      );
      openDocBtn.setAttribute("data-pd-action", "open_pr_review");
      reportBtns.appendChild(openDocBtn);
    }
    if (canDispatchChat && hostCaps?.updateModelContext && typeof actions?.updateModelContext === "function") {
      const ctxBtn = makeBtn(
        "pd-soft pd-btn pd-btn-outline pd-btn-sm",
        uiState.copiedKey === "ctx" ? "Summary attached" : "Attach summary to chat",
        async () => {
          try {
            const res = await actions.updateModelContext(pres.footer.fullReport.attachSummaryText);
            if (res?.isError === true) throw new Error(res.errorMessage || "Host rejected context update");
            settle({ copiedKey: "ctx" }, "Attached dossier summary to your next message.");
          } catch (err) {
            settle({ copiedKey: null }, `Could not attach context: ${err?.message || "host error"}`);
          }
        },
      );
      ctxBtn.setAttribute("data-pd-action", "attach_summary");
      reportBtns.appendChild(ctxBtn);
    }
    if (reportBtns.children.length > 0) {
      pan.appendChild(reportBtns);
    }
    footer.appendChild(pan);
  }

  card.appendChild(footer);

  if (!actions?.nested) {
    const statusLine = domEl("div", "pd-status");
    statusLine.id = "status-line";
    statusLine.setAttribute("role", "status");
    statusLine.setAttribute("aria-live", "polite");
    card.appendChild(statusLine);
  }

  if (typeof targetRoot.addEventListener === "function" && typeof targetRoot.removeEventListener === "function") {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (uiState.panel === "problems" && uiState.pick >= 0) {
        e.preventDefault();
        e.stopPropagation();
        const prevIdx = uiState.pick;
        uiState.pick = -1;
        rerender();
        safeFocusByAttr(targetRoot, "data-pd-prob-idx", String(prevIdx));
      } else if (uiState.panel) {
        e.preventDefault();
        e.stopPropagation();
        const prevPanel = uiState.panel;
        uiState.panel = null;
        uiState.who = null;
        uiState.pick = -1;
        rerender();
        safeFocusByAttr(targetRoot, "data-pd-panel-trigger", prevPanel);
      }
    };
    targetRoot.addEventListener("keydown", onKeyDown);
    uiState.keyCleanup = () => targetRoot.removeEventListener("keydown", onKeyDown);
  }

  targetRoot.replaceChildren(card);

  if (scrollTargetPanel === "problems" && problemsPanelEl) {
    safeScrollIntoView(problemsPanelEl);
  } else if (scrollTargetPanel && footerPanelEl) {
    safeScrollIntoView(footerPanelEl);
  }
}
