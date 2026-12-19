import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { Segmented } from "@/components/common/Segmented"
import { Slider } from "@/components/ui/slider"
import { StatReadout } from "@/components/common/StatReadout"
import { setLabParams } from "@/lib/lab-store"

const W = 640
const H = 360
const LW = 256
const LH = 144

function makeNoise(seed: number): Float32Array {
  // value noise sampled from a tiny seeded grid; smooth enough for a water field
  let s = seed >>> 0
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
  const gw = 18
  const gh = 11
  const grid = new Float32Array(gw * gh)
  for (let i = 0; i < grid.length; i++) grid[i] = rnd()
  const out = new Float32Array(LW * LH)
  for (let y = 0; y < LH; y++) {
    const gy = (y / LH) * (gh - 1)
    const y0 = Math.floor(gy)
    const y1 = Math.min(gh - 1, y0 + 1)
    const fy = gy - y0
    for (let x = 0; x < LW; x++) {
      const gx = (x / LW) * (gw - 1)
      const x0 = Math.floor(gx)
      const x1 = Math.min(gw - 1, x0 + 1)
      const fx = gx - x0
      const a = grid[y0 * gw + x0] * (1 - fx) + grid[y0 * gw + x1] * fx
      const b = grid[y1 * gw + x0] * (1 - fx) + grid[y1 * gw + x1] * fx
      out[y * LW + x] = a * (1 - fy) + b * fy - 0.5
    }
  }
  return out
}

function drawScene(): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = c.getContext("2d")!
  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, "#0f2a43")
  sky.addColorStop(0.48, "#0e7490")
  sky.addColorStop(0.72, "#e08a3c")
  sky.addColorStop(1, "#1b1208")
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  // sun
  const sun = ctx.createRadialGradient(W * 0.72, H * 0.6, 4, W * 0.72, H * 0.6, 120)
  sun.addColorStop(0, "rgba(255,244,214,0.98)")
  sun.addColorStop(0.35, "rgba(255,196,110,0.6)")
  sun.addColorStop(1, "rgba(255,150,60,0)")
  ctx.fillStyle = sun
  ctx.fillRect(W * 0.45, H * 0.2, W * 0.55, H * 0.8)
  // fine vertical stripes (blur / refraction test pattern)
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.14)"
    ctx.fillRect(i * 26, H * 0.68, 13, H * 0.32)
  }
  // skyline
  ctx.fillStyle = "#08111c"
  const heights = [70, 120, 56, 150, 90, 44, 130, 76, 104, 62]
  heights.forEach((h, i) => {
    ctx.fillRect(i * 66 - 4, H - 64 - h, 54, h + 64)
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = k % 2 === 0 ? "rgba(34,211,238,0.75)" : "rgba(251,191,36,0.8)"
      ctx.fillRect(i * 66 + 8 + (k % 3) * 14, H - 64 - h + 14 + Math.floor(k / 3) * 28, 7, 12)
    }
    ctx.fillStyle = "#08111c"
  })
  // crisp text (to see how glass softens then refracts it)
  ctx.font = "700 46px 'Inter Variable', system-ui, sans-serif"
  ctx.fillStyle = "rgba(255,255,255,0.96)"
  ctx.fillText("液态玻璃", 34, 92)
  ctx.font = "600 20px 'JetBrains Mono Variable', monospace"
  ctx.fillStyle = "rgba(34,211,238,0.95)"
  ctx.fillText("BLUR · FROST · TINT · REFRACTION", 36, 124)
  // crisp checker strip
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#f8fafc" : "#0b0d10"
    ctx.fillRect(36 + i * 18, 146, 18, 18)
  }
  return c
}

function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
  testId,
}: {
  label: string
  value: number
  display: string
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  testId: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-[11px] tabular-nums">{display}</span>
      </div>
      <Slider
        aria-label={label}
        data-testid={testId}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(v) => onChange(v[0] ?? value)}
      />
    </div>
  )
}

