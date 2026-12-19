# DSH Live Island 官网（`dsh-live-island` 分支）

本目录是 **DSH Live Island**（从 DSH Theme Engine 提取的独立灵动岛插件，仓库：<https://github.com/ShuoweiFu/DSH-Live-Island>）的项目网页，位于 `ShuoweiFu.github.io` 仓库的 `dsh-live-island/` 子目录，与本仓库的 DSH Wallpaper Engine 官网（`dsh-wallpaper-engine/`）、`liquid-glass-js/` 子站**共存但完全隔离**。

- **技术栈**：单文件静态 HTML/CSS/JS（无打包、无外部依赖、无 CDN 字体），输出到 `dist/dsh-live-island/`，使用 `base: './'` 等价的相对引用，部署在 <https://shuoweifu.github.io/dsh-live-island/>。
- **隔离**：本地存储键为 `dsh-live-island-site-theme`（主题切换），与 `dsh-site-*` / `liquid-glass-site-*` 互不覆盖。
- **内容**（均来自 DSH-Live-Island 仓库真实实现，见其 `README.md` 与 `docs/DETAIL.md`）：
  - 模拟演示胶囊（页面内标注「模拟演示 · 不连接本地 DSH」，可点击展开 / 收起）；
  - 核心能力 9 张卡片（岛投影、性能监控每核、桌面 WebView2 岛、`/mind` `/see` `/use`、画板独立窗口、材质与浅/深主题、动画让路、同一份 UI 两个宿主、八种语言）；
  - 灵动岛插件市场条目；
  - 斜杠命令与 mindmap 专属格式；
  - 三步上手、安装命令（一键复制）、构建与测试命令、与 DSH Theme Engine 共存的说明。
- **浅色 / 深色**：纸白 `#F7F8FA` + 墨黑 `#0B0D10` + 离子青 `#0891B2`；`localStorage` 持久化，`prefers-color-scheme` 兜底，首屏无闪烁；尊重 `prefers-reduced-motion`。

## 构建与部署

所有命令在**仓库根目录**执行：

```bash
npm run build:live-island   # 只复制本子站 → dist/dsh-live-island/
npm run build               # 同时构建三个站点：dsh-wallpaper-engine / liquid-glass-js / dsh-live-island + 根目录落地页
```

`npm run build` 产出的 `dist/` 同时包含三个站点与根目录目录页（`scripts/postbuild.mjs` 会检查三份 `index.html` 都存在）。`.github/workflows/deploy-pages.yml` 只在 `main` 分支推送时发布整个 `dist/`；本分支（`dsh-live-island`）合并到 `main` 后即可上线为 <https://shuoweifu.github.io/dsh-live-island/>，不会影响其它站点。

## 说明

- 页面上的灵动岛外观是纯 CSS 绘制的**模拟演示**，不连接本地 DSH，也不冒充真实采集数据。
- 版本号 `v0.1.0` 对应 DSH-Live-Island 仓库 `package.json` 的版本。
