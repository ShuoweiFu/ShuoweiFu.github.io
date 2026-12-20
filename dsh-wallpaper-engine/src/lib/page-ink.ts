/**
 * Adaptive ink sampling for page wallpapers.
 *
 * Mirrors DSH-Theme-Engine measureInk(): scale the wallpaper to 24×24, compute
 * mean luminance + content-column luminance (right of the 24% sidebar column)
 * and busy-ness (standard deviation). It is paired with liquid-glass-js
 * decideInk() / glassTokens() to drive the page's glass theme.
 */
export interface PageInkSample {
  lum: number
  content: number
  busy: number
}

let probe: HTMLCanvasElement | null = null

export function sampleInkFromSource(
  source: CanvasImageSource,
  sourceWidth?: number,
  _sourceHeight?: number,
): PageInkSample | null {
  try {
    const size = 24
    probe = probe ?? document.createElement("canvas")
    probe.width = size
    probe.height = size
    const ctx = probe.getContext("2d", { willReadFrequently: true })
    if (!ctx) return null
    const sw =
      sourceWidth ??
      Number((source as { videoWidth?: number; naturalWidth?: number; width?: number }).videoWidth) ??
      Number((source as { naturalWidth?: number }).naturalWidth) ??
      Number((source as { width?: number }).width) ??
      0
    if (sw !== undefined && Number.isFinite(sw) && sw === 0) return null
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(source, 0, 0, size, size)
    const { data } = ctx.getImageData(0, 0, size, size)
    let sum = 0
    let sum2 = 0
    let contentSum = 0
    let contentN = 0
    const contentStart = 0.24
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

/** Sample an image element once it has decoded. */
export function sampleInkFromImage(img: HTMLImageElement): PageInkSample | null {
  if (!img.complete || !img.naturalWidth) return null
  return sampleInkFromSource(img, img.naturalWidth, img.naturalHeight)
}

/** Parse a CSS rgb()/rgba() colour reported by a web-wallpaper shim into an ink sample. */
export function sampleInkFromCssColor(css: string): PageInkSample | null {
  const match = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i.exec(String(css || ""))
  if (!match) return null
  const alpha = match[4] === undefined ? 1 : Number(match[4])
  if (!Number.isFinite(alpha) || alpha < 0.5) return null
  const r = Number(match[1])
  const g = Number(match[2])
  const b = Number(match[3])
  if (![r, g, b].every(Number.isFinite)) return null
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return { lum: Number(l.toFixed(3)), content: Number(l.toFixed(3)), busy: 0 }
}

/** Load an image URL (blob or same-origin, or CORS-enabled preview) and sample its ink. */
export function sampleInkFromUrl(url: string): Promise<PageInkSample | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = "anonymous"
    image.decoding = "async"
    image.onload = () => {
      const sample = sampleInkFromImage(image)
      resolve(sample)
    }
    image.onerror = () => resolve(null)
    image.src = url
  })
}
