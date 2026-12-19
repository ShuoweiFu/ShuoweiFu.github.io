export const LIBRARY = {
  name: "liquid-glass-js",
  version: "1.1.0",
  versionDisplay: "v1.1.0",
  license: "Apache-2.0",
  description:
    "Standalone liquid-glass background renderer extracted from DSH-Theme-Engine: WebGL2 (GLSL ES 3.00) liquid shader, 13-tap blur prepass, FSR1/TAAU upscalers, 2x2/4x4 SSAA, WebGPU backend, adaptive ink tokens and five-layer performance guards.",
  repoUrl: "https://github.com/ShuoweiFu/liquid-glass-js",
  sourceRepoUrl: "https://github.com/ShuoweiFu/DSH-Theme-Engine",
  sourceVersionDisplay: "v.26.12.13.195053",
  extractedAt: "2026-12-19",
} as const

export const VERSION = LIBRARY.version
export const VERSION_DISPLAY = LIBRARY.versionDisplay
export const LICENSE = LIBRARY.license
export const GITHUB_URL = LIBRARY.repoUrl
export const SOURCE_GITHUB_URL = LIBRARY.sourceRepoUrl

export interface NavItem {
  to: string
  label: string
  mono: string
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "首页", mono: "HOME" },
  { to: "/demo", label: "交互演示", mono: "DEMO" },
  { to: "/features", label: "特性与管线", mono: "FEATURES" },
  { to: "/lab", label: "原理实验", mono: "LAB" },
  { to: "/docs", label: "技术文档", mono: "DOCS" },
  { to: "/changelog", label: "更新日志", mono: "CHANGELOG" },
]

export const HERO = {
  eyebrow: "SYS.00 / LIQUID GLASS BACKGROUND ENGINE FOR THE WEB",
  title: "liquid-glass-js",
  tagline: "把一块会流动的玻璃放进任何网页。",
  subtitle:
    "从 DSH Theme Engine 提取的独立液态玻璃背景引擎：WebGL2（GLSL ES 3.00）液态着色器、13-tap 泊松高斯模糊预通道、FSR1 超分、2×2 / 4×4 SSAA、WebGPU 实验后端、自适应墨色 token 与五层性能守卫。零依赖、纯 ESM。",
  cloneCommand: "git clone https://github.com/ShuoweiFu/liquid-glass-js.git",
  installCommand: "npm install ./liquid-glass-js",
  snippet: `import { createLiquidCanvas } from "liquid-glass-js";

const glass = createLiquidCanvas({ container });
await glass.setWallpaper("/wallpaper.jpg");
glass.setParams({ blur: 10, flow: 0.9, saturation: 1.4 });
glass.setUpscale({ mode: "fsr1", scale: 0.65, msaa: 1 });
glass.start();`,
}

export interface ProblemItem {
  id: string
  index: string
  label: string
  title: string
  body: string
  answer: string
  metric: string
  metricLabel: string
  source: string
}

export const PROBLEMS: ProblemItem[] = [
  {
    id: "ink",
    index: "P.01",
    label: "背景与可读性的矛盾",
    title: "壁纸可能是雪景，也可能是夜景",
    body: "固定的半透明白玻璃在亮壁纸上糊成一片，在暗壁纸上又什么都看不见；文字颜色不能写死。",
    answer: "自适应墨色",
    metric: "7:1",
    metricLabel: "目标对比度 · WCAG 2.1",
    source: "src/ink.js · decideInk() · glassTokens()",
  },
  {
    id: "guard",
    index: "P.02",
    label: "性能焦虑",
    title: "全屏片元着色器很容易吃掉核显",
    body: "模糊、域扭曲与噪声在 Iris Xe / UHD 上可能占掉大部分帧预算；核显没有独立显存，超帧率只是在发热。",
    answer: "五层性能守卫",
    metric: "5 层",
    metricLabel: "熔断 · 限帧 · 动态分辨率 · 按需 · 逃生舱",
    source: "src/webgl.js · src/guard.js · src/config.js",
  },
  {
    id: "post",
    index: "P.03",
    label: "分辨率与锯齿",
    title: "4K 全屏渲染太贵，低分辨率又发糊",
    body: "低内部分辨率直接双线性放大边缘发软，高对比的图标与文字还会出现阶梯状锯齿。",
    answer: "超分 + SSAA",
    metric: "8 + 2",
    metricLabel: "8 种超分模式 · 2×2 / 4×4 SSAA",
    source: "src/upscale.js · src/webgl.js render()",
  },
]

