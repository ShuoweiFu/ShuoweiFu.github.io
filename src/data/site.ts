import meta from "./plugin-meta.json"

export const PLUGIN = meta
export const VERSION = meta.version as string
export const VERSION_DISPLAY = meta.versionDisplay as string
export const LICENSE = meta.license as string
export const GITHUB_URL = meta.repoUrl as string
export const NPM_URL = meta.npmUrl as string

export interface NavItem {
  to: string
  label: string
  mono: string
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "首页", mono: "HOME" },
  { to: "/simulation", label: "实时模拟", mono: "SIMULATION" },
  { to: "/features", label: "产品细节", mono: "FEATURES" },
  { to: "/lab", label: "原理实验", mono: "LAB" },
  { to: "/docs", label: "技术文档", mono: "DOCS" },
  { to: "/changelog", label: "更新日志", mono: "CHANGELOG" },
]

export const HERO = {
  eyebrow: "SYS.00 / DEEPSEEK HARNESS THEME ENGINE PLUGIN",
  title: "DSH Theme Engine",
  tagline: "桌面在玻璃后面，壁纸归你管。",
  subtitle:
    "把 DeepSeek Harness 不透明的方形界面变成一块会流动的玻璃：玻璃后面是你真实的桌面、正在播放的 Wallpaper Engine 壁纸，或你随手挑的一张图片、一段视频。",
  npmCommand: "npm pack dsh-theme-engine",
  installCommand: 'plugin_manager install_bundle target="<下载的 .tgz 或源码绝对路径>"',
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
    body: "固定的半透明白玻璃在亮壁纸上会糊成一片，在暗壁纸上又看不见。",
    answer: "自适应墨色",
    metric: "7:1",
    metricLabel: "目标对比度 · 4.5:1 复核",
    source: "client/src/05-ink.js · client/src/15-ink-regions.js · client/src/12-apply.js",
  },
  {
    id: "guard",
    index: "P.02",
    label: "性能焦虑",
    title: "全屏片元着色器很容易吃掉核显",
    body: "模糊、域扭曲与噪声在 Iris Xe / UHD 上可能占掉三成以上的 GPU；核显没有独立显存，超帧率只是在发热。",
    answer: "五层性能守卫",
    metric: "5 层",
    metricLabel: "熔断 · 限帧 · 动态分辨率 · 按需 · 逃生舱",
    source: "client/src/10-webgl.js · client/src/06-guard.js · client/src/01-bootstrap.js",
  },
  {
    id: "backend",
    index: "P.03",
    label: "后端差异",
    title: "WebGL 兼容好，WebGPU 更实验",
    body: "不同显卡、浏览器对 WebGPU 的支持参差不齐，不能把稳定性押在单一后端上。",
    answer: "双后端 + 硬件档位",
    metric: "3 档 / 2 后端",
    metricLabel: "核显保命 · 独显均衡 · 火神狂暴",
    source: "client/src/10-webgl.js · client/src/09-webgpu.js · client/src/01-bootstrap.js",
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
    title: "真实桌面背景",
    summary: "按屏幕坐标 1:1 映射桌面；DSH 下方压着的浏览器、编辑器、播放器会被合成进来。",
    mono: "DESKTOP CAPTURE",
    source: "host/helper.js · tools/capture/lg-capture.cpp",
  },
  {
    index: "02",
    title: "液态玻璃着色器",
    summary: "13-tap 泊松高斯模糊、域扭曲、指针涟漪、色散、焦散与扫光；WebGL / WebGPU 双后端。",
    mono: "WATER SHADER",
    source: "client/src/08-shaders.js · client/src/10-webgl.js",
  },
  {
    index: "03",
    title: "壁纸引擎中枢",
    summary: "扫描本机 Steam / Wallpaper Engine 库；视频流式播放、网页沙箱渲染、场景交给内置 WebWallGL。",
    mono: "WALLPAPER HUB",
    source: "host/wallpaper-engine.js · host/web-frame.js · host/webwallgl.js",
  },
  {
    index: "04",
    title: "自适应墨色",
    summary: "测量局部亮度，在黑白文字之间自动切换，目标 WCAG 7:1；手动选择永远优先。",
    mono: "ADAPTIVE INK",
    source: "client/src/05-ink.js · client/src/15-ink-regions.js · client/src/12-apply.js",
  },
  {
    index: "05",
    title: "五种颜色模式",
    summary: "跟随主题 / 浅色 / 深色 / 自定义颜色 / 智能取色；每个模块、每种模式各存一份参数。",
    mono: "COLOR MODES",
    source: "client/src/03-settings.js",
  },
  {
    index: "06",
    title: "硬件自适应与性能守卫",
    summary: "按显卡分三档，五层性能保护加实测回滚，另有 FSR1 超分与 SSAA。",
    mono: "PERF GUARD",
    source: "client/src/10-webgl.js · client/src/10a-upscale.js · client/src/06-guard.js",
  },
  {
    index: "07",
    title: "声音与律动",
    summary: "本地播放列表、系统音频捕获或 WASAPI loopback 128 bins，低音落下时玻璃跟着呼吸。",
    mono: "AUDIO REACTIVE",
    source: "host/audio.js · client/src/14-audio.js",
  },
  {
    index: "08",
    title: "灵动岛与插件管理",
    summary: "会话状态、审批/提问、用量、资源、材质、布局与专注计时；诊断日志与三渠道更新。",
    mono: "ISLAND + MANAGER",
    source: "host/island.js · client/src/16-island.js · host/update-check.js",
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
    title: "安装",
    body: "把 Release 包、源码目录或 npm 打包生成的 .tgz 交给 DSH 的插件安装器。",
    mono: "INSTALL",
    code: 'plugin_manager install_bundle target="<tgz / 源码绝对路径>"',
  },
  {
    index: "02",
    title: "刷新",
    body: "安装完成后刷新 DSH 页面，左侧边栏出现「主题引擎」。点它，设置页会整页铺在右侧主工作区。",
    mono: "RELOAD",
  },
  {
    index: "03",
    title: "调整",
    body: "选背景来源与外观，按显卡挑性能档；出问题时到插件管理导出诊断日志。",
    mono: "TUNE",
  },
]