export function FrostSplitLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sceneRef = useRef<HTMLCanvasElement | null>(null)
  const lowRef = useRef<HTMLCanvasElement | null>(null)
  const blurredRef = useRef<HTMLCanvasElement | null>(null)
  const afterRef = useRef<HTMLCanvasElement | null>(null)
  const outRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; img: ImageData } | null>(null)
  const noiseRef = useRef<{ a: Float32Array; b: Float32Array } | null>(null)
  const rafRef = useRef(0)
  const draggingRef = useRef(false)
  const paramsRef = useRef({ refraction: 0.55, blur: 8, frost: 0.3, tint: 0.4, tone: "light" as "light" | "dark" })
  const timeRef = useRef(0)

  const [refraction, setRefraction] = useState(0.55)
  const [blur, setBlur] = useState(8)
  const [frost, setFrost] = useState(0.3)
  const [tint, setTint] = useState(0.4)
  const [tone, setTone] = useState<"light" | "dark">("light")
  const [split, setSplit] = useState(0.5)

  paramsRef.current = { refraction, blur, frost, tint, tone }

  const render = (t: number) => {
    const canvas = canvasRef.current
    const scene = sceneRef.current
    const low = lowRef.current
    const blurred = blurredRef.current
    const after = afterRef.current
    const outBuf = outRef.current
    const noise = noiseRef.current
    if (!canvas || !scene || !low || !blurred || !after || !outBuf || !noise) return
    const p = paramsRef.current

    // 1) blur the low-res source (CSS filter on canvas)
    const bctx = blurred.getContext("2d", { willReadFrequently: true })
    if (!bctx) return
    bctx.clearRect(0, 0, LW, LH)
    bctx.filter = p.blur > 0.2 ? `blur(${(p.blur * (LW / W)).toFixed(2)}px)` : "none"
    bctx.drawImage(low, 0, 0, LW, LH)
    bctx.filter = "none"
    const src = bctx.getImageData(0, 0, LW, LH).data
    const outCanvas = outBuf.canvas
    const octx = outBuf.ctx
    const outImg = outBuf.img
    const out = outImg.data

    const glassR = p.tone === "dark" ? 8 : 237
    const glassG = p.tone === "dark" ? 13 : 245
    const glassB = p.tone === "dark" ? 20 : 255
    const tintK = p.tint * 0.55 * 0.6
    const frostK = p.frost * 0.62
    const lumaK = p.frost * 0.18
    const ampX = p.refraction * 22
    const ampY = p.refraction * 15

    for (let y = 0; y < LH; y++) {
      const waveY = Math.sin(y * 0.07 + t * 1.6) * 0.35
      for (let x = 0; x < LW; x++) {
        const i = y * LW + x
        const dx = (noise.a[i] + waveY) * ampX
        const dy = (noise.b[i] + Math.cos(x * 0.06 + t * 1.2) * 0.35) * ampY
        const sx = Math.max(0, Math.min(LW - 1, Math.round(x + dx)))
        const sy = Math.max(0, Math.min(LH - 1, Math.round(y + dy)))
        const so = (sy * LW + sx) * 4
        let r = src[so]
        let g = src[so + 1]
        let b = src[so + 2]
        // tint: colour temperature
        r += (glassR - r) * tintK
        g += (glassG - g) * tintK
        b += (glassB - b) * tintK
        // frost: thickness
        r += (glassR - r) * frostK
        g += (glassG - g) * frostK
        b += (glassB - b) * frostK
        // flatten contrast a little
        const l = r * 0.2126 + g * 0.7152 + b * 0.0722
        r += (l - r) * lumaK
        g += (l - g) * lumaK
        b += (l - b) * lumaK
        // brightness nudge
        const lift = (p.tone === "dark" ? -5 : 9) * (0.4 + p.frost)
        const o = i * 4
        out[o] = Math.max(0, Math.min(255, r + lift))
        out[o + 1] = Math.max(0, Math.min(255, g + lift))
        out[o + 2] = Math.max(0, Math.min(255, b + lift))
        out[o + 3] = 255
      }
    }
    octx.putImageData(outImg, 0, 0)

    // 2) upscale + decorations onto the "after" canvas at 640×360
    const actx = after.getContext("2d")
    if (!actx) return
    actx.imageSmoothingEnabled = true
    actx.clearRect(0, 0, W, H)
    actx.drawImage(outCanvas, 0, 0, W, H)
    // top sheen
    const sheen = actx.createLinearGradient(0, 0, W, H)
    sheen.addColorStop(0, p.tone === "dark" ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.22)")
    sheen.addColorStop(0.4, "rgba(255,255,255,0)")
    actx.fillStyle = sheen
    actx.fillRect(0, 0, W, H)
    // rim
    const rim = actx.createLinearGradient(0, 0, W, H)
    rim.addColorStop(0, "rgba(255,255,255,0.7)")
    rim.addColorStop(0.5, "rgba(255,255,255,0.08)")
    rim.addColorStop(1, "rgba(255,255,255,0.25)")
    actx.strokeStyle = rim
    actx.lineWidth = 2
    actx.strokeRect(1, 1, W - 2, H - 2)

    // 3) composite: before | after
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const splitX = Math.round(splitRef.current * W)
    ctx.clearRect(0, 0, W, H)
    ctx.drawImage(scene, 0, 0)

    ctx.save()
    ctx.beginPath()
    ctx.rect(splitX, 0, W - splitX, H)
    ctx.clip()
    ctx.drawImage(after, 0, 0)
    // crisp UI text over the glass (text itself is never blurred)
    ctx.font = "700 30px 'Inter Variable', system-ui, sans-serif"
    ctx.fillStyle = "rgba(255,255,255,0.96)"
    ctx.shadowColor = "rgba(0,0,0,0.35)"
    ctx.shadowBlur = 8
    ctx.fillText("玻璃上的字", splitX + 26, H - 44)
    ctx.shadowBlur = 0
    ctx.font = "500 13px 'JetBrains Mono Variable', monospace"
    ctx.fillStyle = "rgba(255,255,255,0.86)"
    ctx.fillText("AFTER · 液态玻璃", splitX + 28, H - 22)
    ctx.restore()

    // before label
    ctx.font = "600 12px 'JetBrains Mono Variable', monospace"
    ctx.fillStyle = "rgba(255,255,255,0.9)"
    ctx.fillText("BEFORE · 原壁纸", 16, 26)

    // divider + handle
    ctx.fillStyle = "#22d3ee"
    ctx.fillRect(splitX - 1, 0, 2, H)
    ctx.beginPath()
    ctx.arc(splitX, H / 2, 15, 0, Math.PI * 2)
    ctx.fillStyle = "#0b0d10"
    ctx.fill()
    ctx.strokeStyle = "#22d3ee"
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = "#e8eaed"
    ctx.font = "600 12px monospace"
    ctx.textAlign = "center"
    ctx.fillText("◀▶", splitX, H / 2 + 4)
    ctx.textAlign = "start"
  }

  const splitRef = useRef(split)
  splitRef.current = split

  // one-time setup
  useEffect(() => {
    const scene = drawScene()
    sceneRef.current = scene
    const low = document.createElement("canvas")
    low.width = LW
    low.height = LH
    const lctx = low.getContext("2d")
    if (lctx) {
      lctx.imageSmoothingEnabled = true
      lctx.drawImage(scene, 0, 0, LW, LH)
    }
    lowRef.current = low
    const blurred = document.createElement("canvas")
    blurred.width = LW
    blurred.height = LH
    blurredRef.current = blurred
    const after = document.createElement("canvas")
    after.width = W
    after.height = H
    afterRef.current = after
    {
      const oc = document.createElement("canvas")
      oc.width = LW
      oc.height = LH
      const octx = oc.getContext("2d")
      if (octx) outRef.current = { canvas: oc, ctx: octx, img: octx.createImageData(LW, LH) }
    }
    noiseRef.current = { a: makeNoise(1337), b: makeNoise(4242) }
    render(0)

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    if (reduced) return
    let last = 0
    const loop = (ts: number) => {
      rafRef.current = requestAnimationFrame(loop)
      if (document.hidden) return
      if (ts - last < 50) return
      last = ts
      timeRef.current += 0.05
      if (paramsRef.current.refraction > 0.01) render(timeRef.current)
    }
    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // re-render when params or split change (animation loop keeps refraction moving)
  useEffect(() => {
    timeRef.current += 0.13
    render(timeRef.current)
    setLabParams("frost", {
      refraction,
      blurPx: blur,
      frost,
      tint,
      tone,
      split: Number(split.toFixed(2)),
      internalResolution: `${LW}×${LH}`,
      displayResolution: `${W}×${H}`,
    })
  }, [refraction, blur, frost, tint, tone, split])

  const onPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    setSplit(Math.max(0.04, Math.min(0.96, x)))
  }

  return (
    <ExperimentCard
      id="frost"
      index="02"
      title="折射与霜密度实验"
      mono="REFRACTION & FROST"
      principle="同一张背景左右分屏：左边是原壁纸，右边是参数化的玻璃——折射偏移扰动采样坐标，模糊降低细节，霜面与着色决定厚度与色温。"
      conclusion="「玻璃着色」只管色温，「霜面浓度」才管厚度；折射来自采样坐标的噪声扰动，边缘处更强，像一块有厚度的透镜。"
      dev={{
        formula: [
          "swirl   = fbm(q + t·0.12) − 0.5",
          "offset  = swirl · (0.012 + 0.034·edge) · refraction",
          "behind  = texture(blurTex, uv + offset).rgb",
          "col     = mix(behind, glassColor, tint·0.33)",
          "col     = mix(col, glassColor, frost·0.62)",
          "luma    = dot(col, vec3(0.2126, 0.7152, 0.0722))",
          "col     = mix(col, vec3(luma), frost·0.18)",
        ].join("\n"),
        pseudocode: [
          "for each low-res pixel:",
          "  dx = (noiseA + 0.35·sin(y·0.07 + t)) · 22·refraction",
          "  dy = (noiseB + 0.35·cos(x·0.06 + t)) · 15·refraction",
          "  c  = blur(src, blurPx)[x + dx, y + dy]",
          "  c  = mix(c, glassColor, 0.33·tint)",
          "  c  = mix(c, glassColor, 0.62·frost)",
          "  c  = mix(c, luma(c), 0.18·frost) + lift(tone)·(0.4 + frost)",
          "upscale low-res → 640×360, add sheen + rim, composite split",
        ].join("\n"),
        sources: ["src/shaders.js FRAGMENT_SHADER / BLUR_FRAGMENT_SHADER", "src/webgl.js renderBlur() / render()"],
        notes: [
          "本实验在 256×144 的低分辨率上用 CPU 逐像素近似；真实渲染器在 WebGL1 片元着色器里完成，并叠加色散、焦散与扫光。",
          "拖动分屏线（或在画布上点击）对比 Before / After。",
        ],
      }}
      readout={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="frost-readout">
          <StatReadout label="折射偏移" value={`${Math.round(refraction * 100)}%`} hint="fbm 采样扰动" tone="accent" />
          <StatReadout label="模糊半径" value={`${blur.toFixed(0)} px`} hint="低分辨率高斯" />
          <StatReadout label="霜面浓度" value={`${Math.round(frost * 100)}%`} hint="厚度唯一旋钮" />
          <StatReadout label="分屏位置" value={`${Math.round(split * 100)}%`} hint="左 Before / 右 After" />
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            data-testid="frost-canvas"
            role="img"
            aria-label={`液态玻璃分屏对比画布：分屏位置 ${Math.round(split * 100)}%，左侧原壁纸，右侧玻璃（折射 ${Math.round(refraction * 100)}%，模糊 ${blur} 像素，霜面 ${Math.round(frost * 100)}%）`}
            tabIndex={0}
            className="block aspect-video w-full cursor-ew-resize touch-none rounded-xl border border-border"
            onPointerDown={(e) => {
              draggingRef.current = true
              e.currentTarget.setPointerCapture(e.pointerId)
              onPointer(e)
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) onPointer(e)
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
              if (e.key === "ArrowLeft") {
                setSplit((s) => Math.max(0.04, s - 0.04))
                e.preventDefault()
              } else if (e.key === "ArrowRight") {
                setSplit((s) => Math.min(0.96, s + 0.04))
                e.preventDefault()
              }
            }}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            拖动分屏线对比 Before / After（聚焦画布后可用 ← → 键）。拖动任意滑条，右侧玻璃立即重算。
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-border bg-secondary/25 p-4">
          <SliderRow
            label="折射偏移"
            testId="frost-refraction"
            value={refraction}
            min={0}
            max={1}
            step={0.01}
            display={refraction.toFixed(2)}
            onChange={setRefraction}
          />
          <SliderRow
            label="模糊半径"
            testId="frost-blur"
            value={blur}
            min={0}
            max={24}
            step={1}
            display={`${blur.toFixed(0)} px`}
            onChange={setBlur}
          />
          <SliderRow
            label="霜面浓度"
            testId="frost-frost"
            value={frost}
            min={0}
            max={1}
            step={0.01}
            display={`${Math.round(frost * 100)}%`}
            onChange={setFrost}
          />
          <SliderRow
            label="着色强度"
            testId="frost-tint"
            value={tint}
            min={0}
            max={1}
            step={0.01}
            display={`${Math.round(tint * 100)}%`}
            onChange={setTint}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">玻璃明暗</span>
            <Segmented
              ariaLabel="玻璃明暗"
              size="sm"
              className="w-[150px]"
              value={tone}
              onChange={setTone}
              options={[
                { value: "light", label: "浅色玻璃" },
                { value: "dark", label: "深色玻璃" },
              ]}
            />
          </div>
        </div>
      </div>
    </ExperimentCard>
  )
}
