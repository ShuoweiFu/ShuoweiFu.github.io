# DSH Theme Engine 官网（GitHub Pages 静态站）

> **多站点共存说明**：本仓库同时承载**互相隔离**的静态站点，构建都输出在 `dist/` 下，由同一个 GitHub Pages artifact 发布：
>
> | 子路径 | 站点 | 源码 | 说明 |
> | --- | --- | --- | --- |
> | `/dsh-theme-engine/` | DSH Theme Engine 官网 | 仓库根目录（本 README） | 保持原样，不改动 |
> | `/liquid-glass-js/` | liquid-glass-js 官网 | `liquid-glass-js/` 子目录（[说明](liquid-glass-js/README.md)） | 从 DSH Theme Engine 提取的独立液态玻璃背景引擎站点 |
> | `/dsh-live-island/` | DSH Live Island 官网 | `dsh-live-island/` 子目录（[说明](dsh-live-island/README.md)） | 从 DSH Theme Engine 提取的独立灵动岛插件站点（单文件静态页） |
>
> 根路径 `/` 是一个指向各站点的目录页。各站点使用 `base: './'` 等价相对路径、独立的 `localStorage` 键（`dsh-site-*`、`liquid-glass-site-*` 与 `dsh-live-island-site-*`）与独立资源文件，互不影响。`npm run build` 会依次构建三者（`vite build` → 根站点；`npm run build:liquid-glass` → `dist/liquid-glass-js/`；`npm run build:live-island` → 复制 `dsh-live-island/` 到 `dist/dsh-live-island/`），`scripts/postbuild.mjs` 生成根落地页并检查各份产物。`dsh-live-island` 分支只新增 `dsh-live-island/` 与对应构建复制脚本，不改写其它站点代码。

DSH-Theme-Engine（`dsh-theme-engine`）的 GitHub Pages 官方网站：Vite + React 19 + TypeScript + Tailwind CSS v4，全静态、无后端、Hash 路由，支持浅色/深色主题与「用户模式 ⇄ 开发者模式」双信息密度切换。

> 事实来源：`D:\Deepseek\DSH-Theme-Engine` 仓库的 `README.md`、`docs/DETAIL.md`、`package.json`、`index.js`、`host/*.js`、`client/src/*.js`、`locale/*.json`、`tests/*.mjs` 与 git tag。网站上的版本号、tag 时间线与源码路径都来自该仓库；实时模拟的玻璃直接运行插件的原版着色器与纯函数（verbatim 复制，见 `scripts/sync-plugin-code.mjs`），其余数值与原理实验数据由前端生成并明确标注「模拟演示 / Simulated」。

> 线上地址：<https://shuoweifu.github.io/dsh-theme-engine/> · 仓库：<https://github.com/ShuoweiFu/ShuoweiFu.github.io>

## 运行

要求 Node.js ≥ 20（CI 使用 Node 22）。

```powershell
npm install
npm run dev          # 本地开发：http://localhost:5173
npm run build        # tsc -b && vite build → dist/
npm run preview      # 预览生产构建
```

其他脚本：

| 命令 | 作用 |
| --- | --- |
| `npm run sync:plugin` | 从 `../DSH-Theme-Engine`（或环境变量 `DSH_THEME_ENGINE_ROOT`）同步：① `package.json` 与 `git tag` → `src/data/plugin-meta.json`；② `client/src/08-shaders.js` 的 3 段 GLSL、`01-bootstrap.js` 的 `classifyGpu()`、`05-ink.js` 的 `decideInk/linearize/relativeLum/encodeLum` → `src/components/simulation/plugin-code.generated.ts`（逐字复制） |
| `npm run lint` | oxlint |
| `npm run storybook` / `npm run build-storybook` | 组件故事（Storybook 11 + react-vite） |
| `npm run test:e2e` | Playwright 冒烟测试（需先 `npx playwright install chromium`） |

`vite.config.ts` 在 `buildStart` 时会尝试自动刷新 `src/data/plugin-meta.json` 与 `plugin-code.generated.ts`（找不到插件仓库时静默跳过）。这两个生成文件都已随仓库提交，因此 CI 不需要旁边有插件仓库；插件发新版本或改了着色器后，本地运行一次 `npm run sync:plugin` 并提交即可。

