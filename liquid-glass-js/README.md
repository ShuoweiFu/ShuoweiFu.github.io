# liquid-glass-js 官网（`liquid-glass-js` 分支）

本目录是 **liquid-glass-js**（从 [DSH-Theme-Engine](https://github.com/ShuoweiFu/DSH-Theme-Engine) 提取的独立液态玻璃背景引擎）的项目网页，位于 `ShuoweiFu.github.io` 仓库的 `liquid-glass-js/` 子目录，与根目录的 DSH Theme Engine 官网**共存但完全隔离**。技术栈：Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui 风格组件。

> 子站内嵌了 `liquid-glass-js` 的 vendored 源码（`src/vendor/liquid-glass/`），网页上的交互演示与实验直接运行真实提取代码；DSH 站点代码不受影响。

## 页面与路由（Hash 路由）

| 路由 | 页面 | 内容 |
| --- | --- | --- |
| `#/` | 首页 | 定位、要解决的问题、8 项核心能力、三段接入代码、三步上手、运行环境 |
| `#/demo` | 交互演示 | 全网页固定液态玻璃画布背景 + 自适应墨色 glassTokens 驱动整页玻璃/文字变量；真实 liquid-glass-js 渲染器。背景默认连接本机 `DSH-Wallpaper-Engine` 宿主（`npm run host`）读取 WGC 实时帧（`/capture/state?target=foreground` + `/capture/frame.jpg`，和 DSH 插件同一套 `lg-capture.exe`，合成桌面 + 当前浏览器窗口下方所有其他窗口），失败时显示原因与面向所有访问者的 3 步开启说明，并自动回退 4 套自绘壁纸 / 上传图片；全部外观参数、8 种超分、2×2/4×4 SSAA（互斥）、WebGL2/WebGPU、导出状态 JSON 与实时读数；开发者模式额外显示管线阶段条、守卫日志、state JSON 与着色器源码 |
| `#/features` | 特性与管线 | 可点击的渲染管线图、可筛选特性矩阵（用户/开发者列）、超分与 SSAA 表、参数表、硬件档位与五层守卫、双后端对比 |
| `#/lab` | 原理实验 | EXP.01 自适应墨色、EXP.02 折射与霜密度、EXP.03 帧管线与性能守卫、EXP.04 FSR1 原理（CPU 近似）、EXP.05 **真实** `createUpscaler()` 超分与 SSAA 对比；另有后端对比与小测验 |
| `#/docs` | 技术文档 | 快速开始、配置与使用、渲染管线、超分与 SSAA、自适应墨色、性能与档位、双后端、API 速查、开发者附录、FAQ |
| `#/changelog` | 更新日志 | v1.1.0 WebGL2 迁移、v1.0.0 提取发布与上游基线（来源版本、条目均来自真实仓库事实） |

全局：

- **用户模式 ⇄ 开发者模式**：`localStorage` 持久化，支持 `?mode=dev` 与 `#/demo?mode=dev`；开发者模式展开代码、JSON、管线阶段、源码路径与守卫日志。
- **浅色 / 深色主题**：持久化，首屏无闪烁；纸白 + 墨黑 + 单一离子青强调色。
- **本地字体**（`@fontsource-variable/inter`、`@fontsource-variable/jetbrains-mono`），不请求外部 CDN。
- 动效基于 `motion/react` + Magic UI `BlurFade`，尊重 `prefers-reduced-motion`。

## 运行与构建

本子站点与 DSH 站点共用仓库根目录的 `node_modules` 与脚本，所有命令在**仓库根目录**执行：

```bash
npm install
npm run dev:liquid-glass          # 本地开发：http://localhost:5173（子站配置）
npm run build                     # 同时构建两个站点：dist/dsh-theme-engine/ 与 dist/liquid-glass-js/
npm run build:liquid-glass        # 只构建本子站 → dist/liquid-glass-js/
npm run preview:liquid-glass      # 预览子站生产构建
npm run test:e2e:liquid-glass     # Playwright 冒烟测试（需要已安装 Chromium）
npm run build-storybook:liquid-glass
```

`liquid-glass-js/vite.config.ts` 使用 `base: './'`，产物输出到 `../dist/liquid-glass-js/`，与 DSH 站点（`dist/dsh-theme-engine/`）按子路径完全隔离；`public/.nojekyll` 随构建复制。

## 部署到 GitHub Pages（双站点共存）

- 根目录 `npm run build` 产出的 `dist/` 同时包含 `dsh-theme-engine/`、`liquid-glass-js/` 与根目录落地页；`.github/workflows/deploy-pages.yml` 在 `main` 分支推送时构建并发布整个 `dist/`。
- 本分支名为 `liquid-glass-js`：合并到 `main` 后（或把 workflow 的 `on.push.branches` 临时改为 `[liquid-glass-js]` 触发预览部署）即可上线为 <https://shuoweifu.github.io/liquid-glass-js/>，不会影响 <https://shuoweifu.github.io/dsh-theme-engine/>。
- 两个站点使用各自的本地存储键（`liquid-glass-site-theme` / `liquid-glass-site-mode`），共享域名下互不覆盖设置。

## 说明：模拟与真实

- `#/demo` 与实验 EXP.05 运行的是 `src/vendor/liquid-glass/` 中的真实 `liquid-glass-js` 源码（WebGL2/WebGPU 渲染器、`createUpscaler()`）。
- EXP.01–04 为前端模拟或教学近似，页面内均标注了「Simulated / 模拟」及对应公式与源码路径。
- 背景默认来自本机桌面：在 Windows 10 1903+ 上用 Node.js 20+ 执行 `git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine && cd DSH-Wallpaper-Engine && npm run host`（零依赖，无需 `npm install`；已有仓库先 `git pull` 到包含 `/capture` 与 `target` 接口的新版），然后在演示页点重试并允许浏览器访问本地网络（首次会提示）。宿主通过 WGC 合成桌面与当前前台窗口（浏览器）下方的其他窗口；`target` 参数还支持 `auto` / `dsh` / `title:...` / `class:...` / `hwnd:...`。宿主关闭或失败时自动回退到自绘壁纸（极光 / 深海 / 纸墨 / 霓虹夜，Canvas2D 自绘，不引用外链图片）或上传图片。
