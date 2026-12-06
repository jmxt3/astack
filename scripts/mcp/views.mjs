export const VIEWS = [
  {
    id: "pr-dossier",
    title: "AStack PR Dossier",
    resourceName: "AStack PR Dossier Card",
    description: "Interactive Blast-Radius Risk Tier, Guided Reading clusters, and PR verifier findings card.",
    resourceUri: "ui://astack/pr-dossier.html",
    entry: "pr-dossier.js",
    fileName: "pr-dossier.html",
    prefersBorder: true,
    staticExport: true,
  },
  {
    id: "arch-audit",
    title: "AStack Architecture Audit",
    resourceName: "AStack Architecture Audit Card",
    description: "Interactive boundaries, banned patterns, shallow modules, and gardening audit card.",
    resourceUri: "ui://astack/arch-audit.html",
    entry: "arch-audit.js",
    fileName: "arch-audit.html",
    prefersBorder: true,
    staticExport: true,
  },
  {
    id: "tla-viewer",
    title: "AStack TLA+ Viewer",
    resourceName: "AStack TLA+ Formal Spec Viewer",
    description: "Custom TLA+ state, invariant outline, and editor view for .tla specifications.",
    resourceUri: "ui://astack/tla-viewer.html",
    entry: "tla-viewer.js",
    fileName: "tla-viewer.html",
    prefersBorder: false,
    staticExport: false,
  },
  {
    id: "proof-viewer",
    title: "AStack Proof Viewer",
    resourceName: "AStack Portable Proof Viewer",
    description: "Verifies SHA-256 integrity and renders portable .astack-proof PR dossier snapshots.",
    resourceUri: "ui://astack/proof-viewer.html",
    entry: "views/proof-viewer.js",
    fileName: "proof-viewer.html",
    prefersBorder: true,
    staticExport: false,
  },
  {
    id: "doctor",
    title: "AStack Workspace Doctor",
    resourceName: "AStack Workspace Doctor Card",
    description: "Inline workspace diagnostics and optional repo policy scaffolding card.",
    resourceUri: "ui://astack/doctor.html",
    entry: "views/doctor.js",
    fileName: "doctor.html",
    prefersBorder: true,
    staticExport: false,
  },
  {
    id: "trust",
    title: "AStack Trust Status",
    resourceName: "AStack Trust & Pipeline Card",
    description: "Inline Earned Trust matrix, receipt freshness, and Auto Mode status card.",
    resourceUri: "ui://astack/trust.html",
    entry: "views/trust.js",
    fileName: "trust.html",
    prefersBorder: true,
    staticExport: false,
  },
  {
    id: "intent",
    title: "AStack Intent Card",
    resourceName: "AStack Pre-Write Intent Card",
    description: "Inline pre-write Intent Card showing declared scope, assumptions, edge cases, and rollback plan.",
    resourceUri: "ui://astack/intent.html",
    entry: "views/intent.js",
    fileName: "intent.html",
    prefersBorder: true,
    staticExport: false,
  },
  {
    id: "control-tower",
    title: "AStack Control Tower",
    resourceName: "AStack Global Control Tower",
    description: "Full-page multi-repo Earned Trust dashboard, hash-chain health inspector, and L0-L3 matrix.",
    resourceUri: "ui://astack/control-tower.html",
    entry: "views/control-tower.js",
    fileName: "control-tower.html",
    prefersBorder: false,
    staticExport: false,
  },
  {
    id: "workbench",
    title: "AStack Workbench",
    resourceName: "AStack Side-Panel Workbench",
    description: "Live aux_pane workbench combining the 6-stage pipeline rail, PR findings, boundaries topology, and doctor status.",
    resourceUri: "ui://astack/workbench.html",
    entry: "views/workbench.js",
    fileName: "workbench.html",
    prefersBorder: false,
    staticExport: false,
  },
];

export function getViewById(id) {
  return VIEWS.find((v) => v.id === id) ?? null;
}

export function getViewByUri(uri) {
  return VIEWS.find((v) => v.resourceUri === uri) ?? null;
}

export function buildUiResourcesFromViews(views = VIEWS) {
  return views.map((view) => ({
    uri: view.resourceUri,
    name: view.resourceName,
    description: view.description,
    mimeType: "text/html;profile=mcp-app",
    fileName: view.fileName,
    viewId: view.id,
    _meta: { ui: { prefersBorder: view.prefersBorder } },
  }));
}
