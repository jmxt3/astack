import { copyText, domEl, renderStatus } from "../dom.js";

const PLACEHOLDER_RE = /<[^>\s][^>]*>/;
const viewStates = new WeakMap();

function getState(key, activeStageId) {
  let state = viewStates.get(key);
  if (!state) {
    state = {
      draftText: "",
      activeCommand: null,
      activeCopyOnly: false,
      newChat: false,
      sending: false,
      lastError: null,
      searchQuery: "",
      expandedStages: new Set(activeStageId ? [activeStageId] : ["build"]),
      showMoreByStage: new Set(),
      composerOpen: false,
      focusComposer: false,
      redraw: null,
    };
    viewStates.set(key, state);
  }
  return state;
}

function itemMatchesQuery(item, q) {
  if (!q) return true;
  const hay = `${item.command || ""} ${item.label || ""} ${item.description || ""} ${item.defaultPrompt || ""}`.toLowerCase();
  return hay.includes(q);
}

/**
 * Dispatches a slash prompt using H2 copy-only rules without bypassing manualOnlySkills.
 */
export async function dispatchSlashPrompt(
  prompt,
  { actions = {}, setStatus = renderStatus, label = "command", manualOnly = true } = {},
) {
  const trimmed = String(prompt || "").trim();
  if (!trimmed) return { mode: "copy_only", ok: false };
  const canSend = Boolean(actions?.hostCaps?.message && typeof actions?.sendMessage === "function");
  const manualMode = actions?.h2Policy?.manualOnlySkills ?? "copy_only";
  const copyOnly = !canSend || (manualOnly && manualMode === "copy_only");
  if (copyOnly) {
    const copied = await copyText(trimmed, label, setStatus);
    return { mode: "copy_only", ok: true, copied };
  }
  setStatus(`Sending ${label} to chat...`);
  try {
    const res = await actions.sendMessage(trimmed);
    if (res && res.isError === true) {
      throw new Error(res.errorMessage || "Host rejected message");
    }
    setStatus(`Sent ${label} to chat.`);
    return { mode: "sent", ok: true };
  } catch (err) {
    const copied = await copyText(trimmed, label, (msg) =>
      setStatus(`Could not send (${err?.message || "host error"}). ${msg}`),
    );
    return { mode: "copy_fallback", ok: false, copied, error: err?.message || "host error" };
  }
}

/**
 * Renders the SDK-free AStack direct-chat command launcher inside Workbench Rail (compact) or Commands tab (full).
 */