export interface CapabilityCard {
  index: string
  title: string
  summary: string
  mono: string
  source: string
}

export const CAPABILITIES: CapabilityCard[] = [
  {
    index: "01",
    title: "液态玻璃着色器",
    summary: "域扭曲、指针涟漪、红蓝色散、双正弦焦散、扫光、饱和度与压暗；GLSL ES 3.00，运行在 WebGL2 片元着色器上。",
    mono: "LIQUID SHADER",
    source: "src/shaders.js",
  },
  {
    index: "02",
    title: "13-tap 模糊预通道",
    summary: "归一化泊松高斯，1–4 次 ping-pong FBO；只在纹理上传或滑条变化时运行，从不逐帧执行。",
    mono: "BLUR PREPASS",
    source: "src/webgl.js renderBlur()",
  },
  {
    index: "03",
    title: "超分后处理",
    summary: "bilinear / bicubic / Lanczos-2 / FSR1（12-tap EASU + RCAS）/ TAAU / checker / neural，共 8 种模式。",
    mono: "UPSCALER",
    source: "src/upscale.js",
  },
  {
    index: "04",
    title: "2×2 / 4×4 SSAA",
    summary: "沿用历史 msaa 语义的 SSAA：超采样渲染 + 精确块盒式平均；与超分互斥，4×4 受 16 MP 预算限制。",
    mono: "SSAA",
    source: "src/upscale.js boxDown() · src/webgl.js",
  },
  {
    index: "05",
    title: "WebGPU 实验后端",
    summary: "WGSL 重写同一套屏幕空间管线与 13-tap 模糊；拿不到 adapter / device 时自动回落 WebGL2。",
    mono: "WEBGPU",
    source: "src/webgpu.js · src/renderer.js",
  },
  {
    index: "06",
    title: "活体纹理",
    summary: "图片、视频、gif / apng，或任意 <canvas> 作为实时纹理源；420 ms 交叉淡入、黑帧防护、≤ 2048 纹理上限。",
    mono: "LIVE TEXTURE",
    source: "src/webgl.js · src/capture.js",
  },
  {
    index: "07",
    title: "自适应墨色",
    summary: "24×24 采样亮度与内容列，decideInk() 以 7:1 为目标选择墨色并给出最小霜面浓度，glassTokens() 输出整套 token。",
    mono: "ADAPTIVE INK",
    source: "src/ink.js · src/capture.js measureInk()",
  },
  {
    index: "08",
    title: "五层性能守卫",
    summary: "失焦暂停、帧率上限、动态分辨率 1→0.8→0.65→0.5、按需挂起、上下文丢失逃生舱；另有预算回滚。",
    mono: "PERF GUARD",
    source: "src/webgl.js · src/guard.js · src/config.js",
  },
]

export interface StepItem {
  index: string
  title: string
  body: string
  mono: string
  code?: string
}

export const STEPS: StepItem[] = [
  {
    index: "01",
    title: "引入模块",
    body: "纯 ESM、零依赖。把 src/ 拷进项目，或直接从 GitHub 仓库引入；不需要打包器也能在浏览器里运行。",
    mono: "IMPORT",
    code: 'import { createLiquidCanvas } from "liquid-glass-js";',
  },
  {
    index: "02",
    title: "选纹理",
    body: "setWallpaper() 接受图片 / 视频 / gif，setWallpaperCanvas() 接受任意 canvas；不传 container 时固定全屏。",
    mono: "TEXTURE",
    code: 'const glass = createLiquidCanvas({ container });\nawait glass.setWallpaper("/wallpaper.jpg");',
  },
  {
    index: "03",
    title: "调参数",
    body: "一个 setParams() 管外观，一个 setUpscale() 管超分与 SSAA（互斥），start() 开始渲染，dispose() 释放全部 GPU 资源。",
    mono: "TUNE",
    code: 'glass.setParams({ blur: 10, flow: 0.9, tint: 0.55 });\nglass.setUpscale({ mode: "fsr1", scale: 0.65, msaa: 1 });\nglass.start();',
  },
]

