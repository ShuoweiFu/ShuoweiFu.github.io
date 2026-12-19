#!/usr/bin/env node
/**
 * Assemble the GitHub Pages artifact for the user site repo
 * (ShuoweiFu.github.io), so the site lives at
 *   https://shuoweifu.github.io/dsh-theme-engine/
 *
 *   dist/index.html            → root redirect to ./dsh-theme-engine/ (keeps hash)
 *   dist/.nojekyll
 *   dist/dsh-theme-engine/…    → the Vite build (base: './')
 */
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const siteDir = join(dist, "dsh-theme-engine");

if (!existsSync(join(siteDir, "index.html"))) {
  console.error("[postbuild] dist/dsh-theme-engine/index.html missing — run vite build first.");
  process.exit(1);
}

const redirect = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DSH Theme Engine</title>
    <meta http-equiv="refresh" content="0; url=./dsh-theme-engine/" />
    <link rel="canonical" href="https://shuoweifu.github.io/dsh-theme-engine/" />
    <script>
      // Keep the hash route when someone lands on the root with #/lab etc.
      location.replace("./dsh-theme-engine/" + location.search + location.hash);
    </script>
  </head>
  <body>
    <p><a href="./dsh-theme-engine/">进入 DSH Theme Engine 官网 →</a></p>
  </body>
</html>
`;

writeFileSync(join(dist, "index.html"), redirect, "utf8");
writeFileSync(join(dist, ".nojekyll"), "", "utf8");
console.log("[postbuild] dist/index.html → ./dsh-theme-engine/ · .nojekyll ready");
