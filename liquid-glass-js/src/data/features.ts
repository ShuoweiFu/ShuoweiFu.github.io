export interface PipelineNode {
  id: string
  index: string
  title: string
  mono: string
  summary: string
  devDetail: string
  sources: string[]
}

export const PIPELINE_NODES: PipelineNode[] = [
  {
    id: "texture",
    index: "01",
    title: "纹理输入与上传",
    mono: "TEXTURE",
    summary:
      "图片、视频、gif / apng 或任意 canvas 成为背景纹理；长边压到 ≤ 2048 px，换壁纸时用 420 ms 交叉淡入，亮帧之后最多拒绝 2 帧近黑帧。",
    devDetail:
      "setWallpaper(url, kind) → fetch + createImageBitmap（>2048 时 resizeQuality high）或 createLiveWallpaper()；gl.texImage2D(RGBA, UNSIGNED_BYTE)，UNPACK_FLIP_Y_WEBGL = false，着色器里显式翻 V。live 视频用 requestVideoFrameCallback + 33 ms 兜底定时器，按渲染帧率节流上传。",
    sources: ["src/webgl.js setWallpaper() / startLiveSource()", "src/capture.js", "src/ink.js isBlackSwap()"],
  },
  {
    id: "blur",
    index: "02",
    title: "13-tap 模糊预通道",
    mono: "BLUR",
    summary:
      "全分辨率 FBO 上跑归一化 13-tap 泊松高斯，按滑条半径自动 ping-pong 1–4 次；blur = 0 时直接采样原图、释放模糊目标。",
    devDetail:
      "targetRadius = clamp(blur · texelScale · 0.9, 1.2, 36)；passes = clamp(ceil(targetRadius / 9), 1, 4)；radius = clamp(targetRadius / passes, 1.2, 10)。内核：中心 0.1370，四轴 1.41r × 0.1044，四对角 1r × 0.0820，四远轴 2.2r × 0.0294（总和约 1.0002）。只在纹理上传或 blur 变化时运行。",
    sources: ["src/shaders.js BLUR_FRAGMENT_SHADER", "src/webgl.js renderBlur()"],
  },
  {
    id: "liquid",
    index: "03",
    title: "液态主着色器",
    mono: "SHADER",
    summary:
      "屏幕空间映射 + 两倍频 fbm 域扭曲、指针涟漪、红蓝反向色散、双正弦焦散与对角扫光，再叠加饱和度与压暗。",
    devDetail:
      "warp = (fbm − 0.5) × 0.05 × flow × (1 + beat·0.75)；ripple = sin(dist·26 − t·2.2) · exp(−dist·5) · 0.012 × flow × uRipple（光标静止 2.5 s 后整屏跳过）；色散 (uv − 0.5) × 0.004 每通道一次采样；焦散 0.22 × flow × (1 + beat·0.8)；扫光 0.03 × flow × (1 + beat·0.5)；uniforms 含 uBlend 用于换壁纸交叉淡入。",
    sources: ["src/shaders.js FRAGMENT_SHADER", "src/webgl.js render()"],
  },
  {
    id: "post",
    index: "04",
    title: "超分 / SSAA 后处理",
    mono: "POST",
    summary:
      "超分激活时主着色器画进低分辨率 sceneTarget，再由 8 种超分模式之一放大；SSAA 激活时主着色器画进 2×/4× 超采样目标，再由 boxDown() 精确平均。两者互斥。",
    devDetail:
      "factor = mode === \"off\" ? clamp(msaa, 1, 4) : clamp(scale × SCALES[scaleIndex], 0.125, 1)；当 outputW·outputH·factor² > 16,000,000 时按 sqrt(budget / pixels) 降 factor。taau 每帧轮换 9 个亚像素 jitter；live 源自动退化为双线性并重置历史。",
    sources: ["src/upscale.js", "src/webgl.js render()", "src/config.js SCALES / DPR_CAP"],
  },
  {
    id: "present",
    index: "05",
    title: "输出与五层保护",
    mono: "PRESENT",
    summary:
      "画到全屏 canvas（fixed z-index -2 或容器内 absolute）；同时受失焦暂停、帧率上限、动态分辨率、按需挂起与上下文丢失逃生舱保护。",
    devDetail:
      "DPR 上限 1.5（容器模式按 CSS 像素 1:1）；canvas 在首帧纹理就绪前保持 opacity 0，首帧后 reveal。stats() 暴露 mode / scale / ms / frameGap / canvas / tex / upscale；benchmark() 用 1px readPixels 做闭环 GPU 计时。",
    sources: ["src/webgl.js · src/guard.js", "src/styles.js GLASS_CSS", "src/config.js PRESETS"],
  },
]

export type MatrixFilter = "all" | "shader" | "blur" | "upscale" | "aa" | "backend" | "ink" | "guard" | "integration"

export const MATRIX_FILTERS: { id: MatrixFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "shader", label: "液态着色器" },
  { id: "blur", label: "模糊预通道" },
  { id: "upscale", label: "超分" },
  { id: "aa", label: "SSAA" },
  { id: "backend", label: "后端" },
  { id: "ink", label: "自适应墨色" },
  { id: "guard", label: "性能守卫" },
  { id: "integration", label: "接入与纹理" },
]

export interface MatrixRow {
  id: string
  name: string
  value: string
  module: string
  devNote: string
  filter: Exclude<MatrixFilter, "all">
}

