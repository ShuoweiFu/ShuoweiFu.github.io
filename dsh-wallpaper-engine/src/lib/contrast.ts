/**
 * WCAG 2.x helpers shared by the simulation and the adaptive-ink lab.
 * Mirrors the plugin's own decision rule: compare black-ink vs white-ink WCAG
 * contrast against the local background luminance and target ≥ 7:1.
 */

export interface Rgb {
  r: number
  g: number
  b: number
}

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace("#", "")
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean
  const value = Number.parseInt(full, 16)
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const part = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")
  return `#${part(r)}${part(g)}${part(b)}`
}

function channelToLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

/** Relative luminance 0..1 from sRGB channels 0..255. */
export function relativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b)
}

export function luminanceFromRgb(rgb: Rgb): number {
  return relativeLuminance(rgb.r, rgb.g, rgb.b)
}

export function contrastRatio(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

/** Luminance at which black ink and white ink are equally readable (≈ 0.1791). */
export const INK_CROSSOVER_LUMINANCE = Math.sqrt(1.05 * 0.05) - 0.05

export interface InkDecision {
  ink: "dark" | "light"
  /** Contrast ratio of the chosen ink against the background */
  ratio: number
  withBlack: number
  withWhite: number
  /** 0..1 confidence: how far past the crossover the luminance sits */
  margin: number
}

/**
 * Decide ink from a background luminance sample.
 * "dark" ink means dark text (for bright backgrounds) and vice versa.
 */
export function decideInk(backgroundLuminance: number): InkDecision {
  const L = Math.max(0, Math.min(1, backgroundLuminance))
  const withBlack = contrastRatio(L, 0)
  const withWhite = contrastRatio(L, 1)
  const ink: InkDecision["ink"] = withBlack >= withWhite ? "dark" : "light"
  const ratio = Math.max(withBlack, withWhite)
  const margin = Math.min(1, Math.abs(L - INK_CROSSOVER_LUMINANCE) / 0.5)
  return { ink, ratio, withBlack, withWhite, margin }
}

/** Measure the average luminance of an RGBA pixel buffer (every `step`-th pixel). */
export function averageLuminanceFromRgba(data: Uint8Array | Uint8ClampedArray, step = 1): number {
  const pixelCount = Math.floor(data.length / 4)
  if (pixelCount === 0) return 0
  let sum = 0
  let count = 0
  for (let i = 0; i < pixelCount; i += step) {
    const o = i * 4
    sum += relativeLuminance(data[o], data[o + 1], data[o + 2])
    count += 1
  }
  return count > 0 ? sum / count : 0
}

export function formatRatio(ratio: number): string {
  return `${ratio.toFixed(1)}:1`
}

export function passesAA(ratio: number): boolean {
  return ratio >= 4.5
}

export function passesAAA(ratio: number): boolean {
  return ratio >= 7
}