export const REQUIREMENTS = [
  { item: "系统", value: "Windows 11，或 Windows 10 build 20348+" },
  { item: "宿主", value: "DSH 桌面版（DeepSeek Harness Desktop）" },
  { item: "运行时", value: "Node.js ≥ 20（仅开发 / 构建需要；安装包已带原生助手）" },
  { item: "显示器", value: "只映射主显示器（副屏不拼接）" },
  { item: "许可", value: `${LICENSE} · 允许商用、修改、再分发，需保留版权与许可声明` },
]

export const FPS_OPTIONS = [24, 30, 40, 48, 60, 90, 120, 144] as const

export interface TierRow {
  id: "igpu" | "balanced" | "beast"
  name: string
  label: string
  gpu: string
  backend: string
  fps: number
  dynamicScale: boolean
  occludedComposite: boolean
  note: string
}

export const TIERS: TierRow[] = [
  {
    id: "igpu",
    name: "核显保命档",
    label: "核显",
    gpu: "Intel Iris Xe / UHD / HD、AMD Radeon Graphics / Vega、Apple M、Mali、Adreno、PowerVR；未知 / 虚拟机 / 软件渲染",
    backend: "WebGL",
    fps: 30,
    dynamicScale: true,
    occludedComposite: true,
    note: "手动帧率超过 40 会显示 ⚠：核显超过 40 帧只会更烫。",
  },
  {
    id: "balanced",
    name: "独显均衡档",
    label: "入门独显",
    gpu: "GTX 10 / 16、RTX 20 / 30、RX 5000–7000、Arc A",
    backend: "WebGL",
    fps: 60,
    dynamicScale: true,
    occludedComposite: true,
    note: "均衡帧率与发热，动态分辨率兜底。",
  },
  {
    id: "beast",
    name: "火神狂暴档",
    label: "高端独显",
    gpu: "RTX 40 / 50、RTX A、RX 9000、Arc B",
    backend: "WebGPU（回落 WebGL）",
    fps: 144,
    dynamicScale: false,
    occludedComposite: true,
    note: "向浏览器请求 high-performance GPU；其他档提示 low-power。",
  },
]

export interface GuardLayer {
  layer: string
  name: string
  mechanism: string
}

