export type WallpaperId = "aurora" | "ocean" | "paper" | "neon" | "upload"

/**
 * Built-in wallpapers for the simulation.
 *
 * The real plugin never draws wallpapers — it blurs and warps whatever texture
 * the desktop/wallpaper file provides. So these are painted once as ordinary
 * wallpaper images (Canvas2D, 1600×1000) and then handed to the plugin's own
 * WebGL pipeline unchanged; all motion comes from the plugin shader.
 */
export const WALLPAPER_W = 1600
export const WALLPAPER_H = 1000

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function blur(ctx: CanvasRenderingContext2D, px: number, draw: () => void) {
  ctx.save()
  ctx.filter = px > 0 ? `blur(${px}px)` : "none"
  draw()
  ctx.restore()
}

function vignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.5) {
  const g = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.74)
  g.addColorStop(0, "rgba(0,0,0,0)")
  g.addColorStop(1, `rgba(0,3,10,${strength})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.05) {
  const nw = 320
  const nh = 200
  const c = document.createElement("canvas")
  c.width = nw
  c.height = nh
  const nctx = c.getContext("2d")
  if (!nctx) return
  const img = nctx.createImageData(nw, nh)
  const rnd = mulberry32(77)
  for (let i = 0; i < nw * nh; i++) {
    const v = 128 + Math.round((rnd() - 0.5) * 255)
    img.data[i * 4] = v
    img.data[i * 4 + 1] = v
    img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  nctx.putImageData(img, 0, 0)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = "overlay"
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(c, 0, 0, w, h)
  ctx.restore()
}

/** Elliptical partial arc as an explicit polyline so stroke width is uniform. */
function ellipseArcPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  start: number,
  end: number,
) {
  const steps = 96
  const cosR = Math.cos(rot)
  const sinR = Math.sin(rot)
  ctx.beginPath()
  for (let i = 0; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps
    const x = Math.cos(a) * rx
    const y = Math.sin(a) * ry
    const px = cx + x * cosR - y * sinR
    const py = cy + x * sinR + y * cosR
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
}

function ribbon(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number
    cy: number
    rx: number
    ry: number
    rot: number
    start: number
    end: number
    width: number
    blurPx: number
    alpha: number
    stops: [number, string][]
  },
) {
  const { cx, cy, rx, ry, rot, start, end, width, blurPx, alpha, stops } = opts
  blur(ctx, blurPx, () => {
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.globalAlpha = alpha
    const grad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry)
    for (const [pos, color] of stops) grad.addColorStop(pos, color)
    ctx.strokeStyle = grad
    ctx.lineWidth = width
    ellipseArcPath(ctx, cx, cy, rx, ry, rot, start, end)
    ctx.stroke()
  })
}

/* ───────────────────────── 极光 · 蓝色花褶（Bloom 风） ───────────────────────── */
const paintAurora: Painter = (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, w * 0.7, h)
  bg.addColorStop(0, "#03102a")
  bg.addColorStop(0.35, "#082a5e")
  bg.addColorStop(0.68, "#0a4a8f")
  bg.addColorStop(1, "#03122b")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  blur(ctx, 90, () => {
    const g1 = ctx.createRadialGradient(w * 0.62, h * 0.42, 10, w * 0.62, h * 0.42, w * 0.5)
    g1.addColorStop(0, "rgba(56,189,248,0.55)")
    g1.addColorStop(0.5, "rgba(37,99,235,0.25)")
    g1.addColorStop(1, "rgba(37,99,235,0)")
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, w, h)
    const g2 = ctx.createRadialGradient(w * 0.18, h * 0.8, 10, w * 0.18, h * 0.8, w * 0.42)
    g2.addColorStop(0, "rgba(59,130,246,0.45)")
    g2.addColorStop(1, "rgba(59,130,246,0)")
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, w, h)
  })

  const cx = w * 0.6
  const cy = h * 0.47

  // sweeping base ribbon: bottom-left → right
  blur(ctx, 34, () => {
    ctx.lineCap = "round"
    const tail = ctx.createLinearGradient(0, h * 0.86, w, h * 0.3)
    tail.addColorStop(0, "#081f4d")
    tail.addColorStop(0.5, "#0e3f8a")
    tail.addColorStop(0.8, "#1d7fd6")
    tail.addColorStop(1, "#4cc3f7")
    ctx.strokeStyle = tail
    ctx.lineWidth = 170
    ctx.beginPath()
    ctx.moveTo(-80, h * 0.84)
    ctx.bezierCurveTo(w * 0.22, h * 0.78, w * 0.48, h * 0.72, w * 0.72, h * 0.58)
    ctx.bezierCurveTo(w * 0.88, h * 0.48, w * 0.96, h * 0.4, w + 90, h * 0.34)
    ctx.stroke()
  })

  // folded ribbon loops
  ribbon(ctx, {
    cx, cy, rx: 520, ry: 255, rot: -0.58, start: 0.22 * Math.PI, end: 1.72 * Math.PI,
    width: 150, blurPx: 26, alpha: 0.78,
    stops: [[0, "#1e3a8a"], [0.4, "#2563eb"], [0.75, "#38bdf8"], [1, "#7dd3fc"]],
  })
  ribbon(ctx, {
    cx, cy, rx: 468, ry: 226, rot: -0.92, start: 0.12 * Math.PI, end: 1.5 * Math.PI,
    width: 112, blurPx: 22, alpha: 0.72,
    stops: [[0, "#0c4a6e"], [0.45, "#0ea5e9"], [0.8, "#7dd3fc"], [1, "#e0f2fe"]],
  })
  ribbon(ctx, {
    cx: cx - 30, cy: cy + 12, rx: 390, ry: 302, rot: 0.52, start: 0.12 * Math.PI, end: 1.85 * Math.PI,
    width: 132, blurPx: 24, alpha: 0.7,
    stops: [[0, "#1d4ed8"], [0.5, "#3b82f6"], [0.85, "#93c5fd"], [1, "#e0f2fe"]],
  })
  ribbon(ctx, {
    cx: cx + 20, cy: cy - 8, rx: 306, ry: 172, rot: -0.22, start: 0.2 * Math.PI, end: 1.92 * Math.PI,
    width: 92, blurPx: 16, alpha: 0.8,
    stops: [[0, "#0284c7"], [0.5, "#38bdf8"], [0.85, "#bae6fd"], [1, "#ffffff"]],
  })
  // inner bright loop + highlight edges
  ribbon(ctx, {
    cx, cy, rx: 188, ry: 112, rot: -0.72, start: 0, end: 2 * Math.PI,
    width: 54, blurPx: 10, alpha: 0.85,
    stops: [[0, "#38bdf8"], [0.5, "#bae6fd"], [1, "#ffffff"]],
  })
  ribbon(ctx, {
    cx: cx - 10, cy: cy - 6, rx: 512, ry: 248, rot: -0.58, start: 0.4 * Math.PI, end: 1.35 * Math.PI,
    width: 14, blurPx: 4, alpha: 0.9,
    stops: [[0, "#7dd3fc"], [0.5, "#ffffff"], [1, "#bae6fd"]],
  })
  ribbon(ctx, {
    cx: cx - 34, cy: cy + 6, rx: 380, ry: 292, rot: 0.52, start: 0.45 * Math.PI, end: 1.2 * Math.PI,
    width: 12, blurPx: 4, alpha: 0.8,
    stops: [[0, "#93c5fd"], [0.5, "#ffffff"], [1, "#bfdbfe"]],
  })
  ribbon(ctx, {
    cx: cx + 14, cy: cy - 8, rx: 298, ry: 166, rot: -0.22, start: 0.6 * Math.PI, end: 1.25 * Math.PI,
    width: 9, blurPx: 3, alpha: 0.9,
    stops: [[0, "#e0f2fe"], [0.5, "#ffffff"], [1, "#bae6fd"]],
  })

  // bokeh sparkles
  const rnd = mulberry32(20261213)
  blur(ctx, 3, () => {
    for (let i = 0; i < 54; i++) {
      const a = rnd() * Math.PI * 2
      const rr = 0.15 + rnd() * 0.75
      const bx = cx + Math.cos(a) * 560 * rr
      const by = cy + Math.sin(a) * 330 * rr
      const radius = 2 + rnd() * 7
      ctx.fillStyle = rnd() > 0.5 ? `rgba(224,242,254,${0.12 + rnd() * 0.3})` : `rgba(125,211,252,${0.1 + rnd() * 0.25})`
      ctx.beginPath()
      ctx.arc(bx, by, radius, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  vignette(ctx, w, h, 0.55)
  grain(ctx, w, h, 0.05)
}

/* ───────────────────────── 深海 ───────────────────────── */
const paintOcean: Painter = (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, "#032b46")
  bg.addColorStop(0.35, "#023a5c")
  bg.addColorStop(0.7, "#012235")
  bg.addColorStop(1, "#010f1a")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // sun glow top-right
  blur(ctx, 60, () => {
    const sun = ctx.createRadialGradient(w * 0.76, h * 0.08, 8, w * 0.76, h * 0.08, w * 0.46)
    sun.addColorStop(0, "rgba(224,247,255,0.95)")
    sun.addColorStop(0.3, "rgba(56,189,248,0.55)")
    sun.addColorStop(1, "rgba(56,189,248,0)")
    ctx.fillStyle = sun
    ctx.fillRect(0, 0, w, h)
  })

  // light shafts
  blur(ctx, 22, () => {
    const rnd = mulberry32(11)
    for (let i = 0; i < 7; i++) {
      const x = w * (0.5 + i * 0.07) + rnd() * 40
      const spread = 46 + rnd() * 70
      const g = ctx.createLinearGradient(x, 0, x - 220, h * 0.85)
      g.addColorStop(0, "rgba(125,211,252,0.3)")
      g.addColorStop(0.6, "rgba(56,189,248,0.08)")
      g.addColorStop(1, "rgba(56,189,248,0)")
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x - 18, 0)
      ctx.lineTo(x + 18, 0)
      ctx.lineTo(x - 180 + spread, h * 0.86)
      ctx.lineTo(x - 260 - spread, h * 0.86)
      ctx.closePath()
      ctx.fill()
    }
  })

  // slow surface waves
  blur(ctx, 6, () => {
    const rnd = mulberry32(23)
    for (let row = 0; row < 14; row++) {
      const baseY = h * (0.08 + row * 0.045)
      ctx.beginPath()
      for (let x = -20; x <= w + 20; x += 24) {
        const y = baseY + Math.sin(x * 0.006 + row * 1.3) * (8 + row * 1.6) + Math.sin(x * 0.013 + row) * 5
        if (x === -20) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = `rgba(186,230,253,${0.1 + rnd() * 0.16})`
      ctx.lineWidth = 1.5 + rnd() * 2.5
      ctx.stroke()
    }
  })

  // caustic ripples in the lower deep
  blur(ctx, 5, () => {
    const rnd = mulberry32(37)
    for (let k = 0; k < 26; k++) {
      const y = h * (0.55 + rnd() * 0.42)
      const x = rnd() * w
      const rw = 80 + rnd() * 220
      const rh = 8 + rnd() * 18
      ctx.strokeStyle = `rgba(103,232,249,${0.05 + rnd() * 0.1})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(x, y, rw, rh, rnd() * 0.5 - 0.25, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
    }
  })

  // marine snow
  const rnd = mulberry32(53)
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = `rgba(224,247,255,${0.06 + rnd() * 0.2})`
    ctx.beginPath()
    ctx.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2, 0, Math.PI * 2)
    ctx.fill()
  }

  vignette(ctx, w, h, 0.6)
  grain(ctx, w, h, 0.05)
}

