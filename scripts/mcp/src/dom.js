export function domEl(tag, cls = "", text = null) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== null && text !== undefined) node.textContent = String(text);
  return node;
}

export function renderStatus(msg, root = null) {
  const host = root || document.getElementById("app");
  if (!host) return;
  let el = host.querySelector("#status-line") || document.getElementById("status-line");
  if (!el) {
    const shell = host.querySelector(".shell") || host.appendChild(domEl("div", "shell"));
    el = domEl("div", "status-line");
    el.id = "status-line";
    shell.appendChild(el);
  }
  el.textContent = msg || "";
}

export function renderErrorCard(title, message, root = null) {
  const host = root || document.getElementById("app");
  if (!host) return;
  const shell = domEl("div", "shell");
  const hdr = domEl("div", "hdr");
  hdr.appendChild(domEl("h2", "title", title));
  const badges = domEl("div", "badges");
  badges.appendChild(domEl("span", "pill err", "ERROR"));
  hdr.appendChild(badges);
  const card = domEl("div", "card");
  card.appendChild(domEl("p", "muted", message));
  shell.append(hdr, card);
  host.replaceChildren(shell);
}

export function copyText(text, label, onStatus = renderStatus) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => onStatus(`Copied ${label}: ${text}`),
      () => onStatus(`Copy ready (${label}): ${text}`),
    );
    return;
  }
  onStatus(`Copy ready (${label}): ${text}`);
}

export function toneClass(tone) {
  if (tone === "err") return "err";
  if (tone === "warn") return "warn";
  if (tone === "ok") return "ok";
  return "";
}

export function tierClass(tier) {
  if (tier >= 3) return "err";
  if (tier === 2) return "warn";
  if (tier === 0) return "ok";
  return "";
}
