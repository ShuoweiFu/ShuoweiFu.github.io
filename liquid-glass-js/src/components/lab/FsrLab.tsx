import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { Segmented } from "@/components/common/Segmented"
import { StatReadout } from "@/components/common/StatReadout"
import { Switch } from "@/components/ui/switch"
import { setLabParams } from "@/lib/lab-store"

const W = 640
const H = 360
const ZOOM = 3
const LOUPE_R = 56

type LrOption = "50" | "67" | "75"
const LR_SIZES: Record<LrOption, { w: number; h: number }> = {
  "50": { w: 160, h: 90 },
  "67": { w: 214, h: 120 },
  "75": { w: 240, h: 135 },
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/** Synthetic low-res scene drawn in the 640×360 design space at the target LR size. */
function drawLowResScene(lrW: number, lrH: number): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = lrW
  c.height = lrH
  const ctx = c.getContext("2d", { willReadFrequently: true })!
  ctx.scale(lrW / W, lrH / H)
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, "#050a12")
  bg.addColorStop(0.55, "#0b1a2b")
  bg.addColorStop(1, "#0e3a4a")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // fine diagonal lines — the classic "which upscaler is sharper?" pattern
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = i % 2 === 0 ? "rgba(34,211,238,0.9)" : "rgba(248,250,252,0.85)"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(i * 86 - 70, 0)
    ctx.lineTo(i * 86 + 140, H)
    ctx.stroke()
  }

  // checker block
  const cell = 11
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 12; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#f8fafc" : "#0b0d10"
      ctx.fillRect(30 + x * cell, 30 + y * cell, cell, cell)
    }
  }

  // concentric rings
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.arc(508, 92, 16 + i * 15, 0, Math.PI * 2)
    ctx.strokeStyle = i % 2 === 0 ? "#f59e0b" : "#e8eaed"
    ctx.lineWidth = 2
    ctx.stroke()
  }

  // rotated square outline
  ctx.save()
  ctx.translate(520, 262)
  ctx.rotate(Math.PI / 6)
  ctx.strokeStyle = "rgba(103,232,249,0.85)"
  ctx.lineWidth = 2
  ctx.strokeRect(-34, -34, 68, 68)
  ctx.restore()

  // text: edges at small sizes are the hardest case for any upscaler
  ctx.fillStyle = "rgba(248,250,252,0.97)"
  ctx.font = "700 30px 'Inter Variable', system-ui, sans-serif"
  ctx.fillText("FSR1 · 超分对比", 34, 190)
  ctx.font = "600 16px 'Inter Variable', system-ui, sans-serif"
  ctx.fillText("边缘清晰度 / 文字可读性", 34, 220)
  ctx.fillStyle = "rgba(34,211,238,0.95)"
  ctx.font = "600 12px 'JetBrains Mono Variable', monospace"
  ctx.fillText("EASU + RCAS · GLASS PIPELINE", 34, 246)
  return c
}

function sampleInto(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  fx: number,
  fy: number,
  out: Float32Array,
  oi: number,
) {
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const tx = fx - x0
  const ty = fy - y0
  const xa = clamp(x0, 0, w - 1)
  const xb = clamp(x0 + 1, 0, w - 1)
  const ya = clamp(y0, 0, h - 1)
  const yb = clamp(y0 + 1, 0, h - 1)
  const i00 = (ya * w + xa) * 4
  const i10 = (ya * w + xb) * 4
  const i01 = (yb * w + xa) * 4
  const i11 = (yb * w + xb) * 4
  const w00 = (1 - tx) * (1 - ty)
  const w10 = tx * (1 - ty)
  const w01 = (1 - tx) * ty
  const w11 = tx * ty
  const d = data
  out[oi] = d[i00] * w00 + d[i10] * w10 + d[i01] * w01 + d[i11] * w11
  out[oi + 1] = d[i00 + 1] * w00 + d[i10 + 1] * w10 + d[i01 + 1] * w01 + d[i11 + 1] * w11
  out[oi + 2] = d[i00 + 2] * w00 + d[i10 + 2] * w10 + d[i01 + 2] * w01 + d[i11 + 2] * w11
}

const lumaOf = (a: Float32Array, oi: number) => a[oi] * 0.2126 + a[oi + 1] * 0.7152 + a[oi + 2] * 0.0722

