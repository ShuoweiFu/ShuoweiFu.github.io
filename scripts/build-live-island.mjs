#!/usr/bin/env node
/**
 * Copy the isolated DSH Live Island landing page (dsh-live-island/) into the
 * Pages artifact at dist/dsh-live-island/.
 *
 * It is a single self-contained HTML file (no bundler, no external requests,
 * relative assets only) so it coexists with the two Vite sites under the same
 * GitHub Pages origin while keeping its own localStorage key
 * (`dsh-live-island-site-theme`).
 */
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "dsh-live-island");
const to = join(root, "dist", "dsh-live-island");

if (!existsSync(join(from, "index.html"))) {
  console.error("[build-live-island] dsh-live-island/index.html missing.");
  process.exit(1);
}

rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(from, to, {
  recursive: true,
  filter: (source) => !source.endsWith("README.md"),
});
console.log("[build-live-island] dsh-live-island/ → dist/dsh-live-island/");
