#!/usr/bin/env node
/**
 * Assemble the GitHub Pages artifact for the user site repo
 * (ShuoweiFu.github.io). Three isolated sites coexist by sub-path:
 *
 *   dist/index.html                  → landing page linking all sites
 *   dist/.nojekyll
 *   dist/dsh-wallpaper-engine/…      → DSH Wallpaper Engine site  (https://shuoweifu.github.io/dsh-wallpaper-engine/)
 *   dist/liquid-glass-js/…           → liquid-glass-js site       (https://shuoweifu.github.io/liquid-glass-js/)
 *   dist/dsh-live-island/…           → DSH Live Island site       (https://shuoweifu.github.io/dsh-live-island/)
 *
 * The old DSH Theme Engine site (/dsh-theme-engine/) has been removed: this
 * repository now hosts the wallpaper engine, liquid-glass-js and the
 * single-file DSH Live Island landing page.
 * Each site is built with base: './' (the island page is plain relative HTML),
 * keeps its own hash routes, localStorage keys and asset chunks, so none can
 * affect the others.
 */
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const sites = [
  {
    dir: "dsh-wallpaper-engine",
    title: "DSH Wallpaper Engine",
    tagline: "把 Wallpaper Engine 壁纸带进任何 Web 界面。",
    desc: "从 DSH Theme Engine 提取的壁纸引擎核心：Steam / WE 库扫描、视频 / 网页 / 场景三类项目、WebWallGL 场景引擎、opaque-origin 沙箱与只读 elysia395 兼容。",
    tag: "WALLPAPER CORE",
  },
  {
    dir: "liquid-glass-js",
    title: "liquid-glass-js",
    tagline: "把一块会流动的玻璃放进任何网页。",
    desc: "从 DSH Theme Engine 提取的独立液态玻璃背景引擎：WebGL2 液态着色器、FSR1 超分、SSAA、自适应墨色与五层性能守卫。",
    tag: "GLASS ENGINE",
  },
  {
    dir: "dsh-live-island",
    title: "DSH Live Island",
    tagline: "藏在屏幕顶部的一块活灵动岛。",
    desc: "从 DSH Theme Engine 提取的独立灵动岛插件：会话状态、每核性能监控、/mind 思维导图、桌面 WebView2 悬浮岛与独立画板窗口。",
    tag: "LIVE ISLAND",
  },
];

for (const site of sites) {
  if (!existsSync(join(dist, site.dir, "index.html"))) {
    console.error(`[postbuild] dist/${site.dir}/index.html missing — run the site build first.`);
    process.exit(1);
  }
}

const cards = sites
  .map(
    (site) => `        <a class="card" href="./${site.dir}/">
          <span class="tag">${site.tag}</span>
          <h2>${site.title}</h2>
          <p class="tagline">${site.tagline}</p>
          <p class="desc">${site.desc}</p>
          <span class="go">进入 ${site.title} →</span>
        </a>`,
  )
  .join("\n");

const landing = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ShuoweiFu · 站点目录</title>
    <meta name="description" content="ShuoweiFu 的静态站点目录：DSH Wallpaper Engine、liquid-glass-js 与 DSH Live Island。" />
    <style>
      :root { color-scheme: light dark; --bg:#f7f8fa; --fg:#0b0d10; --muted:#5b6472; --line:#e5e7eb; --card:#ffffff; --accent:#0e7490; }
      @media (prefers-color-scheme: dark) { :root { --bg:#090b0e; --fg:#e8eaed; --muted:#9ca6b2; --line:#1c222a; --card:#0e1116; --accent:#22d3ee; } }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--fg); font-family: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; display: flex; flex-direction: column; justify-content: center; }
      main { width: 100%; max-width: 1020px; margin: 0 auto; padding: 56px 24px; }
      .mono { font-family: ui-monospace, "JetBrains Mono", Consolas, monospace; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: var(--accent); }
      h1 { margin: 12px 0 8px; font-size: clamp(28px, 4vw, 42px); letter-spacing: -0.03em; }
      .lead { margin: 0 0 36px; color: var(--muted); font-size: 15px; }
      .grid { display: grid; gap: 18px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
      .card { display: flex; flex-direction: column; gap: 10px; padding: 26px; border: 1px solid var(--line); border-radius: 18px; background: var(--card); color: inherit; text-decoration: none; transition: border-color .15s ease, transform .15s ease; }
      .card:hover, .card:focus-visible { border-color: var(--accent); transform: translateY(-2px); outline: none; }
      .tag { font-family: ui-monospace, "JetBrains Mono", Consolas, monospace; font-size: 10px; letter-spacing: .14em; color: var(--muted); }
      .card h2 { margin: 0; font-size: 22px; letter-spacing: -0.02em; }
      .tagline { margin: 0; font-weight: 500; }
      .desc { margin: 0; color: var(--muted); font-size: 13.5px; line-height: 1.7; flex: 1; }
      .go { margin-top: 8px; color: var(--accent); font-family: ui-monospace, "JetBrains Mono", Consolas, monospace; font-size: 12px; }
      footer { margin-top: 34px; color: var(--muted); font-family: ui-monospace, "JetBrains Mono", Consolas, monospace; font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; }
    </style>
  </head>
  <body>
    <main>
      <span class="mono">SITES / THREE ISOLATED BUILDS</span>
      <h1>三个站点，各自独立</h1>
      <p class="lead">每个站点都部署在自己的子路径下，拥有独立的资源、路由与本地存储键，互不影响。</p>
      <div class="grid">
${cards}
      </div>
      <footer>© ShuoweiFu · GitHub Pages · static builds · relative base</footer>
    </main>
  </body>
</html>
`;

writeFileSync(join(dist, "index.html"), landing, "utf8");
writeFileSync(join(dist, ".nojekyll"), "", "utf8");
console.log("[postbuild] dist/index.html → landing (dsh-wallpaper-engine + liquid-glass-js + dsh-live-island) · .nojekyll ready");
