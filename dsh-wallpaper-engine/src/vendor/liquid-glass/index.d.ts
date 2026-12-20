/** Type declarations for the vendored liquid-glass-js library (src/vendor/liquid-glass/*.js). */

export interface InkSample {
  lum: number
  content: number
  busy: number
}

export interface UpscaleState {
  mode: string
  scale: number
  msaa: number
  history?: boolean
}

export interface RendererStats {
  mode: string
  scale: number
  scaleIndex?: number
  fps: number
  frames: number
  paused: string[]
  focus: boolean
  vis: string
  vp: [number, number]
  geo: {
    scr: [number, number]
    dpr: number
    pos: [number, number]
    canvas: [number, number]
    scale: number
  }
  tex: [number, number] | null
  blur: [number, number] | null
  canvas: [number, number]
  ms: number
  frameGap?: number
  texErr?: string | null
  upscale?: UpscaleState
  backend?: string
  texVersion?: number
  mem?: unknown
}

export interface RendererParams {
  sat?: number
  dim?: number
  flow?: number
  blur?: number
  tint?: number
  fit?: number
  pan?: [number, number]
  flip?: [number, number]
}

export interface UpscaleOptions {
  mode?: string
  scale?: number
  msaa?: number
  [key: string]: unknown
}

export interface RendererOptions {
  container?: HTMLElement | null
  canvas?: HTMLCanvasElement
  zIndex?: number
  powerPreference?: "high-performance" | "low-power" | "default"
  onFault?: (kind: "lost" | "restored") => void
  onInk?: (sample: InkSample) => void
  onBeat?: () => number
  onLog?: (message: string) => void
  keepCanvas?: boolean
  mode?: string
  fallbackToWebGL?: boolean
  mouseClient?: boolean
  signal?: AbortSignal
}

export interface LiquidRenderer {
  canvas: HTMLCanvasElement
  ready?: Promise<boolean>
  setWallpaper(url: string, kind?: "image" | "video" | "animation"): Promise<boolean>
  setWallpaperCanvas?(source: HTMLCanvasElement): Promise<boolean>
  clearWallpaperSource?(): void
  setParams(next: RendererParams): void
  setMouse(x: number, y: number): void
  setTargetFps(value: number): void
  setAutoScale(value: boolean): void
  setUpscale?(next: UpscaleOptions): void
  setPaused(reason: string, paused: boolean): void
  wake(): void
  hasTexture(): boolean
  benchmark?(count?: number): Promise<unknown> | unknown
  stats(): RendererStats
  start(): void
  stop(): void
  dispose(): void
}

export interface Upscaler {
  setOptions(next: { mode?: string }): void
  setLiveMotion(value: boolean): void
  render(scene: { tex: WebGLTexture; width: number; height: number }, outW: number, outH: number): boolean
  resetHistory(): void
  dispose(): void
  stats(): { mode: string; frames: number; out: [number, number]; history: boolean }
}

export interface GlassTokens {
  [name: string]: { light: string; dark: string }
}

export interface HardwareInfo {
  probed: boolean
  renderer: string
  vendor: string
  tier: "igpu" | "balanced" | "beast" | "unknown"
  webgpu: boolean
}

export const VERTEX_SHADER: string
export const FRAGMENT_SHADER: string
export const BLUR_FRAGMENT_SHADER: string
export function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader
export function createLiquidCanvas(options?: RendererOptions): LiquidRenderer | null
export function createWebGpuCanvas(options?: RendererOptions): LiquidRenderer | null
export function createRenderer(options?: RendererOptions): Promise<LiquidRenderer | null>
export function createUpscaler(gl: WebGL2RenderingContext): Upscaler
export function measureInk(source: CanvasImageSource, sizeHint?: number): InkSample | null
export function frameFromVideo(url: string): Promise<HTMLCanvasElement>
export function createLiveWallpaper(url: string, kind: string): { dispose(): void; ready: Promise<boolean>; element?: HTMLElement }
export function liveWallpaperFrame(source: unknown, canvas: HTMLCanvasElement): HTMLCanvasElement | null
export function setLivePrefs(next: { rate?: number; volume?: number; muted?: boolean }): void
export const livePrefs: { rate: number; volume: number; muted: boolean }
export const BLACK_LUM: number
export const RECOVER_LUM: number
export function linearize(channel: number): number
export function relativeLum(r: number, g: number, b: number): number
export function encodeLum(lum: number): number
export function decideInk(contentLum: number, tint: number, veil: number, darkTheme: boolean): { ink: "dark" | "light"; veil: number }
export function createBlackWatch(): { isBlackSwap(sample: { lum?: number } | null): boolean; reset(): void }
export function isBlackSwap(sample: { lum?: number } | null): boolean
export function clampAlpha(value: number): number
export function hexRgb(hex: string): [number, number, number] | null
export function mixRgb(from: [number, number, number], to: [number, number, number], amount: number): [number, number, number]
export function rgbHex(rgb: number[]): string
export function rgba(rgb: number[], alpha: number): string
export function glassTokens(tint: number, veil: number, ink: string, options?: { force?: string; base?: string; density?: number }): GlassTokens
export function contrastRatio(a: number[], b: number[]): number
export function flattenGlassTokens(tokens: GlassTokens, mode?: "light" | "dark"): Record<string, string>
export function applyGlassTokens(target: { style?: CSSStyleDeclaration } | CSSStyleDeclaration, tokens: GlassTokens, mode?: "light" | "dark"): Record<string, string>
export const DPR_CAP: number
export const SCALES: number[]
export const UPSCALE_MODES: string[]
export const SSAA_LEVELS: number[]
export const FPS_OPTIONS: number[]
export const FIT_IDS: string[]
export const MODE_IDS: string[]
export const MODE_KEYS: string[]
export const MODE_DEFAULTS: Record<string, unknown>
export const DEFAULT_SETTINGS: {
  enabled: boolean
  blur: number
  saturation: number
  tint: number
  veil: number
  dim: number
  flow: number
  fps: number
  autoScale: boolean
  colorMode: string
  customColor: string
  autoInvert: boolean
  ink: string
  renderMode: string
  upscale: string
  upscaleScale: number
  msaa: number
  fit: string
  panX: number
  panY: number
  flipX: boolean
  flipY: boolean
  preset: string
}
export const PRESETS: Record<string, { renderMode: string; fps: number; autoScale: boolean }>
export const SAFE_FPS: Record<string, number>
export const PRESET_OF_TIER: Record<string, string>
export const PRESET_IDS: string[]
export function effectivePreset(preset: string, tier: string): string
export function preferredPower(preset: string, tier: string): string
export function classifyGpu(raw: string): "igpu" | "balanced" | "beast" | "unknown"
export function probeHardware(): HardwareInfo
export function normalizeSettings(raw: unknown): typeof DEFAULT_SETTINGS
export function attachWindowGuard(renderer: LiquidRenderer | null, options?: { onResume?: () => void; onVisibility?: (hidden: boolean) => void }): () => void
export function createBudgetGuard(options?: Record<string, unknown>): () => void
export function createContextGuard(options?: { windowMs?: number; onStatic?: (e: { kind: string; count: number }) => void; onDisable?: (e: { kind: string; count: number }) => void }): { handle(kind: string): "static" | "off" | null; reset(): void; readonly count: number }
export const GLASS_CSS: string