export const GUARD_LAYERS: GuardLayer[] = [
  {
    layer: "L1",
    name: "生命周期熔断",
    mechanism: "窗口隐藏 / 失焦立刻停 rAF；回来等 300 ms 防抖再恢复，避免 Alt+Tab 抖 GPU。",
  },
  {
    layer: "L2",
    name: "帧率上限",
    mechanism: "按档位限制 30 / 60 / 144，或手动 24–144 / 无限制；「无限制」只建议独显台式机。",
  },
  {
    layer: "L3",
    name: "动态分辨率",
    mechanism: "连续 10 个慢帧 → 1.0 → 0.8 → 0.65 → 0.5 逐级降；连续 300 个流畅帧再升回；默认从 0.8 起步。",
  },
  {
    layer: "L4",
    name: "按需渲染（WebGL）",
    mechanism: "液态流动 ≤ 0.02 时 1.5 s 后完全挂起；移动 / 点击 / 滚轮 / 拖动立即唤醒。WebGPU 尚未接入。",
  },
  {
    layer: "L5",
    name: "逃生舱",
    mechanism: "webglcontextlost → 冻结 GPU，切静态半透明遮罩 + 提示条；10 分钟内第二次 → 自动关闭插件，可重试。",
  },
]

export const BACKENDS = [
  {
    name: "WebGL",
    status: "默认 / 推荐",
    points: [
      "兼容性最好；13-tap 模糊用 ping-pong FBO 堆半径",
      "已接入 flow = 0 的按需挂起（1.5 s 后完全挂起）",
      "上采样器支持 bilinear / bicubic / lanczos / FSR1 / TAA-style / 棋盘 / 神经风格锐化",
    ],
    source: "client/src/10-webgl.js · client/src/10a-upscale.js",
  },
  {
    name: "WebGPU",
    status: "实验",
    points: [
      "WGSL 重写同一套管线；独立模糊前置通道",
      "拿不到 adapter 或初始化失败时自动回落 WebGL",
      "运行中 device.lost 会触发第五层保护；尚未接入 flow = 0 按需挂起",
    ],
    source: "client/src/09-webgpu.js · client/src/08-shaders.js",
  },
]

export const BACKEND_API = "start / stop / dispose / setParams / setTargetFps / setAutoScale / setPaused / wake / stats / setWallpaper"

export const UPSCALE_MODES = [
  { id: "off", name: "关闭（原生）", note: "直接按渲染分辨率输出" },
  { id: "bilinear", name: "双线性", note: "单次采样，最省" },
  { id: "bicubic", name: "双三次", note: "4×4 Catmull-Rom" },
  { id: "lanczos", name: "Lanczos", note: "4×4 Lanczos-2" },
  { id: "fsr1", name: "FSR1（EASU 12-tap + RCAS）", note: "AMD FidelityFX FSR1 · MIT 许可移植" },
  { id: "taau", name: "TAA-style（时域累积）", note: "3×3 邻域钳制" },
  { id: "checker", name: "棋盘混合", note: "棋盘格重建" },
  { id: "neural", name: "神经风格锐化", note: "WebGL 边缘锐化回退，不是神经网络" },
]

export const LANGUAGES = [
  { code: "zh", name: "简体中文" },
  { code: "en", name: "English" },
  { code: "de", name: "Deutsch" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
  { code: "ja", name: "日本語" },
  { code: "pt", name: "Português" },
  { code: "ru", name: "Русский" },
]

export const CLOSURE_CHAIN = [
  "常驻助手 --serve",
  "启动失败 / 超时 / 连续错误 ↓ 一次性 lg-capture.exe",
  "仍失败 ↓ PowerShell 合成脚本（较慢，但总在）",
]

export const AUDIO_CHAIN = [
  "bin/lg-audio.exe · WASAPI loopback 采集系统混音并 FFT",
  "宿主 SSE /liquid-glass/audio/stream 推送 128 个频段值",
  "postMessage 送进沙箱 iframe → wallpaperRegisterAudioListener 回调",
  "降级：16 ms 轮询 /audio/spectrum → 再降级 getDisplayMedia",
]

export const SIM_NOTICE =
  "模拟演示 / Simulated — 以下画面与数值全部在浏览器内由前端生成，不连接本地 DSH，也不代表真实采集数据。"