export function render(root, commandData = {}, actions = {}, opts = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;

  const compact = Boolean(opts?.compact);
  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));
  const stateKey = actions?.stateKey || targetRoot;
  const stages = Array.isArray(commandData?.stages) ? commandData.stages : [];
  const activeStageId = commandData?.activeStageId || stages[0]?.id || "build";
  const state = getState(stateKey, activeStageId);

  const canSend = Boolean(actions?.hostCaps?.message && typeof actions?.sendMessage === "function");
  const canAttachContext = Boolean(actions?.hostCaps?.updateModelContext && typeof actions?.updateModelContext === "function");

  const copyOnlyCommands = new Set();
  for (const st of stages) {
    for (const item of [...(st.primary ?? []), ...(st.autoSubCommands ?? []), ...(st.moreCommands ?? [])]) {
      if (item?.dispatchMode === "copy_only" && item?.command) {
        copyOnlyCommands.add(String(item.command).trim().toLowerCase());
      }
    }
  }

  const draftContainsCopyOnlyCommand = (text) => {
    const re = /(?:^|\s)(\/[a-z][a-z0-9_-]*)/gi;
    let match;
    while ((match = re.exec(String(text || ""))) !== null) {
      if (copyOnlyCommands.has(match[1].toLowerCase())) return true;
    }
    return false;
  };

  const effectiveMode = (item) => {
    if (!canSend || item?.dispatchMode === "copy_only") return "copy_only";
    return item?.dispatchMode === "instant" ? "instant" : "compose";
  };

  let sendBtnRef = null;
  let copyPrimaryBtnRef = null;
  let attachBtnRef = null;
  let copyBtnRef = null;
  let clearBtnRef = null;
  let inputRef = null;
  let sectionsHost = null;

  const syncControlDisabledStates = () => {
    const hasDraft = Boolean(state.draftText.trim());
    if (sendBtnRef) sendBtnRef.disabled = state.sending || !hasDraft || !canSend;
    if (copyPrimaryBtnRef) copyPrimaryBtnRef.disabled = state.sending || !hasDraft;
    if (attachBtnRef) attachBtnRef.disabled = state.sending || !hasDraft || !canAttachContext;
    if (copyBtnRef) copyBtnRef.disabled = !hasDraft;
    if (clearBtnRef) clearBtnRef.disabled = state.sending || (!hasDraft && !state.lastError);
  };

  const dispatchPrompt = async (rawText, commandLabel, useNewChat) => {
    const trimmed = String(rawText || "").trim();
    if (!trimmed || state.sending || !canSend) return;

    state.sending = true;
    state.lastError = null;
    (state.redraw || draw)();

    try {
      const msgOpts = useNewChat
        ? { meta: { "com.google.antigravity/message": { target: "new" } } }
        : {};
      const res = await actions.sendMessage(trimmed, msgOpts);
      if (res && res.isError === true) {
        throw new Error(res.errorMessage || "Host rejected message");
      }
      state.sending = false;
      state.draftText = "";
      state.activeCommand = null;
      state.activeCopyOnly = false;
      state.lastError = null;
      if (compact) state.composerOpen = false;
      (state.redraw || draw)();
      setStatus(
        useNewChat
          ? `Started new chat with ${commandLabel || "command"}`
          : `Sent ${commandLabel || "command"} to chat`,
      );
    } catch (err) {
      state.sending = false;
      state.draftText = trimmed;
      state.activeCommand = commandLabel || state.activeCommand;
      state.composerOpen = true;
      state.lastError = err?.message || "Could not dispatch message";
      (state.redraw || draw)();
      setStatus(`Could not send to chat (${state.lastError}). Copy fallback ready.`);
    }
  };

  const openInComposer = (item) => {
    const fallbackPrompt = item?.command ? `${item.command} ` : "";
    state.draftText = item?.defaultPrompt || fallbackPrompt;
    state.activeCommand = item?.command || null;
    state.activeCopyOnly = effectiveMode(item) === "copy_only";
    state.composerOpen = true;
    state.lastError = null;
    state.focusComposer = true;
    (state.redraw || draw)();
  };

  const handleItemActivate = (item, event, forceCompose = false) => {
    if (!item || state.sending) return;
    if (forceCompose) {
      openInComposer(item);
      return;
    }
    const mode = effectiveMode(item);
    if (mode === "copy_only") {
      copyText(item.defaultPrompt || item.command, item.command || "command", setStatus);
      return;
    }
    if (mode === "instant" && !event?.shiftKey) {
      const allowNewChat = !compact || state.composerOpen || Boolean(state.draftText) || Boolean(state.lastError);
      void dispatchPrompt(item.defaultPrompt || item.command, item.command, allowNewChat ? state.newChat : false);
      return;
    }
    openInComposer(item);
  };

  const buildPill = (item) => {
    const mode = effectiveMode(item);
    const modeTag =
      item?.dispatchMode === "copy_only"
        ? "Copy for /"
        : mode === "copy_only"
          ? "Copy"
          : mode === "instant"
            ? "Send"
            : "...";
    const titleParts = [item.description || item.command];
    if (mode === "instant") {
      titleParts.push("Click to send now. Shift+Click to edit first.");
    } else if (mode === "compose") {
      titleParts.push("Opens in command composer before sending.");
    } else {
      titleParts.push("Copies prompt for Antigravity native / menu.");
    }

    const btn = domEl("button", `cmd-pill cmd-mode-${mode}`);
    btn.type = "button";
    btn.disabled = state.sending;
    btn.dataset.command = item.command;
    btn.dataset.dispatchMode = mode;
    btn.title = titleParts.join(" — ");
    btn.setAttribute("aria-label", `${item.label || item.command} (${modeTag})`);
    btn.appendChild(domEl("span", "mono cmd-pill-name", item.label || item.command));
    btn.appendChild(domEl("span", "cmd-pill-badge", modeTag));
    btn.addEventListener("click", (e) => handleItemActivate(item, e, false));
    return btn;
  };

  const buildPresetCard = (item) => {
    const mode = effectiveMode(item);
    const card = domEl("div", "cmd-preset");
    const head = domEl("div", "cmd-preset-head");
    const info = domEl("div", "cmd-preset-info");
    info.appendChild(domEl("span", "cmd-preset-title", item.label || item.command));
    if (item.command && item.label !== item.command) {
      info.appendChild(domEl("code", "mono cmd-preset-cmd", item.command));
    }
    head.appendChild(info);

    const btns = domEl("div", "cmd-preset-actions");
    const primaryLabel = mode === "copy_only" ? (item?.dispatchMode === "copy_only" ? "Copy for /" : "Copy") : mode === "instant" ? "Run" : "Compose";
    const runBtn = domEl("button", `btn btn-sm ${mode === "instant" ? "primary" : ""}`.trim(), primaryLabel);
    runBtn.type = "button";
    runBtn.disabled = state.sending;
    runBtn.dataset.presetId = item.id;
    runBtn.addEventListener("click", (e) => handleItemActivate(item, e, false));
    btns.appendChild(runBtn);

    if (mode !== "compose") {
      const editBtn = domEl("button", "btn btn-sm", "Edit");
      editBtn.type = "button";
      editBtn.disabled = state.sending;
      editBtn.setAttribute(
        "aria-label",
        mode === "copy_only"
          ? `Edit ${item.label || item.command} before copying`
          : `Edit ${item.label || item.command} before sending`,
      );
      editBtn.addEventListener("click", (e) => handleItemActivate(item, e, true));
      btns.appendChild(editBtn);
    }

    head.appendChild(btns);
    card.appendChild(head);
    if (item.description) {
      card.appendChild(domEl("div", "cmd-preset-desc", item.description));
    }
    return card;
  };

  const buildComposer = () => {
    const composerCopyOnly = !canSend || state.activeCopyOnly;
    const shouldCopyInsteadOfSend = () =>
      !canSend || state.activeCopyOnly || draftContainsCopyOnlyCommand(state.draftText);
    const copyDraftForSlash = () => {
      const trimmed = state.draftText.trim();
      if (!trimmed) return;
      copyText(trimmed, state.activeCommand || trimmed.split(/\s+/)[0] || "command", (msg) =>
        setStatus(canSend ? `${msg} (use Antigravity native / menu)` : msg),
      );
    };

    const box = domEl("div", "cmd-composer");
    if (state.activeCommand || state.lastError) {
      const metaRow = domEl("div", "cmd-composer-meta");
      if (state.activeCommand) {
        metaRow.appendChild(domEl("span", "pill ok mono", state.activeCommand));
      }
      if (state.lastError) {
        metaRow.appendChild(domEl("span", "pill err", `Send failed: ${state.lastError}`));
      }
      box.appendChild(metaRow);
    }

    const inputRow = domEl("div", "cmd-input-row");
    const input = domEl("input", "cmd-input");
    input.type = "text";
    input.value = state.draftText;
    input.disabled = state.sending;
    input.placeholder = composerCopyOnly
      ? "Edit manual /command to copy to clipboard..."
      : "Type a /command or click a pill below...";
    input.setAttribute("aria-label", composerCopyOnly ? "Command prompt to copy for native slash menu" : "Command prompt to send to chat");
    input.addEventListener("input", (e) => {
      state.draftText = e.target.value;
      syncControlDisabledStates();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (shouldCopyInsteadOfSend()) {
          copyDraftForSlash();
        } else {
          void dispatchPrompt(state.draftText, state.activeCommand || state.draftText.split(/\s+/)[0], state.newChat);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        state.draftText = "";
        state.activeCommand = null;
        state.activeCopyOnly = false;
        state.lastError = null;
        if (compact) state.composerOpen = false;
        (state.redraw || draw)();
      }
    });
    inputRef = input;
    inputRow.appendChild(input);

    if (composerCopyOnly) {
      const copyPrimaryBtn = domEl("button", "btn primary cmd-copy-primary-btn", canSend ? "Copy for /" : "Copy");
      copyPrimaryBtn.type = "button";
      copyPrimaryBtn.addEventListener("click", copyDraftForSlash);
      copyPrimaryBtnRef = copyPrimaryBtn;
      sendBtnRef = null;
      inputRow.appendChild(copyPrimaryBtn);
    } else {
      const sendBtn = domEl("button", "btn primary cmd-send-btn", state.sending ? "Sending..." : "Send");
      sendBtn.type = "button";
      sendBtn.addEventListener("click", () => {
        if (shouldCopyInsteadOfSend()) {
          copyDraftForSlash();
          return;
        }
        void dispatchPrompt(state.draftText, state.activeCommand || state.draftText.split(/\s+/)[0], state.newChat);
      });
      sendBtnRef = sendBtn;
      copyPrimaryBtnRef = null;
      inputRow.appendChild(sendBtn);
    }

    box.appendChild(inputRow);

    const ctrlRow = domEl("div", "cmd-controls");
    if (!composerCopyOnly) {
      const newChatLabel = domEl("label", "cmd-checkbox");
      const newChatCb = document.createElement("input");
      newChatCb.type = "checkbox";
      newChatCb.checked = state.newChat;
      newChatCb.disabled = state.sending;
      newChatCb.addEventListener("change", (e) => {
        state.newChat = Boolean(e.target.checked);
      });
      newChatLabel.appendChild(newChatCb);
      newChatLabel.appendChild(document.createTextNode(" New chat"));
      ctrlRow.appendChild(newChatLabel);
    }

    if (canAttachContext) {
      const attachBtn = domEl("button", "btn btn-sm cmd-attach-btn", "Attach context");
      attachBtn.type = "button";
      attachBtn.addEventListener("click", async () => {
        const txt = state.draftText.trim();
        if (!txt || state.sending) return;
        state.sending = true;
        (state.redraw || draw)();
        let statusMsg = "Attached command context to next chat turn.";
        try {
          const res = await actions.updateModelContext(txt);
          if (res && res.isError === true) {
            throw new Error(res.errorMessage || "Host rejected context update");
          }
        } catch (err) {
          statusMsg = `Could not attach context: ${err?.message || "host error"}`;
        } finally {
          state.sending = false;
          (state.redraw || draw)();
          setStatus(statusMsg);
        }
      });
      attachBtnRef = attachBtn;
      ctrlRow.appendChild(attachBtn);
    } else {
      attachBtnRef = null;
    }

    const copyBtn = domEl("button", `btn btn-sm cmd-copy-btn ${state.lastError ? "cmd-copy-alert" : ""}`.trim(), "Copy");
    copyBtn.type = "button";
    copyBtn.addEventListener("click", () => {
      const txt = state.draftText.trim();
      if (!txt) return;
      copyText(txt, state.activeCommand || "command", setStatus);
    });
    copyBtnRef = copyBtn;
    ctrlRow.appendChild(copyBtn);

    const clearBtn = domEl("button", "btn btn-sm cmd-clear-btn", "Clear");
    clearBtn.type = "button";
    clearBtn.addEventListener("click", () => {
      state.draftText = "";
      state.activeCommand = null;
      state.activeCopyOnly = false;
      state.lastError = null;
      if (compact) state.composerOpen = false;
      (state.redraw || draw)();
    });
    clearBtnRef = clearBtn;
    ctrlRow.appendChild(clearBtn);

    box.appendChild(ctrlRow);
    syncControlDisabledStates();
    return box;
  };

  const appendStageCommandGroups = (container, stageId, { primary, autoSubs, moreCmds, forceShowMore, onToggleMore }) => {
    if (primary.length > 0) {
      const pills = domEl("div", "cmd-pills");
      for (const item of primary) pills.appendChild(buildPill(item));
      container.appendChild(pills);
    }
    if (autoSubs.length > 0) {
      container.appendChild(domEl("div", "cmd-sublabel", "Triggered automatically"));
      const pills = domEl("div", "cmd-pills");
      for (const item of autoSubs) pills.appendChild(buildPill(item));
      container.appendChild(pills);
    }
    if (moreCmds.length > 0) {
      const showingMore = forceShowMore || state.showMoreByStage.has(stageId);
      const moreBtn = domEl(
        "button",
        "btn btn-sm cmd-more-toggle",
        showingMore ? `Hide extra (${moreCmds.length})` : `More commands (${moreCmds.length})`,
      );
      moreBtn.type = "button";
      moreBtn.setAttribute("aria-expanded", String(showingMore));
      moreBtn.addEventListener("click", () => {
        if (state.showMoreByStage.has(stageId)) state.showMoreByStage.delete(stageId);
        else state.showMoreByStage.add(stageId);
        onToggleMore();
      });
      container.appendChild(moreBtn);
      if (showingMore) {
        const pills = domEl("div", "cmd-pills");
        for (const item of moreCmds) pills.appendChild(buildPill(item));
        container.appendChild(pills);
      }
    }
  };

  const renderSectionsInto = (host) => {
    const q = state.searchQuery.trim().toLowerCase();
    const frag = document.createDocumentFragment();

    const delItems = (commandData?.delegateMenu ?? []).filter((item) => itemMatchesQuery(item, q));
    if (delItems.length > 0) {
      const delCard = domEl("div", "card");
      delCard.appendChild(domEl("h3", "card-title", "Delegate"));
      const grid = domEl("div", "cmd-preset-list");
      for (const item of delItems) grid.appendChild(buildPresetCard(item));
      delCard.appendChild(grid);
      frag.appendChild(delCard);
    }

    const cr = commandData?.colleagueReview;
    const crAll = [
      ...(cr?.primary ? [cr.primary] : []),
      ...(cr?.presets ?? []),
      ...(cr?.manualChecks ?? []),
    ].filter((item) => itemMatchesQuery(item, q));
    if (crAll.length > 0) {
      const crCard = domEl("div", "card");
      crCard.appendChild(domEl("h3", "card-title", "Review PR Presets"));
      const grid = domEl("div", "cmd-preset-list");
      for (const item of crAll) grid.appendChild(buildPresetCard(item));
      crCard.appendChild(grid);
      frag.appendChild(crCard);
    }

    let matchedStageCount = 0;
    for (const stage of stages) {
      const primary = (stage.primary ?? []).filter((i) => itemMatchesQuery(i, q));
      const autoSubs = (stage.autoSubCommands ?? []).filter((i) => itemMatchesQuery(i, q));
      const moreCmds = (stage.moreCommands ?? []).filter((i) => itemMatchesQuery(i, q));
      const examples = (stage.examples ?? []).filter((i) => itemMatchesQuery(i, q));
      const total = primary.length + autoSubs.length + moreCmds.length + examples.length;
      if (q && total === 0) continue;

      matchedStageCount += 1;
      const isExpanded = q ? true : state.expandedStages.has(stage.id);
      const det = domEl("details", "cmd-accordion");
      if (isExpanded) det.open = true;

      const sum = domEl("summary");
      sum.appendChild(domEl("span", "", stage.title || stage.id));
      const badgeWrap = domEl("span", "badges");
      if (stage.id === activeStageId) {
        badgeWrap.appendChild(domEl("span", "pill ok", "ACTIVE"));
      }
      badgeWrap.appendChild(domEl("span", "pill", `${primary.length + autoSubs.length + moreCmds.length} cmds`));
      sum.appendChild(badgeWrap);
      sum.addEventListener("click", (e) => {
        e.preventDefault();
        if (state.expandedStages.has(stage.id)) state.expandedStages.delete(stage.id);
        else state.expandedStages.add(stage.id);
        det.open = state.expandedStages.has(stage.id);
      });
      det.appendChild(sum);

      const body = domEl("div", "cmd-stage-body");
      appendStageCommandGroups(body, stage.id, {
        primary,
        autoSubs,
        moreCmds,
        forceShowMore: Boolean(q),
        onToggleMore: () => renderSectionsInto(host),
      });
      if (examples.length > 0) {
        body.appendChild(domEl("div", "cmd-sublabel", "Ready prompts"));
        const grid = domEl("div", "cmd-preset-list");
        for (const ex of examples) grid.appendChild(buildPresetCard(ex));
        body.appendChild(grid);
      }

      det.appendChild(body);
      frag.appendChild(det);
    }

    if (q && delItems.length === 0 && crAll.length === 0 && matchedStageCount === 0) {
      const emptyCard = domEl("div", "card");
      emptyCard.appendChild(domEl("p", "empty", `No commands match "${state.searchQuery}".`));
      frag.appendChild(emptyCard);
    }

    host.replaceChildren(frag);
  };

  const draw = () => {
    const wrap = domEl("div", compact ? "cmd-strip card" : "cmd-full");

    if (!canSend) {
      wrap.appendChild(
        domEl(
          "div",
          "cmd-banner",
          "Host does not advertise ui/message. Clicking any command copies it to your clipboard.",
        ),
      );
    }

    if (compact) {
      const stage = stages.find((s) => s.id === activeStageId) || stages[0];
      const head = domEl("div", "card-head");
      head.appendChild(
        domEl("h3", "card-title", stage ? `Quick Commands · ${stage.title}` : "Quick Commands"),
      );
      if (typeof opts?.onOpenAll === "function") {
        const allBtn = domEl("button", "btn btn-sm", "All commands");
        allBtn.type = "button";
        allBtn.addEventListener("click", () => opts.onOpenAll());
        head.appendChild(allBtn);
      }
      wrap.appendChild(head);

      if (!stage) {
        wrap.appendChild(domEl("p", "empty", "Command catalog unavailable."));
      } else {
        appendStageCommandGroups(wrap, stage.id, {
          primary: stage.primary ?? [],
          autoSubs: stage.autoSubCommands ?? [],
          moreCmds: stage.moreCommands ?? [],
          forceShowMore: false,
          onToggleMore: draw,
        });
      }

      if (state.composerOpen || state.draftText || state.lastError) {
        wrap.appendChild(buildComposer());
      }
    } else {
      wrap.appendChild(buildComposer());

      const searchRow = domEl("div", "cmd-search-wrap");
      const searchInput = domEl("input", "cmd-search");
      searchInput.type = "search";
      searchInput.value = state.searchQuery;
      const uniqueCmdCount = new Set(
        stages.flatMap((s) =>
          [...(s.primary ?? []), ...(s.autoSubCommands ?? []), ...(s.moreCommands ?? [])].map((i) => i.command),
        ),
      ).size;
      searchInput.placeholder =
        uniqueCmdCount > 0
          ? `Filter ${uniqueCmdCount} commands by name or description...`
          : "Filter commands by name or description...";
      searchInput.setAttribute("aria-label", "Filter commands");
      searchInput.addEventListener("input", (e) => {
        state.searchQuery = e.target.value;
        if (sectionsHost) renderSectionsInto(sectionsHost);
      });
      searchRow.appendChild(searchInput);
      wrap.appendChild(searchRow);

      sectionsHost = domEl("div", "cmd-sections");
      renderSectionsInto(sectionsHost);
      wrap.appendChild(sectionsHost);
    }

    if (actions?.nested) {
      targetRoot.replaceChildren(wrap);
    } else {
      const shell = domEl("div", "shell");
      shell.appendChild(wrap);
      const statusLine = domEl("div", "status-line");
      statusLine.id = "status-line";
      shell.appendChild(statusLine);
      targetRoot.replaceChildren(shell);
    }

    if (state.focusComposer && inputRef) {
      state.focusComposer = false;
      const targetInput = inputRef;
      const applyFocus = () => {
        if (typeof targetInput.focus === "function") targetInput.focus();
        const match = PLACEHOLDER_RE.exec(targetInput.value || "");
        if (typeof targetInput.setSelectionRange === "function") {
          if (match) {
            targetInput.setSelectionRange(match.index, match.index + match[0].length);
          } else {
            const end = (targetInput.value || "").length;
            targetInput.setSelectionRange(end, end);
          }
        }
      };
      if (targetInput.isConnected === false && typeof queueMicrotask === "function") {
        queueMicrotask(applyFocus);
      } else {
        applyFocus();
      }
    }
  };

  state.redraw = typeof actions?.onRequestRedraw === "function" ? actions.onRequestRedraw : draw;
  draw();
}
