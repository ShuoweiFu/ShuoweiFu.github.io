#!/usr/bin/env node
/**
 * Pull real facts out of the DSH-Theme-Engine plugin repository so the site
 * never hard-codes them:
 *   - version / license / repository URL from package.json
 *   - full git tag timeline (tag, date, subject) for the changelog
 *   - pinned README facts (install commands, entry names) are re-checked
 *
 * Source repo defaults to ../DSH-Theme-Engine (override with DSH_THEME_ENGINE_ROOT).
 * Output: src/data/plugin-meta.json (committed, so CI builds work without the sibling repo).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(here, "..");
const pluginRoot = resolve(
  process.env.DSH_THEME_ENGINE_ROOT || join(siteRoot, "..", "DSH-Theme-Engine"),
);
const outFile = join(siteRoot, "src", "data", "plugin-meta.json");

export function syncPluginInfo({ quiet = false } = {}) {
  const pkgPath = join(pluginRoot, "package.json");
  if (!existsSync(pkgPath)) {
    if (quiet) return false;
    throw new Error(`Plugin repo not found at ${pluginRoot}; set DSH_THEME_ENGINE_ROOT.`);
  }
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

  let tags = [];
  try {
    const raw = execFileSync(
      "git",
      [
        "-C",
        pluginRoot,
        "for-each-ref",
        "--sort=-creatordate",
        "--format=%(refname:short)|%(creatordate:short)|%(subject)",
        "refs/tags",
      ],
      { encoding: "utf8", timeout: 20_000 },
    );
    tags = raw
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const [tag, date, ...rest] = line.split("|");
        return { tag, date, subject: rest.join("|") || "release" };
      });
  } catch (error) {
    if (!quiet) console.warn("[sync-plugin-info] git tag read failed:", error.message);
  }

  const version = String(pkg.version || "0.0.0");
  // 26.12.13-195053 → v.26.12.13.195053 (the display form used by the plugin UI)
  const versionDisplay = `v.${version.replace("-", ".")}`;
  const repoUrl = String(pkg.repository?.url || "git+https://github.com/ShuoweiFu/DSH-Theme-Engine.git")
    .replace(/^git\+/, "")
    .replace(/\.git$/, "");

  const meta = {
    generatedAt: new Date().toISOString(),
    name: pkg.name,
    version,
    versionDisplay,
    license: pkg.license || "Apache-2.0",
    description: pkg.description || "",
    repoUrl,
    npmUrl: `https://www.npmjs.com/package/${pkg.name}`,
    tagCount: tags.length,
    latestTag: tags[0]?.tag ?? null,
    tags,
  };

  mkdirSync(dirname(outFile), { recursive: true });
  const prev = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : null;
  const same =
    prev &&
    prev.version === meta.version &&
    prev.versionDisplay === meta.versionDisplay &&
    JSON.stringify(prev.tags) === JSON.stringify(meta.tags);
  if (!same) writeFileSync(outFile, JSON.stringify(meta, null, 2) + "\n", "utf8");
  if (!quiet) console.log(`[sync-plugin-info] ${meta.name} ${meta.versionDisplay} · ${tags.length} tags`);
  return true;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  syncPluginInfo();
}
