import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { Segmented } from "@/components/common/Segmented"
import { StatReadout } from "@/components/common/StatReadout"
import {
  INK_CROSSOVER_LUMINANCE,
  contrastRatio,
  decideInk,
  formatRatio,
  passesAA,
  passesAAA,
  relativeLuminance,
} from "@/lib/contrast"
import { setLabParams } from "@/lib/lab-store"
import { cn } from "@/lib/utils"

const BG_W = 640
const BG_H = 360
const SAMPLE = 58 // side length of the sampling window in background pixels

type PresetId = "split" | "bright" | "dark" | "pattern"

const PRESETS: { value: PresetId; label: string }[] = [
  { value: "split", label: "明暗分割" },
  { value: "bright", label: "亮色壁纸" },
  { value: "dark", label: "暗色壁纸" },
  { value: "pattern", label: "高对比纹理" },
]

function drawBackground(preset: PresetId): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = BG_W
  canvas.height = BG_H
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  if (preset === "split") {
    // left bright paper, right dark night, jagged diagonal boundary
    const g1 = ctx.createLinearGradient(0, 0, BG_W * 0.55, BG_H)
    g1.addColorStop(0, "#f6f3ea")
    g1.addColorStop(1, "#d9d2c2")
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, BG_W, BG_H)
    ctx.fillStyle = "#0a101c"
    ctx.beginPath()
    ctx.moveTo(BG_W * 0.56, 0)
    ctx.lineTo(BG_W, 0)
    ctx.lineTo(BG_W, BG_H)
    ctx.lineTo(BG_W * 0.4, BG_H)
    ctx.closePath()
    ctx.fill()
    // ink wash on the bright side
    const wash = ctx.createRadialGradient(BG_W * 0.16, BG_H * 0.55, 4, BG_W * 0.16, BG_H * 0.55, 120)
    wash.addColorStop(0, "rgba(11,13,16,0.82)")
    wash.addColorStop(1, "rgba(11,13,16,0)")
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, BG_W * 0.5, BG_H)
    // glowing cyan streak on the dark side
    const glow = ctx.createLinearGradient(BG_W * 0.6, BG_H * 0.25, BG_W * 0.95, BG_H * 0.35)
    glow.addColorStop(0, "rgba(34,211,238,0)")
    glow.addColorStop(0.5, "rgba(34,211,238,0.75)")
    glow.addColorStop(1, "rgba(34,211,238,0)")
    ctx.fillStyle = glow
    ctx.fillRect(BG_W * 0.58, BG_H * 0.22, BG_W * 0.4, BG_H * 0.14)
  } else if (preset === "bright") {
    const g = ctx.createLinearGradient(0, 0, BG_W, BG_H)
    g.addColorStop(0, "#fbfaf5")
    g.addColorStop(0.6, "#ece7da")
    g.addColorStop(1, "#cfd8e3")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, BG_W, BG_H)
    ctx.strokeStyle = "rgba(11,13,16,0.18)"
    ctx.lineWidth = 2
    for (let i = 0; i < 9; i++) {
      ctx.beginPath()
      ctx.moveTo(40, 60 + i * 28)
      ctx.bezierCurveTo(180, 30 + i * 34, 340, 90 + i * 22, 600, 50 + i * 30)
      ctx.stroke()
    }
    ctx.fillStyle = "rgba(14,116,144,0.18)"
    ctx.beginPath()
    ctx.arc(520, 270, 70, 0, Math.PI * 2)
    ctx.fill()
  } else if (preset === "dark") {
    const g = ctx.createLinearGradient(0, 0, BG_W, BG_H)
    g.addColorStop(0, "#05070d")
    g.addColorStop(0.55, "#0b1a2e")
    g.addColorStop(1, "#0e3a4a")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, BG_W, BG_H)
    const glow = ctx.createRadialGradient(BG_W * 0.7, BG_H * 0.35, 2, BG_W * 0.7, BG_H * 0.35, 220)
    glow.addColorStop(0, "rgba(34,211,238,0.55)")
    glow.addColorStop(0.5, "rgba(14,116,144,0.22)")
    glow.addColorStop(1, "rgba(0,0,0,0)")
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, BG_W, BG_H)
    // small bright moon on the dark side: demonstrates a bright sample inside a dark scene
    const moon = ctx.createRadialGradient(150, 110, 2, 150, 110, 46)
    moon.addColorStop(0, "rgba(248,250,252,0.95)")
    moon.addColorStop(1, "rgba(248,250,252,0)")
    ctx.fillStyle = moon
    ctx.fillRect(90, 50, 120, 120)
  } else {
    const cell = 64
    for (let y = 0; y < BG_H; y += cell) {
      for (let x = 0; x < BG_W; x += cell) {
        const odd = ((x / cell + y / cell) | 0) % 2 === 0
        ctx.fillStyle = odd ? "#f1ede1" : "#0d121b"
        ctx.fillRect(x, y, cell, cell)
      }
    }
    ctx.strokeStyle = "rgba(8,145,178,0.55)"
    ctx.lineWidth = 3
    for (let i = 0; i < 8; i++) {
      ctx.beginPath()
      ctx.moveTo(i * 96, 0)
      ctx.lineTo(i * 96 + 180, BG_H)
      ctx.stroke()
    }
  }
  return canvas
}

