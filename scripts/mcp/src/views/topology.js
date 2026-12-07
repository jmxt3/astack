import { copyText, domEl, renderStatus } from "../dom.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}, text = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== null && text !== undefined) {
    el.textContent = String(text);
  }
  return el;
}

export function renderTopology(topology, actions = {}, root = null) {
  const zones = Array.isArray(topology?.zones) ? topology.zones : [];
  const edges = Array.isArray(topology?.edges) ? topology.edges : [];
  const card = domEl("div", "card");
  const head = domEl("div", "card-head");
  head.appendChild(domEl("h3", "card-title", "Boundaries Topology"));
  const violatedCount = edges.filter((e) => e.violated).length;
  head.appendChild(
    domEl(
      "span",
      `pill ${violatedCount > 0 ? "err" : "ok"}`,
      violatedCount > 0 ? `${violatedCount} violated edge(s)` : `${zones.length} zones · ${edges.length} edges`,
    ),
  );
  card.appendChild(head);

  if (zones.length === 0) {
    card.appendChild(domEl("p", "empty", "No boundary zones declared in .agents/boundaries.json."));
    return card;
  }

  const cols = Math.max(1, Math.min(4, zones.length));
  const nodeW = 160;
  const nodeH = 60;
  const gapX = 56;
  const padX = 20;
  const padY = 24;
  const width = padX * 2 + cols * nodeW + (cols - 1) * gapX;
  const rows = Math.ceil(zones.length / cols);
  const height = padY * 2 + rows * (nodeH + 54);

  const positions = new Map();
  zones.forEach((z, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padX + col * (nodeW + gapX);
    const y = padY + row * (nodeH + 64);
    positions.set(z.id, { x, y, cx: x + nodeW / 2, cy: y + nodeH / 2 });
  });

  const wrap = domEl("div", "svg-wrap");
  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    width: "100%",
    height: String(Math.min(280, Math.max(140, height))),
    role: "img",
    "aria-label": "Repository boundary zone topology graph",
  });

  const defs = svgEl("defs");
  for (const [id, color] of [
    ["arrow-ok", "var(--ok)"],
    ["arrow-err", "var(--err)"],
  ]) {
    const marker = svgEl("marker", {
      id,
      viewBox: "0 0 10 10",
      refX: 8,
      refY: 5,
      markerWidth: 6,
      markerHeight: 6,
      orient: "auto-start-reverse",
    });
    marker.appendChild(svgEl("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: color }));
    defs.appendChild(marker);
  }
  svg.appendChild(defs);

  let selectedZoneId = zones[0].id;
  const inspector = domEl("div", "pin-box");
  inspector.style.marginTop = "8px";

  const drawInspector = () => {
    const z = zones.find((item) => item.id === selectedZoneId) || zones[0];
    inspector.replaceChildren();
    inspector.appendChild(domEl("div", "pin-title", `Zone: ${z.label} (${z.fileCount ?? 0} files)`));
    const touching = edges.filter((e) => e.from === z.id || e.to === z.id);
    if (touching.length > 0) {
      const strip = domEl("div", "pill-strip");
      for (const e of touching) {
        strip.appendChild(
          domEl(
            "span",
            `pill ${e.violated ? "err" : "ok"}`,
            `${e.from} -> ${e.to} (${e.count})${e.violated ? ` [${e.ruleId || "violated"}]` : ""}`,
          ),
        );
      }
      inspector.appendChild(strip);
    }

    const files = Array.isArray(z.files) ? z.files.slice(0, 12) : [];
    const setStatus = (msg) => (actions?.setStatus ? actions.setStatus(msg) : renderStatus(msg, root));
    for (const f of files) {
      const filePath = typeof f === "string" ? f : f.path;
      const uri = typeof f === "object" ? f.uri : null;
      const row = domEl("div", "file-row");
      const btn = domEl("button", "link-btn", filePath);
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (uri && typeof actions?.openFile === "function") {
          actions.openFile(uri, filePath);
        } else {
          copyText(filePath, "file path", setStatus);
        }
      });
      row.appendChild(btn);
      inspector.appendChild(row);
    }
    if ((z.files || []).length === 0) {
      inspector.appendChild(domEl("p", "empty", "No matched files in this zone."));
    }
  };

  for (const edge of edges) {
    const fromPos = positions.get(edge.from);
    const toPos = positions.get(edge.to);
    if (!fromPos || !toPos) continue;
    const dx = toPos.cx - fromPos.cx;
    const arcY = Math.min(fromPos.cy, toPos.cy) - Math.max(22, Math.abs(dx) * 0.14);
    const d = `M ${fromPos.cx} ${fromPos.cy} Q ${(fromPos.cx + toPos.cx) / 2} ${arcY} ${toPos.cx} ${toPos.cy}`;
    const color = edge.violated ? "var(--err)" : "var(--ok)";
    svg.appendChild(
      svgEl("path", {
        d,
        fill: "none",
        stroke: color,
        "stroke-width": edge.violated ? 2.4 : 1.6,
        ...(edge.violated ? { "stroke-dasharray": "5 3" } : {}),
        "marker-end": `url(#${edge.violated ? "arrow-err" : "arrow-ok"})`,
      }),
    );
    const lx = (fromPos.cx + toPos.cx) / 2;
    const ly = (fromPos.cy + toPos.cy) / 4 + arcY / 2 - 4;
    svg.appendChild(
      svgEl(
        "text",
        {
          x: lx,
          y: Math.max(12, ly),
          "text-anchor": "middle",
          fill: color,
          "font-size": 10,
          "font-family": "var(--mono)",
          "font-weight": 600,
        },
        edge.violated ? `VIOLATION x${edge.count}` : `${edge.count}`,
      ),
    );
  }

  for (const z of zones) {
    const pos = positions.get(z.id);
    const hasViolation = edges.some((e) => e.violated && (e.from === z.id || e.to === z.id));
    const g = svgEl("g", {
      role: "button",
      tabindex: "0",
      "aria-label": `${z.label} zone (${z.fileCount ?? 0} files)`,
      style: "cursor: pointer;",
    });
    const rect = svgEl("rect", {
      x: pos.x,
      y: pos.y,
      width: nodeW,
      height: nodeH,
      rx: 8,
      fill: "var(--bg-2)",
      stroke: hasViolation ? "var(--err)" : selectedZoneId === z.id ? "var(--accent)" : "var(--border)",
      "stroke-width": selectedZoneId === z.id ? 2 : 1.4,
    });
    const title = svgEl(
      "text",
      {
        x: pos.cx,
        y: pos.y + 24,
        "text-anchor": "middle",
        fill: "var(--fg)",
        "font-size": 12,
        "font-weight": 600,
      },
      z.label,
    );
    const sub = svgEl(
      "text",
      {
        x: pos.cx,
        y: pos.y + 42,
        "text-anchor": "middle",
        fill: "var(--fg-muted)",
        "font-size": 11,
        "font-family": "var(--mono)",
      },
      `${z.fileCount ?? 0} files`,
    );
    g.append(rect, title, sub);

    const activate = () => {
      selectedZoneId = z.id;
      for (const node of svg.querySelectorAll("rect")) {
        node.setAttribute("stroke", "var(--border)");
        node.setAttribute("stroke-width", "1.4");
      }
      rect.setAttribute("stroke", hasViolation ? "var(--err)" : "var(--accent)");
      rect.setAttribute("stroke-width", "2");
      drawInspector();
    };
    g.addEventListener("click", activate);
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        activate();
      }
    });
    svg.appendChild(g);
  }

  wrap.appendChild(svg);
  card.appendChild(wrap);
  drawInspector();
  card.appendChild(inspector);
  return card;
}