## 站点结构

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `#/` | 首页 | Hero（程序化折射网格背景，可暂停）、它解决什么问题、8 张核心能力卡、五个入口交互预览、三步上手 |
| `#/simulation` | 实时模拟 | 直接复用插件原版 GLSL（`client/src/08-shaders.js`，verbatim 复制）：13-tap 泊松高斯模糊预通道、域扭曲 / 涟漪 / 色散 / 焦散 / 扫光、饱和度 / 压暗；4 套自绘壁纸 + 本机图片上传、可拖拽/缩放玻璃面板、插件 `decideInk()` 自适应墨色、动态分辨率与按需挂起、FPS 与帧时间曲线；开发者模式追加管线阶段条、守卫日志、state JSON、原版着色器源码 |
| `#/features` | 产品细节 | 五个入口详情、SVG/CSS 渲染管线图（可点节点）、可筛选特性矩阵、硬件档位表、五层性能守卫、双后端、遮挡合成、FSR1/SSAA、八种语言、dsh-claude-style 共存、CSS 设置页示意 |
| `#/lab` | 原理实验 | 6 个可交互实验：自适应墨色、折射与霜密度分屏、帧管线与性能守卫、被遮挡窗口合成、FSR1 超分对比、128 段音频频谱；加分项：双后端能力对比表 + 3 题小测验 |
| `#/docs` | 技术文档 | 左侧目录 + 右侧正文（移动端顶部选择器）：快速开始、架构、路由与原生助手、配置与使用、开发与构建、FAQ；开发者模式展开开发章节并显示开发者附录（状态 JSON、路由响应、事件流） |
| `#/changelog` | 更新日志 | 由插件仓库 `git tag`（tag 名 / 日期 / 提交主题）生成的时间线，不编造条目 |

全局交互：

- 顶栏「用户模式 ⇄ 开发者模式」切换：状态存 `localStorage["dsh-site-mode"]`；也可用 `?mode=dev`、`#/xxx?mode=dev` 直达；`Alt + M` 切换；开发者模式下 `?` 打开快捷键面板（含「复制给 AI 的调试信息」按钮，导出当前实验参数 JSON）。
- 浅色 / 深色切换：存 `localStorage["dsh-site-theme"]`，`index.html` 内联脚本在首帧前应用，避免闪烁。
- 两种模式共享同一套组件与数据源，只由 `useMode()` 控制信息密度；切换不会丢失当前路由与实验状态。

## 目录

```text
src/
├─ App.tsx                  Hash 路由、懒加载页面、滚动恢复、Page 过渡
├─ main.tsx                 本地字体（@fontsource-variable/inter、jetbrains-mono）与入口
├─ index.css                设计 token（纸白 / 墨黑 / 离子青、发丝线、网格、噪点、圆角）
├─ lib/
│  ├─ router.tsx            自写 hash 路由（parseHash / navigate / Link / buildHref）
│  ├─ mode.tsx              useMode()：用户 / 开发者模式 + Alt+M + URL 直达
│  ├─ theme.tsx             useTheme()：浅 / 深主题持久化
│  ├─ contrast.ts           WCAG 亮度、对比度、墨色决策（原理实验用）
│  ├─ lab-store.ts          实验参数快照（调试信息导出）
│  └─ hooks.ts              useCopy / useMediaQuery / usePageVisible…
├─ data/
│  ├─ plugin-meta.json      由 sync-plugin-info.mjs 生成：版本、许可证、75 个 tag
│  ├─ site.ts               首页内容、档位、五层守卫、后端、语言、超分模式…
│  ├─ features.ts           五个入口、特性矩阵、渲染管线节点
│  ├─ docs.ts               技术文档结构化内容
├─ components/
│  ├─ ui/                   shadcn/ui 风格封装（button、dialog、slider、select、switch、tooltip、tabs、collapsible、badge、sonner、blur-fade）
│  ├─ layout/               Header（含 ModeSwitch）、Footer、ThemeToggle、DevHelp
│  ├─ common/               CodeBlock、CopyButton、ExperimentCard、GlassPanel、PipelineDiagram、StatReadout、Segmented、Reveal…
│  ├─ home/                 HeroCanvas、EntryTabs（五个入口 CSS 示意）
│  ├─ simulation/           plugin-code.generated.ts（插件着色器与纯函数 verbatim）、plugin-port.ts（硬件探测/预设/token 公式/measureInk 适配）、sim-engine.ts（移植 client/src/10-webgl.js 的模糊预通道与主通道 + Canvas2D 回退）、wallpapers.ts、SimulationView、FpsSparkline
│  └─ lab/                  InkLab、FrostSplitLab、FrameGuardLab、OcclusionLab、FsrLab、SpectrumLab、DevExportButton
├─ pages/                   HomePage、SimulationPage（懒加载）、FeaturesPage、LabPage（懒加载）、DocsPage、ChangelogPage
└─ stories/                 GlassPanel、ModeSwitch、ExperimentCard、StatReadout、CodeBlock 的 Storybook stories
scripts/sync-plugin-info.mjs  从插件仓库同步版本与 tag 时间线
scripts/sync-plugin-code.mjs  把插件着色器与纯函数原样复制到 plugin-code.generated.ts
e2e/smoke.spec.ts             Playwright 冒烟测试
.github/workflows/deploy-pages.yml  GitHub Pages 部署工作流
```

