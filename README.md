# DSH Theme Engine 官网（GitHub Pages 静态站）

DSH-Theme-Engine（`dsh-theme-engine`）的 GitHub Pages 官方网站：Vite + React 19 + TypeScript + Tailwind CSS v4，全静态、无后端、Hash 路由，支持浅色/深色主题与「用户模式 ⇄ 开发者模式」双信息密度切换。

> 事实来源：`D:\Deepseek\DSH-Theme-Engine` 仓库的 `README.md`、`docs/DETAIL.md`、`package.json`、`index.js`、`host/*.js`、`client/src/*.js`、`locale/*.json`、`tests/*.mjs` 与 git tag。网站上的版本号、tag 时间线与源码路径都来自该仓库；实时模拟与原理实验中的数值全部由前端生成并明确标注「模拟演示 / Simulated」。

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
| `npm run sync:plugin` | 从 `../DSH-Theme-Engine`（或环境变量 `DSH_THEME_ENGINE_ROOT`）读取 `package.json` 与 `git tag`，重写 `src/data/plugin-meta.json` |
| `npm run lint` | oxlint |
| `npm run storybook` / `npm run build-storybook` | 组件故事（Storybook 11 + react-vite） |
| `npm run test:e2e` | Playwright 冒烟测试（需先 `npx playwright install chromium`） |

`vite.config.ts` 在 `buildStart` 时会尝试自动刷新 `src/data/plugin-meta.json`（找不到插件仓库时静默跳过）。`src/data/plugin-meta.json` 已随仓库提交，因此 CI 不需要旁边有插件仓库；插件发新版本后，本地运行一次 `npm run sync:plugin` 并提交即可。

## 站点结构

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `#/` | 首页 | Hero（程序化折射网格背景，可暂停）、它解决什么问题、8 张核心能力卡、五个入口交互预览、三步上手 |
| `#/simulation` | 实时模拟 | WebGL2（回退 Canvas2D）液态玻璃：4 套程序化壁纸 + 本机图片上传、可拖拽/缩放玻璃面板、自适应墨色对比度读数、FPS 与帧时间曲线；开发者模式追加管线阶段条、守卫日志、state JSON、着色器片段 |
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
│  ├─ contrast.ts           WCAG 亮度、对比度、墨色决策（模拟与实验共用）
│  ├─ gl-utils.ts           WebGL2 程序 / FBO / 全屏三角形帮助函数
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
│  ├─ simulation/           sim-engine.ts（WebGL2 + Canvas2D 回退）、sim-shaders.ts、SimulationView、FpsSparkline
│  └─ lab/                  InkLab、FrostSplitLab、FrameGuardLab、OcclusionLab、FsrLab、SpectrumLab、DevExportButton
├─ pages/                   HomePage、SimulationPage（懒加载）、FeaturesPage、LabPage（懒加载）、DocsPage、ChangelogPage
└─ stories/                 GlassPanel、ModeSwitch、ExperimentCard、StatReadout、CodeBlock 的 Storybook stories
scripts/sync-plugin-info.mjs  从插件仓库同步版本与 tag 时间线
e2e/smoke.spec.ts             Playwright 冒烟测试
.github/workflows/deploy-pages.yml  GitHub Pages 部署工作流
```

## 模拟演示（Simulated）数据说明

以下内容**不是**插件真实运行结果，全部在浏览器内由前端计算或按公开公式近似，并在界面上标注「模拟演示 / Simulated」：

- **实时模拟**：4 套程序化壁纸、上传图片的玻璃效果由本站自写的 WebGL2 着色器渲染（非插件的 shader 源码）；FPS、帧间隔、渲染尺寸来自浏览器 rAF；管线各阶段耗时（Capture / Upload / Shader / Composite / Present）是按帧间隔与渲染负载估算的模拟值；五层性能守卫的降档日志是按实际平均帧时间对预算（性能档目标帧率）判定后生成的模拟规则；墨色对比度读数来自 `gl.readPixels` 采样玻璃区域真实渲染像素后套用 WCAG 公式。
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

工作流 `.github/workflows/deploy-pages.yml` 已准备好：Node 22 → `npm ci` → `npm run build` → `actions/upload-pages-artifact`（`./dist`）→ `actions/deploy-pages`。

1. 在 GitHub 新建仓库（例如 `DSH-Theme-Engine` 或 `dsh-theme-engine-site`），把本目录作为独立仓库推送：

   ```powershell
   cd D:\Deepseek\dsh-theme-engine-site
   git init
   git add -A
   git commit -m "feat: DSH Theme Engine official site"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```

   （本文档不替你执行 `git push`，也不改动 DSH-Theme-Engine 插件仓库。）
2. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 推送 `main` 后工作流自动运行；完成后站点地址形如 `https://<你的用户名>.github.io/<仓库名>/`。
4. `public/.nojekyll` 已包含；站点使用 `HashRouter`（`#/docs` 这类地址），刷新任意页面不会 404。
5. 关于 `base`：`vite.config.ts` 使用 `base: './'`，资源用相对路径加载，因此放在 `https://<user>.github.io/DSH-Theme-Engine/`、`https://<user>.github.io/` 或自定义域名下都无需改动；若改用根路径绝对 `base`（如 `/DSH-Theme-Engine/`），放到独立仓库或改名后需要同步修改 `vite.config.ts` 的 `base` 并重新构建。
6. 若想放到独立仓库，唯一需要留意的是仓库名与 `base` 的对应关系（当前 `'./'` 无需改）；`src/data/plugin-meta.json` 已提交，CI 无需访问插件仓库。

## 已知限制

- 实时模拟在无 WebGL2 或上下文丢失时自动回退 Canvas2D 简化版，并给出「Canvas2D 回退 / 模拟逃生舱」提示。
- 浏览器 E2E 中如果运行环境禁止 WebGL/GPU，模拟与实验仍会运行（回退路径），但着色器画质与真实 GPU 上不同。
- 文档内容为静态整理；插件仓库后续变更后需要手动更新 `src/data/*.ts` 中的文案并重新运行 `npm run sync:plugin`。
- 原版提示词中的「可选技能调用」未强制使用，设计与动效细节以提示词第 2 节「90% 简约 + 10% 科幻」为准。

## 许可与致谢

- 站点内容描述的项目为 [DSH-Theme-Engine](https://github.com/ShuoweiFu/DSH-Theme-Engine)（Apache-2.0）。
- `src/components/ui/blur-fade.tsx` 为 Magic UI（magicui.design）风格的 `BlurFade` 组件，按原样引入并注明来源。
- 字体通过 `@fontsource-variable/inter`、`@fontsource-variable/jetbrains-mono` 本地打包，不依赖外部字体 CDN。