/* ───────────────────────── 纸墨 ───────────────────────── */
const paintPaper: Painter = (ctx, w, h) => {
  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, "#f4efe3")
  bg.addColorStop(0.55, "#ece5d5")
  bg.addColorStop(1, "#ddd4c0")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  const rnd = mulberry32(91)
  // paper clouds
  blur(ctx, 40, () => {
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(${150 + Math.round(rnd() * 40)},${132 + Math.round(rnd() * 30)},${100 + Math.round(rnd() * 30)},${0.04 + rnd() * 0.05})`
      ctx.beginPath()
      ctx.ellipse(rnd() * w, rnd() * h, 120 + rnd() * 260, 60 + rnd() * 140, rnd() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  // fibres
  ctx.strokeStyle = "rgba(90,78,58,0.05)"
  for (let i = 0; i < 220; i++) {
    const x = rnd() * w
    const y = rnd() * h
    ctx.lineWidth = 0.6 + rnd()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + (rnd() - 0.5) * 80, y + (rnd() - 0.5) * 30, x + (rnd() - 0.5) * 160, y + (rnd() - 0.5) * 60)
    ctx.stroke()
  }

  // ink wash — overlapping blurred blots, bottom-left
  blur(ctx, 20, () => {
    const blots: [number, number, number, number, number][] = [
      [0.2, 0.62, 190, 150, 0.85],
      [0.27, 0.55, 130, 120, 0.75],
      [0.13, 0.72, 150, 110, 0.8],
      [0.33, 0.7, 110, 80, 0.6],
      [0.09, 0.52, 90, 70, 0.6],
    ]
    for (const [fx, fy, rx, ry, a] of blots) {
      ctx.fillStyle = `rgba(9,11,14,${a})`
      ctx.beginPath()
      ctx.ellipse(fx * w, fy * h, rx, ry, rnd() * 1.2 - 0.6, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  // dry-brush stroke across the middle
  const strokeY = h * 0.5
  for (let layer = 0; layer < 5; layer++) {
    ctx.beginPath()
    for (let x = w * 0.12; x <= w * 0.86; x += 16) {
      const y =
        strokeY +
        Math.sin(x * 0.0038 + layer * 0.4) * 34 +
        Math.sin(x * 0.011 + layer) * 12 +
        (layer - 2) * 9
      if (x === w * 0.12) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = `rgba(12,14,18,${0.1 + layer * 0.08})`
    ctx.lineWidth = 6 + layer * 3
    ctx.lineCap = "round"
    ctx.stroke()
  }
  // dry-brush gaps: paper-coloured streaks laid back over the ink
  blur(ctx, 1, () => {
    for (let i = 0; i < 90; i++) {
      const x = w * (0.12 + rnd() * 0.74)
      const y = strokeY + Math.sin(x * 0.0038) * 34 + (rnd() - 0.5) * 46
      ctx.fillStyle = `rgba(236,229,214,${0.28 + rnd() * 0.4})`
      ctx.beginPath()
      ctx.ellipse(x, y, 6 + rnd() * 24, 0.8 + rnd() * 1.4, rnd() * 0.3 - 0.15, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // splash dots
  for (let i = 0; i < 46; i++) {
    const bx = w * (0.34 + rnd() * 0.52)
    const by = strokeY + (rnd() - 0.5) * 130
    const r = 1 + rnd() * 6
    ctx.fillStyle = `rgba(12,14,18,${0.12 + rnd() * 0.4})`
    ctx.beginPath()
    ctx.arc(bx, by, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // red seal, bottom-right
  const sx = w * 0.82
  const sy = h * 0.76
  const ss = 92
  ctx.save()
  ctx.translate(sx, sy)
  ctx.rotate(0.03)
  ctx.fillStyle = "#b3261c"
  ctx.fillRect(-ss / 2, -ss / 2, ss, ss)
  // worn edges + carved strokes in paper colour
  ctx.fillStyle = "#efe8d8"
  ctx.fillRect(-ss / 2 + 12, -ss / 2 + 14, ss - 24, 8)
  ctx.fillRect(-ss / 2 + 12, -ss / 2 + 34, 22, 8)
  ctx.fillRect(-ss / 2 + 20, -ss / 2 + 52, ss - 36, 8)
  ctx.fillRect(-ss / 2 + 12, -ss / 2 + 70, 30, 8)
  ctx.fillRect(-ss / 2 + 54, -ss / 2 + 52, 8, 26)
  ctx.fillStyle = "rgba(239,232,216,0.55)"
  for (let i = 0; i < 26; i++) {
    ctx.fillRect((rnd() - 0.5) * ss, (rnd() - 0.5) * ss, 2 + rnd() * 5, 1 + rnd() * 2)
  }
  ctx.restore()

  vignette(ctx, w, h, 0.22)
  grain(ctx, w, h, 0.06)
}

/* ───────────────────────── 霓虹夜 ───────────────────────── */
const paintNeon: Painter = (ctx, w, h) => {
  const horizon = h * 0.64
  const sky = ctx.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, "#04070f")
  sky.addColorStop(0.55, "#081428")
  sky.addColorStop(1, "#0d2440")
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, horizon)
  const street = ctx.createLinearGradient(0, horizon, 0, h)
  street.addColorStop(0, "#0a1626")
  street.addColorStop(0.4, "#060c16")
  street.addColorStop(1, "#03060c")
  ctx.fillStyle = street
  ctx.fillRect(0, horizon, w, h - horizon)

  const rnd = mulberry32(431960)

  // distant skyline
  let x = -20
  while (x < w) {
    const bw = 46 + rnd() * 70
    const bh = 70 + rnd() * 150
    ctx.fillStyle = "#091425"
    ctx.fillRect(x, horizon - bh, bw, bh)
    // sparse tiny windows
    for (let wy = horizon - bh + 10; wy < horizon - 8; wy += 16) {
      for (let wx = x + 6; wx < x + bw - 6; wx += 12) {
        if (rnd() < 0.2) {
          ctx.fillStyle = rnd() < 0.6 ? `rgba(103,232,249,${0.25 + rnd() * 0.4})` : `rgba(253,224,138,${0.25 + rnd() * 0.4})`
          ctx.fillRect(wx, wy, 4, 7)
        }
      }
    }
    x += bw + 4
  }

  // foreground buildings (taller, at the sides and one mid-left)
  const fg: [number, number, number][] = [
    [0, 250, 330],
    [236, 130, 250],
    [w - 300, 150, 290],
    [w - 190, 230, 380],
    [w * 0.52, 170, 200],
    [w * 0.61, 120, 150],
  ]
  for (const [bx, bw, bh] of fg) {
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0)
    g.addColorStop(0, "#0b1628")
    g.addColorStop(0.5, "#0e1e36")
    g.addColorStop(1, "#0a1424")
    ctx.fillStyle = g
    ctx.fillRect(bx, horizon - bh, bw, bh + 4)
    ctx.fillStyle = "rgba(148,197,255,0.08)"
    ctx.fillRect(bx, horizon - bh, bw, 2)
    // lit windows
    const cols = Math.max(2, Math.floor((bw - 18) / 22))
    const rows = Math.max(2, Math.floor((bh - 26) / 30))
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rnd() < 0.42) {
          const warm = rnd() < 0.55
          const a = 0.45 + rnd() * 0.5
          ctx.fillStyle = warm ? `rgba(251,191,36,${a})` : `rgba(56,189,248,${a})`
          ctx.fillRect(bx + 12 + c * 22, horizon - bh + 16 + r * 30, 10, 14)
        }
      }
    }
  }

  // neon signs (glow via shadowBlur + core stroke; deliberately compact, never full-width)
  const signGlow = (color: string, glow: number, draw: () => void) => {
    ctx.save()
    ctx.shadowColor = color
    ctx.shadowBlur = glow
    draw()
    ctx.restore()
  }
  // vertical amber sign on the left foreground building
  signGlow("#fbbf24", 30, () => {
    ctx.strokeStyle = "#fde68a"
    ctx.lineWidth = 5
    ctx.strokeRect(52, horizon - 300, 58, 210)
  })
  signGlow("#fb923c", 16, () => {
    ctx.strokeStyle = "#fdba74"
    ctx.lineWidth = 4
    ctx.lineCap = "round"
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.moveTo(66, horizon - 278 + i * 36)
      ctx.lineTo(96, horizon - 278 + i * 36)
      ctx.stroke()
    }
  })
  // vertical cyan sign on the right
  signGlow("#22d3ee", 32, () => {
    ctx.strokeStyle = "#a5f3fc"
    ctx.lineWidth = 5
    ctx.strokeRect(w - 118, horizon - 310, 62, 190)
  })
  signGlow("#22d3ee", 16, () => {
    ctx.strokeStyle = "#67e8f9"
    ctx.lineWidth = 4
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.arc(w - 87, horizon - 232, 16, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(w - 104, horizon - 190)
    ctx.lineTo(w - 70, horizon - 190)
    ctx.stroke()
  })
  // small teal sign over the middle buildings
  signGlow("#2dd4bf", 26, () => {
    ctx.fillStyle = "rgba(13,148,136,0.35)"
    ctx.strokeStyle = "#5eead4"
    ctx.lineWidth = 4
    const sw = 150
    const sh = 46
    const sx = w * 0.52 + 10
    const sy = horizon - 250
    ctx.beginPath()
    ctx.roundRect(sx, sy, sw, sh, 8)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = "#ccfbf1"
    ctx.fillRect(sx + 18, sy + 19, 42, 7)
    ctx.fillRect(sx + 72, sy + 19, 58, 7)
  })

  // wet street reflections
  blur(ctx, 22, () => {
    ctx.globalAlpha = 0.5
    const r1 = ctx.createLinearGradient(0, horizon, 0, h)
    r1.addColorStop(0, "rgba(251,191,36,0.35)")
    r1.addColorStop(1, "rgba(251,191,36,0)")
    ctx.fillStyle = r1
    ctx.fillRect(46, horizon + 8, 76, h - horizon)
    const r2 = ctx.createLinearGradient(0, horizon, 0, h)
    r2.addColorStop(0, "rgba(34,211,238,0.32)")
    r2.addColorStop(1, "rgba(34,211,238,0)")
    ctx.fillStyle = r2
    ctx.fillRect(w - 134, horizon + 8, 86, h - horizon)
    const r3 = ctx.createLinearGradient(0, horizon, 0, h)
    r3.addColorStop(0, "rgba(45,212,191,0.22)")
    r3.addColorStop(1, "rgba(45,212,191,0)")
    ctx.fillStyle = r3
    ctx.fillRect(w * 0.52 + 16, horizon + 8, 150, (h - horizon) * 0.7)
  })
  // faint horizontal ripple lines on the wet street
  blur(ctx, 3, () => {
    for (let i = 0; i < 16; i++) {
      const y = horizon + 16 + i * 20
      ctx.strokeStyle = `rgba(148,197,255,${0.04 + rnd() * 0.05})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(rnd() * w * 0.4, y)
      ctx.lineTo(w * (0.4 + rnd() * 0.6), y + rnd() * 4)
      ctx.stroke()
    }
  })

  vignette(ctx, w, h, 0.5)
  grain(ctx, w, h, 0.05)
}