## 模拟演示（Simulated）数据说明

以下内容**不是**插件真实运行结果，全部在浏览器内由前端计算或按公开公式近似，并在界面上标注「模拟演示 / Simulated」：

- **实时模拟**：玻璃部分运行的是**插件真实代码**——三段 GLSL（`VERTEX_SHADER` / `FRAGMENT_SHADER` / `BLUR_FRAGMENT_SHADER`）与 `client/src/08-shaders.js` 逐字一致；一次性 13-tap 泊松高斯模糊预通道（1–4 遍 ping-pong）、主通道 uniforms 与参数（域扭曲 0.05·flow、涟漪 0.012·flow、色散 0.004、焦散 0.22·flow、扫光 0.03·flow、饱和度、压暗）、动态分辨率（`SCALES = [1, 0.8, 0.65, 0.5]`，rAF gap > 34 ms 连续 10 个慢帧降档 / < 21.6 ms 连续 300 帧升档）、flow ≤ 0.02 时 1.5 s 按需挂起、DPR 上限 1.5、墨色决策 `decideInk()` / 显卡分类 `classifyGpu()` 都按 `client/src/10-webgl.js`、`05-ink.js`、`01-bootstrap.js` 移植或原样调用；霜面 / 着色 / 压暗的 token 公式取自 `client/src/03-settings.js` 的 `glassTokens()`；默认参数取自 `DEFAULT_SETTINGS`（模糊 10 px、饱和 1.4、着色 55%、霜面 34%、压暗 8%、流动 0.9），智能预设由 `classifyGpu()` 探测结果自动选择（如 Iris Xe → 核显保命档：30 fps + 动态分辨率 0.8 起步）。
  **与真实插件不同的部分**：壁纸是本站自绘的 4 张静态图片（`wallpapers.ts`）或你上传的图片，不是桌面截图；"面板内运行插件着色器、面板外保持原始壁纸"的圆角窗口蒙版是本站加的演示接口（`PRESENT_FRAG`）；管线阶段条里的 Capture 耗时与画面采集是模拟值，Shader / Composite / Present 为实测渲染耗时按比例拆分；不连接本机 DSH；对比度读数由 `gl.readPixels` 采样实际渲染像素后套用 WCAG 公式（使用插件定义的墨色亮度）。
- **原理实验**：墨色实验对自绘背景真实采样像素；折射/霜密度实验在 256×144 低分辨率上做 CPU 逐像素近似；帧管线实验的耗时公式是演示模型（不是插件实测）；遮挡实验按「每活动窗口 8 fps」计数量化节省；FSR1 实验是 CPU 上的教学近似（Catmull-Rom 双三次基采样 + 方向自适应 + 非锐化掩模），不是 AMD FSR1 代码的逐行移植；频谱实验用合成鼓点生成 128 bins，不访问麦克风或系统音频。
- **产品细节**：README 中的实测基线（如 16.9 ms、20–25 MB）明确标注来源为 README 记录；设置页图为 CSS 重绘示意。
- 文档与更新日志中的版本、路由、参数、源码路径、tag 日期与提交主题均来自 DSH-Theme-Engine 仓库真实内容。

## 测试与 Storybook

```powershell
npx playwright install chromium   # 首次需要
npm run test:e2e                  # 8 条冒烟测试：首页、五路由导航、模式持久化/直达、实时模拟交互、原理实验、开发者视角、主题持久化/文档差异、移动端无溢出
npm run build-storybook           # 输出 storybook-static/
npm run storybook                 # http://localhost:6006
```

E2E 使用 `npm run dev -- --port 5173` 启动（`reuseExistingServer` 在本地为 true）。如果暂时不想下载 Playwright 自带的 Chromium，可以用 `PW_CHANNEL=chrome npm run test:e2e` 针对本机已安装的 Chrome 运行（默认仍使用 Playwright 安装的 Chromium）。

