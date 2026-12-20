export type DocBlock =
  | { kind: "p"; text: string }
  | { kind: "code"; lang?: string; title?: string; code: string }
  | { kind: "table"; head: string[]; rows: string[][]; note?: string }
  | { kind: "list"; ordered?: boolean; items: string[] }
  | { kind: "callout"; tone?: "info" | "warn" | "danger"; title?: string; text: string }
  | { kind: "faq"; items: { q: string; a: string[] }[] }

export interface DocSection {
  id: string
  title: string
  mono: string
  /** "dev" sections are collapsed in user mode (and hidden entirely when `devOnly`) */
  dev?: boolean
  devOnly?: boolean
  blocks: DocBlock[]
}

export const DOC_SECTIONS: DocSection[] = [
  {
    id: "quickstart",
    title: "快速开始",
    mono: "DOC.01 / QUICKSTART",
    blocks: [
      {
        kind: "p",
        text:
          "**liquid-glass-js** 是从 [DSH Theme Engine](https://github.com/ShuoweiFu/DSH-Theme-Engine) 提取出来的独立液态玻璃背景引擎：零依赖、纯 ESM，可在任何支持 WebGL2 的浏览器里运行（片元着色器为 GLSL ES 3.00）。它只负责把一块会流动的玻璃画到 canvas 上，并提供自适应墨色 token 与性能守卫。",
      },
      {
        kind: "table",
        head: ["项", "要求"],
        rows: [
          ["运行环境", "任何支持 **WebGL2** 的浏览器（现代桌面 / 移动浏览器）；WebGPU 后端为可选项"],
          ["Node.js", "**≥ 20**，仅运行单元测试与 npm 脚本需要；库本身零依赖"],
          ["框架", "无要求：原生 JS、React、Vue、Svelte 均可"],
          ["许可", "**Apache-2.0**；FSR1 着色器移植遵循 AMD MIT，见仓库 NOTICE"],
        ],
      },
      {
        kind: "p",
        text: "获取源码并本地查看演示：",
      },
      {
        kind: "code",
        lang: "bash",
        title: "clone & demo",
        code:
          "git clone https://github.com/ShuoweiFu/liquid-glass-js.git\ncd liquid-glass-js\nnpm test          # node:test 单元测试\nnpm run demo      # 或 python -m http.server 8080，打开 /demo/",
      },
      {
        kind: "p",
        text: "最小接入（把仓库的 `src/` 放进你的项目，或引用文件路径）：",
      },
      {
        kind: "code",
        lang: "js",
        title: "minimal example",
        code: `import { createLiquidCanvas, glassTokens, applyGlassTokens, decideInk } from "./liquid-glass/src/index.js";

const glass = createLiquidCanvas({
  container: document.getElementById("stage"), // 省略则固定全屏
  onInk: (sample) => {
    const decision = decideInk(sample.content, 0.55, 0.34, true);
    applyGlassTokens(document.documentElement, glassTokens(0.55, 0.34, decision.ink, { force: "dark" }), "dark");
  }
});
await glass.setWallpaper("/wallpaper.jpg");
glass.setParams({ blur: 10, flow: 0.9, saturation: 1.4, dim: 0.08 });
glass.setUpscale({ mode: "fsr1", scale: 0.65, msaa: 1 });
glass.setTargetFps(30);
glass.setAutoScale(true);
glass.start();

// 页面卸载时
// glass.dispose();`,
      },
      {
        kind: "callout",
        tone: "info",
        title: "两种挂载模式",
        text:
          "不传 `container`：创建 `position: fixed; inset: 0; z-index: -2` 的全屏 canvas，并用 `window.screen` / `screenX` / DPR 映射真实桌面像素（还原插件默认行为）。传入 `container`：canvas 以 `position: absolute; inset: 0` 跟随容器尺寸做 cover 映射。",
      },
      {
        kind: "p",
        text: "脚本入口：`npm test`（单元测试）、`npm run check`（语法检查）、`npm run demo`（静态服务，打开 `/demo/` 交互演示）。",
      },
    ],
  },
  {
    id: "usage",
    title: "配置与使用",
    mono: "DOC.02 / USAGE",
    blocks: [
      { kind: "p", text: "### createLiquidCanvas(options)" },
      {
        kind: "table",
        head: ["option", "默认", "说明"],
        rows: [
          ["`container`", "`null`", "挂载容器；提供时启用场景模式（绝对定位、尺寸跟随容器、按 CSS 像素 1:1 映射）"],
          ["`canvas`", "新建", "复用已有 `<canvas>` 元素"],
          ["`zIndex`", "`-2`", "全屏模式下 canvas 的 z-index"],
          ["`powerPreference`", "`\"high-performance\"`", "透传给 `getContext(\"webgl\")`；核显档可传 `low-power`"],
          ["`onFault(kind)`", "—", "`\"lost\"` / `\"restored\"`：上下文丢失逃生舱（L5）"],
          ["`onInk(sample)`", "—", "纹理上传 / 2 Hz live 采样回调 `{ lum, content, busy }`"],
          ["`onBeat()`", "—", "返回 0…1 的节拍强度，驱动扭曲 / 涟漪 / 焦散 / 扫光呼吸"],
          ["`onLog(message)`", "—", "诊断日志（黑帧拒绝、WebGPU 回落等）"],
          ["`keepCanvas`", "`false`", "`dispose()` 时是否保留 canvas 元素"],
        ],
      },
      { kind: "p", text: "### 渲染器方法" },
      {
        kind: "table",
        head: ["方法", "作用"],
        rows: [
          ["`setWallpaper(url, kind = \"image\")`", "`\"image\"`：fetch → ImageBitmap（长边 ≤ 2048，420 ms 交叉淡入）；`\"video\"` / `\"animation\"`：活体源。返回 `Promise<boolean>`"],
          ["`setWallpaperCanvas(canvas)`", "把任意 `<canvas>` 当作活体纹理源（33 ms 兜底上传，适合自绘动画）"],
          ["`clearWallpaperSource()`", "停止 live 源但保留当前纹理（仅 WebGL）"],
          ["`setParams({ sat, dim, flow, blur, fit, pan, flip })`", "外观参数；`blur` 变化会立即重跑模糊预通道"],
          ["`setUpscale({ mode, scale, msaa })`", "超分 / SSAA；两者互斥，显式传入的一方生效（仅 WebGL）"],
          ["`setTargetFps(n)`", "0 = 不限制，最大 240"],
          ["`setAutoScale(bool)`", "动态分辨率开关"],
          ["`setPaused(reason, bool)`", "按来源暂停；全部解除后 300 ms 恢复"],
          ["`wake()`", "唤醒按需挂起的渲染器（L4）"],
          ["`setMouse(clientX, clientY)`", "更新指针涟漪中心（客户端 CSS 坐标）"],
          ["`hasTexture()` / `stats()` / `benchmark(count?)`", "状态查询 / 统计 / 闭环 GPU 耗时（`gl.finish` + 1px `readPixels`）"],
          ["`start()` / `stop()` / `dispose()`", "启动 / 停止 / 释放全部 GPU 资源并移除 canvas"],
        ],
      },
      { kind: "p", text: "### 外观参数" },
      {
        kind: "table",
        head: ["参数", "范围", "默认", "作用"],
        rows: [
          ["`blur`", "0–48 px", "10", "模糊预通道目标半径；0 = 清晰原图并释放模糊目标"],
          ["`flow`", "0–1.5", "0.9", "域扭曲 / 涟漪 / 色散 / 焦散 / 扫光强度；≤ 0.02 且 1.5 s 后按需挂起"],
          ["`sat` (`saturation`)", "1–2.4", "1.4", "饱和度"],
          ["`dim`", "0–0.6", "0.08", "压暗：着色器内 `color *= 1 - dim * 0.85`"],
          ["`tint`", "0–1", "0.55", "玻璃着色：`glassTokens()` 色温与 alpha 提升 `0.9 + 0.2·tint`；WGSL 另混 6% 白"],
          ["`veil`", "0–1", "0.34", "霜面浓度：`glassTokens()` 中唯一控制面板不透明度的旋钮"],
          ["`fit`", "0–3", "0 (cover)", "0 cover / 1 contain / 2 stretch / 3 pixel，直接算在着色器 UV 里"],
          ["`pan` / `flip`", "`[0..1]` / `[0|1]`", "`[0.5,0.5]` / `[0,0]`", "位置偏移与水平 / 垂直镜像"],
        ],
      },
      {
        kind: "code",
        lang: "js",
        title: "live canvas + 节拍",
        code: `const source = document.createElement("canvas");
await glass.setWallpaperCanvas(source); // 你自己每帧重绘 source
glass.setParams({ fit: 0, pan: [0.5, 0.5], flip: [0, 0] });
// onBeat: () => 低频能量 0..1`,
      },
      {
        kind: "callout",
        tone: "warn",
        title: "纹理与跨域",
        text:
          "`setWallpaper(url)` 内部使用 `fetch(url)`，跨域图片需要服务端允许 CORS；也可以直接传 Blob URL / 同源路径。上传时自动把长边缩到 ≤ 2048 px，避免核显显存被 4K 图吃满。",
      },
    ],
  },
  {
    id: "pipeline",
    title: "渲染管线（开发者）",
    mono: "DOC.03 / PIPELINE",
    dev: true,
    blocks: [
      {
        kind: "p",
        text:
          "每帧只跑主着色器（+ 可选后处理）；模糊预通道只在纹理上传或 `blur` 变化时执行一次。所有渲染目标都是全分辨率 RGBA 纹理 + FBO。",
      },
      {
        kind: "code",
        lang: "text",
        title: "pipeline",
        code: `texture upload (≤2048, flip-V in shader)
  └─ blur > 0.5 ?
       ├─ yes → 13-tap poisson gaussian × 1..4 passes (ping-pong FBO)
       └─ no  → raw texture
            └─ render into sceneTarget when upscaler/SSAA active
                 ├─ upscaler.render(scene, outW, outH)  (mode != off)
                 └─ SSAA: scene rendered at 2x/4x → boxDown() exact block average
            └─ or directly to default framebuffer`,
      },
      {
        kind: "table",
        head: ["内部常量", "值", "来源"],
        rows: [
          ["`DPR_CAP`", "1.5", "`src/config.js`"],
          ["`SCALES`", "`[1, 0.8, 0.65, 0.5]`", "`src/config.js`"],
          ["像素预算", "16,000,000 px", "`src/webgl.js render()`"],
          ["纹理长边上限", "2048 px", "`src/webgl.js setWallpaper()`"],
          ["交叉淡入", "420 ms (`uBlend`)", "`src/webgl.js setWallpaper()`"],
          ["纹理 FBO 数量", "1 张模糊目标 (+1 交换缓冲)", "`src/webgl.js renderBlur()`"],
        ],
      },
      {
        kind: "code",
        lang: "glsl",
        title: "FRAGMENT_SHADER (uniforms)",
        code: `uniform vec2 uRes;      // internal resolution
uniform vec2 uJitter;   // TAAU sub-pixel jitter
uniform vec2 uScreen;   // desktop size (CSS px)
uniform vec2 uWin;      // window origin mapped to screen
uniform float uScale;   // canvas pixels per CSS px
uniform float uDpr;     // desktop DPR
uniform vec2 uTexRes;   // texture size
uniform sampler2D uTex; // blurred or raw wallpaper
uniform sampler2D uPrev;// cross-fade snapshot
uniform float uBlend;   // 0..1 fade progress
uniform float uTime;
uniform float uSat; uDim; uFlow; uBeat; uRipple;
uniform vec2 uMouse;    // pointer in top-down UV
uniform float uFit; uniform vec2 uPan; uniform vec2 uFlip;`,
      },
      {
        kind: "callout",
        tone: "info",
        title: "屏幕空间映射",
        text:
          "每个片元把自身换算回「桌面上的哪个物理像素」，所以移动窗口、改变大小、动态分辨率降级都不会让画面错位、放大或镜像。容器模式下等价于整张画布 cover 贴图。",
      },
    ],
  },
  {
    id: "upscale",
    title: "超分与 SSAA",
    mono: "DOC.04 / UPSCALE + SSAA",
    blocks: [
      {
        kind: "p",
        text:
          "所有后处理都在 **WebGL2**（GLSL ES 3.00）里完成：没有计算着色器、没有 storage texture。超分与 SSAA 共用同一个 `createUpscaler(gl)`，但互斥使用。",
      },
      {
        kind: "table",
        head: ["模式", "实现"],
        rows: [
          ["`off`", "直接画到帧缓冲；`msaa > 1` 时走 SSAA 盒式解析"],
          ["`bilinear`", "一次双线性采样"],
          ["`bicubic`", "4×4 Catmull-Rom"],
          ["`lanczos`", "4×4 Lanczos-2（16 抽样归一化）"],
          ["`fsr1`", "AMD FidelityFX FSR1：12-tap EASU 放大到临时 FBO → RCAS（`uSharp = 0.8`）输出"],
          ["`taau`", "时域累积 `uBlend = 0.16` + 3×3 邻域钳制；live 源自动退化双线性并重置历史"],
          ["`checker`", "按棋盘相位混合对角线邻居"],
          ["`neural`", "边缘锐化回退，钳制在局部十字范围内（非神经网络）"],
        ],
      },
      {
        kind: "code",
        lang: "js",
        title: "usage",
        code: `// 超分：以 65% 内部分辨率渲染，再 FSR1 放大
glass.setUpscale({ mode: "fsr1", scale: 0.65, msaa: 1 });

// SSAA：内部 2x2 渲染，boxDown 解析（会强制 uUpscale.mode = "off"）
glass.setUpscale({ mode: "off", scale: 1, msaa: 2 });

// 互斥规则：显式传入的一方生效
glass.setUpscale({ mode: "fsr1", msaa: 4 }); // → mode fsr1, msaa 1`,
      },
      {
        kind: "callout",
        tone: "info",
        title: "为什么是 SSAA 而不是 MSAA",
        text:
          "WebGL2 本身已经支持多重采样 renderbuffer，但为了保持 `msaa` 设置与旧版输出一致，这里仍沿用 SSAA 超采样方案：主着色器以 2×/4× 分辨率渲染，`boxDown()` 对一个输出像素对应的精确 2×2 / 4×4 源 texel 块做平均，而不是用一次双线性采样只看中心 4 个 texel。4×4 受 16 MP 预算限制，超出时自动降低 factor。",
      },
      {
        kind: "p",
        text: "**性能提示**：FSR1 的 `65%` 是插件留给 4K 的保守默认值（`upscaleScale = 0.65`）；`50%` 最便宜，`100%` 最清晰。`taau` 对动态视频会自动退化为双线性，避免上一帧残留造成拖影。",
      },
    ],
  },
  {
    id: "ink",
    title: "自适应墨色",
    mono: "DOC.05 / ADAPTIVE INK",
    blocks: [
      {
        kind: "p",
        text:
          "`measureInk(bitmap)` 把壁纸缩到 24×24，返回整图平均亮度 `lum`、内容列平均亮度 `content`（默认按视口左侧 24%，可用 `[data-sidebar-scrollport]` 调整，与 DSH 原逻辑一致）与全图标准差 `busy`；`decideInk()` 以 WCAG 2.1 对比度 **7:1** 为目标选择深色 / 浅色墨，并给出需要的霜面浓度下限。",
      },
      {
        kind: "code",
        lang: "js",
        title: "ink + tokens",
        code: `import { measureInk, decideInk, glassTokens, applyGlassTokens } from "liquid-glass-js";

const sample = measureInk(bitmap);          // { lum, content, busy }
const decision = decideInk(sample.content, 0.55, 0.34, true);
// → { ink: "dark" | "light", veil: 0.34..1 }

const tokens = glassTokens(0.55, decision.veil, decision.ink, {
  force: "dark",   // 把 light/dark 两套槽位都钉到同一调色板
  base: "",        // 自定义玻璃基色（#rrggbb）
  density: 0       // 额外不透明度下限 0..0.85
});
applyGlassTokens(document.documentElement, tokens, "dark");`,
      },
      {
        kind: "list",
        items: [
          "`veil` 是唯一控制霜面不透明度的旋钮：`base = 0.02 + 0.45·veil`，乘 `tintLift = 0.9 + 0.2·tint`；`tint` 只调色温与轻量提升。",
          "`decideInk()` 返回的 `veil` 只会是传入 `veil` 的下限（`Math.max(veil, neededVeil)`），自动逻辑不会把用户的霜面调薄。",
          "`glassTokens()` 输出 50+ 个 token：玻璃层、卡片 / 菜单 / 气泡 / 输入框底板、`--dsw-alias-label-*` 文字层级、代码块底板、滚动条等；传入 `ink` 时整套文字与底板极性一起翻转。",
          "`isBlackSwap(sample)` / `createBlackWatch()`：亮帧（lum > 0.12）之后最多拒绝 2 帧 lum < 0.05 的近黑帧，第 3 帧放行，避免视频循环闪黑又不会阻止切到暗色壁纸。",
        ],
      },
      {
        kind: "callout",
        tone: "info",
        title: "手动优先",
        text: "`decideInk()` 只给建议；你可以把墨色锁定为 `\"dark\"` 或 `\"light\"` 传给 `glassTokens()`，或只取 token 表给任意 UI 框架消费。",
      },
    ],
  },
  {
    id: "performance",
    title: "性能与硬件档位",
    mono: "DOC.06 / PERFORMANCE",
    blocks: [
      {
        kind: "p",
        text:
          "渲染器内部包含五层性能保护；`guard.js` 额外提供 DOM 生命周期接入、预算回滚与上下文丢失计数。`probeHardware()` 通过 `WEBGL_debug_renderer_info` 读取显卡字符串并在本地分类，读完立即 `WEBGL_lose_context` 释放探测上下文，不联网、不上报。",
      },
      {
        kind: "table",
        head: ["层", "机制"],
        rows: [
          ["**L1 生命周期熔断**", "窗口隐藏 / 失焦 → `setPaused(\"window\", true)` 立刻停 rAF；恢复等 300 ms 防抖"],
          ["**L2 帧率上限**", "`setTargetFps`：按档位 30 / 60 / 144，或手动 0–240"],
          ["**L3 动态分辨率**", "连续 10 个慢帧 → `1.0 → 0.8 → 0.65 → 0.5`；连续 300 个流畅帧再升回"],
          ["**L4 按需渲染（WebGL）**", "`flow ≤ 0.02` 1.5 s 后完全挂起；`wake()` / 指针事件立即唤醒"],
          ["**L5 逃生舱**", "`webglcontextlost` → `onFault(\"lost\")`，切静态薄纱；`createContextGuard()` 10 分钟内第二次丢失触发禁用"],
          ["**证据式回滚**", "`createBudgetGuard()`：手动超档且连续 5 秒超预算 → 回调安全预设"],
        ],
      },
      {
        kind: "table",
        head: ["显卡特征", "档位", "后端", "帧率", "动态分辨率"],
        rows: [
          ["Intel Iris Xe / UHD / HD、AMD Radeon Graphics / Vega、Apple M、Mali、Adreno、PowerVR；未知 / 软件渲染", "`igpu`", "WebGL", "30", "开"],
          ["GTX 10 / 16、RTX 20 / 30、RX 5000–7000、Arc A", "`balanced`", "WebGL", "60", "开"],
          ["RTX 40 / 50、RTX A、RX 9000、Arc B", "`beast`", "WebGPU（回落 WebGL）", "144", "关"],
        ],
      },
      {
        kind: "code",
        lang: "js",
        title: "wiring the guards",
        code: `import { probeHardware, PRESETS, attachWindowGuard, createBudgetGuard } from "liquid-glass-js";

const hw = probeHardware();
const preset = PRESETS[hw.tier === "unknown" ? "igpu" : hw.tier];
const glass = createLiquidCanvas({ container, powerPreference: preset.renderMode === "webgpu" || hw.tier === "beast" ? "high-performance" : "low-power" });
glass.setTargetFps(preset.fps);
glass.setAutoScale(preset.autoScale);

const detach = attachWindowGuard(glass, { onResume: () => glass.wake() });
const stopBudget = createBudgetGuard({ renderer: glass, fps: () => preset.fps, tier: () => hw.tier });`,
      },
    ],
  },
  {
    id: "backends",
    title: "WebGL2 与 WebGPU 双后端（开发者）",
    mono: "DOC.07 / BACKENDS",
    dev: true,
    blocks: [
      {
        kind: "table",
        head: ["维度", "WebGL2（默认）", "WebGPU（实验）"],
        rows: [
          ["着色语言", "GLSL ES 3.00（`src/shaders.js`）", "WGSL（`src/webgpu.js`）"],
          ["模糊", "13-tap 泊松高斯 1–4 次 ping-pong FBO", "独立模糊前置通道，同一个 13-tap 内核"],
          ["超分 / SSAA", "8 种超分 + 2×2 / 4×4 SSAA", "未实现"],
          ["初始化失败", "—", "`createRenderer()` 自动回落 WebGL2"],
          ["运行中丢失", "`onFault(\"lost\")` → L5 静态薄纱", "`device.lost` → `onFault(\"lost\")`"],
          ["按需挂起", "已接入", "尚未接入"],
        ],
      },
      {
        kind: "code",
        lang: "js",
        title: "automatic fallback",
        code: `import { createRenderer } from "liquid-glass-js";

const glass = await createRenderer({
  mode: "webgpu",
  container,
  fallbackToWebGL: true,   // default: 尝试 WebGPU，失败自动回落 WebGL2
  onLog: (msg) => console.log(msg)
});
if (!glass) showStaticFallback();`,
      },
      {
        kind: "callout",
        tone: "warn",
        title: "接口差异",
        text:
          "WebGPU 后端暴露同一组 `start / stop / dispose / setParams / setTargetFps / setAutoScale / setPaused / wake / setWallpaper / hasTexture / benchmark / stats`，但没有 `setUpscale`、`setWallpaperCanvas` 与 `flow = 0` 按需挂起。需要 FSR1 / SSAA 或极省电时请使用 WebGL2。",
      },
    ],
  },
  {
    id: "api",
    title: "导出 API 速查（开发者）",
    mono: "DOC.08 / API",
    dev: true,
    blocks: [
      {
        kind: "table",
        head: ["导出", "模块", "说明"],
        rows: [
          ["`createLiquidCanvas(options)`", "`webgl.js`", "WebGL2 渲染器（GLSL ES 3.00、VAO、RGBA8）；无法创建 WebGL2 时返回 `null`"],
          ["`createWebGpuCanvas(options)`", "`webgpu.js`", "WebGPU 实验后端；不支持时返回 `null`"],
          ["`createRenderer(options)`", "`renderer.js`", "按 `mode` 选后端，WebGPU 失败自动回落 WebGL2（异步）"],
          ["`createUpscaler(gl)`", "`upscale.js`", "8 种超分 + SSAA `boxDown()`，可单独复用"],
          ["`VERTEX_SHADER` / `FRAGMENT_SHADER` / `BLUR_FRAGMENT_SHADER`", "`shaders.js`", "原始 GLSL 字符串"],
          ["`measureInk` / `decideInk` / `isBlackSwap` / `createBlackWatch`", "`ink.js` / `capture.js`", "壁纸采样与黑帧守卫"],
          ["`glassTokens` / `flattenGlassTokens` / `applyGlassTokens`", "`ink.js`", "玻璃 token 生成与应用"],
          ["`contrastRatio` / `relativeLum` / `encodeLum` / `linearize`", "`ink.js`", "WCAG 2.1 对比度与亮度工具"],
          ["`probeHardware` / `classifyGpu` / `PRESETS` / `SAFE_FPS` / `DEFAULT_SETTINGS` / `normalizeSettings`", "`config.js`", "硬件档位与默认配置"],
          ["`attachWindowGuard` / `createBudgetGuard` / `createContextGuard`", "`guard.js`", "生命周期、预算回滚与上下文丢失守卫"],
          ["`GLASS_CSS`", "`styles.js`", "薄纱 / sheen / 倒角 CSS 字符串"],
          ["`measureInk` / `frameFromVideo` / `createLiveWallpaper` / `liveWallpaperFrame` / `setLivePrefs`", "`capture.js`", "纹理源辅助"],
        ],
      },
      {
        kind: "code",
        lang: "css",
        title: "GLASS_CSS DOM contract",
        code: `<html data-lg-enabled="on" data-lg-webgl="on" data-lg-mode="light">
  <div class="lg-scrim"></div>
  <div class="lg-sheen"></div>
  <div class="lg-bevel"></div>
</html>
<!-- html[data-lg-webgl="static"] → scrim opacity 0.62
     html[data-lg-suppressed="on"] → 隐藏所有玻璃层
     data-liquid-glass="canvas|gpu" 由渲染器写在 canvas 上 -->`,
      },
    ],
  },
  {
    id: "devstate",
    title: "开发者附录：状态、事件与提取映射",
    mono: "DOC.09 / DEV APPENDIX",
    dev: true,
    devOnly: true,
    blocks: [
      {
        kind: "p",
        text: "`renderer.stats()` 返回结构示例（WebGL2）：",
      },
      {
        kind: "code",
        lang: "json",
        title: "stats()",
        code: `{
  "mode": "running",
  "scale": 0.8,
  "fps": 30,
  "frames": 1264,
  "paused": [],
  "focus": true,
  "vis": "visible",
  "vp": [1280, 800],
  "geo": { "scr": [1280, 800], "dpr": 1, "pos": [0, 0], "canvas": [1024, 640], "scale": 0.8 },
  "tex": [1600, 1000],
  "blur": [1600, 1000],
  "canvas": [1024, 640],
  "ms": 0.7,
  "frameGap": 33.4,
  "texErr": null,
  "upscale": { "mode": "fsr1", "scale": 0.65, "msaa": 1, "history": false }
}`,
      },
      {
        kind: "table",
        head: ["事件回调", "触发时机", "载荷"],
        rows: [
          ["`onInk(sample)`", "静态上传、live 首帧、live 2 Hz 采样", "`{ lum, content, busy }`"],
          ["`onFault(kind)`", "`webglcontextlost` / `webglcontextrestored`（WebGPU 为 `device.lost`）", "`\"lost\"` / `\"restored\"`"],
          ["`onLog(message)`", "黑帧被拒绝、WebGPU 回落、诊断信息", "字符串"],
          ["`onBeat()`", "每帧主着色器绘制时轮询", "返回 0…1 数值"],
        ],
      },
      {
        kind: "p",
        text: "**提取映射**：本库文件与 DSH-Theme-Engine 源码的对应关系：",
      },
      {
        kind: "table",
        head: ["liquid-glass-js", "DSH-Theme-Engine 源文件"],
        rows: [
          ["`src/shaders.js`", "`client/src/08-shaders.js`"],
          ["`src/webgl.js`", "`client/src/10-webgl.js`（新增 `container` 场景模式与 `onLog`）"],
          ["`src/webgpu.js`", "`client/src/09-webgpu.js`（新增 `container`；`setMouse` 统一为客户端坐标）"],
          ["`src/upscale.js`", "`client/src/10a-upscale.js`"],
          ["`src/ink.js`", "`client/src/05-ink.js`、`06-guard.js`、`03-settings.js`"],
          ["`src/capture.js`", "`client/src/04-capture.js`"],
          ["`src/config.js`", "`client/src/01-bootstrap.js`、`03-settings.js`"],
          ["`src/guard.js`", "`client/src/12-apply.js`、`06-guard.js`"],
          ["`src/styles.js`", "`client/src/07-styles.js`"],
        ],
      },
      {
        kind: "callout",
        tone: "info",
        title: "页面数据说明",
        text:
          "本站交互演示运行的是本仓库 vendored 的真实 liquid-glass-js 渲染器（不是 Canvas2D 仿制）。背景默认尝试连接本机 DSH-Wallpaper-Engine 宿主（Windows 10 1903+ / Node.js 20+，零依赖：`git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine && cd DSH-Wallpaper-Engine && npm run host`），用其中的 `bin/lg-capture.exe`（WGC / Windows Graphics Capture，和 DSH 插件同一套捕获器并扩展了目标窗口接口）实时捕获桌面，并把位于当前前台窗口（浏览器）下方的其他窗口一起合成透出；接口支持 `target=foreground|auto|dsh|title:...|class:...|hwnd:...`。宿主未启动或连接失败时页面会显示原因并自动回退到本站自绘壁纸或上传图片。原理实验中除「超分与 SSAA 对比」使用真实 `createUpscaler()` 外，其余为前端模拟 / 教学近似，读数均在页面内实时计算，不连接任何后端。",
      },
    ],
  },
  {
    id: "faq",
    title: "常见问题",
    mono: "DOC.10 / FAQ",
    blocks: [
      {
        kind: "faq",
        items: [
          {
            q: "这是 DSH Theme Engine 的 fork 吗？",
            a: [
              "不是。liquid-glass-js 库本身只包含「液态玻璃背景」相关的渲染与墨色逻辑（着色器、WebGL2 渲染器、超分 / SSAA、WebGPU 后端、墨色 token、性能守卫），不打包桌面捕获。本站演示用的 WGC 捕获器 `lg-capture.exe` 与 `/capture/state`、`/capture/frame.jpg` 路由位于独立的 DSH-Wallpaper-Engine 宿主（复制自 DSH 插件，同一套 Windows Graphics Capture 代码），由页面按需连接本机 `npm run host` 使用。",
              "原 DSH-Theme-Engine 仓库保持完整、未被删改；两边是源码提取关系，见仓库 NOTICE。",
            ],
          },
          {
            q: "为什么叫 ssaa 的设置在代码里叫 msaa？",
            a: ["为了兼容 DSH 原插件的持久化设置键 `msaa`。实现上沿用历史的 SSAA 超采样（2×2 / 4×4 渲染 + `boxDown()` 精确块平均），在 WebGL2 下输出与旧版保持一致。"],
          },
          {
            q: "为什么 setUpscale({ mode: \"fsr1\", msaa: 4 }) 最后没有开 SSAA？",
            a: ["两者互斥。显式传入的那一方获胜：上面的调用显式给了 mode，所以 msaa 被复位为 1；反过来只给 msaa 则会强制 mode = \"off\"。"],
          },
          {
            q: "模糊预通道会每帧运行吗？",
            a: ["不会。只在纹理上传（含 live 源更新）或 blur 变化时运行；主渲染循环只采样模糊结果。blur ≤ 0.5 时完全跳过并释放 FBO。"],
          },
          {
            q: "WebGPU 模式为什么没有 FSR1 / SSAA？",
            a: ["提取自原插件的实验后端：后处理管线只在 WebGL2 路径实现。`createRenderer` 在 WebGPU 初始化失败时会自动回落 WebGL2；需要 FSR1 / SSAA 请直接用 WebGL2。"],
          },
          {
            q: "可以直接用于商业项目吗？",
            a: ["可以。Apache-2.0 允许商用、修改与再分发，请保留 LICENSE 与 NOTICE；FSR1 着色器来自 AMD FidelityFX 的 MIT 许可移植。"],
          },
        ],
      },
    ],
  },
]
