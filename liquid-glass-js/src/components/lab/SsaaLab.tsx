import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { Segmented } from "@/components/common/Segmented"
import { StatReadout } from "@/components/common/StatReadout"
import { createUpscaler } from "@/vendor/liquid-glass/index.js"
import { setLabParams } from "@/lib/lab-store"

const OUT_W = 640
const OUT_H = 360
const ZOOM = 3
const LOUPE_W = 160
const LOUPE_H = 100

type UpscaleMode = "off" | "bilinear" | "bicubic" | "lanczos" | "fsr1" | "taau" | "checker" | "neural"
type SsaaMode = "1" | "2" | "4"
type ScaleOption = "0.5" | "0.65" | "0.75"

const UPSCALE_OPTIONS: { value: UpscaleMode; label: string }[] = [
  { value: "off", label: "低清直出" },
  { value: "bilinear", label: "Bilinear" },
  { value: "bicubic", label: "Bicubic" },
  { value: "lanczos", label: "Lanczos" },
  { value: "fsr1", label: "FSR1" },
  { value: "taau", label: "TAAU" },
  { value: "checker", label: "Checker" },
  { value: "neural", label: "Neural" },
]

const SCALE_OPTIONS: { value: ScaleOption; label: string }[] = [
  { value: "0.5", label: "50%" },
  { value: "0.65", label: "65%" },
  { value: "0.75", label: "75%" },
]

/** Paint the test scene at an arbitrary source resolution (vector drawing scales with it). */
function paintScene(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const ctx = c.getContext("2d")!
  ctx.scale(w / OUT_W, h / OUT_H)
  const bg = ctx.createLinearGradient(0, 0, OUT_W, OUT_H)
  bg.addColorStop(0, "#050a12")
  bg.addColorStop(0.55, "#0b1a2b")
  bg.addColorStop(1, "#0e3a4a")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, OUT_W, OUT_H)

  // fine diagonal lines — classic upscaler / AA target
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = i % 2 === 0 ? "rgba(34,211,238,0.9)" : "rgba(248,250,252,0.85)"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(i * 86 - 70, 0)
    ctx.lineTo(i * 86 + 140, OUT_H)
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
    ctx.arc(508, 78, 14 + i * 15, 0, Math.PI * 2)
    ctx.strokeStyle = i % 2 === 0 ? "#f59e0b" : "#e8eaed"
    ctx.lineWidth = 2
    ctx.stroke()
  }

  // rotated square outline
  ctx.save()
  ctx.translate(520, 250)
  ctx.rotate(Math.PI / 6)
  ctx.strokeStyle = "rgba(103,232,249,0.9)"
  ctx.lineWidth = 2
  ctx.strokeRect(-34, -34, 68, 68)
  ctx.restore()

  // text: edges at small sizes are the hardest case for any upscaler
  ctx.fillStyle = "rgba(248,250,252,0.97)"
  ctx.font = "700 30px 'Inter Variable', system-ui, sans-serif"
  ctx.fillText("LIQUID GLASS", 30, 186)
  ctx.font = "600 16px 'Inter Variable', system-ui, sans-serif"
  ctx.fillText("超分 / SSAA 边缘清晰度对比", 32, 214)
  ctx.fillStyle = "rgba(34,211,238,0.95)"
  ctx.font = "600 12px 'JetBrains Mono Variable', monospace"
  ctx.fillText("EASU 12-tap + RCAS · boxDown 2×2 / 4×4", 32, 240)

  // thin concentric fine lines near the bottom
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = `rgba(226,232,240,${0.55 - i * 0.08})`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(30, 288 + i * 7)
    ctx.lineTo(310, 288 + i * 7)
    ctx.stroke()
  }
  return c
}