export const REQUIREMENTS = [
  { item: "运行环境", value: "任何支持 WebGL2 的浏览器（现代桌面 / 移动浏览器均可）" },
  { item: "WebGPU", value: "可选；仅在 mode = \"webgpu\" 且浏览器提供 navigator.gpu 时启用" },
  { item: "Node.js", value: "≥ 20（仅运行单元测试 / 工具需要；库本身零依赖）" },
  { item: "框架", value: "无要求：原生 JS、React、Vue、Svelte 均可直接调用" },
  { item: "许可", value: `${LICENSE} · FSR1 移植遵循 AMD MIT 许可` },
]

export interface TierRow {
  id: "igpu" | "balanced" | "beast"
  name: string
  label: string
  gpu: string
  backend: string
  fps: number
  dynamicScale: boolean
  note: string
}

export const TIERS: TierRow[] = [
  {
    id: "igpu",
    name: "核显保命档",
    label: "核显 / 未知",
    gpu: "Intel Iris Xe / UHD / HD、AMD Radeon Graphics / Vega、Apple M、Mali、Adreno、PowerVR；未知 / 虚拟机 / 软件渲染",
    backend: "WebGL",
    fps: 30,
    dynamicScale: true,
    note: "默认最保守档位；Preset 只写 fps / autoScale / renderMode，不改外观。",
  },
  {
    id: "balanced",
    name: "独显均衡档",
    label: "入门独显",
    gpu: "GTX 10 / 16、RTX 20 / 30、RX 5000–7000、Arc A",
    backend: "WebGL",
    fps: 60,
    dynamicScale: true,
    note: "60 fps 上限，保留动态分辨率。",
  },
  {
    id: "beast",
    name: "火神狂暴档",
    label: "高端独显",
    gpu: "RTX 40 / 50、RTX A、RX 9000、Arc B",
    backend: "WebGPU（回落 WebGL2）",
    fps: 144,
    dynamicScale: false,
    note: "请求 high-performance GPU，关闭动态分辨率；WebGPU 不可用时回落 WebGL2。",
  },
]

export interface ParamRow {
  name: string
  range: string
  def: string
  note: string
}

export const PARAMS: ParamRow[] = [
  { name: "blur", range: "0–48 px", def: "10", note: "模糊预通道目标半径；0 = 清晰原图并释放模糊目标" },
  { name: "flow", range: "0–1.5", def: "0.9", note: "域扭曲 / 涟漪 / 色散 / 焦散 / 扫光强度；≤ 0.02 且 1.5 s 后按需挂起" },
  { name: "sat (saturation)", range: "1–2.4", def: "1.4", note: "饱和度" },
  { name: "dim", range: "0–0.6", def: "0.08", note: "压暗：着色器内 color *= 1 - dim * 0.85" },
  { name: "tint", range: "0–1", def: "0.55", note: "玻璃着色：glassTokens() 色温与 alpha 提升 0.9 + 0.2·tint；WGSL 另混 6% 白" },
  { name: "veil", range: "0–1", def: "0.34", note: "霜面浓度：glassTokens() 中唯一控制面板不透明度的旋钮" },
  { name: "fit", range: "cover / contain / stretch / pixel", def: "cover", note: "壁纸对齐方式，直接算在着色器 UV 里" },
  { name: "pan / flip", range: "[0..1] / [0|1]", def: "0.5 / 0", note: "位置偏移与水平 / 垂直镜像" },
]

export interface UpscaleRow {
  id: string
  name: string
  summary: string
  tag: "超分" | "抗锯齿" | "回退"
}

