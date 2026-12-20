/**
 * Page-level adaptive glass theme.
 *
 * choosePageTheme() runs liquid-glass-js decideInk() + glassTokens() against
 * the wallpaper ink sample, picks the glass mode whose frosted plate reaches
 * the WCAG 7:1 target (preferring dark glass when both pass), and
 * usePageGlassTheme() writes the resulting tokens into the site's own CSS
 * variables (--background / --card / --foreground / --we-page-frost / …) so
 * the whole webpage follows the wallpaper.
 */
import { useEffect } from "react"
import { contrastRatio, encodeLum, flattenGlassTokens, glassTokens, relativeLum } from "@/vendor/liquid-glass/ink.js"

const PAGE_VARS = [
  "--background",
  "--foreground",
  "--card",
  "--card-foreground",
  "--popover",
  "--popover-foreground",
  "--secondary",
  "--secondary-foreground",
  "--muted",
  "--muted-foreground",
  "--border",
  "--input",
  "--primary",
  "--primary-foreground",
  "--we-page-frost",
] as const

export interface PageInkInput {
  lum: number
  content: number
  busy?: number
}

export interface PageThemeChoice {
  mode: "light" | "dark"
  ink: "dark" | "light"
  veil: number
  tokens: Record<string, string>
  contrast: number
}

function parseRgba(css: string): [number, number, number, number] | null {
  const match = /rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,\/]\s*([\d.]+))?\s*\)/.exec(css)
  if (!match) return null
  const alpha = match[4] === undefined ? 1 : Number(match[4])
  const r = Number(match[1])
  const g = Number(match[2])
  const b = Number(match[3])
  if (![r, g, b, alpha].every(Number.isFinite)) return null
  return [r, g, b, alpha]
}

function greyFromLum(lum: number): number {
  const y = Math.min(1, Math.max(0, lum))
  return 255 * (y <= 0.0031308 ? y * 12.92 : 1.055 * Math.pow(y, 1 / 2.4) - 0.055)
}

function plateContrast(tokens: Record<string, string>, ink: "dark" | "light", sampleGrey: number): number {
  const plateCss = tokens["--dsw-alias-card-fill"] ?? tokens["--dsw-alias-bg-base"] ?? ""
  const parsed = parseRgba(plateCss)
  if (!parsed) return 0
  const [r, g, b, a] = parsed
  const mixed = [r * a + sampleGrey * (1 - a), g * a + sampleGrey * (1 - a), b * a + sampleGrey * (1 - a)]
  const inkRgb = ink === "dark" ? [12, 14, 20] : [246, 248, 252]
  return contrastRatio(inkRgb, mixed)
}

/** Pick the pane polarity + ink + tokens that stay legible over this wallpaper sample. */
export function choosePageTheme(
  sample: PageInkInput,
  options: {
    tint?: number
    veil?: number
    inkLock?: "auto" | "dark" | "light"
    glassLock?: "auto" | "dark" | "light"
    target?: number
  } = {},
): PageThemeChoice {
  const tint = Math.min(1, Math.max(0, options.tint ?? 0.55))
  const baseVeil = Math.min(1, Math.max(0, options.veil ?? 0.34))
  const target = options.target ?? 7
  const lock = options.inkLock ?? "auto"
  const glass = options.glassLock ?? "auto"
  const sampleGrey = greyFromLum(sample.content)
  // Frost needed for a specific ink polarity on a dark/light pane (same WCAG 7:1
  // math as decideInk's alphaFor, but without letting the pane switch polarity).
  const neededVeil = (ink: "dark" | "light", darkTheme: boolean): number => {
    const inkLum = ink === "dark" ? relativeLum(12, 14, 20) : relativeLum(246, 248, 252)
    const wantDarkInk = ink === "dark"
    const surfaceEnc = darkTheme ? 0.1 : 1
    const needLum = wantDarkInk ? target * (inkLum + 0.05) - 0.05 : (inkLum + 0.05) / target - 0.05
    const needEnc = encodeLum(needLum)
    let alpha = 1
    if (Number.isFinite(needEnc)) {
      if (wantDarkInk ? sample.content >= needEnc : sample.content <= needEnc) alpha = 0
      else {
        const span = surfaceEnc - sample.content
        if (Math.abs(span) < 0.02) alpha = 0.85
        else if (wantDarkInk ? surfaceEnc < needEnc : surfaceEnc > needEnc) alpha = 1
        else alpha = Math.min(0.9, Math.max(0, (needEnc - sample.content) / span))
      }
    }
    const tintLift = 0.9 + 0.2 * tint
    const floor = darkTheme ? 0.05 : 0.02
    return Math.min(1, Math.max(baseVeil, (alpha / tintLift - floor) / 0.45))
  }
  const build = (mode: "light" | "dark", inkOverride?: "dark" | "light"): PageThemeChoice => {
    const ink = inkOverride ?? (mode === "dark" ? "light" : "dark")
    const veil = neededVeil(ink, mode === "dark")
    const tokens = flattenGlassTokens(glassTokens(tint, veil, ink, { force: mode }), mode)
    const contrast = plateContrast(tokens, ink, sampleGrey)
    return { mode, ink, veil, tokens, contrast }
  }
  // Explicit glass polarity (浅色玻璃 / 深色玻璃) wins over the ink lock; ink
  // still follows the request or, when automatic, contrasts with the pane.
  if (glass !== "auto") {
    const mode: "light" | "dark" = glass === "light" ? "light" : "dark"
    const ink = lock !== "auto" ? lock : mode === "dark" ? "light" : "dark"
    return build(mode, ink)
  }
  if (lock !== "auto") {
    const mode: "light" | "dark" = lock === "dark" ? "light" : "dark"
    return build(mode, lock)
  }
  const candidates = [build("light"), build("dark")]
  const passing = candidates.filter((candidate) => candidate.contrast >= target)
  if (passing.length) return passing.find((candidate) => candidate.mode === "dark") ?? passing[0]
  return candidates.sort((a, b) => b.contrast - a.contrast)[0]
}

