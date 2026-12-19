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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { InfoTip } from "@/components/ui/info-tip"
import { CodeBlock } from "@/components/common/CodeBlock"
import { Segmented } from "@/components/common/Segmented"
import { setLabParams } from "@/lib/lab-store"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"
import { FpsSparkline } from "./FpsSparkline"
import { createSimEngine } from "./sim-engine"
import { COMPOSITE_FRAG } from "./sim-shaders"
import {
  DEFAULT_SIM_PARAMS,
  GUARD_LEVELS,
  SIM_DISCLAIMER,
  TIER_CONFIG,
  WALLPAPERS,
  type GlassTone,
  type GuardEvent,
  type InkLock,
  type InkSample,
  type PanelRect,
  type PerfTier,
  type SimEngine,
  type SimParams,
  type SimStats,
  type WallpaperId,
} from "./sim-types"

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
  guardLevel: 0,
  guardScale: 1,
  blurLevels: 2,
  stages: { capture: 0, upload: 0, shader: 0, composite: 0, present: 0 },
  animating: true,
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
  const [params, setParams] = useState<SimParams>(() => {
    // Respect prefers-reduced-motion: start on a static wallpaper; the user can press 动画.
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    return reduced ? { ...DEFAULT_SIM_PARAMS, animated: false } : DEFAULT_SIM_PARAMS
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
  const imageRef = useRef<ImageBitmap | HTMLImageElement | null>(null)
  const sizeRef = useRef({ w: 0, h: 0 })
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

  // ── measure the stage and keep the panel inside it ──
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

  // ── engine lifecycle (recreated on the 2D escape hatch, with a fresh canvas key) ──
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let engine: SimEngine
    try {
      engine = createSimEngine(canvas, {
        onStats: (next) => setStats(next),
        onGuard: (event) => setEvents((prev) => [event, ...prev].slice(0, 30)),
        onInk: (sample) => setInk(sample),
        onContextLost: () => {
          setEngineKind("canvas2d")
          toast.error("WebGL 上下文丢失：已切到静态 Canvas2D 回退（模拟逃生舱）")
        },
      })
    } catch {
      setEngineKind("canvas2d")
      return
    }
    engineRef.current = engine
    engine.setParams(paramsRef.current)
    engine.setPanel(panelRef.current)
    if (imageRef.current) engine.setWallpaperImage(imageRef.current)
    setStats((s) => ({ ...s, kind: engine.kind }))
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [engineKind, resetTick])

  useEffect(() => {
    engineRef.current?.setParams(params)
  }, [params])

  useEffect(() => {
    engineRef.current?.setPanel(panel)
  }, [panel])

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

  // ── drag & resize the glass panel ──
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

  // ── pointer ripple ──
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
    if (file.size > 15 * 1024 * 1024) {
      toast.error("图片请小于 15 MB")
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      imageRef.current = bitmap
      engineRef.current?.setWallpaperImage(bitmap)
      setUploadName(file.name)
      update("wallpaper", "upload")
      toast.success("图片已作为模拟壁纸")
    } catch {
      toast.error("图片解码失败，请换一张试试")
    }
  }

  const resetAll = () => {
    setParams(DEFAULT_SIM_PARAMS)
    setEvents([])
    setResetTick((t) => t + 1)
    const { w: W, h: H } = sizeRef.current
    if (W && H) {
      const w = clamp(W * DEFAULT_SIM_PARAMS.panelSize, 200, W - 32)
      const h = clamp(w * 0.58, 140, H - 32)
      setPanel({ x: (W - w) / 2, y: (H - h) / 2, w, h })
    }
    toast.success("模拟参数已重置")
  }

  // ── derived values ──
  const animating = params.animated && !params.paused
  const tier = TIER_CONFIG[params.tier]
  const effectiveInk: "dark" | "light" = params.inkLock === "auto" ? (ink?.ink ?? "light") : params.inkLock
  const inkIsDark = effectiveInk === "dark"
  const effectiveRatio = ink
    ? params.inkLock === "dark"
      ? ink.withBlack
      : params.inkLock === "light"
        ? ink.withWhite
        : ink.ratio
    : null
  const guardActive = stats.guardLevel > 0

  const stateObject = useMemo(
    () => ({
      simulated: true,
      renderer: stats.kind,
      wallpaper: params.wallpaper,
      animated: params.animated,
      paused: params.paused,
      tier: {
        id: tier.id,
        targetFps: tier.targetFps || "uncapped",
        budgetMs: tier.budgetMs,
        scale: tier.scale,
        blurLevels: tier.blurLevels,
        maxDpr: tier.maxDpr,
      },
      glass: {
        refraction: params.refraction,
        blurPx: params.blur,
        frost: params.frost,
        tint: params.tint,
        tone: params.glassTone,
        panelCss: {
          x: Math.round(panel.x),
          y: Math.round(panel.y),
          w: Math.round(panel.w),
          h: Math.round(panel.h),
        },
      },
      ink: {
        lock: params.inkLock,
        luminance: ink ? Number(ink.luminance.toFixed(3)) : null,
        autoDecision: ink?.ink ?? null,
        effective: effectiveInk,
        ratio: effectiveRatio ? Number(effectiveRatio.toFixed(2)) : null,
      },
      frame: {
        fps: Number(stats.fps.toFixed(1)),
        frameMs: Number(stats.frameMs.toFixed(2)),
        workMs: Number(stats.workMs.toFixed(2)),
        render: [stats.renderWidth, stats.renderHeight],
        canvas: [stats.canvasWidth, stats.canvasHeight],
        frames: stats.frames,
      },
      guard: {
        level: stats.guardLevel,
        scale: stats.guardScale,
        blurLevels: stats.blurLevels,
        rule: GUARD_LEVELS[stats.guardLevel].label,
      },
      stagesMs: Object.fromEntries(
        STAGE_LIST.map(({ key }) => [key, Number(stats.stages[key].toFixed(2))]),
      ),
    }),
    [stats, params, panel, ink, tier, effectiveInk, effectiveRatio],
  )
  const stateJson = useMemo(() => JSON.stringify(stateObject, null, 2), [stateObject])

  useEffect(() => {
    setLabParams("simulation", stateObject)
  }, [stateObject])

  const stageTotal = STAGE_LIST.reduce((sum, { key }) => sum + stats.stages[key], 0)
  const stageMax = Math.max(stageTotal, tier.budgetMs, 0.001)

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
              aria-label="液态玻璃模拟画布：可拖拽的玻璃面板覆盖在程序化壁纸上，使用 WebGL2 或 Canvas2D 渲染"
              className="absolute inset-0 h-full w-full touch-none"
            />

            {/* top-left caption */}
            <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-white/80 uppercase backdrop-blur-md">
                Simulated · {stats.kind === "webgl" ? "WebGL2" : "Canvas2D"}
              </span>
              {!animating ? (
                <span className="rounded-md border border-amber-300/25 bg-amber-500/20 px-2 py-1 font-mono text-[10px] tracking-[0.1em] text-amber-100 uppercase backdrop-blur-md">
                  {params.paused ? "Paused · 按需" : "Static · 静止"}
                </span>
              ) : null}
            </div>

            {/* top-right FPS + sparkline */}
            <div
              data-testid="sim-fps-chip"
              className="pointer-events-none absolute top-3 right-3 flex items-center gap-3 rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-white backdrop-blur-md"
            >
              <div className="font-mono leading-none">
                <div className="text-[9px] tracking-[0.14em] text-white/55 uppercase">FPS</div>
                <div className="mt-1 text-lg font-semibold tabular-nums" data-testid="sim-fps">
                  {animating && stats.fps > 0 ? stats.fps.toFixed(0) : "—"}
                </div>
              </div>
              <span className="hidden sm:block">
                <FpsSparkline samples={stats.history} budget={tier.budgetMs} />
              </span>
            </div>

            {/* draggable glass panel (DOM text over the shader glass) */}
            <div
              data-testid="sim-glass-panel"
              role="group"
              tabIndex={0}
              aria-label="可拖拽的玻璃面板：方向键移动，Shift + 方向键调整大小"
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
                color: inkIsDark ? "#0b0d10" : "#f8fafc",
              }}
              className={cn(
                "absolute isolate touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-cyan-300/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black/40",
                dragRef.current ? "cursor-grabbing" : "cursor-grab",
                "active:cursor-grabbing",
              )}
            >
              <div className="pointer-events-none flex h-full flex-col gap-2 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "font-mono text-[10px] tracking-[0.14em] uppercase",
                      inkIsDark ? "text-black/60" : "text-white/65",
                    )}
                  >
                    Liquid Glass · Simulated
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 font-mono text-[10px] tabular-nums",
                      inkIsDark
                        ? "border-black/15 bg-black/5 text-black/75"
                        : "border-white/20 bg-white/10 text-white/85",
                    )}
                    data-testid="sim-ink-readout"
                  >
                    {effectiveInk === "dark" ? "深色墨" : "浅色墨"} · {effectiveRatio ? `${effectiveRatio.toFixed(1)}:1` : "…"}
                  </span>
                </div>
                <h2 className="text-lg leading-tight font-semibold tracking-tight sm:text-2xl">
                  桌面在玻璃后面
                </h2>
                <p
                  className={cn(
                    "hidden text-[12.5px] leading-relaxed sm:block",
                    inkIsDark ? "text-black/70" : "text-white/75",
                  )}
                >
                  这段文字的颜色由玻璃区域亮度自动决定
                  {ink ? `：局部亮度 L=${ink.luminance.toFixed(2)}，黑白对比度取优，当前 ${effectiveRatio?.toFixed(1)}:1` : "…"}。
                  {params.inkLock !== "auto" ? "（已手动锁定墨色）" : "（自动墨色）"}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  {[
                    `blur ${params.blur}px`,
                    `frost ${Math.round(params.frost * 100)}%`,
                    `flow ${params.refraction.toFixed(2)}`,
                  ].map((chip) => (
                    <span
                      key={chip}
                      className={cn(
                        "rounded-md border px-1.5 py-0.5",
                        inkIsDark
                          ? "border-black/10 bg-black/5 text-black/65"
                          : "border-white/15 bg-white/10 text-white/75",
                      )}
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
                className={cn(
                  "absolute right-0 bottom-0 flex size-8 cursor-nwse-resize items-end justify-end p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80",
                  inkIsDark ? "text-black/45 hover:text-black/75" : "text-white/55 hover:text-white/90",
                )}
              >
                <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3">
                  <path d="M11 4 4 11M11 8l-3 3" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* bottom overlays */}
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
              {guardActive ? (
                <span
                  data-testid="sim-guard-notice"
                  className="flex items-center gap-1.5 rounded-md border border-amber-300/30 bg-amber-500/25 px-2 py-1 font-mono text-[10px] text-amber-50 backdrop-blur-md"
                >
                  <ShieldAlert className="size-3" aria-hidden="true" />
                  模拟降档 L{stats.guardLevel} · 渲染缩放 {stats.guardScale.toFixed(2)}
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
          <ControlGroup title="壁纸" mono="WALLPAPER" tip="4 套程序化壁纸在浏览器里实时生成；也可以选一张本机图片（最大 15 MB）作为背景。壁纸模式决定是否推进时间。">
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
                  : "或在 4 套程序化壁纸间切换（png / jpg / webp ≤ 15 MB）"}
            </p>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">壁纸模式</span>
              <Segmented
                ariaLabel="壁纸动画或静止"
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

          <ControlGroup title="玻璃" mono="GLASS" tip="「着色强度」只调色温，「霜面浓度」才是厚度旋钮；「背景模糊」为 0 时直接采样原纹理。拖动面板或右下角可移动、缩放。">
            <RangeField
              label="折射强度"
              testId="sim-refraction"
              value={params.refraction}
              min={0}
              max={1}
              step={0.01}
              display={params.refraction.toFixed(2)}
              onChange={(v) => update("refraction", v)}
            />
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
              label="霜面浓度"
              testId="sim-frost"
              value={params.frost}
              min={0}
              max={1}
              step={0.01}
              display={`${Math.round(params.frost * 100)}%`}
              onChange={(v) => update("frost", v)}
            />
            <RangeField
              label="着色强度"
              testId="sim-tint"
              value={params.tint}
              min={0}
              max={1}
              step={0.01}
              display={`${Math.round(params.tint * 100)}%`}
              onChange={(v) => update("tint", v)}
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

          <ControlGroup title="自适应墨色" mono="ADAPTIVE INK" tip="读取玻璃区域真实渲染像素的平均亮度，比较黑字与白字的 WCAG 对比度（目标 7:1）；锁定墨色只改文字颜色，不改变自动判定。">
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
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              自动模式按玻璃区域亮度选黑白墨色，目标 WCAG 7:1；手动锁定不会阻断裂变，但文字始终用你选的墨色。
            </p>
          </ControlGroup>

          <ControlGroup title="性能" mono="PERFORMANCE" tip="性能档决定目标帧率、渲染缩放与模糊级数；平均帧时间连续超过预算 ×1.15 时模拟守卫会逐级降档（动态分辨率 / 模糊级数 / 隔帧采样）。">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sim-tier" className="text-xs text-muted-foreground">
                性能档
              </label>
              <Select value={params.tier} onValueChange={(value) => update("tier", value as PerfTier)}>
                <SelectTrigger id="sim-tier" data-testid="sim-tier" aria-label="性能档">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(TIER_CONFIG) as PerfTier[]).map((id) => {
                    const t = TIER_CONFIG[id]
                    return (
                      <SelectItem key={id} value={id}>
                        {t.label} · {t.targetFps ? `${t.targetFps} fps` : "不限帧"}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>
            <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
              {tier.note} · 预算 {tier.budgetMs.toFixed(1)} ms
            </p>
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
            <span>对应插件源码：</span>
            {["client/src/10-webgl.js", "client/src/08-shaders.js", "client/src/10a-upscale.js", "client/src/06-guard.js", "client/src/05-ink.js"].map(
              (src) => (
                <code key={src} className="rounded-md border border-border bg-secondary/60 px-1.5 py-0.5">
                  {src}
                </code>
              ),
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* pipeline stages */}
            <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
              <header className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">管线阶段条</h3>
                  <p className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                    Capture → Upload → Shader → Composite → Present · 模拟耗时 ms
                  </p>
                </div>
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    stageTotal > tier.budgetMs ? "text-amber-600 dark:text-amber-400" : "text-accent-text",
                  )}
                  data-testid="sim-stage-total"
                >
                  Σ {stageTotal.toFixed(1)} / 预算 {tier.budgetMs.toFixed(1)} ms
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
                          style={{ left: `${Math.min(100, (tier.budgetMs / stageMax) * 100)}%` }}
                        />
                      </div>
                      <span className="text-right font-mono text-[11px] tabular-nums">{value.toFixed(2)} ms</span>
                    </li>
                  )
                })}
              </ul>
              <div className="grid grid-cols-2 gap-2 font-mono text-[10.5px] text-muted-foreground sm:grid-cols-4">
                <span>渲染 {stats.renderWidth}×{stats.renderHeight}</span>
                <span>画布 {stats.canvasWidth}×{stats.canvasHeight}</span>
                <span>帧间隔 {stats.frameMs.toFixed(2)} ms</span>
                <span>累计帧 {stats.frames}</span>
              </div>
            </section>

            {/* guard log */}
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">质量档位守卫日志</h3>
                  <p className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                    Five-layer guard · 模拟日志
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

            {/* shader */}
            <Collapsible open={shaderOpen} onOpenChange={setShaderOpen} className="flex flex-col gap-2">
              <CollapsibleTrigger asChild>
                <button
                  type="button"
                  data-testid="sim-shader-toggle"
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left font-mono text-[11px] tracking-[0.1em] text-muted-foreground uppercase transition-colors hover:border-accent/40 hover:text-foreground"
                >
                  <span>着色器片段 / composite.frag（GLSL ES 3.00）</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn("size-4 transition-transform duration-200", shaderOpen && "rotate-180")}
                  />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CodeBlock title="composite.frag" lang="glsl" code={COMPOSITE_FRAG} maxHeight={340} />
              </CollapsibleContent>
            </Collapsible>
          </div>
        </div>
      ) : null}
    </div>
  )
}
