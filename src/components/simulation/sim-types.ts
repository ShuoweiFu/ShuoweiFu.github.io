/**
 * Shared types and presets for the browser simulation.
 * Everything here is a front-end mimic of the plugin — no DSH connection.
 */

export type WallpaperId = "aurora" | "ocean" | "paper" | "neon" | "upload"
export type PerfTier = "eco" | "balanced" | "performance" | "extreme"
export type GlassTone = "light" | "dark"
export type InkLock = "auto" | "dark" | "light"

export interface PanelRect {
  /** CSS pixels relative to the canvas container, top-left origin */
  x: number
  y: number
  w: number
  h: number
}

export interface SimParams {
  wallpaper: WallpaperId
  animated: boolean
  refraction: number
  blur: number
  frost: number
  tint: number
  /** 0.25..0.92 — panel width as a fraction of the container width */
  panelSize: number
  glassTone: GlassTone
  inkLock: InkLock
  tier: PerfTier
  paused: boolean
}

export interface TierConfig {
  id: PerfTier
  label: string
  mono: string
  /** target frame rate used for the guard budget; 0 = uncapped */
  targetFps: number
  budgetMs: number
  maxDpr: number
  scale: number
  blurLevels: number
  note: string
}

export const TIER_CONFIG: Record<PerfTier, TierConfig> = {
  eco: {
    id: "eco",
    label: "节能",
    mono: "ECO",
    targetFps: 30,
    budgetMs: 33.3,
    maxDpr: 1,
    scale: 0.6,
    blurLevels: 1,
    note: "渲染缩放 0.6 · 1 级模糊 · DPR 1",
  },
  balanced: {
    id: "balanced",
    label: "均衡",
    mono: "BALANCED",
    targetFps: 60,
    budgetMs: 16.7,
    maxDpr: 1.25,
    scale: 0.8,
    blurLevels: 2,
    note: "渲染缩放 0.8 · 2 级模糊 · DPR 1.25",
  },
  performance: {
    id: "performance",
    label: "性能",
    mono: "PERFORMANCE",
    targetFps: 60,
    budgetMs: 16.7,
    maxDpr: 1.5,
    scale: 1,
    blurLevels: 3,
    note: "渲染缩放 1.0 · 3 级模糊 · DPR 1.5",
  },
  extreme: {
    id: "extreme",
    label: "极致",
    mono: "EXTREME",
    targetFps: 0,
    budgetMs: 8.3,
    maxDpr: 2,
    scale: 1,
    blurLevels: 3,
    note: "渲染缩放 1.0 · 3 级模糊 · DPR 2 · 不限帧",
  },
}

export const WALLPAPERS: { id: WallpaperId; name: string; mono: string }[] = [
  { id: "aurora", name: "极光", mono: "AURORA" },
  { id: "ocean", name: "深海", mono: "DEEP SEA" },
  { id: "paper", name: "纸墨", mono: "PAPER & INK" },
  { id: "neon", name: "霓虹夜", mono: "NEON NIGHT" },
  { id: "upload", name: "上传图片", mono: "UPLOAD" },
]

export const DEFAULT_SIM_PARAMS: SimParams = {
  wallpaper: "aurora",
  animated: true,
  refraction: 0.55,
  blur: 10,
  frost: 0.34,
  tint: 0.55,
  panelSize: 0.56,
  glassTone: "light",
  inkLock: "auto",
  tier: "balanced",
  paused: false,
}

export interface SimStats {
  kind: "webgl" | "canvas2d"
  fps: number
  /** average frame interval (rAF delta) in ms */
  frameMs: number
  /** CPU+GPU work measured around the draw call */
  workMs: number
  renderWidth: number
  renderHeight: number
  canvasWidth: number
  canvasHeight: number
  frames: number
  guardLevel: number
  guardScale: number
  blurLevels: number
  stages: {
    capture: number
    upload: number
    shader: number
    composite: number
    present: number
  }
  animating: boolean
  /** history of recent frame intervals for the sparkline (ms) */
  history: number[]
}

export interface GuardEvent {
  /** seconds since engine start */
  t: number
  layer: "L1" | "L2" | "L3" | "L4" | "L5" | "INFO"
  tone: "info" | "down" | "up" | "warn"
  text: string
  /** guard level after the event */
  level: number
}

export interface InkSample {
  luminance: number
  ink: "dark" | "light"
  ratio: number
  withBlack: number
  withWhite: number
  at: number
}

export interface SimEngineCallbacks {
  onStats: (stats: SimStats) => void
  onGuard: (event: GuardEvent) => void
  onInk: (sample: InkSample) => void
  onContextLost?: () => void
}

export interface SimEngine {
  readonly kind: "webgl" | "canvas2d"
  setParams(params: SimParams): void
  setPanel(rect: PanelRect): void
  setPointer(x: number, y: number, active: boolean): void
  setWallpaperImage(image: ImageBitmap | HTMLImageElement | null): void
  /** Force one redraw (e.g. after a drag starts while paused). */
  wake(): void
  dispose(): void
}

/** Guard ladder used by the simulated five-layer protector (dynamic resolution part). */
export const GUARD_LEVELS = [
  { scale: 1, blurDelta: 0, skipMod: 1, label: "L0 全速" },
  { scale: 0.8, blurDelta: 0, skipMod: 1, label: "L1 渲染缩放 0.80" },
  { scale: 0.65, blurDelta: -1, skipMod: 1, label: "L2 缩放 0.65 · 模糊 -1 级" },
  { scale: 0.5, blurDelta: -1, skipMod: 2, label: "L3 缩放 0.50 · 隔帧采样" },
] as const

export const SIM_DISCLAIMER =
  "模拟演示 / Simulated — 画面、帧时间、管线耗时、墨色读数与守卫日志全部由浏览器前端生成并模拟，不连接本地 DSH，也不代表插件在真实桌面上的采集数据。"
