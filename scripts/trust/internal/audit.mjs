import fs from "node:fs";
import path from "node:path";
import {
  evaluateBoundaryViolations,
  extractImportSpecifiers,
  fileMatchesZone,
  loadBoundaries,
  matchesAnyGlob,
  matchesPublicEntry,
  resolveRelativeImportPath,
} from "./policy.mjs";

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  ".tmp",
  "dist",
  "build",
  "coverage",
  "vendor",
  "target",
]);

const CODE_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".ts", ".mts", ".cts", ".jsx", ".tsx", ".py"]);
const TEST_FILE_REGEX =
  /(?:^|\/)(?:tests?|fixtures?|__tests__|mocks?)(?:\/|$)|\.(?:test|spec|compile)\.[jtcm]?[jt]sx?$/i;

function collectCodeFiles(dir, rootDir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collectCodeFiles(path.join(dir, entry.name), rootDir, out);
    } else if (entry.isFile() && CODE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(rootDir, full).split(path.sep).join("/");
      out.push({ full, rel });
    }
  }
  return out;
}

function analyzeShallowModule(rel, content, thresholds) {
  const base = path.posix.basename(rel);
  if (/^index\.|^types\./i.test(base) || TEST_FILE_REGEX.test(rel)) return null;

  const lines = content.split(/\r?\n/);
  let exportCount = 0;
  let implLines = 0;
  let passthroughWrappers = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) {
      continue;
    }
    if (!trimmed.startsWith("import ") && !trimmed.startsWith("export ")) {
      implLines++;
    }
    if (/^export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|class)\b/.test(trimmed)) {
      exportCount++;
    } else if (/^export\s*\{/.test(trimmed) && !/^export\s+type\s*\{/.test(trimmed)) {
      const inner = trimmed.match(/^export\s*\{([^}]+)\}/);
      if (inner) {
        exportCount += inner[1].split(",").filter((s) => s.trim()).length;
      }
    }
    if (/^export\s+(?:const|function)\s+\w+[^=]*=>\s*[a-zA-Z0-9_$.]+\([^)]*\)\s*;?$/.test(trimmed)) {
      passthroughWrappers++;
    }
  }

  const maxExports = thresholds?.maxExportsPerShallowFile ?? 8;
  const minRatio = thresholds?.minImplLinesPerExport ?? 6;
  if (exportCount >= maxExports && implLines / Math.max(1, exportCount) < minRatio) {
    return {
      file: rel,
      exportCount,
      implLines,
      reason: `High export surface (${exportCount} exports for ${implLines} implementation lines)`,
    };
  }
  if (passthroughWrappers >= 3) {
    return {
      file: rel,
      exportCount,
      implLines,
      reason: `Contains ${passthroughWrappers} single-expression pass-through wrapper exports`,
    };
  }
  return null;
}