export function buildPageVars(flat: Record<string, string>, mode: "light" | "dark"): Record<string, string> {
  const labelPrimary = flat["--dsw-alias-label-primary"] ?? (mode === "dark" ? "#f6f8fc" : "#0c0e14")
  const labelSecondary = flat["--dsw-alias-label-secondary"] ?? labelPrimary
  const surface = flat["--dsw-alias-card-fill"] ?? flat["--dsw-alias-bg-layer-2"] ?? flat["--dsw-alias-bg-base"] ?? "rgba(9,11,16,0.55)"
  const soft = flat["--dsw-alias-bg-layer-2"] ?? flat["--dsw-alias-bg-layer-1"] ?? surface
  const overlay = flat["--dsw-alias-bg-overlay"] ?? flat["--dsw-alias-bg-base"] ?? surface
  const border = flat["--dsw-alias-border-l2"] ?? flat["--dsw-alias-border-l1"] ?? "rgba(148,163,184,0.22)"
  const borderSoft = flat["--dsw-alias-border-l1"] ?? border
  return {
    "--background": overlay,
    "--foreground": labelPrimary,
    "--card": surface,
    "--card-foreground": labelPrimary,
    "--popover": flat["--dsw-menu-surface-fill"] ?? overlay,
    "--popover-foreground": labelPrimary,
    "--secondary": soft,
    "--secondary-foreground": labelPrimary,
    "--muted": soft,
    "--muted-foreground": labelSecondary,
    "--border": border,
    "--input": borderSoft,
    "--primary": labelPrimary,
    "--primary-foreground": mode === "dark" ? "#0b0d10" : "#f7f8fa",
    "--we-page-frost": surface,
  }
}

export function applyPageGlassTheme(
  active: boolean,
  flat: Record<string, string> | null,
  mode: "light" | "dark",
  ink: "dark" | "light",
): void {
  if (typeof document === "undefined") return
  const root = document.documentElement
  if (!active || !flat) {
    root.removeAttribute("data-we-wallpaper")
    root.removeAttribute("data-we-ink")
    for (const name of PAGE_VARS) root.style.removeProperty(name)
    return
  }
  root.setAttribute("data-we-wallpaper", "on")
  root.setAttribute("data-we-ink", ink)
  const vars = buildPageVars(flat, mode)
  for (const name of PAGE_VARS) {
    const value = vars[name]
    if (value) root.style.setProperty(name, value)
  }
}

/** Apply while mounted; restore site tokens on unmount or when deactivated. */
export function usePageGlassTheme(
  active: boolean,
  flat: Record<string, string> | null,
  mode: "light" | "dark",
  ink: "dark" | "light",
): void {
  useEffect(() => {
    applyPageGlassTheme(active, flat, mode, ink)
  }, [active, flat, mode, ink])
  useEffect(
    () => () => {
      applyPageGlassTheme(false, null, "light", "light")
    },
    [],
  )
}
