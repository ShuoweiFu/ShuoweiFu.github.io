import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"
import {
  ChevronDown,
  ImageUp,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Terminal,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { InfoTip } from "@/components/ui/info-tip"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { CodeBlock } from "@/components/common/CodeBlock"
import { Segmented } from "@/components/common/Segmented"
import { VERSION_DISPLAY } from "@/data/site"
import { setLabParams } from "@/lib/lab-store"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"
import { FpsSparkline } from "./FpsSparkline"
import { BLUR_FRAGMENT_SHADER, FRAGMENT_SHADER } from "./plugin-code.generated"
import {
  FPS_OPTIONS,
  PRESETS,
  effectivePreset,
  inkTokens,
  panelTokens,
  probeHardware,
} from "./plugin-port"
import { createSimEngine } from "./sim-engine"
import {
  DEFAULT_SIM_PARAMS,
  SIM_DISCLAIMER,
  WALLPAPERS,
  type GlassTone,
  type GuardEvent,
  type InkLock,
  type InkSample,
  type PanelRect,
  type PresetId,
  type SimEngine,
  type SimParams,
  type SimStats,
  type WallpaperId,
  type WallpaperSource,
} from "./sim-types"
import { paintWallpaper, prepareUploadedImage } from "./wallpapers"

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

const INITIAL_STATS: SimStats = {
  kind: "webgl",
  fps: 0,
  frameMs: 0,
  workMs: 0,
  renderWidth: 0,
  renderHeight: 0,
  canvasWidth: 0,
  canvasHeight: 0,
  frames: 0,
  scale: 0.8,
  scaleIndex: 1,
  autoScale: true,
  blurPasses: 0,
  blurRadius: 0,
  stages: { capture: 0, upload: 0, shader: 0, composite: 0, present: 0 },
  animating: true,
  idle: false,
  history: [],
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
  testId,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
  testId?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span id={`${testId}-label`} className="text-muted-foreground">
          {label}
        </span>
        <span className="font-mono text-[11px] tabular-nums">{display}</span>
      </div>
      <Slider
        aria-label={label}
        data-testid={testId}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(next) => onChange(next[0] ?? value)}
      />
    </div>
  )
}

function ControlGroup({
  title,
  mono,
  tip,
  children,
}: {
  title: string
  mono: string
  tip?: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold">
          {title}
          {tip ? <InfoTip label={`${title}说明`} content={tip} /> : null}
        </h3>
        <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">{mono}</span>
      </header>
      {children}
    </section>
  )
}

const STAGE_LIST = [
  { key: "capture", label: "Capture" },
  { key: "upload", label: "Upload" },
  { key: "shader", label: "Shader" },
  { key: "composite", label: "Composite" },
  { key: "present", label: "Present" },
] as const