const GARDENING_PATTERNS = [
  {
    id: "suppression",
    commentOnly: true,
    regex: /(?:\beslint-disable\b|@ts-ignore\b|@ts-expect-error\b|#\s*type:\s*ignore\b)/,
  },
  {
    id: "workaround-todo",
    commentOnly: true,
    regex: /\b(?:TODO\((?:hack|temp|workaround)\)|FIXME\b|XXX\b)/i,
  },
  {
    id: "zero-delay-timer",
    commentOnly: false,
    regex: /\bsetTimeout\s*\([^,]+,\s*0\s*\)/,
  },
];

function isCommentLine(trimmedLine) {
  return (
    trimmedLine.startsWith("//") ||
    trimmedLine.startsWith("/*") ||
    trimmedLine.startsWith("*") ||
    trimmedLine.startsWith("#")
  );
}

/**
 * Scans a repository for `.agents/boundaries.json` violations, shallow modules, stale workarounds, and single-pass zone topology.
 */
export function runArchitectureAudit({ cwd = process.cwd() } = {}) {
  const rootDir = path.resolve(cwd);
  const { present: boundariesPresent, boundaries } = loadBoundaries(rootDir);
  const files = collectCodeFiles(rootDir, rootDir);
  const thresholds = boundaries?.shallowModuleThresholds ?? {
    maxExportsPerShallowFile: 8,
    minImplLinesPerExport: 6,
  };

  const boundaryViolations = [];
  const bannedHits = [];
  const shallowModules = [];
  const gardeningHits = [];

  const declaredZoneEntries = boundaries?.zones && typeof boundaries.zones === "object"
    ? Object.entries(boundaries.zones)
    : [];
  const zoneBuckets = new Map(
    declaredZoneEntries.map(([id, spec]) => [
      id,
      { id, label: typeof spec?.label === "string" && spec.label ? spec.label : id, fileCount: 0, files: [] },
    ]),
  );
  const edgeMap = new Map();
  const importRules = Array.isArray(boundaries?.importRules) ? boundaries.importRules : [];

  const classifyZones = (relPath) => {
    const matched = [];
    for (const [zoneId, zoneSpec] of declaredZoneEntries) {
      if (fileMatchesZone(relPath, zoneSpec)) matched.push(zoneId);
    }
    return matched;
  };

  const findViolatingRule = (fromZone, fromRel, resolvedTarget, toZone) => {
    for (const rule of importRules) {
      if (Array.isArray(rule.allowPaths) && matchesAnyGlob(fromRel, rule.allowPaths)) continue;
      const matchesFrom = rule.from
        ? fromZone === rule.from || (boundaries.zones?.[rule.from] && fileMatchesZone(fromRel, boundaries.zones[rule.from]))
        : true;
      if (!matchesFrom) continue;
      const forbidden = Array.isArray(rule.forbidImportFrom) ? rule.forbidImportFrom : [];
      if (!forbidden.includes(toZone)) continue;
      const targetZone = boundaries.zones?.[toZone];
      const publicEntries = targetZone?.publicEntry ?? [];
      if (resolvedTarget && publicEntries.some((entry) => matchesPublicEntry(resolvedTarget, entry))) {
        continue;
      }
      return rule;
    }
    return null;
  };

  for (const { full, rel } of files) {
    const content = fs.readFileSync(full, "utf8");
    const isTest = TEST_FILE_REGEX.test(rel);
    const imports = boundaries ? extractImportSpecifiers(content) : [];

    if (boundaries) {
      const fromZones = classifyZones(rel);
      for (const zId of fromZones) {
        const bucket = zoneBuckets.get(zId);
        bucket.fileCount += 1;
        if (bucket.files.length < 100) bucket.files.push(rel);
      }

      if (fromZones.length > 0 && imports.length > 0) {
        for (const imp of imports) {
          const resolved = resolveRelativeImportPath(rel, imp.specifier);
          if (!resolved) continue;
          const toZones = classifyZones(resolved);
          for (const fromZone of fromZones) {
            for (const toZone of toZones) {
              if (fromZone === toZone) continue;
              const violatedRule = findViolatingRule(fromZone, rel, resolved, toZone);
              const key = `${fromZone}->${toZone}::${violatedRule ? violatedRule.id || "violation" : "ok"}`;
              let edge = edgeMap.get(key);
              if (!edge) {
                edge = {
                  from: fromZone,
                  to: toZone,
                  count: 0,
                  violated: Boolean(violatedRule),
                  ruleId: violatedRule?.id ?? null,
                  samples: [],
                };
                edgeMap.set(key, edge);
              }
              edge.count += 1;
              if (edge.samples.length < 15) {
                edge.samples.push({ file: rel, line: imp.line, target: resolved });
              }
            }
          }
        }
      }

      for (const hit of evaluateBoundaryViolations({
        relPath: rel,
        content,
        boundaries,
        preExtractedImports: imports,
      })) {
        if (hit.kind === "banned") {
          bannedHits.push({ file: rel, detail: hit.detail });
        } else {
          boundaryViolations.push({ file: rel, detail: hit.detail });
        }
      }
    }

    const shallow = analyzeShallowModule(rel, content, thresholds);
    if (shallow) {
      shallowModules.push(shallow);
    }

    if (!isTest) {
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const trimmedLine = lines[i].trim();
        const isComment = isCommentLine(trimmedLine);
        for (const gp of GARDENING_PATTERNS) {
          if (gp.commentOnly && !isComment) continue;
          if (gp.regex.test(lines[i])) {
            gardeningHits.push({
              id: gp.id,
              file: rel,
              line: i + 1,
              snippet: trimmedLine.slice(0, 120),
            });
            break;
          }
        }
      }
    }
  }

  return {
    ok: boundaryViolations.length === 0 && bannedHits.length === 0,
    cwd: rootDir,
    boundariesPresent,
    boundaryViolations,
    bannedHits,
    shallowModules,
    gardeningHits,
    topology: {
      zones: [...zoneBuckets.values()],
      edges: [...edgeMap.values()].sort((a, b) => Number(b.violated) - Number(a.violated) || b.count - a.count),
    },
    summary: {
      filesScanned: files.length,
      boundaryViolations: boundaryViolations.length,
      bannedHits: bannedHits.length,
      shallowModules: shallowModules.length,
      gardeningHits: gardeningHits.length,
    },
  };
}