export function SsaaLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const loupeRef = useRef<HTMLCanvasElement | null>(null)
  const glRef = useRef<WebGL2RenderingContext | null>(null)
  const upscalerRef = useRef<ReturnType<typeof createUpscaler> | null>(null)
  const textureRef = useRef<WebGLTexture | null>(null)
  const pointerRef = useRef({ x: 0.62, y: 0.55 })
  const rafRef = useRef(0)

  const [upscale, setUpscale] = useState<UpscaleMode>("fsr1")
  const [ssaa, setSsaa] = useState<SsaaMode>("1")
  const [scale, setScale] = useState<ScaleOption>("0.5")
  const [status, setStatus] = useState("初始化…")
  const [sourceSize, setSourceSize] = useState<[number, number]>([320, 180])
  const [renderOk, setRenderOk] = useState(true)

  const drawLoupe = useCallback(() => {
    const glCanvas = canvasRef.current
    const loupe = loupeRef.current
    if (!glCanvas || !loupe) return
    const ctx = loupe.getContext("2d")
    if (!ctx) return
    const { x, y } = pointerRef.current
    const sw = LOUPE_W / ZOOM
    const sh = LOUPE_H / ZOOM
    let sx = x * OUT_W - sw / 2
    let sy = y * OUT_H - sh / 2
    sx = Math.max(0, Math.min(OUT_W - sw, sx))
    sy = Math.max(0, Math.min(OUT_H - sh, sy))
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, LOUPE_W, LOUPE_H)
    try {
      ctx.drawImage(glCanvas, sx, sy, sw, sh, 0, 0, LOUPE_W, LOUPE_H)
    } catch {
      /* context lost */
    }
  }, [])

  const renderFrame = useCallback(() => {
    const gl = glRef.current
    const upscaler = upscalerRef.current
    const texture = textureRef.current
    if (!gl || !upscaler || !texture) return
    const ssaaFactor = Number(ssaa)
    const ssaaActive = ssaaFactor > 1
    let srcW: number
    let srcH: number
    let mode: UpscaleMode
    if (ssaaActive) {
      // SSAA: render the vector scene at 2x / 4x, then let boxDown() average the exact block.
      srcW = OUT_W * ssaaFactor
      srcH = OUT_H * ssaaFactor
      mode = "off"
    } else {
      const ratio = Number(scale)
      srcW = Math.max(2, Math.round(OUT_W * ratio))
      srcH = Math.max(2, Math.round(OUT_H * ratio))
      mode = upscale
    }
    const scene = paintScene(srcW, srcH)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, scene)
    upscaler.setOptions({ mode })
    const ok = upscaler.render({ tex: texture, width: srcW, height: srcH }, OUT_W, OUT_H)
    setRenderOk(ok)
    setSourceSize([srcW, srcH])
    setStatus(
      ok
        ? ssaaActive
          ? `SSAA ${ssaaFactor}×${ssaaFactor} · boxDown ${ssaaFactor * ssaaFactor} 点平均`
          : mode === "off"
            ? "低清直出 · 一次双线性采样"
            : `超分模式 ${mode} · 内部分辨率 ${Math.round(Number(scale) * 100)}%`
        : "后处理着色器不可用",
    )
    if (ok) drawLoupe()
  }, [upscale, ssaa, scale, drawLoupe])

  // init GL + upscaler once
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    })
    if (!gl) {
      setRenderOk(false)
      setStatus("当前浏览器无法创建 WebGL2 上下文")
      return
    }
    glRef.current = gl
    const upscaler = createUpscaler(gl)
    upscalerRef.current = upscaler
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    textureRef.current = texture
    return () => {
      cancelAnimationFrame(rafRef.current)
      upscaler.dispose()
      gl.deleteTexture(texture)
      upscalerRef.current = null
      textureRef.current = null
      glRef.current = null
    }
  }, [])

  // re-render whenever options change
  useEffect(() => {
    cancelAnimationFrame(rafRef.current)
    upscalerRef.current?.resetHistory()
    renderFrame()
    if (upscale === "taau" && ssaa === "1") {
      // TAAU needs temporal accumulation: keep presenting frames so history converges.
      const loop = () => {
        renderFrame()
        rafRef.current = requestAnimationFrame(loop)
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    setLabParams("ssaa", { upscale, ssaa, scale })
    return () => cancelAnimationFrame(rafRef.current)
  }, [upscale, ssaa, scale, renderFrame])

  const changeUpscale = (next: UpscaleMode) => {
    setUpscale(next)
    if (next !== "off" && ssaa !== "1") setSsaa("1")
  }
  const changeSsaa = (next: SsaaMode) => {
    setSsaa(next)
    if (next !== "1" && upscale !== "off") setUpscale("off")
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    pointerRef.current = {
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    }
    if (upscale !== "taau") drawLoupe()
  }

  return (
    <ExperimentCard
      id="ssaa"
      index="05"
      title="真实超分与 SSAA 对比（WebGL2 createUpscaler）"
      mono="REAL UPSCALER · SSAA BOX RESOLVE"
      principle="同一个测试场景分别以低分辨率渲染后交给超分器，或以 2× / 4× 超采样渲染后交给 boxDown() 精确平均；右下角放大镜按 3× 放大观察边缘。"
      conclusion="SSAA 用 2×2 / 4×4 精确块平均换来干净边缘，超分器则从低分辨率重建细节；两者在 WebGL2 里互斥使用。"
      dev={{
        formula: "boxDown: ratio = srcW / outW；ratio ≥ 3 → 4×4（16 点）平均，ratio ≥ 1.75 → 2×2（4 点）平均，否则单次双线性。internal size = outW × factor，factor = clamp(msaa,1,4) 或 clamp(scale × SCALES[i], 0.125, 1)，超出 16,000,000 px 预算自动降 factor。",
        pseudocode: `if (ssaa > 1) { render main shader at 2x/4x → boxDown() }
else { render main shader into sceneTarget(640·scale) → upscaler.render(mode) }

FSR1: sceneTarget → EASU 12-tap → temp FBO → RCAS(uSharp=0.8) → canvas`,
        sources: [
          "src/upscale.js · createUpscaler(gl) / boxDown() / EASU_FRAG / RCAS_FRAG",
          "src/webgl.js render() · factor 与 16 MP 预算",
          "src/config.js SCALES / UPSCALE_MODES",
        ],
        notes: [
          "本实验与「超分（FSR1）对比」不同：这里直接调用库里的真实 GLSL createUpscaler()，不是 CPU 近似。",
          "TAAU 模式下每帧重复渲染以展示时域累积；静止画面会快速收敛，真实视频源会自动退化为双线性并重置历史。",
        ],
      }}
      readout={
        <div className="grid gap-2.5 sm:grid-cols-4">
          <StatReadout label="模式" value={status} />
          <StatReadout label="源纹理" value={`${sourceSize[0]} × ${sourceSize[1]}`} />
          <StatReadout label="输出" value={`${OUT_W} × ${OUT_H}`} />
          <StatReadout label="状态" value={renderOk ? "OK" : "FAIL"} tone={renderOk ? "accent" : "warn"} />
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="relative overflow-hidden rounded-xl border border-border bg-[#05080d]">
          <canvas
            ref={canvasRef}
            width={OUT_W}
            height={OUT_H}
            data-testid="ssaa-canvas"
            aria-label="真实超分与 SSAA 对比输出画面"
            onPointerMove={onPointerMove}
            className="block aspect-video w-full cursor-crosshair"
          />
          <div className="pointer-events-none absolute right-3 bottom-3 overflow-hidden rounded-lg border border-white/25 bg-black/60 shadow-lg">
            <canvas
              ref={loupeRef}
              width={LOUPE_W}
              height={LOUPE_H}
              aria-label="3 倍放大镜局部视图"
              className="block"
              style={{ width: LOUPE_W, height: LOUPE_H }}
            />
            <span className="absolute top-1 left-1.5 font-mono text-[8px] tracking-[0.1em] text-white/70">3× LOUPE</span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">超分模式</span>
            <Segmented
              options={UPSCALE_OPTIONS}
              value={upscale}
              onChange={changeUpscale}
              ariaLabel="超分模式"
              testId="ssaa-upscale"
              size="sm"
              className="flex-wrap"
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">内部分辨率</span>
            <Segmented
              options={SCALE_OPTIONS}
              value={scale}
              onChange={setScale}
              ariaLabel="内部分辨率"
              testId="ssaa-scale"
              size="sm"
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">SSAA 抗锯齿</span>
            <Segmented
              options={[
                { value: "1", label: "关" },
                { value: "2", label: "2×2" },
                { value: "4", label: "4×4" },
              ]}
              value={ssaa}
              onChange={changeSsaa}
              ariaLabel="SSAA 抗锯齿"
              testId="ssaa-factor"
              size="sm"
            />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            超分与 SSAA 互斥：选中任意超分模式会把 SSAA 复位为关闭，选中 2×2 / 4×4 会把超分切回「低清直出」——但在 SSAA 下
            <code className="mx-1 font-mono text-[11px]">boxDown()</code>
            会把高分辨率源精确平均到 640×360。
          </p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            在画面上移动指针可移动右下角的 3× 放大镜；观察文字边缘、斜线与棋盘格。
          </p>
        </div>
      </div>
    </ExperimentCard>
  )
}
