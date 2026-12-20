# ShuoweiFu.github.io — 三站点静态仓库

本仓库同时承载三个**互相隔离**的静态站点，构建产物都输出到 `dist/` 下，由同一个 GitHub Pages artifact 发布。旧的 DSH Theme Engine 网站（`/dsh-theme-engine/`）已按计划删除，重心转向壁纸引擎、液态玻璃引擎与灵动岛插件。


| 子路径 | 站点 | 源码目录 | 独立存储键 |
| --- | --- | --- | --- |
| `/dsh-wallpaper-engine/` | **DSH Wallpaper Engine** 官网 | [`dsh-wallpaper-engine/`](dsh-wallpaper-engine/README.md) | `we-site-theme` / `we-site-mode` |
| `/liquid-glass-js/` | **liquid-glass-js** 官网 | [`liquid-glass-js/`](liquid-glass-js/README.md) | `liquid-glass-site-theme` / `liquid-glass-site-mode` |
| `/dsh-live-island/` | **DSH Live Island** 官网 | [`dsh-live-island/`](dsh-live-island/README.md) | `dsh-live-island-site-theme` |

根路径 `/` 是一个指向三个站点的目录页。三个站点各自使用 `base: './'` 等价相对路径、独立 hash 路由、独立资源文件与独立 `localStorage` 键，互不影响。CI workflow 在 `main` 推送时构建并发布整个 `dist/`。

## 站点内容

### DSH Wallpaper Engine（`/dsh-wallpaper-engine/`）

来源仓库：[ShuoweiFu/DSH-Wallpaper-Engine](https://github.com/ShuoweiFu/DSH-Wallpaper-Engine)（从 DSH Theme Engine 提取的壁纸引擎核心）。

- `#/` 首页：定位、它解决什么问题、8 项核心能力、三类壁纸项目、三段接入代码、与 elysia395 对比摘要、三步上手
- `#/demo` 交互演示：**联动本机 Wallpaper Engine**（连接 `DSH-Wallpaper-Engine` 示例宿主 `npm run host`，读取真实库、视频 Range 流、WebWallGL 场景、网页沙箱镜像与真实 `POST /we/apply`）＋ **自定义上传本机缓存**（视频 / 网页文件夹或单 HTML / scene.pkg 或场景文件夹，IndexedDB 持久化 + Service Worker 虚拟路径，刷新后仍在）＋ 模拟示例、属性面板（fit / pan / flip / rate / volume / muted）与预设导入导出；**音域回响适配**（128 段频谱推送 / 合成谱兜底 / 网页壁纸自有属性面板 / 自带明暗开关）；**选中壁纸铺满整个网页**并启用自适应墨色（decideInk/glassTokens 写入全站变量，WCAG 7:1，手动锁定）；本机 WE / 本地上传壁纸预览缩略图；真实库大列表分页每次 24 项＋加载更多；开发者模式追加 state JSON 与操作日志
- `#/compare` 对比 elysia395：来源、形态、视频 / 网页 / 场景处理、玻璃与外观、额外装饰、音频、共存关系、许可的逐项对照，以及本仓库明确不做的部分
- `#/features` 特性与架构：可点击管线图、可筛选特性矩阵、三类项目处理表、WebWallGL 支持范围、属性表、18 条宿主路由、硬上限与安全约束（开发者模式追加模块来源映射）
- `#/docs` 技术文档：快速开始、宿主路由、三类壁纸项目、网页沙箱、WebWallGL、属性与预设、elysia 兼容、架构与提取映射、开发者附录、FAQ
- `#/changelog` 更新日志：v1.0.0 提取发布记录

### liquid-glass-js（`/liquid-glass-js/`）

来源仓库：[ShuoweiFu/liquid-glass-js](https://github.com/ShuoweiFu/liquid-glass-js)。内容保持不变（首页 / 交互演示 / 特性与管线 / 原理实验 / 技术文档 / 更新日志），根构建脚本仅同步为多子站模式。

### DSH Live Island（`/dsh-live-island/`）

来源仓库：[ShuoweiFu/DSH-Live-Island](https://github.com/ShuoweiFu/DSH-Live-Island)（从 DSH Theme Engine 提取的独立灵动岛插件）。

- 单文件静态页（无打包、无外部依赖）：首页 Hero + 可点击展开的**模拟演示**胶囊（标注「模拟演示 · 不连接本地 DSH」）、9 张核心能力卡片、灵动岛插件市场条目、`/mind` `/see` `/use` 斜杠命令与 mindmap 专属格式、三步上手与安装命令一键复制。
- 由 `npm run build:live-island`（`scripts/build-live-island.mjs`）把 `dsh-live-island/` 复制到 `dist/dsh-live-island/`；本地存储键独立为 `dsh-live-island-site-theme`。

## 本地开发与构建

要求 Node.js ≥ 20（CI 使用 Node 22）。

```bash
npm install
npm run dev:dsh-wallpaper-engine    # 壁纸引擎站点开发服务器
npm run dev:liquid-glass            # liquid-glass-js 站点开发服务器
npm run build:live-island           # 只复制灵动岛单页 → dist/dsh-live-island/
npm run build                       # 依次构建两个子站、复制灵动岛单页 + 生成根目录落地页 → dist/
npm run preview:dsh-wallpaper-engine
npm run preview:liquid-glass
npm run test:e2e:dsh-wallpaper-engine   # Playwright 冒烟测试
npm run test:e2e:liquid-glass
npm run build-storybook:dsh-wallpaper-engine
npm run build-storybook:liquid-glass
```

产物结构：

```text
dist/
├─ index.html                 三个站点的目录页
├─ .nojekyll
├─ dsh-wallpaper-engine/      /dsh-wallpaper-engine/
├─ liquid-glass-js/           /liquid-glass-js/
└─ dsh-live-island/           /dsh-live-island/
```

## 部署

推送到 `main` 后，`.github/workflows/deploy-pages.yml` 会执行 `npm ci && npm run build` 并发布整个 `dist/`。仓库 Settings → Pages 需选择 **GitHub Actions**。

## 本地存储隔离

| 站点 | 主题键 | 模式键 |
| --- | --- | --- |
| DSH Wallpaper Engine | `we-site-theme` | `we-site-mode` |
| liquid-glass-js | `liquid-glass-site-theme` | `liquid-glass-site-mode` |
| DSH Live Island | `dsh-live-island-site-theme` | —（单页仅主题切换） |

三个站点互不读取对方的键，也未使用 `dsh-site-*`（旧 DSH Theme Engine 站点已移除）。
