import { copyText, domEl, renderStatus } from "../dom.js";

export function render(root, data = {}, actions = {}) {
  const targetRoot = root || document.getElementById("app");
  if (!targetRoot) return;
  const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, targetRoot));

  const intent = data?.intent ?? (data?.goal ? data : null);
  const shell = domEl("div", "shell");
  const hdr = domEl("div", "hdr");
  hdr.appendChild(domEl("h2", "title", "Pre-Write Intent Card"));
  const badges = domEl("div", "badges");
  if (intent) {
    badges.appendChild(domEl("span", "pill", intent.category || "core"));
    badges.appendChild(domEl("span", `pill ${data.wideScope ? "warn" : "ok"}`, data.wideScope ? "Wide Scope" : "Scoped"));
    if (intent.predictedRisk !== undefined && intent.predictedRisk !== null) {
      badges.appendChild(domEl("span", "pill", `Risk: ${intent.predictedRisk}`));
    }
  } else {
    badges.appendChild(domEl("span", "pill", "Unregistered"));
  }
  hdr.appendChild(badges);
  shell.appendChild(hdr);

  if (!intent) {
    const empty = domEl("div", "card");
    empty.appendChild(domEl("p", "empty", "No Intent Card declared for this session yet."));
    shell.appendChild(empty);
  } else {
    const goalCard = domEl("div", "card");
    goalCard.appendChild(domEl("h3", "card-title", "Goal & Scope"));
    goalCard.appendChild(domEl("p", "banner-line", intent.goal || ""));
    if (data.wideScopeReason) {
      goalCard.appendChild(domEl("div", "muted", `Scope note: ${data.wideScopeReason}`));
    }
    const globs = Array.isArray(intent.affectedGlobs) ? intent.affectedGlobs : [];
    const strip = domEl("div", "pill-strip");
    for (const g of globs) {
      strip.appendChild(domEl("span", "pill mono", g));
    }
    goalCard.appendChild(strip);
    shell.appendChild(goalCard);

    if (Array.isArray(intent.assumptions) && intent.assumptions.length > 0) {
      const card = domEl("div", "card");
      card.appendChild(domEl("h3", "card-title", `Assumptions (${intent.assumptions.length})`));
      const ul = domEl("ul", "dropped-list");
      for (const a of intent.assumptions) ul.appendChild(domEl("li", "", a));
      card.appendChild(ul);
      shell.appendChild(card);
    }

    if (Array.isArray(intent.edgeCases) && intent.edgeCases.length > 0) {
      const card = domEl("div", "card");
      card.appendChild(domEl("h3", "card-title", `Edge Cases (${intent.edgeCases.length})`));
      const ul = domEl("ul", "dropped-list");
      for (const e of intent.edgeCases) ul.appendChild(domEl("li", "", e));
      card.appendChild(ul);
      shell.appendChild(card);
    }

    if (intent.rollbackPlan) {
      const rb = domEl("div", "intent-strip");
      const left = domEl("div", "intent-left");
      left.appendChild(domEl("strong", "", "Rollback:"));
      left.appendChild(domEl("code", "rollback-code", intent.rollbackPlan));
      const copyBtn = domEl("button", "btn btn-sm", "Copy");
      copyBtn.type = "button";
      copyBtn.addEventListener("click", () => copyText(intent.rollbackPlan, "rollback command", setStatus));
      rb.append(left, copyBtn);
      shell.appendChild(rb);
    }
  }

  if (!actions?.nested) {
    const statusLine = domEl("div", "status-line");
    statusLine.id = "status-line";
    shell.appendChild(statusLine);
  }
  targetRoot.replaceChildren(shell);
}