const PAINTERS: Record<Exclude<WallpaperId, "upload">, Painter> = {
  aurora: paintAurora,
  ocean: paintOcean,
  paper: paintPaper,
  neon: paintNeon,
}

const cache = new Map<string, HTMLCanvasElement>()

/** Paint (and cache) one built-in wallpaper at its natural size. */
export function paintWallpaper(
  id: Exclude<WallpaperId, "upload">,
  w = WALLPAPER_W,
  h = WALLPAPER_H,
): HTMLCanvasElement {
  const key = `${id}:${w}x${h}`
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  if (ctx) PAINTERS[id](ctx, w, h)
  cache.set(key, canvas)
  return canvas
}

/** Scale an uploaded image down to the plugin's 2048 px texture cap (client/src/10-webgl.js). */
export function prepareUploadedImage(bitmap: ImageBitmap | HTMLImageElement): HTMLCanvasElement {
  const MAX_TEX = 2048
  const w = "naturalWidth" in bitmap ? bitmap.naturalWidth || bitmap.width : bitmap.width
  const h = "naturalHeight" in bitmap ? bitmap.naturalHeight || bitmap.height : bitmap.height
  const widest = Math.max(w, h)
  const factor = widest > MAX_TEX ? MAX_TEX / widest : 1
  const out = document.createElement("canvas")
  out.width = Math.max(1, Math.round(w * factor))
  out.height = Math.max(1, Math.round(h * factor))
  const ctx = out.getContext("2d")
  if (ctx) {
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(bitmap, 0, 0, out.width, out.height)
  }
  return out
}