export const UPSCALE_ROWS: UpscaleRow[] = [
  { id: "off", name: "Off (native)", summary: "直接画到帧缓冲；msaa > 1 时走 SSAA 盒式解析。", tag: "超分" },
  { id: "bilinear", name: "Bilinear", summary: "一次双线性采样，最便宜。", tag: "超分" },
  { id: "bicubic", name: "Bicubic", summary: "4×4 Catmull-Rom。", tag: "超分" },
  { id: "lanczos", name: "Lanczos-2", summary: "4×4 Lanczos-2，16 抽样归一化。", tag: "超分" },
  { id: "fsr1", name: "FSR1 (EASU 12-tap + RCAS)", summary: "AMD FidelityFX FSR1：12-tap EASU 放大到临时 FBO，再 RCAS（uSharp = 0.8）对比度自适应锐化。", tag: "超分" },
  { id: "taau", name: "TAA-style", summary: "时域累积 uBlend = 0.16 + 3×3 邻域钳制；live 动态源自动退化为双线性并重置历史。", tag: "超分" },
  { id: "checker", name: "Checkerboard", summary: "按像素棋盘相位混合对角线邻居。", tag: "超分" },
  { id: "neural", name: "Neural-style sharpen", summary: "边缘锐化回退，结果钳制在局部十字范围内；不是神经网络。", tag: "回退" },
  { id: "ssaa2", name: "2×2 SSAA", summary: "内部 2× 渲染，boxDown() 对 2×2 源 texel 块精确平均。", tag: "抗锯齿" },
  { id: "ssaa4", name: "4×4 SSAA (16MP cap)", summary: "内部 4× 渲染，16 点盒式平均；超出 16 MP 预算时自动降低 factor。", tag: "抗锯齿" },
]

export const GUARD_LAYERS = [
  { layer: "L1", name: "生命周期熔断", body: "页面隐藏 / 失焦 → setPaused(\"window\", true) 立刻停 rAF；恢复后 300 ms 防抖再启动。", source: "src/guard.js attachWindowGuard() · src/webgl.js setPaused()" },
  { layer: "L2", name: "帧率上限", body: "setTargetFps(0…240)：按硬件档位 30 / 60 / 144，或手动指定；0 = 不限制。", source: "src/webgl.js setTargetFps() · src/config.js PRESETS" },
  { layer: "L3", name: "动态分辨率", body: "连续慢帧（gap > max(34 ms, 1.6×目标间隔)）累计 10 次 → 1.0→0.8→0.65→0.5；连续 300 个流畅帧逐级升回。", source: "src/webgl.js adapt() · SCALES" },
  { layer: "L4", name: "按需渲染（WebGL2）", body: "flow ≤ 0.02 时 1.5 s 后完全挂起；pointerdown / wheel / wake() 立即唤醒。", source: "src/webgl.js armIdle() / wake()" },
  { layer: "L5", name: "逃生舱", body: "webglcontextlost → onFault(\"lost\")，冻结 GPU 切静态薄纱；10 分钟内第二次丢失由 createContextGuard() 触发禁用。", source: "src/webgl.js onFault · src/guard.js createContextGuard()" },
  { layer: "L6", name: "证据式回滚", body: "手动帧率超过安全档且连续 5 秒超预算 → createBudgetGuard() 回调，回落到该档位的安全预设。", source: "src/guard.js createBudgetGuard()" },
]

export const BACKEND_COMPARE: [string, string, string][] = [
  ["状态", "默认 / 推荐", "实验"],
  ["着色语言", "GLSL ES 3.00（src/shaders.js）", "WGSL（src/webgpu.js）"],
  ["模糊", "13-tap 泊松高斯，1–4 次 ping-pong FBO", "独立模糊前置通道（同一 13-tap 内核）"],
  ["超分 / SSAA", "8 种超分模式 + 2×2 / 4×4 SSAA", "未实现（后处理只在 WebGL2 路径）"],
  ["初始化失败", "—", "无 navigator.gpu / adapter / device → createRenderer() 自动回落 WebGL2"],
  ["运行中丢失", "onFault(\"lost\") → L5 静态薄纱", "device.lost → onFault(\"lost\")"],
  ["flow = 0 按需挂起", "已接入（1.5 s 后挂起，wake 唤醒）", "尚未接入"],
  ["对上层接口", "start / stop / dispose / setParams / setUpscale / … / stats", "同一组接口（无 setUpscale / setWallpaperCanvas）"],
]

export const FPS_OPTIONS = [24, 30, 40, 48, 60, 90, 120, 144] as const