## 部署到 GitHub Pages

- **线上地址**：<https://shuoweifu.github.io/dsh-theme-engine/>
- **开源仓库（源码 + 工作流）**：<https://github.com/ShuoweiFu/ShuoweiFu.github.io>（GitHub 用户站点仓库 `ShuoweiFu.github.io`）

### 为什么是 `ShuoweiFu.github.io` 仓库里的 `dsh-theme-engine/` 子目录

GitHub Pages 项目站点的路径必须与仓库名完全一致（区分大小写）；账号下已有插件仓库 `DSH-Theme-Engine`，GitHub 不允许再建只差大小写的 `dsh-theme-engine` 仓库，也不应为了放官网去改动插件仓库。所以改用用户站点仓库 `ShuoweiFu.github.io`（根地址 `https://shuoweifu.github.io/`），把官网构建产物放在它的 `dsh-theme-engine/` 子目录下，地址就是 <https://shuoweifu.github.io/dsh-theme-engine/>。根地址是一个保留 hash 路由的跳转页。

### 构建产物布局

`npm run build` 先用 `prebuild` 清空 `dist/`，再执行 `tsc -b`、`vite build`（`outDir: dist/dsh-theme-engine`，`base: './'`）与 `scripts/postbuild.mjs`：

```text
dist/
├─ index.html            根跳转页 → ./dsh-theme-engine/（保留 #/ 路由）
├─ .nojekyll
└─ dsh-theme-engine/     Vite 产物（index.html、assets/、favicon.svg、.nojekyll）
```

工作流 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 在 push `main` 时用 Node 22 执行 `npm ci && npm run build`，把整个 `./dist` 作为 Pages artifact 上传并部署（Pages 的 Source 已在仓库 **Settings → Pages → Build and deployment** 设为 **GitHub Actions**，`build_type: workflow`，强制 HTTPS）。

### 如何更新线上站点

```powershell
cd D:\Deepseek\dsh-theme-engine-site
git add -A
git commit -m "update site"
git push origin main
```

- 本目录的 `origin` 指向 `https://github.com/ShuoweiFu/ShuoweiFu.github.io.git`，推送后 Actions 自动重新构建并部署。
- 本机若因 Steam++ 加速器（`hosts` 把 `github.com` 指向 `127.0.0.1`）导致 `git push` 报 OpenSSL 证书错误，可执行 `git -c http.sslBackend=schannel push`；本仓库的本地配置已写入 `http.sslBackend=schannel`。
- `src/data/plugin-meta.json` 已随仓库提交，CI 不需要旁边的插件仓库；插件发新版本后在本地运行 `npm run sync:plugin` 再提交即可。
- `vite.config.ts` 使用 `base: './'`，资源用相对路径加载，放在 `/dsh-theme-engine/` 子目录下无需改 `base`；若改用绝对路径则应设为 `/dsh-theme-engine/`。若以后想把站点挪到用户站点根路径，把 `outDir` 改回 `dist` 并去掉根跳转页即可。
- 站点使用 Hash 路由（`#/docs` 等），刷新任意页面不会 404。

## 已知限制

- 实时模拟优先使用 WebGL（插件的 WebGL1 GLSL）；无 WebGL 或上下文丢失时自动回退 Canvas2D 近似版，并给出「Canvas2D 回退 / 模拟逃生舱」提示。
- 浏览器 E2E 中如果运行环境禁止 WebGL/GPU，模拟与实验仍会运行（回退路径），但着色器画质与真实 GPU 上不同。
- 文档内容为静态整理；插件仓库后续变更后需要手动更新 `src/data/*.ts` 中的文案并重新运行 `npm run sync:plugin`。
- 原版提示词中的「可选技能调用」未强制使用，设计与动效细节以提示词第 2 节「90% 简约 + 10% 科幻」为准。

## 许可与致谢

- 站点内容描述的项目为 [DSH-Theme-Engine](https://github.com/ShuoweiFu/DSH-Theme-Engine)（Apache-2.0）。
- `src/components/ui/blur-fade.tsx` 为 Magic UI（magicui.design）风格的 `BlurFade` 组件，按原样引入并注明来源。
- 字体通过 `@fontsource-variable/inter`、`@fontsource-variable/jetbrains-mono` 本地打包，不依赖外部字体 CDN。