export const FEATURE_MATRIX: MatrixRow[] = [
  { id: "warp", name: "域扭曲", value: "画面像水一样缓慢游动，图标轻微弯曲", module: "主着色器", devNote: "两倍频 fbm，振幅 0.05 × flow", filter: "shader" },
  { id: "ripple", name: "指针涟漪", value: "鼠标划过处荡开波纹，停下后功耗归零", module: "主着色器", devNote: "0.012 × flow，2.5 s 无移动 uRipple = 0 整屏跳过", filter: "shader" },
  { id: "ca", name: "色散", value: "边缘出现厚玻璃般的红蓝错位", module: "主着色器", devNote: "(uv − 0.5) × 0.004，每通道一次纹理采样", filter: "shader" },
  { id: "caustic", name: "焦散与扫光", value: "缓慢水光与斜向高光带", module: "主着色器", devNote: "焦散 0.22 × flow；扫光 0.03 × flow", filter: "shader" },
  { id: "beat", name: "节拍呼吸", value: "外部音频节拍驱动所有流动效果同步起伏", module: "主着色器", devNote: "onBeat() 返回 0..1，乘到 warp/ripple/caustic/band", filter: "shader" },
  { id: "blur", name: "13-tap 模糊", value: "霜面从清晰到 48 px 柔焦都平滑无带状", module: "模糊预通道", devNote: "归一化泊松高斯，全分辨率 FBO，1–4 次 ping-pong", filter: "blur" },
  { id: "sharp", name: "清晰模式", value: "模糊拉到 0 得到像素级原图", module: "模糊预通道", devNote: "blur ≤ 0.5 跳过预通道并释放 FBO", filter: "blur" },
  { id: "crossfade", name: "换壁纸交叉淡入", value: "切换壁纸不会硬切闪一下", module: "纹理", devNote: "420 ms uBlend 混合旧快照，blur = 0 也生效", filter: "blur" },
  { id: "fsr1", name: "FSR1 超分", value: "65% 内部分辨率渲染仍有锐利边缘", module: "超分", devNote: "12-tap EASU → 临时 FBO → RCAS uSharp 0.8（AMD MIT）", filter: "upscale" },
  { id: "spatial", name: "空间滤波族", value: "按硬件在画质与开销之间选一档", module: "超分", devNote: "bilinear / bicubic / lanczos / checker / neural 五种 GLSL 实现", filter: "upscale" },
  { id: "taau", name: "TAA 时域累积", value: "静态画面逐帧收敛到更干净的结果", module: "超分", devNote: "uBlend 0.16 + 3×3 邻域钳制；live 源自动退化双线性", filter: "upscale" },
  { id: "ssaa", name: "2×2 / 4×4 SSAA", value: "超采样 + 精确块平均，换来干净抗锯齿边缘", module: "SSAA", devNote: "内部 2×/4× 绘制 + boxDown() 精确块平均（沿用历史 msaa 语义）；16 MP 预算上限", filter: "aa" },
  { id: "mutex", name: "超分 / SSAA 互斥", value: "不会误把超分结果再降采样", module: "调度", devNote: "setUpscale() 里显式传入的一方生效；normalizeSettings 同步约束", filter: "aa" },
  { id: "webgl", name: "WebGL2 渲染器", value: "GLSL ES 3.00 + VAO，核显与独显都稳定运行", module: "后端", devNote: "GLSL ES 3.00 / VAO / RGBA8；与 DSH 壁纸引擎 WebWallGL 同用 WebGL2", filter: "backend" },
  { id: "webgpu", name: "WebGPU 后端", value: "高端独显可选实验性 WGSL 管线", module: "后端", devNote: "createRenderer() 初始化失败自动回落 WebGL2", filter: "backend" },
  { id: "ink", name: "自适应墨色", value: "亮壁纸深色字、暗壁纸浅色字，始终清晰", module: "墨色", devNote: "decideInk() 以 WCAG 7:1 为目标；手动锁定优先", filter: "ink" },
  { id: "tokens", name: "玻璃 token 表", value: "卡片、菜单、文字层级与霜面浓度联动", module: "墨色", devNote: "glassTokens() 输出 light/dark 两套，共 50+ token", filter: "ink" },
  { id: "blackframe", name: "黑帧防护", value: "视频循环或采集抖动不再整屏闪黑", module: "墨色", devNote: "亮帧后最多拒绝 2 帧 lum < 0.05 的帧", filter: "ink" },
  { id: "guard", name: "五层性能守卫", value: "核显不烫、后台不空转、失焦自动停", module: "性能", devNote: "L1 暂停 / L2 限帧 / L3 DRS / L4 按需 / L5 逃生舱", filter: "guard" },
  { id: "rollback", name: "预算回滚", value: "手动超档导致持续掉帧时自动收回", module: "性能", devNote: "createBudgetGuard()：连续 5 秒超预算 → 安全预设", filter: "guard" },
  { id: "live", name: "活体纹理", value: "视频、gif、动态 canvas 都能当壁纸", module: "纹理", devNote: "requestVideoFrameCallback / 隐藏 <img> / setWallpaperCanvas()", filter: "integration" },
  { id: "container", name: "容器模式", value: "玻璃可以作为页面里任意区域的背景", module: "接入", devNote: "createLiquidCanvas({ container })：absolute 定位 + cover 映射", filter: "integration" },
  { id: "esm", name: "零依赖 ESM", value: "一行 import 接入，无需框架或构建工具", module: "接入", devNote: "纯 ESM 模块，浏览器原生 <script type=module> 可直接加载", filter: "integration" },
]
