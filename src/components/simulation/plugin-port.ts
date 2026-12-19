/**
 * Thin adapter around the real DSH-Theme-Engine client code.
 *
 * Everything in plugin-code.generated.ts is copied verbatim from the plugin by
 * scripts/sync-plugin-code.mjs (shaders from client/src/08-shaders.js,
 * classifyGpu from client/src/01-bootstrap.js, ink helpers from client/src/05-ink.js).
 * This file only adds the small amount of plumbing a standalone webpage needs:
 * hardware probe, preset table, token formulas and the wallpaper ink probe.
 */
import {
  classifyGpu,
  decideInk as pluginDecideInk,
  linearize,
  relativeLum,
} from "./plugin-code.generated"

export { pluginDecideInk, linearize, relativeLum }

/** client/src/10-webgl.js: the dynamic-resolution ladder shared by both backends. */
export const SCALES = [1, 0.8, 0.65, 0.5] as const

/** client/src/01-bootstrap.js: one DPR cap for both backends. */
export const DPR_CAP = 1.5

export type GPUClass = "igpu" | "balanced" | "beast" | "unknown"
export type EffectivePreset = "igpu" | "balanced" | "beast"

export interface Hardware {
  renderer: string
  vendor: string
  tier: GPUClass
  webgpu: boolean
}

let cachedHardware: Hardware | null = null

/** Same probe as client/src/01-bootstrap.js probeHardware(): one throwaway GL context. */
export function probeHardware(): Hardware {
  if (cachedHardware) return cachedHardware
  const hw: Hardware = { renderer: "", vendor: "", tier: "unknown", webgpu: false }
  try {
    const canvas = document.createElement("canvas")
    canvas.width = 1
    canvas.height = 1
    const gl = (canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null
    if (gl) {
      const debug = gl.getExtension("WEBGL_debug_renderer_info")
      hw.renderer = String(
        (debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || "",
      ).trim()
      hw.vendor = String(
        (debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR)) || "",
      ).trim()
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    }
  } catch {
    /* a blocked probe only means we stay on the protective profile */
  }
  try {
    hw.webgpu = Boolean((navigator as Navigator & { gpu?: unknown }).gpu)
  } catch {
    hw.webgpu = false
  }
  hw.tier = classifyGpu(`${hw.vendor} ${hw.renderer}`) as GPUClass
  cachedHardware = hw
  return hw
}

/** client/src/01-bootstrap.js PRESETS + PRESET_OF_TIER. */
export const PRESETS: Record<
  EffectivePreset,
  { label: string; tierLabel: string; fps: number; autoScale: boolean; renderer: "webgl" | "webgpu"; note: string }
> = {
  igpu: {
    label: "核显保命档",
    tierLabel: "核显",
    fps: 30,
    autoScale: true,
    renderer: "webgl",
    note: "核显 / 未知显卡：30 fps + 动态分辨率（0.8 起步）",
  },
  balanced: {
    label: "独显均衡档",
    tierLabel: "入门独显",
    fps: 60,
    autoScale: true,
    renderer: "webgl",
    note: "GTX 10/16、RTX 20/30、RX 5000–7000、Arc A：60 fps + 动态分辨率",
  },
  beast: {
    label: "火神狂暴档",
    tierLabel: "高端独显",
    fps: 144,
    autoScale: false,
    renderer: "webgpu",
    note: "RTX 40/50 等：144 fps、无动态分辨率；真实插件请求 WebGPU，本站模拟统一跑 WebGL 着色器",
  },
}

export const PRESET_OF_TIER: Record<GPUClass, EffectivePreset> = {
  igpu: "igpu",
  unknown: "igpu",
  balanced: "balanced",
  beast: "beast",
}

export const FPS_OPTIONS = [24, 30, 40, 48, 60, 90, 120, 144, 0] as const

export function effectivePreset(preset: "auto" | EffectivePreset, tier: GPUClass): EffectivePreset {
  return preset === "auto" ? PRESET_OF_TIER[tier] ?? "igpu" : preset
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0))
const clampAlpha = (a: number) => Math.round(clamp01(a) * 1000) / 1000

/**
 * The subset of glassTokens() the panel needs (client/src/03-settings.js):
 *   base     = 0.02 + 0.45 * veil
 *   lift     = 0.02 + 0.05 * veil
 *   tintLift = 0.9 + 0.2 * tint
 * veil is the only knob that raises surface opacity; tint only scales it.
 */
export function panelTokens(tint: number, veil: number, tone: "light" | "dark") {
  const t = clamp01(tint)
  const v = clamp01(veil)
  const base = 0.02 + 0.45 * v
  const lift = 0.02 + 0.05 * v
  const tintLift = 0.9 + 0.2 * t
  if (tone === "dark") {
    return {
      rgb: [20, 25, 35] as const,
      alpha: clampAlpha((base + lift + 0.03) * tintLift),
      layer2Rgb: [20, 25, 35] as const,
      layer2Alpha: clampAlpha((base + lift * 2.4 + 0.03) * tintLift),
      overlayRgb: [18, 22, 31] as const,
      overlayAlpha: clampAlpha(0.1 + 0.85 * v),
    }
  }
  return {
    rgb: [252, 253, 255] as const,
    alpha: clampAlpha((base + lift) * tintLift),
    layer2Rgb: [252, 253, 255] as const,
    layer2Alpha: clampAlpha((base + lift * 2.4) * tintLift),
    overlayRgb: [251, 252, 255] as const,
    overlayAlpha: clampAlpha(0.06 + 0.86 * v),
  }
}

/** Text token colours from glassTokens() for the chosen ink polarity. */
export function inkTokens(ink: "dark" | "light") {
  return ink === "dark"
    ? {
        primary: "rgba(12,14,20,0.95)",
        secondary: "rgba(12,14,20,0.68)",
        tertiary: "rgba(12,14,20,0.62)",
        chip: "rgba(12,14,20,0.06)",
        chipBorder: "rgba(20,24,32,0.1)",
      }
    : {
        primary: "rgba(246,248,252,0.96)",
        secondary: "rgba(246,248,252,0.72)",
        tertiary: "rgba(246,248,252,0.64)",
        chip: "rgba(255,255,255,0.1)",
        chipBorder: "rgba(255,255,255,0.16)",
      }
}

let inkProbeCanvas: HTMLCanvasElement | null = null

/**
 * Port of measureInk() from client/src/04-capture.js: shrink the wallpaper to
 * 24×24, average its brightness, and measure the column where chat text lives
 * (the plugin reads the real sidebar width; here we keep its 0.24 fallback).
 */
export function measureInk(source: CanvasImageSource, sizeHint = 24) {
  try {
    const size = Math.max(4, Math.min(64, Math.round(sizeHint) || 24))
    const contentStart = 0.24
    const probe = inkProbeCanvas || (inkProbeCanvas = document.createElement("canvas"))
    probe.width = size
    probe.height = size
    const ctx = probe.getContext("2d", { willReadFrequently: true })
    if (!ctx) return null
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(source, 0, 0, size, size)
    const { data } = ctx.getImageData(0, 0, size, size)
    let sum = 0
    let sum2 = 0
    let contentSum = 0
    let contentN = 0
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const i = (y * size + x) * 4
        const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255
        sum += l
        sum2 += l * l
        if (x / size >= contentStart) {
          contentSum += l
          contentN += 1
        }
      }
    }
    const n = size * size
    const mean = sum / n
    return {
      lum: Number(mean.toFixed(3)),
      content: Number((contentSum / Math.max(1, contentN)).toFixed(3)),
      busy: Number(Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(3)),
    }
  } catch {
    return null
  }
}