export function SimulationView() {
  const { isDev } = useMode()
  const [hardware] = useState(() => probeHardware())
  const [params, setParams] = useState<SimParams>(() => {
    // Respect prefers-reduced-motion; everything else follows the plugin defaults
    // (01-bootstrap.js DEFAULT_SETTINGS) with the smart preset picked from the GPU probe.
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const eff = effectivePreset("auto", hardware.tier)
    const def = PRESETS[eff]
    return {
      ...DEFAULT_SIM_PARAMS,
      fps: def.fps,
      autoScale: def.autoScale,
      animated: !reduced,
    }
  })
  const [panel, setPanel] = useState<PanelRect>({ x: 0, y: 0, w: 0, h: 0 })
  const [stats, setStats] = useState<SimStats>(INITIAL_STATS)
  const [events, setEvents] = useState<GuardEvent[]>([])
  const [ink, setInk] = useState<InkSample | null>(null)
  const [engineKind, setEngineKind] = useState<"webgl" | "canvas2d">("webgl")
  const [uploadName, setUploadName] = useState<string | null>(null)
  const [shaderOpen, setShaderOpen] = useState(false)
  const [resetTick, setResetTick] = useState(0)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const engineRef = useRef<SimEngine | null>(null)
  const paramsRef = useRef(params)
  const panelRef = useRef(panel)
  const sizeRef = useRef({ w: 0, h: 0 })
  const uploadCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const currentSourceRef = useRef<WallpaperSource | null>(null)
  const dragRef = useRef<{
    mode: "move" | "resize"
    startX: number
    startY: number
    rect: PanelRect
  } | null>(null)

  paramsRef.current = params
  panelRef.current = panel

  const update = useCallback(<K extends keyof SimParams>(key: K, value: SimParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }))
  }, [])

  // ── measure the stage and keep the pane inside it ──
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const apply = () => {
      const W = el.clientWidth
      const H = el.clientHeight
      if (W === 0 || H === 0) return
      const prev = sizeRef.current
      sizeRef.current = { w: W, h: H }
      setPanel((p) => {
        if (p.w === 0 || prev.w === 0) {
          const w = clamp(W * paramsRef.current.panelSize, 200, Math.max(200, W - 32))
          const h = clamp(w * 0.58, 140, Math.max(140, H - 32))
          return { x: (W - w) / 2, y: (H - h) / 2, w, h }
        }
        const sx = W / prev.w
        const sy = H / prev.h
        const w = clamp(p.w * sx, 180, Math.max(180, W - 16))
        const h = clamp(p.h * sy, 130, Math.max(130, H - 16))
        return {
          x: clamp(p.x * sx, 0, Math.max(0, W - w)),
          y: clamp(p.y * sy, 0, Math.max(0, H - h)),
          w,
          h,
        }
      })
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // ── engine lifecycle (recreated on the 2D escape hatch with a fresh canvas key) ──
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const eff = effectivePreset(paramsRef.current.preset, hardware.tier)
    const powerPreference: WebGLPowerPreference = eff === "beast" ? "high-performance" : "low-power"
    let engine: SimEngine
    try {
      engine = createSimEngine(
        canvas,
        {
          onStats: (next) => setStats(next),
          onGuard: (event) => setEvents((prev) => [event, ...prev].slice(0, 40)),
          onInk: (sample) => setInk(sample),
          onContextLost: () => {
            setEngineKind("canvas2d")
            toast.error("WebGL 上下文丢失：已切到静态 Canvas2D 回退（模拟逃生舱）")
          },
        },
        { powerPreference },
      )
    } catch {
      setEngineKind("canvas2d")
      return
    }
    engineRef.current = engine
    engine.setParams(paramsRef.current)
    engine.setPanel(panelRef.current)
    if (currentSourceRef.current) engine.setWallpaper(currentSourceRef.current)
    setStats((s) => ({ ...s, kind: engine.kind }))
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [engineKind, resetTick, hardware.tier])

  useEffect(() => {
    engineRef.current?.setParams(params)
  }, [params])

  useEffect(() => {
    engineRef.current?.setPanel(panel)
  }, [panel])

  // ── wallpaper → texture (painted locally, then fed to the plugin shader) ──
  useEffect(() => {
    let src: WallpaperSource
    if (params.wallpaper === "upload" && uploadCanvasRef.current) {
      const c = uploadCanvasRef.current
      src = { source: c, width: c.width, height: c.height }
    } else {
      const id = params.wallpaper === "upload" ? "aurora" : params.wallpaper
      const c = paintWallpaper(id)
      src = { source: c, width: c.width, height: c.height }
    }
    currentSourceRef.current = src
    engineRef.current?.setWallpaper(src)
  }, [params.wallpaper, uploadName, resetTick])

  // ── panel size slider resizes around the panel centre ──
  const handlePanelSize = useCallback((size: number) => {
    setParams((prev) => ({ ...prev, panelSize: size }))
    setPanel((p) => {
      const { w: W, h: H } = sizeRef.current
      if (!W || !H || p.w === 0) return p
      const w = clamp(W * size, 180, W - 24)
      const h = clamp(w * 0.58, 130, H - 24)
      const cx = p.x + p.w / 2
      const cy = p.y + p.h / 2
      return {
        x: clamp(cx - w / 2, 0, W - w),
        y: clamp(cy - h / 2, 0, H - h),
        w,
        h,
      }
    })
  }, [])

  // ── drag & resize the glass pane ──
  const onPanelPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).dataset.handle === "resize") return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { mode: "move", startX: event.clientX, startY: event.clientY, rect: panelRef.current }
    event.preventDefault()
  }
  const onPanelPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const W = sizeRef.current.w
    const H = sizeRef.current.h
    if (!W || !H) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (drag.mode === "move") {
      setPanel({
        ...drag.rect,
        x: clamp(drag.rect.x + dx, 0, Math.max(0, W - drag.rect.w)),
        y: clamp(drag.rect.y + dy, 0, Math.max(0, H - drag.rect.h)),
      })
    } else {
      const w = clamp(drag.rect.w + dx, 180, Math.max(180, W - drag.rect.x - 4))
      const h = clamp(drag.rect.h + dy, 130, Math.max(130, H - drag.rect.y - 4))
      setPanel({ ...drag.rect, w, h })
    }
  }
  const endDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragRef.current) return
    dragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* pointer capture may already be gone */
    }
  }
  const onResizePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { mode: "resize", startX: event.clientX, startY: event.clientY, rect: panelRef.current }
    event.preventDefault()
  }

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 16 : 8
    const W = sizeRef.current.w
    const H = sizeRef.current.h
    if (!W || !H) return
    let handled = false
    setPanel((p) => {
      let { x, y, w, h } = p
      if (event.key === "ArrowLeft") {
        if (event.shiftKey) w = clamp(w - step, 180, W - x - 4)
        else x = clamp(x - step, 0, W - w)
        handled = true
      } else if (event.key === "ArrowRight") {
        if (event.shiftKey) w = clamp(w + step, 180, Math.max(180, W - x - 4))
        else x = clamp(x + step, 0, W - w)
        handled = true
      } else if (event.key === "ArrowUp") {
        if (event.shiftKey) h = clamp(h - step, 130, H - y - 4)
        else y = clamp(y - step, 0, H - h)
        handled = true
      } else if (event.key === "ArrowDown") {
        if (event.shiftKey) h = clamp(h + step, 130, Math.max(130, H - y - 4))
        else y = clamp(y + step, 0, H - h)
        handled = true
      }
      return handled ? { x, y, w, h } : p
    })
    if (handled) event.preventDefault()
  }

  // ── pointer ripple (uMouse / uRipple in the plugin shader) ──
  const onStagePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current
    const engine = engineRef.current
    if (!canvas || !engine) return
    const rect = canvas.getBoundingClientRect()
    engine.setPointer(event.clientX - rect.left, event.clientY - rect.top, true)
  }
  const onStagePointerLeave = () => {
    engineRef.current?.setPointer(0, 0, false)
  }

  // ── upload wallpaper ──
  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("请选择图片文件（png / jpg / webp / bmp / avif）")
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("图片请小于 20 MB")
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      uploadCanvasRef.current = prepareUploadedImage(bitmap)
      setUploadName(file.name)
      update("wallpaper", "upload")
      toast.success("图片已作为模拟壁纸（长边缩到 2048 px 以内，与插件一致）")
    } catch {
      toast.error("图片解码失败，请换一张试试")
    }
  }

  const resetAll = () => {
    const eff = effectivePreset("auto", hardware.tier)
    const def = PRESETS[eff]
    setParams({
      ...DEFAULT_SIM_PARAMS,
      fps: def.fps,
      autoScale: def.autoScale,
    })
    setEvents([])
    setResetTick((t) => t + 1)
    const { w: W, h: H } = sizeRef.current
    if (W && H) {
      const w = clamp(W * DEFAULT_SIM_PARAMS.panelSize, 200, W - 32)
      const h = clamp(w * 0.58, 140, H - 32)
      setPanel({ x: (W - w) / 2, y: (H - h) / 2, w, h })
    }
    toast.success("已恢复插件默认参数")
  }

  // ── derived values ──
  const effPreset = effectivePreset(params.preset, hardware.tier)
  const presetInfo = PRESETS[effPreset]
  const effectiveInk: "dark" | "light" = params.inkLock === "auto" ? (ink?.ink ?? "light") : params.inkLock
  const colors = inkTokens(effectiveInk)
  const veilEffective = ink?.veilEffective ?? params.veil
  const tokens = panelTokens(params.tint, veilEffective, params.glassTone)
  const effectiveRatio = ink?.ratio ?? null
  const paused = params.paused
  const fpsShown = paused || stats.idle || !stats.animating ? "—" : stats.fps > 0 ? String(stats.fps) : "—"
  const fpsBudget = params.fps > 0 ? 1000 / params.fps : 16.7
  const drsActive = stats.scale < 0.999
  const veilAutoAdded = ink && ink.veilEffective > params.veil + 0.005

  const stateObject = useMemo(
    () => ({
      simulated: true,
      pluginVersion: VERSION_DISPLAY,
      shaderSource: "client/src/08-shaders.js (verbatim via scripts/sync-plugin-code.mjs)",
      engine: stats.kind,
      hardware: {
        renderer: hardware.renderer,
        vendor: hardware.vendor,
        tier: hardware.tier,
        webgpu: hardware.webgpu,
      },
      preset: {
        requested: params.preset,
        effective: effPreset,
        label: presetInfo.label,
      },
      wallpaper: { id: params.wallpaper, file: uploadName },
      performance: {
        targetFps: params.fps || "unlimited",
        autoScale: params.autoScale,
        scaleIndex: stats.scaleIndex,
        scale: stats.scale,
        blurPasses: stats.blurPasses,
        blurRadius: Number(stats.blurRadius.toFixed(2)),
      },
      appearance: {
        blurPx: params.blur,
        saturation: params.saturation,
        flow: params.flow,
        dim: params.dim,
        tint: params.tint,
        veil: params.veil,
        tone: params.glassTone,
        inkLock: params.inkLock,
      },
      ink: {
        auto: ink?.autoInk ?? null,
        effective: effectiveInk,
        contentLuminance: ink ? Number(ink.contentLuminance.toFixed(3)) : null,
        renderedLuminance: ink ? Number(ink.luminance.toFixed(3)) : null,
        ratio: effectiveRatio ? Number(effectiveRatio.toFixed(2)) : null,
        veilUser: params.veil,
        veilEffective: Number(veilEffective.toFixed(3)),
      },
      frame: {
        fps: stats.fps,
        frameGapMs: Number(stats.frameMs.toFixed(2)),
        renderCostMs: Number(stats.workMs.toFixed(2)),
        frames: stats.frames,
      },
      pane: {
        x: Math.round(panel.x),
        y: Math.round(panel.y),
        w: Math.round(panel.w),
        h: Math.round(panel.h),
      },
      playback: { animated: params.animated, paused: params.paused, idle: stats.idle },
      stagesMs: Object.fromEntries(
        STAGE_LIST.map(({ key }) => [key, Number(stats.stages[key].toFixed(2))]),
      ),
    }),
    [
      stats,
      params,
      panel,
      ink,
      hardware,
      effPreset,
      presetInfo,
      uploadName,
      effectiveInk,
      effectiveRatio,
      veilEffective,
    ],
  )
  const stateJson = useMemo(() => JSON.stringify(stateObject, null, 2), [stateObject])

  useEffect(() => {
    setLabParams("simulation", stateObject)
  }, [stateObject])

  const stageTotal = STAGE_LIST.reduce((sum, { key }) => sum + stats.stages[key], 0)
  const stageMax = Math.max(stageTotal, fpsBudget, 0.001)

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_324px]">
        {/* ───────── stage ───────── */}
        <div className="flex min-w-0 flex-col gap-3">
          <div
            ref={containerRef}
            onPointerMove={onStagePointerMove}
            onPointerLeave={onStagePointerLeave}
            data-testid="sim-stage"
            className="relative h-[clamp(360px,58vw,600px)] w-full overflow-hidden rounded-2xl border border-border bg-[#05070b] select-none"
          >
            <canvas
              key={engineKind}
              ref={canvasRef}
              data-testid="sim-canvas"
              role="img"
              aria-label="液态玻璃模拟画布：拖拽的玻璃面板区域运行插件原版着色器（13-tap 模糊、域扭曲、色散、焦散、扫光），面板外为原始壁纸"
              className="absolute inset-0 h-full w-full touch-none"
            />

            {/* top-left caption */}
            <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-white/80 uppercase backdrop-blur-md">
                Simulated · {stats.kind === "webgl" ? "WebGL · Plugin Shader" : "Canvas2D · Fallback"}
              </span>
              {paused ? (
                <span className="rounded-md border border-amber-300/25 bg-amber-500/20 px-2 py-1 font-mono text-[10px] tracking-[0.1em] text-amber-100 uppercase backdrop-blur-md">
                  Paused · 暂停
                </span>
              ) : stats.idle ? (
                <span className="rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] tracking-[0.1em] text-white/75 uppercase backdrop-blur-md">
                  Idle · 按需挂起
                </span>
              ) : !params.animated ? (
                <span className="rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] tracking-[0.1em] text-white/75 uppercase backdrop-blur-md">
                  Static · 静止
                </span>
              ) : null}
            </div>

            {/* top-right FPS + sparkline */}
            <div
              data-testid="sim-fps-chip"
              className="pointer-events-none absolute top-3 right-3 flex items-center gap-3 rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-white backdrop-blur-md"
            >
              <div className="font-mono leading-none">
                <div className="text-[9px] tracking-[0.14em] text-white/55 uppercase">
                  FPS{params.fps === 0 ? " · ∞" : ` / ${params.fps}`}
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums" data-testid="sim-fps">
                  {fpsShown}
                </div>
              </div>
              <span className="hidden sm:block">
                <FpsSparkline samples={stats.history} budget={fpsBudget} />
              </span>
            </div>

            {/* draggable glass pane: the canvas runs the plugin shader inside this rect */}
            <div
              data-testid="sim-glass-panel"
              role="group"
              tabIndex={0}
              aria-label="可拖拽的玻璃面板：方向键移动，Shift + 方向键调整大小。面板内运行插件着色器"
              onPointerDown={onPanelPointerDown}
              onPointerMove={onPanelPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={onPanelKeyDown}
              style={{
                left: panel.x,
                top: panel.y,
                width: panel.w,
                height: panel.h,
                borderRadius: 22,
                color: colors.primary,
              }}
              className={cn(
                "absolute isolate touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-cyan-300/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black/40",
                dragRef.current ? "cursor-grabbing" : "cursor-grab",
                "active:cursor-grabbing",
              )}
            >
              {/* token veil layer from glassTokens(): veil drives opacity, tint scales it */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-colors duration-200"
                style={{ background: `rgba(${tokens.rgb[0]}, ${tokens.rgb[1]}, ${tokens.rgb[2]}, ${tokens.alpha})` }}
              />
              <div className="pointer-events-none relative flex h-full flex-col gap-2 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-[10px] tracking-[0.14em] uppercase"
                    style={{ color: colors.tertiary }}
                  >
                    Liquid Glass · Plugin Shader
                  </span>
                  <span
                    className="rounded-full border px-2 py-0.5 font-mono text-[10px] tabular-nums"
                    data-testid="sim-ink-readout"
                    style={{
                      color: colors.primary,
                      background: `rgba(${tokens.overlayRgb[0]}, ${tokens.overlayRgb[1]}, ${tokens.overlayRgb[2]}, ${tokens.overlayAlpha})`,
                      borderColor: colors.chipBorder,
                    }}
                  >
                    {effectiveInk === "dark" ? "深色墨" : "浅色墨"} ·{" "}
                    {effectiveRatio ? `${effectiveRatio.toFixed(1)}:1` : "…"}
                  </span>
                </div>
                <h2 className="text-lg leading-tight font-semibold tracking-tight sm:text-2xl">
                  桌面在玻璃后面
                </h2>
                <p className="hidden text-[12.5px] leading-relaxed sm:block" style={{ color: colors.secondary }}>
                  {ink
                    ? `面板文字由插件 decideInk() 决定（目标 7:1）：壁纸亮度 ${ink.contentLuminance.toFixed(2)}，霜面 ${Math.round(ink.veilUser * 100)}%${
                        ink.veilEffective > ink.veilUser + 0.005
                          ? ` → 自动加厚到 ${Math.round(ink.veilEffective * 100)}%`
                          : ""
                      }；渲染像素读数 ${ink.ratio.toFixed(1)}:1。`
                    : "正在采样壁纸亮度并调用插件 decideInk()…"}
                  {params.inkLock !== "auto" ? "（已手动锁定墨色）" : ""}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  {[
                    `blur ${params.blur.toFixed(0)}px`,
                    `flow ${params.flow.toFixed(2)}`,
                    params.blur <= 0.5 ? "sharp" : `blur×${stats.blurPasses}`,
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="rounded-md border px-1.5 py-0.5"
                      style={{
                        color: colors.secondary,
                        background: colors.chip,
                        borderColor: colors.chipBorder,
                      }}
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>

              {/* resize handle */}
              <button
                type="button"
                data-handle="resize"
                data-testid="sim-panel-resize"
                aria-label="拖动调整玻璃面板大小"
                onPointerDown={onResizePointerDown}
                onPointerMove={onPanelPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className="absolute right-0 bottom-0 flex size-8 cursor-nwse-resize items-end justify-end p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80"
                style={{ color: colors.tertiary }}
              >
                <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3">
                  <path d="M11 4 4 11M11 8l-3 3" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* bottom overlays */}
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
              {stats.kind === "webgl" && drsActive ? (
                <span
                  data-testid="sim-guard-notice"
                  className="flex items-center gap-1.5 rounded-md border border-amber-300/30 bg-amber-500/25 px-2 py-1 font-mono text-[10px] text-amber-50 backdrop-blur-md"
                >
                  <ShieldAlert className="size-3" aria-hidden="true" />
                  动态分辨率 · 渲染缩放 {stats.scale.toFixed(2)}
                </span>
              ) : null}
              {engineKind === "canvas2d" ? (
                <span className="rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] text-white/75 backdrop-blur-md">
                  Canvas2D 回退
                </span>
              ) : null}
            </div>
            <div className="pointer-events-none absolute right-3 bottom-3 hidden font-mono text-[10px] text-white/55 sm:block">
              拖动玻璃面板 · 右下角缩放 · 方向键微调
            </div>
          </div>

          <p className="rounded-lg border border-dashed border-border bg-secondary/30 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            {SIM_DISCLAIMER}
          </p>
        </div>

        {/* ───────── controls ───────── */}
        <aside className="flex flex-col gap-3" aria-label="模拟控制面板">
          <ControlGroup
            title="壁纸"
            mono="WALLPAPER"
            tip="内置 4 套壁纸由本站画成普通图片后交给插件着色器处理（真实插件处理的是桌面截图或壁纸文件）。上传图片会像插件一样把长边缩到 2048 px 以内。"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sim-wallpaper" className="text-xs text-muted-foreground">
                壁纸选择
              </label>
              <Select
                value={params.wallpaper}
                onValueChange={(value) => update("wallpaper", value as WallpaperId)}
              >
                <SelectTrigger id="sim-wallpaper" data-testid="sim-wallpaper" aria-label="壁纸选择">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WALLPAPERS.map((wp) => (
                    <SelectItem key={wp.id} value={wp.id}>
                      {wp.name} · {wp.mono}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                id="sim-upload"
                data-testid="sim-upload"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={onUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1 justify-center"
                onClick={() => fileRef.current?.click()}
              >
                <ImageUp /> 选择本机图片
              </Button>
            </div>
            <p className="truncate font-mono text-[10px] text-muted-foreground">
              {uploadName
                ? `已载入：${uploadName}`
                : params.wallpaper === "upload"
                  ? "尚未选择图片，暂以极光壁纸垫底"
                  : "或在 4 套壁纸间切换（png / jpg / webp ≤ 20 MB）"}
            </p>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">着色器时间</span>
              <Segmented
                ariaLabel="动画或静止"
                testId="sim-animated"
                size="sm"
                className="w-[150px]"
                value={params.animated ? "on" : "off"}
                onChange={(v) => update("animated", v === "on")}
                options={[
                  { value: "on", label: "动画" },
                  { value: "off", label: "静止" },
                ]}
              />
            </div>
          </ControlGroup>

          <ControlGroup
            title="外观"
            mono="LOOK"
            tip="滑条名称与范围与插件设置页一致：背景模糊 / 饱和 / 压暗 / 液态流动进入片元着色器；玻璃着色与霜面浓度是 token 层旋钮，霜面浓度才是唯一控制厚度的滑条。"
          >
            <RangeField
              label="背景模糊"
              testId="sim-blur"
              value={params.blur}
              min={0}
              max={48}
              step={1}
              display={`${params.blur.toFixed(0)} px`}
              onChange={(v) => update("blur", v)}
            />
            <RangeField
              label="背景饱和"
              testId="sim-saturation"
              value={params.saturation}
              min={1}
              max={2.4}
              step={0.05}
              display={params.saturation.toFixed(2)}
              onChange={(v) => update("saturation", v)}
            />
            <RangeField
              label="玻璃着色"
              testId="sim-tint"
              value={params.tint}
              min={0}
              max={1}
              step={0.01}
              display={`${Math.round(params.tint * 100)}%`}
              onChange={(v) => update("tint", v)}
            />
            <RangeField
              label="霜面浓度"
              testId="sim-veil"
              value={params.veil}
              min={0}
              max={1}
              step={0.01}
              display={`${Math.round(params.veil * 100)}%${veilAutoAdded ? ` → ${Math.round(veilEffective * 100)}%` : ""}`}
              onChange={(v) => update("veil", v)}
            />
            <RangeField
              label="壁纸压暗"
              testId="sim-dim"
              value={params.dim}
              min={0}
              max={0.6}
              step={0.01}
              display={`${Math.round(params.dim * 100)}%`}
              onChange={(v) => update("dim", v)}
            />
            <RangeField
              label="液态流动"
              testId="sim-flow"
              value={params.flow}
              min={0}
              max={1.5}
              step={0.05}
              display={params.flow.toFixed(2)}
              onChange={(v) => update("flow", v)}
            />
            <RangeField
              label="面板大小"
              testId="sim-panel-size"
              value={params.panelSize}
              min={0.3}
              max={0.9}
              step={0.01}
              display={`${Math.round(params.panelSize * 100)}%`}
              onChange={handlePanelSize}
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">玻璃界面</span>
              <Segmented
                ariaLabel="玻璃界面亮色或深色"
                testId="sim-tone"
                size="sm"
                className="w-[150px]"
                value={params.glassTone}
                onChange={(v) => update("glassTone", v as GlassTone)}
                options={[
                  { value: "light", label: "亮色玻璃" },
                  { value: "dark", label: "深色玻璃" },
                ]}
              />
            </div>
          </ControlGroup>

          <ControlGroup
            title="自适应墨色"
            mono="ADAPTIVE INK"
            tip="直接调用插件的 decideInk()：把壁纸缩到 24×24 测内容列亮度，在深 / 浅墨之间选择并算出达到 7:1 所需的最小霜面；用户滑条是下限，只会被自动加厚，不会被调低。"
          >
            <Segmented
              ariaLabel="墨色锁定"
              testId="sim-ink-lock"
              value={params.inkLock}
              onChange={(v) => update("inkLock", v as InkLock)}
              options={[
                { value: "auto", label: "自动" },
                { value: "dark", label: "锁深色" },
                { value: "light", label: "锁浅色" },
              ]}
            />
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 px-3 py-2 font-mono text-[11px]">
              <span className="text-muted-foreground">对比度读数</span>
              <span data-testid="sim-contrast" className="font-semibold tabular-nums">
                {effectiveRatio ? `${effectiveRatio.toFixed(1)}:1` : "…"}
              </span>
            </div>
            <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
              decideInk → {ink ? (ink.autoInk === "dark" ? "深色墨" : "浅色墨") : "…"} · 内容亮度{" "}
              {ink ? ink.contentLuminance.toFixed(2) : "–"} · 霜面下限 {Math.round(veilEffective * 100)}%
            </p>
          </ControlGroup>

          <ControlGroup
            title="性能与状态"
            mono="PERFORMANCE"
            tip="智能预设只写帧率、动态分辨率与渲染引擎（不碰外观）。动态分辨率沿用插件规则：rAF 间隔 > 34 ms 连续 10 个慢帧降一档（1.0 → 0.8 → 0.65 → 0.5），< 21.6 ms 连续 300 个流畅帧升一档。"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sim-preset" className="text-xs text-muted-foreground">
                智能预设
              </label>
              <Select
                value={params.preset}
                onValueChange={(value) => {
                  const nextPreset = value as PresetId
                  const eff = effectivePreset(nextPreset, hardware.tier)
                  const def = PRESETS[eff]
                  setParams((prev) => ({ ...prev, preset: nextPreset, fps: def.fps, autoScale: def.autoScale }))
                }}
              >
                <SelectTrigger id="sim-preset" data-testid="sim-preset" aria-label="智能预设">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">智能（按显卡检测）</SelectItem>
                  {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((id) => (
                    <SelectItem key={id} value={id}>
                      {PRESETS[id].label} · {PRESETS[id].fps} fps
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="font-mono text-[10px] leading-relaxed break-words text-muted-foreground [overflow-wrap:anywhere]">
              检测：{presetInfo.label}
              {params.preset === "auto" ? "（自动）" : ""} · {hardware.renderer || "未知显卡"}
            </p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sim-fps-select" className="text-xs text-muted-foreground">
                最大帧率
              </label>
              <Select value={String(params.fps)} onValueChange={(value) => update("fps", Number(value))}>
                <SelectTrigger id="sim-fps-select" data-testid="sim-fps-select" aria-label="最大帧率">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FPS_OPTIONS.map((fps) => (
                    <SelectItem key={fps} value={String(fps)}>
                      {fps === 0 ? "无限制" : `${fps} fps`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="sim-autoscale" className="flex flex-col">
                <span className="text-xs text-muted-foreground">自动降分辨率</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  当前 {Math.round(stats.scale * 100)}% · {stats.blurPasses ? `模糊 ${stats.blurPasses} 遍` : "清晰模式"}
                </span>
              </label>
              <Switch
                id="sim-autoscale"
                data-testid="sim-autoscale"
                checked={params.autoScale}
                onCheckedChange={(v) => update("autoScale", v)}
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={params.paused ? "default" : "outline"}
                size="sm"
                className="flex-1"
                data-testid="sim-pause"
                aria-pressed={params.paused}
                onClick={() => update("paused", !params.paused)}
              >
                {params.paused ? <Play /> : <Pause />}
                {params.paused ? "恢复" : "暂停"}
              </Button>
              <Button type="button" variant="ghost" size="sm" className="flex-1" onClick={resetAll}>
                <RotateCcw /> 重置
              </Button>
            </div>
          </ControlGroup>
        </aside>
      </div>

      {/* ───────── developer panels ───────── */}
      {isDev ? (
        <div className="flex flex-col gap-4" data-testid="sim-dev-panels">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <Badge variant="accent">DEV VIEW</Badge>
            <span>真实插件源码（verbatim 复制，scripts/sync-plugin-code.mjs）：</span>
            {[
              "client/src/08-shaders.js",
              "client/src/10-webgl.js",
              "client/src/01-bootstrap.js",
              "client/src/05-ink.js",
              "client/src/04-capture.js",
              "client/src/03-settings.js",
            ].map((src) => (
              <code key={src} className="rounded-md border border-border bg-secondary/60 px-1.5 py-0.5">
                {src}
              </code>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* pipeline stages */}
            <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
              <header className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">管线阶段条</h3>
                  <p className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                    Capture → Upload → Shader → Composite → Present · 渲染耗时为实测，采集为模拟
                  </p>
                </div>
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    stageTotal > fpsBudget ? "text-amber-600 dark:text-amber-400" : "text-accent-text",
                  )}
                  data-testid="sim-stage-total"
                >
                  Σ {stageTotal.toFixed(1)} / 预算 {fpsBudget.toFixed(1)} ms
                </span>
              </header>
              <ul className="flex flex-col gap-2.5">
                {STAGE_LIST.map(({ key, label }, i) => {
                  const value = stats.stages[key]
                  const emphasis = key === "shader" || key === "composite"
                  return (
                    <li key={key} className="grid grid-cols-[84px_minmax(0,1fr)_64px] items-center gap-2.5">
                      <span className="flex items-center gap-1.5 font-mono text-[11px]">
                        <span className="text-muted-foreground">{i + 1}.</span>
                        {label}
                      </span>
                      <div className="relative h-2.5 overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn("h-full rounded-full", emphasis ? "bg-accent" : "bg-foreground/35")}
                          style={{ width: `${Math.min(100, (value / stageMax) * 100)}%` }}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-px bg-amber-500/80"
                          style={{ left: `${Math.min(100, (fpsBudget / stageMax) * 100)}%` }}
                        />
                      </div>
                      <span className="text-right font-mono text-[11px] tabular-nums">{value.toFixed(2)} ms</span>
                    </li>
                  )
                })}
              </ul>
              <div className="grid grid-cols-2 gap-2 font-mono text-[10.5px] text-muted-foreground sm:grid-cols-4">
                <span>画布 {stats.canvasWidth}×{stats.canvasHeight}</span>
                <span>缩放 {stats.scale.toFixed(2)}×</span>
                <span>实测渲染 {stats.workMs.toFixed(2)} ms</span>
                <span>rAF gap {stats.frameMs.toFixed(1)} ms</span>
                <span>模糊 {stats.blurPasses ? `${stats.blurPasses} 遍 / r=${stats.blurRadius.toFixed(1)}` : "关闭"}</span>
                <span>帧间隔预算 {fpsBudget.toFixed(1)} ms</span>
                <span>DPR 上限 1.5</span>
                <span>累计帧 {stats.frames}</span>
              </div>
            </section>

            {/* guard log */}
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">质量档位守卫日志</h3>
                  <p className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                    Five-layer guard · 实时事件
                  </p>
                </div>
                <Terminal className="size-4 text-muted-foreground" aria-hidden="true" />
              </header>
              <ol
                className="scrollbar-thin flex max-h-[236px] flex-col gap-1.5 overflow-y-auto pr-1 font-mono text-[11px] leading-relaxed"
                aria-live="polite"
                data-testid="sim-guard-log"
              >
                {events.length === 0 ? (
                  <li className="text-muted-foreground">等待事件…</li>
                ) : (
                  events.map((event, index) => (
                    <li
                      key={`${event.t}-${index}`}
                      className={cn(
                        "flex gap-2 rounded-md border px-2 py-1.5",
                        event.tone === "down"
                          ? "border-amber-500/30 bg-amber-500/[0.07] text-amber-800 dark:text-amber-200"
                          : event.tone === "up"
                            ? "border-accent/30 bg-accent/[0.06] text-foreground"
                            : event.tone === "warn"
                              ? "border-destructive/30 bg-destructive/[0.06] text-destructive"
                              : "border-border bg-secondary/30 text-muted-foreground",
                      )}
                    >
                      <span className="shrink-0 text-[10px] opacity-70 tabular-nums">t+{event.t.toFixed(1)}s</span>
                      <span className="shrink-0 font-semibold">{event.layer}</span>
                      <span className="min-w-0">{event.text}</span>
                    </li>
                  ))
                )}
              </ol>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-muted-foreground">
                <span>L1 生命周期</span>
                <span>·</span>
                <span>L2 帧率上限</span>
                <span>·</span>
                <span>L3 动态分辨率</span>
                <span>·</span>
                <span>L4 按需渲染</span>
                <span>·</span>
                <span>L5 逃生舱</span>
              </div>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* state JSON */}
            <CodeBlock
              title="sim-state.json · 当前模拟状态"
              code={stateJson}
              copyKey="sim-state-json"
              maxHeight={340}
            />

            {/* shaders copied verbatim from the plugin */}
            <Collapsible open={shaderOpen} onOpenChange={setShaderOpen} className="flex flex-col gap-2">
              <CollapsibleTrigger asChild>
                <button
                  type="button"
                  data-testid="sim-shader-toggle"
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left font-mono text-[11px] tracking-[0.1em] text-muted-foreground uppercase transition-colors hover:border-accent/40 hover:text-foreground"
                >
                  <span>着色器片段 / client/src/08-shaders.js（FRAGMENT + BLUR，verbatim）</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn("size-4 transition-transform duration-200", shaderOpen && "rotate-180")}
                  />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="flex flex-col gap-2">
                <CodeBlock
                  title="FRAGMENT_SHADER · 主着色器（域扭曲 / 涟漪 / 色散 / 焦散 / 扫光）"
                  lang="glsl"
                  code={FRAGMENT_SHADER}
                  maxHeight={340}
                />
                <CodeBlock
                  title="BLUR_FRAGMENT_SHADER · 13-tap 泊松高斯"
                  lang="glsl"
                  code={BLUR_FRAGMENT_SHADER}
                  maxHeight={240}
                />
              </CollapsibleContent>
            </Collapsible>
          </div>
        </div>
      ) : null}
    </div>
  )
}
