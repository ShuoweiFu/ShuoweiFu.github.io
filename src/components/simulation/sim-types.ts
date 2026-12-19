/**
 * Types and presets for the browser simulation.
 *
 * The simulation is a standalone webpage, but its parameters, defaults and
 * WebGL pipeline mirror DSH-Theme-Engine (client/src/01-bootstrap.js,
 * 05-ink.js, 08-shaders.js, 10-webgl.js) — no DSH connection is involved.
 */

export type WallpaperId = "aurora" | "ocean" | "paper" | "neon" | "upload"
export type GlassTone = "light" | "dark"
export type InkLock = "auto" | "dark" | "light"
export type PresetId = "auto" | "igpu" | "balanced" | "beast"

export interface PanelRect {
  /** CSS pixels relative to the canvas container, top-left origin */
  x: number
  y: number
  w: number
  h: number
}

/** Mirrors the plugin's appearance / performance defaults (01-bootstrap.js DEFAULT_SETTINGS). */
export interface SimParams {
  wallpaper: WallpaperId
  /** 动画 = 着色器时间流动；静止 = 冻结时间、仅交互时重绘 */
  animated: boolean
  /** 背景模糊 0–48 px（默认 10） */
  blur: number
  /** 背景饱和 1.0–2.4（默认 1.4） */
  saturation: number
  /** 液态流动 0–1.5（默认 0.9）；≤ 0.02 时 1.5 s 后按需挂起 */
  flow: number
  /** 壁纸压暗 0–0.6（默认 0.08） */
  dim: number
  /** 玻璃着色 0–1（默认 0.55，token 层） */
  tint: number
  /** 霜面浓度 0–1（默认 0.34，token 层，唯一控制厚度的滑条） */
  veil: number
  /** 0.3..0.9 — panel width as a fraction of the container width */
  panelSize: number
  glassTone: GlassTone
  inkLock: InkLock
  /** 智能预设：auto 按显卡探测结果选择 */
  preset: PresetId
  /** 最大帧率：0 = 无限制 */
  fps: number
  /** 自动降分辨率（动态分辨率 1.0 → 0.8 → 0.65 → 0.5） */
  autoScale: boolean
  paused: boolean
}

export const WALLPAPERS: { id: WallpaperId; name: string; mono: string }[] = [
  { id: "aurora", name: "极光", mono: "AURORA BLOOM" },
  { id: "ocean", name: "深海", mono: "DEEP SEA" },
  { id: "paper", name: "纸墨", mono: "PAPER & INK" },
  { id: "neon", name: "霓虹夜", mono: "NEON NIGHT" },
  { id: "upload", name: "上传图片", mono: "UPLOAD" },
]

export const DEFAULT_SIM_PARAMS: SimParams = {
  wallpaper: "aurora",
  animated: true,
  blur: 10,
  saturation: 1.4,
  flow: 0.9,
  dim: 0.08,
  tint: 0.55,
  veil: 0.34,
  panelSize: 0.56,
  glassTone: "light",
  inkLock: "auto",
  preset: "auto",
  fps: 30,
  autoScale: true,
  paused: false,
}

export interface SimStats {
  kind: "webgl" | "canvas2d"
  /** measured rendered frames per second (last ~1 s) */
  fps: number
  /** smoothed rAF tick gap (perf.frameGap in the plugin) */
  frameMs: number
  /** smoothed render cost ms (perf.ms in the plugin) */
  workMs: number
  renderWidth: number
  renderHeight: number
  canvasWidth: number
  canvasHeight: number
  frames: number
  /** 动态分辨率当前倍率：SCALES[scaleIndex] */
  scale: number
  scaleIndex: number
  autoScale: boolean
  blurPasses: number
  blurRadius: number
  stages: {
    capture: number
    upload: number
    shader: number
    composite: number
    present: number
  }
  animating: boolean
  idle: boolean
  /** recent rAF gaps (ms) for the sparkline */
  history: number[]
}

export interface GuardEvent {
  /** seconds since engine start */
  t: number
  layer: "L1" | "L2" | "L3" | "L4" | "L5" | "INFO"
  tone: "info" | "down" | "up" | "warn"
  text: string
  level: number
}

export interface InkSample {
  /** luminance sampled from the rendered glass pixels (readPixels) */
  luminance: number
  /** effective ink after the manual lock */
  ink: "dark" | "light"
  ratio: number
  withBlack: number
  withWhite: number
  /** plugin decideInk() output on the wallpaper content luminance */
  autoInk: "dark" | "light"
  contentLuminance: number
  /** veil the user asked for vs veil after the plugin's 7:1 floor */
  veilUser: number
  veilEffective: number
  at: number
}

export interface SimEngineCallbacks {
  onStats: (stats: SimStats) => void
  onGuard: (event: GuardEvent) => void
  onInk: (sample: InkSample) => void
  onContextLost?: () => void
}

export interface WallpaperSource {
  source: HTMLCanvasElement
  width: number
  height: number
}

export interface SimEngine {
  readonly kind: "webgl" | "canvas2d"
  setParams(params: SimParams): void
  setPanel(rect: PanelRect): void
  setPointer(x: number, y: number, active: boolean): void
  setWallpaper(source: WallpaperSource): void
  /** Force one redraw (e.g. after a drag while paused / idle). */
  wake(): void
  dispose(): void
}

export const SIM_DISCLAIMER =
  "模拟演示 / Simulated — 实时模拟直接复用了 DSH-Theme-Engine 的 GLSL 着色器（client/src/08-shaders.js）与渲染参数，但壁纸为本站自绘图片、桌面采集与管线耗时/守卫日志为前端模拟，不连接本地 DSH，也不代表插件在真实桌面上的采集数据。"