/** Catmull-Rom bicubic sample: a sharper reconstruction kernel than bilinear. */
function sampleBicubicInto(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  fx: number,
  fy: number,
  out: Float32Array,
  oi: number,
) {
  const ix = Math.floor(fx)
  const iy = Math.floor(fy)
  const tx = fx - ix
  const ty = fy - iy
  const wx0 = -0.5 * tx * tx * tx + tx * tx - 0.5 * tx
  const wx1 = 1.5 * tx * tx * tx - 2.5 * tx * tx + 1
  const wx2 = -1.5 * tx * tx * tx + 2 * tx * tx + 0.5 * tx
  const wx3 = 0.5 * tx * tx * tx - 0.5 * tx * tx
  const wy0 = -0.5 * ty * ty * ty + ty * ty - 0.5 * ty
  const wy1 = 1.5 * ty * ty * ty - 2.5 * ty * ty + 1
  const wy2 = -1.5 * ty * ty * ty + 2 * ty * ty + 0.5 * ty
  const wy3 = 0.5 * ty * ty * ty - 0.5 * ty * ty
  let r = 0
  let g = 0
  let b = 0
  for (let j = 0; j < 4; j++) {
    const y = clamp(iy - 1 + j, 0, h - 1)
    const wy = j === 0 ? wy0 : j === 1 ? wy1 : j === 2 ? wy2 : wy3
    const row = y * w
    for (let i = 0; i < 4; i++) {
      const x = clamp(ix - 1 + i, 0, w - 1)
      const wx = i === 0 ? wx0 : i === 1 ? wx1 : i === 2 ? wx2 : wx3
      const k = (row + x) * 4
      const weight = wx * wy
      r += data[k] * weight
      g += data[k + 1] * weight
      b += data[k + 2] * weight
    }
  }
  out[oi] = clamp(r, 0, 255)
  out[oi + 1] = clamp(g, 0, 255)
  out[oi + 2] = clamp(b, 0, 255)
}

/**
 * Approximate FSR1-style upscale on the CPU:
 *  pass 1 — bilinear base + edge-directed refinement (EASU-like)
 *  pass 2 — contrast-adaptive unsharp mask (RCAS-like)
 * This is a teaching approximation, not AMD's shader.
 */
