# DSH Wallpaper Engine 官网（`dsh-wallpaper-engine/` 子站点）

本目录是 **DSH Wallpaper Engine**（从 [DSH Theme Engine](https://github.com/ShuoweiFu/DSH-Theme-Engine) 提取的壁纸引擎核心，仓库 [ShuoweiFu/DSH-Wallpaper-Engine](https://github.com/ShuoweiFu/DSH-Wallpaper-Engine)）的项目网页，位于 `ShuoweiFu.github.io` 仓库的独立子目录，与 `liquid-glass-js/` 子站点共存但完全隔离。技术栈：Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui 风格组件。

> 本分支同时按计划删除了旧的 DSH Theme Engine 官网（`/dsh-theme-engine/`）。根路径 `/` 是一个指向 `dsh-wallpaper-engine/` 与 `liquid-glass-js/` 两个站点的目录页。

## 页面与路由（Hash 路由）

| 路由 | 页面 | 内容 |
| --- | --- | --- |
| `#/` | 首页 | 定位、它解决什么问题、8 项核心能力、三类壁纸项目处理、三段接入代码、与 elysia395 对比摘要、三步上手、运行环境 |
| `#/demo` | 交互演示 | **联动本机 + 本地缓存 + 模拟示例**（本机联动面板为人话 3 步指引；音域回响支持 128 段频谱 / 自带明暗开关 / 网页自有属性面板；大库每次只渲染 24 项并可「加载更多」）：① 连接本机 `DSH-Wallpaper-Engine` 示例宿主（`npm run host` → `http://127.0.0.1:18787/wallpaper-engine`，CORS 已开启），读取真实 WE 库，视频 `/media` Range 流、场景 WebWallGL 实时渲染、网页 `/web/open` 沙箱镜像、真实 `POST /we/apply` 切换壁纸；② 自定义上传视频 / 网页（单 HTML 或文件夹）/ 场景（scene.pkg 或 scene.json 文件夹），写入本机 IndexedDB（`dsh-we-local`）刷新后仍在，网页与场景经 Service Worker `./__local/` 虚拟路径提供（场景由真实 WebWallGL 渲染）；③ 模拟示例保留并标注 Simulated；选中壁纸固定铺满整个网页背景，页面按 24×24 采样 + decideInk()/glassTokens() 自适应墨色（目标 7:1，写入全站 CSS 变量，可手动锁定）；本机 WE 预览经 CORS /we/preview 缓存缩略图，本地上传自动生成视频抽帧 / 场景首帧 / 网页 preview 缩略图；属性面板、预设与 JSON 导入导出全部可用 |
| `#/compare` | 对比 elysia395 | 与 [elysia395/dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine) 的 12 维度逐项对比表（来源、形态、视频 / 网页 / 场景处理、玻璃 / 外观、额外装饰、壁纸库、音频、与 Theme Engine 的关系、许可）以及本仓库明确不做的部分 |
| `#/features` | 特性与架构 | 可点击管线图（扫描 → 状态 → 分流 → 内容管线 → 属性 / 应用）、可筛选特性矩阵（用户 / 开发者列）、三类项目处理表、WebWallGL 支持范围与边界、属性参数表、18 条宿主路由表、硬上限与 6 条安全约束；开发者模式追加模块与提取来源映射 |
| `#/docs` | 技术文档 | 快速开始、宿主路由、三类壁纸项目、网页壁纸沙箱、WebWallGL、属性 / 预设 / 本地媒体、elysia395 兼容、架构与提取映射（dev）、开发者附录（devOnly：响应示例、preflight 报告、WWGL Player 选项）、FAQ |
| `#/changelog` | 更新日志 | v1.0.0 提取发布记录（条目来自真实提取内容与测试） |

全局：

- **用户模式 ⇄ 开发者模式**：`localStorage["we-site-mode"]` 持久化，支持 `?mode=dev` / `#/demo?mode=dev`。
- **浅色 / 深色主题**：`localStorage["we-site-theme"]`，首屏内联脚本应用，无闪烁。
- 本地字体（`@fontsource-variable/inter`、`@fontsource-variable/jetbrains-mono`），不请求外部 CDN；壁纸缩略图与预览画面全部由本站 Canvas2D 程序化自绘，不引用外链图片。

## 运行与构建

与 `liquid-glass-js/` 子站点共用仓库根目录的 `node_modules` 与脚本，所有命令在**仓库根目录**执行：

```bash
npm install
npm run dev:dsh-wallpaper-engine          # 本地开发服务器（端口见 vite 配置，默认 5173）
npm run build                             # 同时构建两个站点：dist/dsh-wallpaper-engine/ 与 dist/liquid-glass-js/
npm run build:dsh-wallpaper-engine        # 只构建本子站 → dist/dsh-wallpaper-engine/
npm run preview:dsh-wallpaper-engine      # 预览子站生产构建
npm run test:e2e:dsh-wallpaper-engine     # Playwright 冒烟测试（端口 5175）
npm run build-storybook:dsh-wallpaper-engine
```

`dsh-wallpaper-engine/vite.config.ts` 使用 `base: './'`，产物输出到 `../dist/dsh-wallpaper-engine/`；`public/.nojekyll` 随构建复制。

## 部署

- 推送到 `main` 后，`.github/workflows/deploy-pages.yml` 执行 `npm ci && npm run build` 并发布整个 `dist/`：`/dsh-wallpaper-engine/`、`/liquid-glass-js/` 与根目录落地页。
- 站点地址：<https://shuoweifu.github.io/dsh-wallpaper-engine/>（与 <https://shuoweifu.github.io/liquid-glass-js/> 隔离，`/dsh-theme-engine/` 已删除）。
- 本地存储键：主题 `we-site-theme`、模式 `we-site-mode`，不与 `liquid-glass-site-*` 冲突。

## 说明：模拟与真实

- 交互演示是**前端模拟（Simulated）**：库项目、缩略图、`/we` 与 `/wwgl/manifest` 响应、操作日志均在浏览器内生成，不连接本机 Wallpaper Engine。
- 真实引擎源码、宿主路由与 13 项单元测试位于 <https://github.com/ShuoweiFu/DSH-Wallpaper-Engine>；页面上的文件路径与行为描述均来自该仓库源码。