function buildCurve(): { black: string; white: string } {
  const pts = 80
  const black: string[] = []
  const white: string[] = []
  for (let i = 0; i <= pts; i++) {
    const L = i / pts
    const x = 28 + L * 292
    const yb = 140 - (contrastRatio(L, 0) / 21) * 118
    const yw = 140 - (contrastRatio(L, 1) / 21) * 118
    black.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${yb.toFixed(1)}`)
    white.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${yw.toFixed(1)}`)
  }
  return { black: black.join(" "), white: white.join(" ") }
}

export function InkLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const draggingRef = useRef(false)
  const [preset, setPreset] = useState<PresetId>("split")
  const [sample, setSample] = useState({ x: BG_W * 0.3, y: BG_H * 0.45 })
  const [bg, setBg] = useState<{ canvas: HTMLCanvasElement; data: ImageData } | null>(null)

  const curve = useMemo(buildCurve, [])

  useEffect(() => {
    const canvas = drawBackground(preset)
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) return
    setBg({ canvas, data: ctx.getImageData(0, 0, BG_W, BG_H) })
  }, [preset])

  const measurement = useMemo(() => {
    if (!bg) return null
    const x0 = Math.max(0, Math.min(BG_W - SAMPLE, Math.round(sample.x - SAMPLE / 2)))
    const y0 = Math.max(0, Math.min(BG_H - SAMPLE, Math.round(sample.y - SAMPLE / 2)))
    const data = bg.data.data
    let r = 0
    let g = 0
    let b = 0
    let lum = 0
    let n = 0
    for (let y = y0; y < y0 + SAMPLE; y += 2) {
      for (let x = x0; x < x0 + SAMPLE; x += 2) {
        const o = (y * BG_W + x) * 4
        r += data[o]
        g += data[o + 1]
        b += data[o + 2]
        lum += relativeLuminance(data[o], data[o + 1], data[o + 2])
        n += 1
      }
    }
    const L = n ? lum / n : 0
    const decision = decideInk(L)
    return {
      rect: { x0, y0 },
      luminance: L,
      r: n ? r / n : 0,
      g: n ? g / n : 0,
      b: n ? b / n : 0,
      ...decision,
    }
  }, [sample, bg])

  // draw
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !bg || !measurement) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, BG_W, BG_H)
    ctx.drawImage(bg.canvas, 0, 0)

    // dim outside the sample window slightly
    const { x0, y0 } = measurement.rect
    ctx.save()
    ctx.fillStyle = "rgba(0,0,0,0.18)"
    ctx.beginPath()
    ctx.rect(0, 0, BG_W, BG_H)
    ctx.rect(x0, y0, SAMPLE, SAMPLE)
    ctx.fill("evenodd")
    ctx.restore()

    // sample window frame + crosshair
    ctx.save()
    ctx.strokeStyle = "#22d3ee"
    ctx.lineWidth = 2
    ctx.strokeRect(x0 + 1, y0 + 1, SAMPLE - 2, SAMPLE - 2)
    ctx.strokeStyle = "rgba(255,255,255,0.75)"
    ctx.lineWidth = 1
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(x0 - 10, y0 + SAMPLE / 2)
    ctx.lineTo(x0 + SAMPLE + 10, y0 + SAMPLE / 2)
    ctx.moveTo(x0 + SAMPLE / 2, y0 - 10)
    ctx.lineTo(x0 + SAMPLE / 2, y0 + SAMPLE + 10)
    ctx.stroke()
    ctx.setLineDash([])
    // predicted ink dot in the window corner
    ctx.fillStyle = measurement.ink === "dark" ? "#0b0d10" : "#ffffff"
    ctx.strokeStyle = "rgba(0,0,0,0.4)"
    ctx.beginPath()
    ctx.arc(x0 + SAMPLE - 10, y0 + 10, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // labels
    ctx.save()
    ctx.font = "600 12px 'JetBrains Mono Variable', monospace"
    ctx.fillStyle = "rgba(255,255,255,0.9)"
    ctx.fillText("采样窗口 24×24 等效 · 拖动我", x0 + 4, y0 - 8)
    ctx.restore()
  }, [measurement, bg])

  const updateFromPointer = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * BG_W
    const y = ((clientY - rect.top) / rect.height) * BG_H
    setSample({
      x: Math.max(SAMPLE / 2, Math.min(BG_W - SAMPLE / 2, x)),
      y: Math.max(SAMPLE / 2, Math.min(BG_H - SAMPLE / 2, y)),
    })
  }, [])

  useEffect(() => {
    if (!measurement) return
    setLabParams("ink", {
      preset,
      sample: { x: Math.round(sample.x), y: Math.round(sample.y) },
      luminance: Number(measurement.luminance.toFixed(3)),
      ink: measurement.ink,
      ratio: Number(measurement.ratio.toFixed(2)),
      withBlack: Number(measurement.withBlack.toFixed(2)),
      withWhite: Number(measurement.withWhite.toFixed(2)),
    })
  }, [measurement, preset, sample])

  const L = measurement?.luminance ?? 0
  const ink = measurement?.ink ?? "light"
  const ratio = measurement?.ratio ?? 1
  const sampleColor = measurement
    ? `rgb(${Math.round(measurement.r)}, ${Math.round(measurement.g)}, ${Math.round(measurement.b)})`
    : "#888"
  const markerX = 28 + L * 292
  const markerY = 140 - (ratio / 21) * 118
  const crossX = 28 + INK_CROSSOVER_LUMINANCE * 292

  return (
    <ExperimentCard
      id="ink"
      index="01"
      title="自适应墨色实验"
      mono="ADAPTIVE INK"
      principle="把画面缩到 24×24 测量局部亮度，比较黑字与白字的 WCAG 对比度，谁高用谁——交叉点约在亮度 0.18。"
      conclusion="背景越亮越适合深色墨，越暗越适合浅色墨；库中的 decideInk() 以 7:1 为目标给出墨色与最小霜面浓度，glassTokens() 输出整套 token，手动锁定永远优先。"
      dev={{
        formula: [
          "L = 0.2126·R_lin + 0.7152·G_lin + 0.0722·B_lin   (sRGB → linear)",
          "contrast = (L_lighter + 0.05) / (L_darker + 0.05)     // 1 … 21",
          "与黑字的对比度 = (L + 0.05) / 0.05",
          "与白字的对比度 = 1.05 / (L + 0.05)",
          "交叉点  L* = sqrt(1.05 × 0.05) − 0.05 ≈ 0.1791",
        ].join("\n"),
        pseudocode: [
          "measureInk(bitmap):",
          "  small = resize(bitmap, 24, 24)",
          "  lum     = mean(luminance(small))",
          "  content = mean(luminance(small[textColumn]))",
          "  busy    = stddev(luminance(small))",
          "  return { lum, content, busy }",
          "",
          "decideInk(lum, frost):",
          "  surface = srgbMix(wallpaper, frostTint, frostAlpha)",
          "  cBlack = contrast(surface, 0); cWhite = contrast(surface, 1)",
          "  ink = cBlack >= cWhite ? 'dark' : 'light'   // 目标 ≥ 7:1",
          "  if manualInk: ink = manualInk                // 手动优先",
          "  tokenLayerVerify(surface + frost, ink, 4.5)  // 不足则加厚霜面或换墨",
        ].join("\n"),
        sources: ["src/ink.js decideInk / glassTokens", "src/capture.js measureInk()"],
        notes: [
          "本实验对采样窗口内的真实像素求平均亮度，采用与库一致的 WCAG 2.1 相对亮度公式。",
          "measureInk() 会读取 [data-sidebar-scrollport] 的真实宽度来确定内容列，找不到时退回 24%。",
        ],
      }}
      readout={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="ink-readout">
          <StatReadout
            label="局部亮度 L"
            value={L.toFixed(3)}
            hint={L >= INK_CROSSOVER_LUMINANCE ? "高于交叉点 0.179" : "低于交叉点 0.179"}
            tone="accent"
          />
          <StatReadout label="黑字对比度" value={formatRatio(measurement?.withBlack ?? 1)} hint="(L + 0.05) / 0.05" />
          <StatReadout label="白字对比度" value={formatRatio(measurement?.withWhite ?? 1)} hint="1.05 / (L + 0.05)" />
          <StatReadout
            label="自动选择"
            value={ink === "dark" ? "深色墨" : "浅色墨"}
            hint={`${formatRatio(ratio)} · ${passesAAA(ratio) ? "AAA" : passesAA(ratio) ? "AA" : "未达 AA"}`}
            tone="accent"
          />
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-xl border border-border">
            <canvas
              ref={canvasRef}
              width={BG_W}
              height={BG_H}
              data-testid="ink-canvas"
              role="img"
              aria-label={`明暗背景上的取色窗口，当前位置亮度 ${L.toFixed(2)}，自动选择${ink === "dark" ? "深色" : "浅色"}文字，对比度 ${formatRatio(ratio)}`}
              tabIndex={0}
              className="block aspect-video w-full cursor-crosshair touch-none"
              onPointerDown={(e) => {
                draggingRef.current = true
                e.currentTarget.setPointerCapture(e.pointerId)
                updateFromPointer(e.clientX, e.clientY)
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) updateFromPointer(e.clientX, e.clientY)
              }}
              onPointerUp={(e) => {
                draggingRef.current = false
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId)
                } catch {
                  /* ignore */
                }
              }}
              onPointerCancel={() => {
                draggingRef.current = false
              }}
              onKeyDown={(e) => {
                const step = 16
                if (e.key === "ArrowLeft") setSample((s) => ({ ...s, x: Math.max(SAMPLE / 2, s.x - step) }))
                else if (e.key === "ArrowRight")
                  setSample((s) => ({ ...s, x: Math.min(BG_W - SAMPLE / 2, s.x + step) }))
                else if (e.key === "ArrowUp") setSample((s) => ({ ...s, y: Math.max(SAMPLE / 2, s.y - step) }))
                else if (e.key === "ArrowDown")
                  setSample((s) => ({ ...s, y: Math.min(BG_H - SAMPLE / 2, s.y + step) }))
                else return
                e.preventDefault()
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">背景预设</span>
            <Segmented
              ariaLabel="背景预设"
              size="sm"
              className="w-auto"
              value={preset}
              onChange={(v) => setPreset(v)}
              options={PRESETS}
            />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            在画布上拖动青色取色窗口（聚焦后也可用方向键）；窗口内真实像素的平均亮度决定墨色。
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {/* ink switch curve */}
          <div className="rounded-xl border border-border bg-secondary/25 p-3">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
              <span>墨色切换阈值曲线</span>
              <span>contrast vs luminance</span>
            </div>
            <svg viewBox="0 0 340 160" role="img" aria-label="黑字与白字对比度随背景亮度变化的曲线图" className="h-auto w-full">
              <g stroke="var(--border)" strokeWidth="1">
                <line x1="28" y1="22" x2="28" y2="140" />
                <line x1="28" y1="140" x2="330" y2="140" />
                <line x1="28" y1={140 - (7 / 21) * 118} x2="330" y2={140 - (7 / 21) * 118} strokeDasharray="3 4" />
                <line x1="28" y1={140 - (4.5 / 21) * 118} x2="330" y2={140 - (4.5 / 21) * 118} strokeDasharray="3 4" />
              </g>
              <path d={curve.black} fill="none" stroke="var(--chart-2)" strokeWidth="2" />
              <path d={curve.white} fill="none" stroke="var(--chart-1)" strokeWidth="2" />
              <line x1={crossX} y1="16" x2={crossX} y2="140" stroke="var(--muted-foreground)" strokeWidth="1" strokeDasharray="2 3" />
              <line x1={markerX} y1="16" x2={markerX} y2="140" stroke="var(--accent-text)" strokeWidth="1.2" />
              <circle cx={markerX} cy={markerY} r="4.5" fill="var(--accent-text)" stroke="var(--card)" strokeWidth="1.5" />
              <g className="fill-muted-foreground font-mono" fontSize="8">
                <text x="2" y="26">21:1</text>
                <text x="2" y="142">1:1</text>
                <text x="30" y="154">0 暗</text>
                <text x="160" y="154" textAnchor="middle">背景亮度 L →</text>
                <text x="326" y="154" textAnchor="end">1 亮</text>
                <text x={crossX + 4} y="24">0.179</text>
                <text x={140} y={140 - (7 / 21) * 118 - 3}>7:1</text>
                <text x={140} y={140 - (4.5 / 21) * 118 - 3}>4.5:1</text>
              </g>
              <g className="fill-muted-foreground font-mono" fontSize="8">
                <text x="236" y="60" fill="var(--chart-1)">白字对比度</text>
                <text x="40" y="52" fill="var(--chart-2)">黑字对比度</text>
              </g>
            </svg>
          </div>

          {/* preview tile on the sampled colour */}
          <div
            className="flex items-center justify-between gap-3 rounded-xl border border-border p-4 transition-colors duration-300"
            style={{ background: sampleColor }}
            aria-hidden="true"
          >
            <div style={{ color: ink === "dark" ? "#0b0d10" : "#f8fafc" }}>
              <div className="font-mono text-[10px] tracking-[0.14em] uppercase opacity-70">采样区文字预览</div>
              <div className="text-lg font-semibold">玻璃后面的字要读得清</div>
            </div>
            <div
              className={cn("rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold")}
              style={{
                color: ink === "dark" ? "#0b0d10" : "#f8fafc",
                borderColor: ink === "dark" ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.3)",
              }}
            >
              {formatRatio(ratio)}
            </div>
          </div>
        </div>
      </div>
    </ExperimentCard>
  )
}