function fsrStyleUpscale(
  lrData: Uint8ClampedArray,
  lrW: number,
  lrH: number,
): { canvas: HTMLCanvasElement; sharpness: number } {
  const pass1 = new Float32Array(W * H * 3)
  const scratch = new Float32Array(3 * 4)
  const sx = lrW / W
  const sy = lrH / H

  for (let dy = 0; dy < H; dy++) {
    const fy = (dy + 0.5) * sy - 0.5
    for (let dx = 0; dx < W; dx++) {
      const fx = (dx + 0.5) * sx - 0.5
      sampleBicubicInto(lrData, lrW, lrH, fx, fy, scratch, 0)
      let r = scratch[0]
      let g = scratch[1]
      let b = scratch[2]
      // directional luma differences around the sample
      sampleInto(lrData, lrW, lrH, fx - 0.5, fy, scratch, 3)
      sampleInto(lrData, lrW, lrH, fx + 0.5, fy, scratch, 6)
      sampleInto(lrData, lrW, lrH, fx, fy - 0.5, scratch, 9)
      const lLeft = lumaOf(scratch, 3)
      const lRight = lumaOf(scratch, 6)
      const lUp = lumaOf(scratch, 9)
      const gx = Math.abs(lRight - lLeft)
      const gy = Math.abs(lUp - lumaOf(scratch, 0))
      // edge-directed refinement: blend along the edge direction to reduce stair-stepping
      const edgeStrength = clamp(Math.max(gx, gy) * 1.1 - 0.12, 0, 0.12)
      if (edgeStrength > 0.01) {
        if (gx >= gy) {
          sampleInto(lrData, lrW, lrH, fx, fy - 0.5, scratch, 3)
          sampleInto(lrData, lrW, lrH, fx, fy + 0.5, scratch, 6)
        } else {
          sampleInto(lrData, lrW, lrH, fx - 0.5, fy, scratch, 3)
          sampleInto(lrData, lrW, lrH, fx + 0.5, fy, scratch, 6)
        }
        const er = (scratch[3] + scratch[6]) * 0.5
        const eg = (scratch[4] + scratch[7]) * 0.5
        const eb = (scratch[5] + scratch[8]) * 0.5
        r += (er - r) * edgeStrength
        g += (eg - g) * edgeStrength
        b += (eb - b) * edgeStrength
      }
      const o = (dy * W + dx) * 3
      pass1[o] = r
      pass1[o + 1] = g
      pass1[o + 2] = b
    }
  }

  // pass 2: RCAS-like unsharp mask
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  const img = ctx.createImageData(W, H)
  const out = img.data
  const sharp = 0.45
  let gradSum = 0
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3
      const xm = Math.max(0, x - 1)
      const xp = Math.min(W - 1, x + 1)
      const ym = Math.max(0, y - 1)
      const yp = Math.min(H - 1, y + 1)
      const oL = (y * W + xm) * 3
      const oR = (y * W + xp) * 3
      const oU = (ym * W + x) * 3
      const oD = (yp * W + x) * 3
      for (let c = 0; c < 3; c++) {
        const avg = (pass1[oL + c] + pass1[oR + c] + pass1[oU + c] + pass1[oD + c]) * 0.25
        const v = pass1[o + c] + sharp * (pass1[o + c] - avg)
        out[(y * W + x) * 4 + c] = clamp(Math.round(v), 0, 255)
      }
      out[(y * W + x) * 4 + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  // edge-energy readout on the final sharpened output (same metric as bilinear)
  for (let y = 0; y < H; y++) {
    for (let x = 1; x < W; x++) {
      const o = (y * W + x) * 4
      const l = (y * W + x - 1) * 4
      const la = out[o] * 0.2126 + out[o + 1] * 0.7152 + out[o + 2] * 0.0722
      const lb = out[l] * 0.2126 + out[l + 1] * 0.7152 + out[l + 2] * 0.0722
      gradSum += Math.abs(la - lb)
    }
  }
  return { canvas, sharpness: gradSum / (W * H) }
}

function bilinearUpscale(lr: HTMLCanvasElement): { canvas: HTMLCanvasElement; sharpness: number } {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(lr, 0, 0, W, H)
  const data = ctx.getImageData(0, 0, W, H).data
  let gradSum = 0
  for (let y = 0; y < H; y++) {
    for (let x = 1; x < W; x++) {
      const o = (y * W + x) * 4
      const l = (y * W + x - 1) * 4
      const la = data[o] * 0.2126 + data[o + 1] * 0.7152 + data[o + 2] * 0.0722
      const lb = data[l] * 0.2126 + data[l + 1] * 0.7152 + data[l + 2] * 0.0722
      gradSum += Math.abs(la - lb)
    }
  }
  return { canvas, sharpness: gradSum / (W * H) }
}

export function FsrLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const beforeRef = useRef<HTMLCanvasElement | null>(null)
  const afterRef = useRef<HTMLCanvasElement | null>(null)
  const pointerRef = useRef<{ x: number; y: number; inside: boolean }>({ x: 0, y: 0, inside: false })
  const splitRef = useRef(0.5)
  const draggingRef = useRef(false)
  const [lrOption, setLrOption] = useState<LrOption>("50")
  const [fsrOn, setFsrOn] = useState(true)
  const [split, setSplit] = useState(0.5)
  const [sharpness, setSharpness] = useState({ before: 0, after: 0 })
  const [internal, setInternal] = useState({ w: 160, h: 90 })
  splitRef.current = split

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const before = beforeRef.current
    const after = afterRef.current
    if (!canvas || !before || !after) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const splitX = Math.round(splitRef.current * W)
    ctx.clearRect(0, 0, W, H)

    if (!fsrOn) {
      ctx.drawImage(before, 0, 0)
      ctx.font = "600 12px 'JetBrains Mono Variable', monospace"
      ctx.fillStyle = "rgba(255,255,255,0.85)"
      ctx.fillText("BILINEAR · 超分关闭", 16, 24)
    } else {
      ctx.drawImage(before, 0, 0)
      ctx.save()
      ctx.beginPath()
      ctx.rect(splitX, 0, W - splitX, H)
      ctx.clip()
      ctx.drawImage(after, 0, 0)
      ctx.restore()
      ctx.fillStyle = "#22d3ee"
      ctx.fillRect(splitX - 1, 0, 2, H)
      ctx.beginPath()
      ctx.arc(splitX, H / 2, 14, 0, Math.PI * 2)
      ctx.fillStyle = "#0b0d10"
      ctx.fill()
      ctx.strokeStyle = "#22d3ee"
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = "#e8eaed"
      ctx.font = "600 11px monospace"
      ctx.textAlign = "center"
      ctx.fillText("◀▶", splitX, H / 2 + 4)
      ctx.textAlign = "start"
      ctx.font = "600 12px 'JetBrains Mono Variable', monospace"
      ctx.fillStyle = "rgba(255,255,255,0.9)"
      ctx.fillText("BILINEAR · 双线性", 16, 24)
      if (splitX < W - 150) {
        ctx.fillStyle = "rgba(103,232,249,0.95)"
        ctx.fillText("FSR1 风格 · 模拟 EASU + RCAS", splitX + 16, 24)
      }
    }

    // Loupe: magnify the pixel grid around the pointer from the composite itself
    const ptr = pointerRef.current
    if (ptr.inside) {
      const mx = clamp(ptr.x, LOUPE_R, W - LOUPE_R)
      const my = clamp(ptr.y, LOUPE_R, H - LOUPE_R)
      const srcW = (LOUPE_R * 2) / ZOOM
      const srcH = (LOUPE_R * 2) / ZOOM
      ctx.save()
      ctx.beginPath()
      ctx.arc(mx, my, LOUPE_R, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = "#000"
      ctx.fillRect(mx - LOUPE_R, my - LOUPE_R, LOUPE_R * 2, LOUPE_R * 2)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(canvas, ptr.x - srcW / 2, ptr.y - srcH / 2, srcW, srcH, mx - LOUPE_R, my - LOUPE_R, LOUPE_R * 2, LOUPE_R * 2)
      ctx.restore()
      ctx.save()
      ctx.beginPath()
      ctx.arc(mx, my, LOUPE_R, 0, Math.PI * 2)
      ctx.strokeStyle = "#22d3ee"
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
    }
  }, [fsrOn])

  // build low-res scene + both upscales whenever internal resolution changes
  useEffect(() => {
    const size = LR_SIZES[lrOption]
    setInternal(size)
    const lr = drawLowResScene(size.w, size.h)
    const before = bilinearUpscale(lr)
    const lctx = lr.getContext("2d", { willReadFrequently: true })
    if (!lctx) return
    const lrData = lctx.getImageData(0, 0, size.w, size.h).data
    const after = fsrStyleUpscale(lrData, size.w, size.h)
    beforeRef.current = before.canvas
    afterRef.current = after.canvas
    setSharpness({ before: before.sharpness, after: after.sharpness })
    // make sure the canvases exist in the DOM canvas before drawing
    requestAnimationFrame(() => draw())
  }, [lrOption, draw])

  useEffect(() => {
    draw()
    setLabParams("fsr1", {
      internalResolution: `${internal.w}×${internal.h}`,
      outputResolution: `${W}×${H}`,
      scaleFactor: Number((W / internal.w).toFixed(2)),
      fsrEnabled: fsrOn,
      split: Number(split.toFixed(2)),
      sharpnessBefore: Number(sharpness.before.toFixed(3)),
      sharpnessAfter: Number(sharpness.after.toFixed(3)),
    })
  }, [draw, fsrOn, split, internal, sharpness])

  const localPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    }
  }

  const gain = sharpness.before > 0 ? ((sharpness.after - sharpness.before) / sharpness.before) * 100 : 0

  return (
    <ExperimentCard
      id="fsr1"
      index="05"
      title="超分（FSR1）对比实验"
      mono="UPSCALING / FSR1"
      principle="先以低分辨率渲染，再用边缘自适应 + 对比度锐化放大到输出分辨率：比双线性更清晰地保留斜线与文字边缘。"
      conclusion="FSR1 用 12-tap EASU 重建边缘、RCAS 做对比度自适应锐化；库里它与 SSAA 二选一，4K 下建议内部分辨率 65%。"
      dev={{
        formula: [
          "真实实现（WebGL2 GLSL，src/upscale.js）：",
          "  FSR1 = EASU 12-tap（edge-adaptive spatial upsampling）",
          "       + RCAS（contrast-adaptive sharpening）",
          "  内部分辨率 50%–100%；4K 建议 65%",
          "",
          "本实验近似：",
          "  base = bicubic(src, f)            // Catmull-Rom 4×4 重建",
          "  gx = |luma(f+0.5x) − luma(f−0.5x)|,  gy = |luma(f+0.5y) − luma(f−0.5y)|",
          "  edge = mix(base, half(f±0.5·axis), clamp(max(gx,gy)·1.1 − 0.12, 0, 0.12))",
          "  out  = c + 0.45·(c − avg4(c))       // RCAS-like unsharp mask",
        ].join("\n"),
        pseudocode: [
          "for each output pixel (dest at 640×360):",
          "  f = ((dest + 0.5) · srcSize / outSize) − 0.5",
          "  c = bicubicSample(src, f)          // Catmull-Rom 4×4",
          "  gx, gy = luma differences across x / y",
          "  if gx >= gy: edge = avg(bilinear(f ± 0.5y))",
          "  else:        edge = avg(bilinear(f ± 0.5x))",
          "  c1 = mix(c, edge, edgeStrength)",
          "pass2: c2 = clamp(c1 + 0.45 · (c1 − mean4(c1)))",
          "放大镜：对合成结果做最近邻 3× 放大以展示像素级差异",
        ].join("\n"),
        sources: ["src/upscale.js EASU_FRAG / RCAS_FRAG", "src/webgl.js render()"],
        notes: [
          "实验里的放大是 CPU 上的教学近似，不是 AMD 代码的逐行移植；真实库使用 12-tap EASU + RCAS 的 GLSL 移植（MIT 许可），可在 EXP.05 中直接运行。",
          "库另有 bilinear / bicubic / lanczos / TAA-style / 棋盘混合 / 神经风格锐化模式，以及 2×2 / 4×4 SSAA（与超分互斥）。",
        ],
      }}
      readout={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="fsr-readout">
          <StatReadout
            label="内部分辨率"
            value={`${internal.w}×${internal.h}`}
            hint={`输出 ${W}×${H} · 放大 ${(W / internal.w).toFixed(2)}×`}
            tone="accent"
          />
          <StatReadout label="双线性锐度指数" value={sharpness.before.toFixed(2)} hint="平均相邻像素亮度差（模拟）" />
          <StatReadout label="FSR 模拟锐度" value={sharpness.after.toFixed(2)} hint={`相对双线性 ${gain >= 0 ? "+" : ""}${gain.toFixed(0)}%`} tone="accent" />
          <StatReadout label="放大镜" value={`${ZOOM}×`} hint="悬停或拖动查看像素" />
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            data-testid="fsr-canvas"
            role="img"
            aria-label={`超分对比画布：内部分辨率 ${internal.w}×${internal.h}，输出 ${W}×${H}，${fsrOn ? "左侧双线性、右侧 FSR 模拟" : "超分关闭，全屏双线性"}；悬停显示 ${ZOOM} 倍放大镜`}
            tabIndex={0}
            className="block aspect-video w-full cursor-crosshair touch-none rounded-xl border border-border"
            onPointerDown={(e) => {
              draggingRef.current = true
              e.currentTarget.setPointerCapture(e.pointerId)
              const p = localPointer(e)
              pointerRef.current = { ...p, inside: true }
              if (fsrOn) setSplit(clamp(p.x / W, 0.05, 0.95))
              draw()
              e.preventDefault()
            }}
            onPointerMove={(e) => {
              const p = localPointer(e)
              pointerRef.current = { ...p, inside: true }
              if (draggingRef.current && fsrOn) setSplit(clamp(p.x / W, 0.05, 0.95))
              draw()
            }}
            onPointerUp={(e) => {
              draggingRef.current = false
              try {
                e.currentTarget.releasePointerCapture(e.pointerId)
              } catch {
                /* ignore */
              }
            }}
            onPointerLeave={() => {
              pointerRef.current.inside = false
              draw()
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" && fsrOn) {
                setSplit((s) => clamp(s - 0.04, 0.05, 0.95))
                e.preventDefault()
              } else if (e.key === "ArrowRight" && fsrOn) {
                setSplit((s) => clamp(s + 0.04, 0.05, 0.95))
                e.preventDefault()
              }
            }}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            把鼠标移到画布上（触屏按住拖动）查看 3× 放大镜；开启超分时左右拖动分屏线对比双线性与 FSR 风格放大。
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-border bg-secondary/25 p-4">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="fsr-toggle" className="flex flex-col">
              <span className="text-sm font-medium">启用超分放大（模拟 FSR1）</span>
              <span className="font-mono text-[10px] text-muted-foreground">关闭后全屏显示双线性结果</span>
            </label>
            <Switch id="fsr-toggle" data-testid="fsr-toggle" checked={fsrOn} onCheckedChange={setFsrOn} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">内部分辨率（低分辨率渲染）</span>
            <Segmented
              ariaLabel="内部分辨率"
              testId="fsr-res"
              size="sm"
              value={lrOption}
              onChange={setLrOption}
              options={[
                { value: "50", label: "50% · 160×90" },
                { value: "67", label: "67% · 214×120" },
                { value: "75", label: "75% · 240×135" },
              ]}
            />
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-3 font-mono text-[10.5px] leading-relaxed text-muted-foreground">
            <div>output  640×360</div>
            <div>internal {internal.w}×{internal.h} · scale {(W / internal.w).toFixed(2)}×</div>
            <div>mode     {fsrOn ? "EASU-sim + RCAS-sim" : "bilinear"}</div>
            <div>split    {Math.round(split * 100)}%</div>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            真实库的 FSR1 在 WebGL2 片元着色器里运行；这里用 CPU 近似演示「边缘自适应 + 锐化」为什么比纯双线性清晰。
          </p>
        </div>
      </div>
    </ExperimentCard>
  )
}
