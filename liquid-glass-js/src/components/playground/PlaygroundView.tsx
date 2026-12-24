import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react"
import { createPortal } from "react-dom"
import { Eye, EyeOff, ImageUp, Pause, Play, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { CodeBlock } from "@/components/common/CodeBlock"
import { CopyButton } from "@/components/common/CopyButton"
import { FpsSparkline } from "./FpsSparkline"
import { paintWallpaper, prepareUploadedImage, type WallpaperId } from "./wallpapers"
import {
  BLUR_FRAGMENT_SHADER,
  DEFAULT_SETTINGS,
  FIT_IDS,
  FRAGMENT_SHADER,
  PRESETS,
  SCALES,
  UPSCALE_MODES,
  createLiquidCanvas,
  createWebGpuCanvas,
  probeHardware,
  type InkSample,
  type LiquidRenderer,
  type RendererStats,
} from "@/vendor/liquid-glass/index.js"
import { choosePageTheme, usePageGlassTheme } from "@/lib/page-glass"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

type Backend = "webgl" | "webgpu"
type PresetId = "igpu" | "balanced" | "beast"
type InkLock = "auto" | "dark" | "light"
type FitId = "cover" | "contain" | "stretch" | "pixel"
type WallpaperChoice = WallpaperId | "desktop"
type DesktopStatus = "idle" | "connecting" | "live" | "error"

const DEFAULT_HOST_URL = "http://127.0.0.1:18787/wallpaper-engine"
const HOST_URL_KEY = "lgjs-host-url"

interface SimParams {
  blur: number
  flow: number
  saturation: number
  dim: number
  tint: number
  veil: number
  fit: FitId
}

interface LogLine {
  id: number
  tone: "info" | "warn" | "down" | "up"
  text: string
}

const WALLPAPERS: { id: Exclude<WallpaperId, "upload">; name: string; mono: string }[] = [
  { id: "aurora", name: "极光", mono: "AURORA" },
  { id: "ocean", name: "深海", mono: "OCEAN" },
  { id: "paper", name: "纸墨", mono: "PAPER" },
  { id: "neon", name: "霓虹夜", mono: "NEON" },
]

const UPSCALE_LABELS: Record<string, string> = {
  off: "关闭（原生）",
  bilinear: "Bilinear",
  bicubic: "Bicubic（4×4 Catmull-Rom）",
  lanczos: "Lanczos-2",
  fsr1: "FSR1（12-tap EASU + RCAS）",
  taau: "TAA-style 时域累积",
  checker: "Checkerboard 混合",
  neural: "Neural-style 锐化",
}

const FPS_OPTIONS = [0, 24, 30, 40, 48, 60, 90, 120, 144]
const DEFAULTS: SimParams = {
  blur: DEFAULT_SETTINGS.blur,
  flow: DEFAULT_SETTINGS.flow,
  saturation: DEFAULT_SETTINGS.saturation,
  dim: DEFAULT_SETTINGS.dim,
  tint: DEFAULT_SETTINGS.tint,
  veil: DEFAULT_SETTINGS.veil,
  fit: "cover",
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
  hint,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
  testId?: string
  hint?: string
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
        onValueChange={(next) => onChange(next[0] ?? value)}
      />
      {hint ? <span className="text-[11px] leading-relaxed text-muted-foreground/80">{hint}</span> : null}
    </div>
  )
}

function ControlGroup({
  title,
  mono,
  children,
  className,
}: {
  title: string
  mono: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("flex flex-col gap-3.5 rounded-xl border border-border bg-card p-4", className)}>
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">{mono}</span>
      </header>
      {children}
    </section>
  )
}

function describeHostError(raw: string): string {
  if (/Failed to fetch|NetworkError|Load failed|ERR_/i.test(raw)) {
    return "浏览器连不到本机宿主（127.0.0.1:18787）：宿主没有启动、端口不对，或者浏览器拦截了本地网络访问。"
  }
  if (/HTTP 404/.test(raw)) {
    return "宿主有响应，但版本太旧、没有 /capture 路由；请更新 DSH-Wallpaper-Engine 后重启 npm run host。"
  }
  if (/target|过旧|旧版/i.test(raw)) {
    return "宿主版本过旧，没有 target 目标窗口接口，只能投桌面、无法合成其他窗口；请在 DSH-Wallpaper-Engine 目录 git pull 更新后重启 npm run host。"
  }
  if (/仅支持 Windows|Windows-only/i.test(raw)) {
    return "WGC 实时桌面只支持 Windows 10 1903 及以上系统。"
  }
  if (/stream|WGC|target/i.test(raw)) {
    return "WGC 捕获流启动失败；确认宿主运行在当前桌面会话，且系统为 Windows 10 1903+。"
  }
  return ""
}

/** Self-contained WGC setup instructions for every visitor (not just the author). */
function HostGuide({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const commands = [
    { label: "1）下载宿主仓库", cmd: "git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine", key: "lgjs-host-clone" },
    { label: "2）启动宿主（保持这个终端窗口开着）", cmd: "cd DSH-Wallpaper-Engine && npm run host", key: "lgjs-host-run" },
  ]
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      data-testid="pg-host-guide"
      className="w-full rounded-md border border-border/70 bg-background/40 p-2 text-[10.5px] leading-relaxed text-muted-foreground"
    >
      <summary className="cursor-pointer list-inside font-medium text-foreground/85 select-none">
        怎么开启 WGC 桌面背景？（给所有访问者：Windows 3 步）
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        <p>
          WGC 实时桌面是在<b>你自己的电脑上</b>捕获的，需要 Windows 10 1903+ 和 Node.js 20+。宿主{" "}
          <code className="font-mono">DSH-Wallpaper-Engine</code> 零依赖，不需要 <code className="font-mono">npm install</code>。
        </p>
        {commands.map(({ label, cmd, key }) => (
          <div key={key} className="flex flex-col gap-1">
            <span className="text-[10px] font-medium text-foreground/80">{label}</span>
            <div className="flex items-start gap-1.5">
              <code className="min-w-0 flex-1 rounded bg-background/70 px-2 py-1.5 font-mono text-[10.5px] leading-relaxed break-all text-foreground">
                {cmd}
              </code>
              <CopyButton
                text={cmd}
                variant="outline"
                size="xs"
                copyKey={key}
                label="复制命令"
                showLabel={false}
                className="shrink-0 px-1.5"
              />
            </div>
          </div>
        ))}
        <p>
          已经下载过的话，在 <code className="font-mono">DSH-Wallpaper-Engine</code> 目录执行{" "}
          <code className="font-mono">git pull</code> 更新到包含 <code className="font-mono">/capture</code> 路由的新版再重启{" "}
          <code className="font-mono">npm run host</code>（证书报错可改用{" "}
          <code className="font-mono">git -c http.sslVerify=false pull</code>）。终端出现{" "}
          <code className="font-mono">host on http://127.0.0.1:18787/wallpaper-engine</code> 就是启动成功，<b>窗口不要关</b>。
        </p>
        <p>
          然后回到本页点「重新连接」或「重试 WGC 桌面」。浏览器第一次会问是否允许访问本地网络，必须点<b>允许</b>；地址不对可在输入框里改（默认{" "}
          <code className="font-mono">http://127.0.0.1:18787/wallpaper-engine</code>）。
        </p>
        <p>
          宿主用 WGC 捕获桌面，并把位于<b>当前前台窗口下方的其他窗口</b>一起合成透出，所以在浏览器里看到的是「桌面 + 浏览器后面的窗口」。接口支持{" "}
          <code className="font-mono">target=foreground</code>（默认）、<code className="font-mono">dsh</code>、
          <code className="font-mono">title:标题</code>、<code className="font-mono">class:类名</code>、
          <code className="font-mono">hwnd:0x...</code>，例如{" "}
          <code className="font-mono break-all">/capture/state?behind=1&amp;target=foreground</code>。
        </p>
        <p>
          连不上时：<code className="font-mono">Failed to fetch</code> = 宿主没启动、端口不对或浏览器拦截了本地网络；
          <code className="font-mono">/capture/state HTTP 404</code> = 宿主还是旧版（没有 <code className="font-mono">/capture</code>）；
          如果页面提示「宿主版本过旧 / 没有 target 接口」，说明 18787 上跑的还是旧进程，<code className="font-mono">git pull</code> 后把原来的{" "}
          <code className="font-mono">npm run host</code> 停掉再重启即可。连不上会自动回退到自绘壁纸 / 上传图片，不影响其他功能。
        </p>
      </div>
    </details>
  )
}

export function PlaygroundView() {
  const { isDev } = useMode()
  const [hw] = useState(() => probeHardware())

  const [params, setParams] = useState<SimParams>(DEFAULTS)
  // Default to the real desktop captured with WGC (same engine as the DSH
  // plugin); self-drawn wallpapers stay as the offline fallback.
  const [wallpaper, setWallpaper] = useState<WallpaperChoice>("desktop")
  const [hostUrl, setHostUrl] = useState(() => {
    try {
      const stored = window.localStorage.getItem(HOST_URL_KEY) || ""
      if (!stored) return DEFAULT_HOST_URL
      // Migrate the old default port (8787 can fall inside a Windows excluded
      // port block) to 18787 so returning visitors keep auto-connecting.
      const migrated = stored.replace(/:8787(?=\/|$)/, ":18787")
      if (migrated !== stored) window.localStorage.setItem(HOST_URL_KEY, migrated)
      return migrated
    } catch {
      return DEFAULT_HOST_URL
    }
  })
  const [desktopRetryTick, setDesktopRetryTick] = useState(0)
  const [desktop, setDesktop] = useState<{ status: DesktopStatus; detail: string; size: string }>({
    status: "idle",
    detail: "等待连接本机 WGC 宿主…",
    size: "",
  })
  const [uploadName, setUploadName] = useState("")
  const [uploadTick, setUploadTick] = useState(0)
  const [upscale, setUpscale] = useState("off")
  const [upscaleScale, setUpscaleScale] = useState(DEFAULT_SETTINGS.upscaleScale)
  const [msaa, setMsaa] = useState(1)
  const [preset, setPreset] = useState<PresetId>("igpu")
  const [fps, setFps] = useState(DEFAULT_SETTINGS.fps)
  const [autoScale, setAutoScale] = useState(true)
  const [backend, setBackend] = useState<Backend>("webgl")
  const [inkLock, setInkLock] = useState<InkLock>("auto")
  const [paused, setPaused] = useState(false)
  const [uiHidden, setUiHidden] = useState(false)

  const [ink, setInk] = useState<InkSample | null>(null)
  const [stats, setStats] = useState<RendererStats | null>(null)
  const [measuredFps, setMeasuredFps] = useState<number | null>(null)
  const [fpsHistory, setFpsHistory] = useState<number[]>([])
  const [logs, setLogs] = useState<LogLine[]>([])
  const [faulted, setFaulted] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [readyTick, setReadyTick] = useState(0)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const rendererRef = useRef<LiquidRenderer | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const uploadCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const desktopAbortRef = useRef<AbortController | null>(null)
  const blobUrlRef = useRef("")
  const wallpaperSeq = useRef(0)
  const logId = useRef(0)
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  // Hide-UI mode: #root is hidden via CSS so only the full-page liquid glass canvas stays.
  useEffect(() => {
    const root = document.documentElement
    if (uiHidden) root.setAttribute("data-ui-hidden", "on")
    else root.removeAttribute("data-ui-hidden")
    return () => root.removeAttribute("data-ui-hidden")
  }, [uiHidden])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUiHidden(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const pushLog = useCallback((tone: LogLine["tone"], text: string) => {
    logId.current += 1
    const line = { id: logId.current, tone, text }
    setLogs((prev) => [...prev.slice(-39), line])
  }, [])

  const updateParam = useCallback(<K extends keyof SimParams>(key: K, value: SimParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }))
  }, [])

  /* ───────── renderer lifecycle ───────── */
  useEffect(() => {
    const container = stageRef.current
    if (!container) return
    let cancelled = false
    let renderer: LiquidRenderer | null = null

    const options = {
      container,
      powerPreference: "high-performance" as const,
      onFault: (kind: "lost" | "restored") => {
        if (kind === "restored") return
        setFaulted(true)
        pushLog("warn", "L5 逃生舱：上下文丢失 → 冻结 GPU，切换静态薄纱")
      },
      onInk: (sample: InkSample) => setInk(sample),
      onLog: (message: string) => pushLog("info", message),
    }

    const boot = async () => {
      let next: LiquidRenderer | null = null
      if (backend === "webgpu") {
        next = createWebGpuCanvas(options)
        if (next) {
          const ok = next.ready ? await next.ready : true
          if (!ok) {
            next.dispose()
            next = null
          }
        }
        if (!next) {
          if (!cancelled) {
            pushLog("warn", "WebGPU 初始化失败 / 不可用 → 自动回落 WebGL2")
            setBackend("webgl")
          }
          return
        }
      } else {
        next = createLiquidCanvas(options)
      }
      if (cancelled) {
        next?.dispose()
        return
      }
      if (!next) {
        setUnavailable(true)
        pushLog("warn", "WebGL2 上下文不可用：当前浏览器无法运行液态玻璃渲染器")
        return
      }
      renderer = next
      rendererRef.current = next
      setUnavailable(false)
      setFaulted(false)
      next.setPaused("manual", pausedRef.current)
      next.start()
      setReadyTick((tick) => tick + 1)
      pushLog(
        "info",
        `renderer ready · ${next.canvas.dataset.liquidGlass === "gpu" ? "webgpu" : "webgl2"} · tier=${hw.tier} · DPR_CAP=1.5`,
      )
    }

    void boot()
    return () => {
      cancelled = true
      rendererRef.current = null
      if (renderer) renderer.dispose()
      container.querySelectorAll("canvas[data-liquid-glass]").forEach((node) => node.remove())
    }
  }, [backend, hw.tier, pushLog])

  /* ───────── wallpaper loading (canvas → PNG blob → setWallpaper) ───────── */
  const loadWallpaper = useCallback(
    async (id: WallpaperId) => {
      const renderer = rendererRef.current
      if (!renderer) return
      const seq = ++wallpaperSeq.current
      try {
        let canvas: HTMLCanvasElement | null
        if (id === "upload") {
          canvas = uploadCanvasRef.current
          if (!canvas) return
        } else {
          canvas = paintWallpaper(id)
        }
        const target = canvas
        const blob = await new Promise<Blob | null>((resolve) => target.toBlob(resolve, "image/png"))
        if (!blob || seq !== wallpaperSeq.current) return
        const url = URL.createObjectURL(blob)
        const ok = await renderer.setWallpaper(url, "image")
        if (!ok) {
          URL.revokeObjectURL(url)
          pushLog("warn", "壁纸纹理加载失败")
          return
        }
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = url
        pushLog("info", `texture uploaded · ${id} · ${target.width}×${target.height}`)
      } catch (error) {
        pushLog("warn", `壁纸加载失败：${String((error as Error)?.message ?? error)}`)
      }
    },
    [pushLog],
  )

  useEffect(() => {
    if (readyTick === 0 || wallpaper === "desktop") return
    void loadWallpaper(wallpaper)
  }, [readyTick, wallpaper, uploadTick, loadWallpaper])

  /* ───────── WGC live desktop background (via local DSH-Wallpaper-Engine host) ───────── */
  useEffect(() => {
    if (readyTick === 0 || wallpaper !== "desktop") return
    const renderer = rendererRef.current
    if (!renderer) return
    let cancelled = false
    const abort = new AbortController()
    desktopAbortRef.current = abort
    const base = (hostUrl.trim() || DEFAULT_HOST_URL).replace(/\/+$/, "")
    const relay = document.createElement("canvas")
    setDesktop({
      status: "connecting",
      detail: "正在连接本机宿主并启动 WGC 捕获…（需要在你自己的电脑上运行新版 DSH-Wallpaper-Engine：npm run host）",
      size: "",
    })
    pushLog("info", `WGC: 请求 ${base}/capture/state`)
    let attached = false
    let failures = 0
    const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))
    const fallbackToAurora = (detail: string, logText: string) => {
      setDesktop({ status: "error", detail, size: "" })
      pushLog("warn", logText)
      setWallpaper((current) => (current === "desktop" ? "aurora" : current))
    }
    const run = async () => {
      let state: {
        streamOk?: boolean
        streamError?: string
        platform?: string
        error?: string
        target?: string
        targetRequested?: string
      } | null = null
      let lastError = ""
      for (let attempt = 0; attempt < 2 && !cancelled; attempt += 1) {
        try {
          const response = await fetch(`${base}/capture/state?behind=1&target=foreground`, {
            cache: "no-store",
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(12_000)]),
          })
          if (!response.ok) throw new Error(`/capture/state HTTP ${response.status}`)
          state = await response.json()
          if (state?.streamOk === false) throw new Error(state.streamError || state.error || "WGC stream failed")
          if (state?.platform && state.platform !== "win32") throw new Error("WGC 仅支持 Windows")
          // Older hosts (first WGC build) ignore ?target= and only capture the desktop.
          if (state?.target !== "foreground") throw new Error("宿主版本过旧：没有 /capture target 接口")
          lastError = ""
          break
        } catch (error) {
          if (cancelled) return
          lastError = String((error as Error)?.message ?? error)
          if (attempt === 0) await sleep(500)
        }
      }
      if (cancelled) return
      if (!state || lastError) {
        const hint = describeHostError(lastError)
        fallbackToAurora(
          `未连上 WGC 宿主（${lastError.slice(0, 120)}）。${hint ? `${hint} ` : ""}已自动回退到自绘壁纸（极光），按下面步骤开启后可以重试。`,
          `WGC 桌面背景不可用：${lastError}；回退到自绘壁纸`,
        )
        return
      }
      while (!cancelled) {
        const started = performance.now()
        try {
          const response = await fetch(`${base}/capture/frame.jpg?behind=1&target=foreground&t=${Date.now()}`, {
            cache: "no-store",
            signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10_000)]),
          })
          if (!response.ok) throw new Error(`/capture/frame.jpg HTTP ${response.status}`)
          const blob = await response.blob()
          const bitmap = await createImageBitmap(blob)
          if (cancelled) {
            bitmap.close?.()
            return
          }
          const widest = Math.max(bitmap.width, bitmap.height)
          const scale = Math.min(1, 2048 / Math.max(1, widest))
          const w = Math.max(2, Math.round(bitmap.width * scale))
          const h = Math.max(2, Math.round(bitmap.height * scale))
          if (relay.width !== w || relay.height !== h) {
            relay.width = w
            relay.height = h
          }
          relay.getContext("2d")?.drawImage(bitmap, 0, 0, w, h)
          const frameSize = `${bitmap.width}×${bitmap.height}`
          bitmap.close?.()
          if (!attached) {
            const ok = await renderer.setWallpaperCanvas?.(relay)
            if (!ok) throw new Error("liquid-glass 无法接管桌面帧纹理")
            attached = true
            setDesktop({
              status: "live",
              detail: "WGC 实时透出窗口下层内容（桌面 + 位于当前窗口下方的其他窗口，和 DSH 插件同一套捕获器）",
              size: frameSize,
            })
            pushLog("info", `WGC desktop frame ${frameSize} → liquid-glass live texture`)
          } else if (failures > 0) {
            setDesktop({
              status: "live",
              detail: "WGC 实时透出窗口下层内容（桌面 + 位于当前窗口下方的其他窗口，和 DSH 插件同一套捕获器）",
              size: frameSize,
            })
          }
          failures = 0
        } catch (error) {
          if (cancelled) return
          failures += 1
          if (failures >= 3) {
            const detail = String((error as Error)?.message ?? error)
            const hint = describeHostError(detail)
            fallbackToAurora(
              `WGC 取帧中断（${detail.slice(0, 120)}）。${hint ? `${hint} ` : ""}已自动回退到自绘壁纸（极光），可以点「重试 WGC 桌面」。`,
              `WGC 连续取帧失败：${detail}；回退到自绘壁纸`,
            )
            return
          }
        }
        const wait = Math.max(0, 125 - (performance.now() - started))
        if (wait > 0) await sleep(wait)
      }
    }
    void run()
    return () => {
      cancelled = true
      abort.abort()
      if (desktopAbortRef.current === abort) desktopAbortRef.current = null
    }
  }, [readyTick, wallpaper, desktopRetryTick, hostUrl, pushLog])

  useEffect(
    () => () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    },
    [],
  )

  /* ───────── sync params / upscale / fps / pause ───────── */
  useEffect(() => {
    if (readyTick === 0) return
    rendererRef.current?.setParams({
      blur: params.blur,
      flow: params.flow,
      sat: params.saturation,
      dim: params.dim,
      tint: params.tint,
      fit: Math.max(0, FIT_IDS.indexOf(params.fit)),
      pan: [0.5, 0.5],
      flip: [0, 0],
    })
  }, [readyTick, params])

  useEffect(() => {
    if (readyTick === 0) return
    rendererRef.current?.setUpscale?.({ mode: upscale, scale: upscaleScale, msaa })
  }, [readyTick, upscale, upscaleScale, msaa, backend])

  useEffect(() => {
    if (readyTick === 0) return
    rendererRef.current?.setTargetFps(fps)
  }, [readyTick, fps])

  useEffect(() => {
    if (readyTick === 0) return
    rendererRef.current?.setAutoScale(autoScale)
  }, [readyTick, autoScale])

  useEffect(() => {
    if (readyTick === 0) return
    rendererRef.current?.setPaused("manual", paused)
  }, [readyTick, paused])

  /* ───────── stats polling + guard log ───────── */
  useEffect(() => {
    if (readyTick === 0) return
    let framesPrev = -1
    let atPrev = 0
    let scalePrev = -1
    let modePrev = ""
    const timer = window.setInterval(() => {
      const renderer = rendererRef.current
      if (!renderer) return
      let next: RendererStats
      try {
        next = renderer.stats()
      } catch {
        return
      }
      setStats(next)
      const now = performance.now()
      if (next.mode === "running" && framesPrev >= 0 && atPrev) {
        setMeasuredFps(((next.frames - framesPrev) * 1000) / Math.max(1, now - atPrev))
      } else {
        setMeasuredFps(null)
      }
      framesPrev = next.mode === "running" ? next.frames : -1
      atPrev = now
      if (next.mode === "running") {
        const gap = next.frameGap || next.ms || 0
        setFpsHistory((prev) => [...prev.slice(-47), gap])
      }
      if (scalePrev !== -1 && next.scale !== scalePrev) {
        pushLog(
          next.scale > scalePrev ? "up" : "down",
          `L3 动态分辨率：${scalePrev} → ${next.scale}（${next.scale > scalePrev ? "连续流畅帧升档" : "连续慢帧降档"}）`,
        )
      }
      scalePrev = next.scale
      if (modePrev && next.mode !== modePrev) {
        pushLog("info", `renderer mode：${modePrev} → ${next.mode}`)
      }
      modePrev = next.mode
    }, 300)
    return () => window.clearInterval(timer)
  }, [readyTick, pushLog])

  /* ───────── adaptive ink: glassTokens / decideInk drive the whole page ───────── */
  const sampleLum = ink ? (ink.content ?? ink.lum) : 0.2
  const pageTheme = useMemo(
    () => choosePageTheme({ lum: ink?.lum ?? 0.2, content: sampleLum, busy: ink?.busy ?? 0.05 }, { tint: params.tint, veil: params.veil, inkLock, target: 7 }),
    [ink, sampleLum, params.tint, params.veil, inkLock],
  )
  const autoDecision = pageTheme
  const inkPolarity: "dark" | "light" = pageTheme.ink
  const glassMode: "light" | "dark" = pageTheme.mode
  const tokens = pageTheme.tokens
  usePageGlassTheme(true, tokens, glassMode, inkPolarity)
  const cardBg = tokens["--dsw-alias-card-fill"] ?? tokens["--dsw-alias-bg-base"] ?? "rgba(9,11,16,0.4)"
  const cardFg = tokens["--dsw-alias-label-primary"] ?? "#e8eaed"
  const contrastText = `${pageTheme.contrast.toFixed(1)}:1`

  /* ───────── control handlers ───────── */
  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const bitmap = await createImageBitmap(file)
      const canvas = prepareUploadedImage(bitmap)
      bitmap.close?.()
      uploadCanvasRef.current = canvas
      setUploadName(file.name.slice(0, 32))
      setWallpaper("upload")
      setUploadTick((tick) => tick + 1)
      pushLog("info", `uploaded ${file.name} → ${canvas.width}×${canvas.height}（长边 ≤ 2048）`)
    } catch {
      toast.error("图片解码失败，请换一张图片")
    } finally {
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  const changeUpscale = (value: string) => {
    setUpscale(value)
    if (value !== "off" && msaa > 1) {
      setMsaa(1)
      pushLog("info", `upscale=${value} scale=${upscaleScale} → SSAA 复位为 1×（互斥）`)
    } else {
      pushLog("info", `upscale=${value}${value !== "off" ? ` scale=${upscaleScale}` : ""}`)
    }
  }

  const changeMsaa = (value: number) => {
    setMsaa(value)
    if (value > 1 && upscale !== "off") {
      setUpscale("off")
      pushLog("info", `SSAA ${value}×${value} 生效 → upscale=off（互斥）`)
    } else {
      pushLog("info", value > 1 ? `SSAA ${value}×${value}（boxDown 精确块平均）` : "SSAA off")
    }
  }

  const changePreset = (value: PresetId) => {
    setPreset(value)
    const next = PRESETS[value]
    setFps(next.fps)
    setAutoScale(next.autoScale)
    pushLog("info", `preset=${value} → fps=${next.fps} autoScale=${next.autoScale} renderMode=${next.renderMode}`)
  }

  const resetDefaults = () => {
    setParams(DEFAULTS)
    setUpscale("off")
    setUpscaleScale(DEFAULT_SETTINGS.upscaleScale)
    setMsaa(1)
    setPreset("igpu")
    setFps(DEFAULT_SETTINGS.fps)
    setAutoScale(true)
    setInkLock("auto")
    setPaused(false)
    setWallpaper("desktop")
    setDesktopRetryTick((tick) => tick + 1)
    pushLog("info", "恢复默认：blur=10 flow=0.9 sat=1.4 tint=0.55 veil=0.34 upscale=off msaa=1 fps=30")
  }

  // Full-page canvas sits behind the UI: listen on the window for pointer ripples.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const renderer = rendererRef.current
      renderer?.setMouse(event.clientX, event.clientY)
      renderer?.wake()
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onMove, { passive: true })
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onMove)
    }
  }, [])

  const budget = fps > 0 ? 1000 / fps : 16.7
  const totalMs = stats?.ms ?? 0
  const postActive = upscale !== "off" || msaa > 1
  const stageWeights = postActive
    ? [
        { name: "Upload", weight: 0.08 },
        { name: "Shader", weight: 0.5 },
        { name: "Post", weight: 0.3 },
        { name: "Present", weight: 0.12 },
      ]
    : [
        { name: "Upload", weight: 0.1 },
        { name: "Shader", weight: 0.75 },
        { name: "Present", weight: 0.15 },
      ]

  const stateSnapshot = {
    library: "liquid-glass-js@1.1.0",
    backend,
    preset,
    params: {
      ...params,
      upscale,
      upscaleScale,
      msaa,
      fps,
      autoScale,
      paused,
      inkLock,
    },
    stats: stats
      ? {
          mode: stats.mode,
          scale: stats.scale,
          ms: stats.ms,
          frameGap: stats.frameGap ?? null,
          canvas: stats.canvas,
          tex: stats.tex,
          upscale: stats.upscale ?? null,
        }
      : null,
    ink: ink ? { ...ink, autoInk: autoDecision.ink, autoVeil: Number(autoDecision.veil.toFixed(3)) } : null,
    measuredFps: measuredFps === null ? null : Number(measuredFps.toFixed(1)),
  }

  return (
    <div className="flex flex-col gap-5">
      {/* ───────── full-page liquid glass canvas + glass now-playing bar ───────── */}
      {createPortal(
        <div data-testid="playground-stage" className="we-page-wallpaper" aria-label="全网页液态玻璃背景">
          <div ref={stageRef} aria-hidden="true" className="absolute inset-0" />
          {faulted ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b0e14]/80 p-6 text-center text-sm text-white/80">
              <div className="max-w-sm rounded-xl border border-white/15 bg-black/40 p-4 backdrop-blur">
                <div className="mb-1 font-mono text-[10px] tracking-[0.14em] text-[#22d3ee] uppercase">L5 ESCAPE HATCH</div>
                WebGL2 上下文丢失：渲染器已冻结并切换到静态薄纱遮罩。刷新页面可重新创建上下文。
              </div>
            </div>
          ) : null}
          {unavailable && !faulted ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b0e14] p-6 text-center text-sm text-white/80">
              当前浏览器无法创建 WebGL2 上下文，交互演示不可用。
            </div>
          ) : null}
        </div>,
        document.body,
      )}
      {uiHidden
        ? createPortal(
            <button
              type="button"
              data-testid="pg-show-ui"
              onClick={() => setUiHidden(false)}
              className="fixed top-4 right-4 z-[99999] inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-3 py-1.5 font-mono text-[11px] text-white/90 shadow-lg backdrop-blur-md transition hover:bg-black/80"
              title="显示界面（Esc）"
            >
              <Eye className="size-3.5" aria-hidden="true" /> 显示 UI
              <kbd className="ml-0.5 rounded border border-white/20 px-1 text-[9.5px] opacity-75">Esc</kbd>
            </button>,
            document.body,
          )
        : null}

      <section
        className="rounded-2xl border p-4 shadow-lg transition-colors duration-300 sm:p-5"
        style={{
          backgroundColor: cardBg,
          color: cardFg,
          borderColor: glassMode === "dark" ? "rgba(255,255,255,0.16)" : "rgba(20,24,32,0.12)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="font-mono text-[10px] tracking-[0.16em] uppercase opacity-80">
              LIQUID GLASS · FULL-PAGE ADAPTIVE INK
            </span>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">把一块会流动的玻璃放进任何网页</h2>
            <p className="max-w-2xl text-[13px] leading-relaxed opacity-85">
              整张网页现在就是液态玻璃画布：背景实时渲染在页面最底层，
              <code className="font-mono text-[11px]">decideInk()</code> +{" "}
              <code className="font-mono text-[11px]">glassTokens()</code>{" "}
              按壁纸亮度自动切换墨色并把 token 写入全站 --background / --card / --foreground 等变量，移动指针可看到涟漪。
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div
              data-testid="pg-fps-chip"
              className="flex items-center gap-2 rounded-lg border border-current/20 bg-background/40 px-2.5 py-1.5 font-mono text-[10px] backdrop-blur"
            >
              <span className="opacity-70">FPS</span>
              <b data-testid="pg-fps" className="min-w-[2ch] text-right tabular-nums">
                {paused || measuredFps === null ? "—" : measuredFps.toFixed(0)}
              </b>
              <FpsSparkline samples={fpsHistory} budget={budget} width={92} height={28} />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="pg-pause"
              aria-pressed={paused}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? <Play /> : <Pause />}
              {paused ? "恢复" : "暂停"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="pg-hide-ui"
              onClick={() => setUiHidden(true)}
              title="隐藏所有界面，只保留整页液态玻璃（Esc 恢复）"
            >
              <EyeOff /> 隐藏 UI
            </Button>
            <Button type="button" size="sm" variant="ghost" data-testid="pg-reset" onClick={resetDefaults}>
              <RotateCcw /> 恢复默认
            </Button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-current/15 pt-3 sm:grid-cols-4">
          <div>
            <div className="font-mono text-[9px] tracking-[0.12em] uppercase opacity-60">墨色</div>
            <div className="mt-0.5 font-mono text-xs font-semibold" data-testid="pg-ink-decision">
              {inkPolarity === "dark" ? "深色墨" : "浅色墨"}
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] tracking-[0.12em] uppercase opacity-60">玻璃</div>
            <div className="mt-0.5 font-mono text-xs font-semibold">{glassMode === "dark" ? "深色玻璃" : "浅色玻璃"}</div>
          </div>
          <div>
            <div className="font-mono text-[9px] tracking-[0.12em] uppercase opacity-60">对比度</div>
            <div className="mt-0.5 font-mono text-xs font-semibold" data-testid="pg-contrast">
              {contrastText}
            </div>
          </div>
          <div>
            <div className="font-mono text-[9px] tracking-[0.12em] uppercase opacity-60">采样 / 壁纸</div>
            <div className="mt-0.5 truncate font-mono text-xs font-semibold">
              {ink ? ink.content.toFixed(2) : "—"} ·{" "}
              {wallpaper === "upload"
                ? uploadName || "upload"
                : wallpaper === "desktop"
                  ? desktop.status === "live"
                    ? "desktop · WGC"
                    : "desktop"
                  : wallpaper}
            </div>
          </div>
        </div>
      </section>

      {/* ───────── controls ───────── */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* wallpaper + appearance */}
        <ControlGroup title="壁纸与外观" mono="TEXTURE / LOOK">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pg-wallpaper" className="text-xs text-muted-foreground">
              背景来源
            </label>
            <Select value={wallpaper} onValueChange={(value) => setWallpaper(value as WallpaperChoice)}>
              <SelectTrigger id="pg-wallpaper" data-testid="pg-wallpaper" aria-label="背景来源选择">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desktop">本机桌面 · WGC 实时（透出窗口下层内容）</SelectItem>
                {WALLPAPERS.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    自绘壁纸 · {item.name} · {item.mono}
                  </SelectItem>
                ))}
                <SelectItem value="upload" disabled={!uploadName}>
                  {uploadName ? `上传：${uploadName}` : "上传图片（未选择）"}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          {wallpaper === "desktop" ? (
            <div
              data-testid="pg-desktop-panel"
              className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/25 p-2.5 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] tracking-[0.12em] text-muted-foreground uppercase">
                  WGC · WINDOWS GRAPHICS CAPTURE
                </span>
                <Badge
                  variant={desktop.status === "live" ? "accent" : "outline"}
                  data-testid="pg-desktop-badge"
                >
                  {desktop.status === "live"
                    ? "实时透出"
                    : desktop.status === "connecting"
                      ? "连接中…"
                      : desktop.status === "error"
                        ? "已回退"
                        : "未连接"}
                </Badge>
              </div>
              <p className="leading-relaxed text-muted-foreground" data-testid="pg-desktop-status">
                {desktop.detail}
                {desktop.size ? ` · ${desktop.size}` : ""}
              </p>
              <div className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={hostUrl}
                  onChange={(event) => {
                    const next = event.target.value
                    setHostUrl(next)
                    try {
                      window.localStorage.setItem(HOST_URL_KEY, next)
                    } catch {
                      /* storage may be blocked */
                    }
                  }}
                  aria-label="本机宿主地址"
                  data-testid="pg-host-url"
                  className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-[10.5px] outline-none focus-visible:border-ring"
                />
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  data-testid="pg-desktop-retry"
                  onClick={() => setDesktopRetryTick((tick) => tick + 1)}
                >
                  重新连接
                </Button>
              </div>
              <p className="text-[10.5px] leading-relaxed text-muted-foreground">
                这张背景来自<b>你自己的电脑</b>：需要在本机运行新版 <code className="font-mono">DSH-Wallpaper-Engine</code> 宿主，浏览器第一次询问时要点「允许访问本地网络」。
              </p>
              <HostGuide />
            </div>
          ) : desktop.status === "error" ? (
            <div
              data-testid="pg-desktop-fallback"
              className="flex w-full flex-col gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-2.5 text-[11px] leading-relaxed text-muted-foreground"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-foreground/85">未连上本机 WGC 宿主，已自动回退到自绘壁纸</span>
                <Badge variant="outline" data-testid="pg-desktop-fallback-badge">
                  已回退
                </Badge>
              </div>
              <p data-testid="pg-desktop-fallback-reason">{desktop.detail}</p>
              <div className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={hostUrl}
                  onChange={(event) => {
                    const next = event.target.value
                    setHostUrl(next)
                    try {
                      window.localStorage.setItem(HOST_URL_KEY, next)
                    } catch {
                      /* storage may be blocked */
                    }
                  }}
                  aria-label="本机宿主地址"
                  data-testid="pg-host-url"
                  className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-[10.5px] outline-none focus-visible:border-ring"
                />
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  data-testid="pg-desktop-retry"
                  onClick={() => {
                    setDesktopRetryTick((tick) => tick + 1)
                    setWallpaper("desktop")
                  }}
                >
                  重试 WGC 桌面
                </Button>
              </div>
              <HostGuide defaultOpen />
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              id="pg-upload"
              data-testid="pg-upload"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={onUpload}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <ImageUp /> 上传图片
            </Button>
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
              {uploadName ? `已加载 ${uploadName}` : "或上传图片；默认背景来自本机 WGC 桌面"}
            </span>
          </div>
          <RangeField
            label="背景模糊"
            value={params.blur}
            min={0}
            max={48}
            step={1}
            display={`${params.blur} px`}
            onChange={(v) => updateParam("blur", Math.round(v))}
            testId="pg-blur"
          />
          <RangeField
            label="液态流动（折射强度）"
            value={params.flow}
            min={0}
            max={1.5}
            step={0.05}
            display={params.flow.toFixed(2)}
            onChange={(v) => updateParam("flow", v)}
            testId="pg-flow"
          />
          <RangeField
            label="霜面浓度"
            value={params.veil}
            min={0}
            max={1}
            step={0.01}
            display={params.veil.toFixed(2)}
            onChange={(v) => updateParam("veil", v)}
            testId="pg-veil"
          />
          <RangeField
            label="玻璃着色"
            value={params.tint}
            min={0}
            max={1}
            step={0.01}
            display={params.tint.toFixed(2)}
            onChange={(v) => updateParam("tint", v)}
            testId="pg-tint"
          />
          {isDev ? (
            <>
              <RangeField
                label="背景饱和"
                value={params.saturation}
                min={1}
                max={2.4}
                step={0.05}
                display={params.saturation.toFixed(2)}
                onChange={(v) => updateParam("saturation", v)}
                testId="pg-saturation"
              />
              <RangeField
                label="壁纸压暗"
                value={params.dim}
                min={0}
                max={0.6}
                step={0.01}
                display={params.dim.toFixed(2)}
                onChange={(v) => updateParam("dim", v)}
                testId="pg-dim"
              />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pg-fit" className="text-xs text-muted-foreground">
                  壁纸对齐（uv fit）
                </label>
                <Select value={params.fit} onValueChange={(value) => updateParam("fit", value as FitId)}>
                  <SelectTrigger id="pg-fit" data-testid="pg-fit" aria-label="壁纸对齐">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FIT_IDS.map((fit) => (
                      <SelectItem key={fit} value={fit}>
                        {fit}（uFit = {FIT_IDS.indexOf(fit)}）
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : null}
        </ControlGroup>

        {/* post + runtime */}
        <ControlGroup title="超分与抗锯齿" mono="UPSCALE / SSAA">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pg-upscale" className="text-xs text-muted-foreground">
              超分模式
            </label>
            <Select value={upscale} onValueChange={changeUpscale}>
              <SelectTrigger id="pg-upscale" data-testid="pg-upscale" aria-label="超分模式">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {UPSCALE_MODES.map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {UPSCALE_LABELS[mode] ?? mode}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <RangeField
            label="内部分辨率"
            value={upscaleScale}
            min={0.25}
            max={1}
            step={0.05}
            display={`${Math.round(upscaleScale * 100)}%`}
            onChange={setUpscaleScale}
            testId="pg-upscale-scale"
            hint="仅超分启用时生效：50% 最便宜，100% 最清晰；FSR1 在 4K 下常用 65%。"
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pg-msaa" className="text-xs text-muted-foreground">
              抗锯齿（SSAA）
            </label>
            <Select value={String(msaa)} onValueChange={(value) => changeMsaa(Number(value))}>
              <SelectTrigger id="pg-msaa" data-testid="pg-msaa" aria-label="SSAA 抗锯齿">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">关闭（1×）</SelectItem>
                <SelectItem value="2">2×2 SSAA</SelectItem>
                <SelectItem value="4">4×4 SSAA（16MP 上限）</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            超分与 SSAA 互斥：选超分会把 SSAA 复位到 1×，选 2×2 / 4×4 会把超分切回 off。
          </p>
          <div className="border-t border-border pt-3">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">性能档</span>
              <span className="font-mono text-[10px] text-muted-foreground">SAFE_FPS</span>
            </div>
            <Select value={preset} onValueChange={(value) => changePreset(value as PresetId)}>
              <SelectTrigger data-testid="pg-preset" aria-label="性能档">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="igpu">核显保命 · 30 fps · DRS 开</SelectItem>
                <SelectItem value="balanced">独显均衡 · 60 fps · DRS 开</SelectItem>
                <SelectItem value="beast">火神狂暴 · 144 fps · DRS 关</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {isDev ? (
            <div className="flex flex-col gap-3 border-t border-border pt-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pg-backend" className="text-xs text-muted-foreground">
                  后端
                </label>
                <Select value={backend} onValueChange={(value) => setBackend(value as Backend)}>
                  <SelectTrigger id="pg-backend" data-testid="pg-backend" aria-label="渲染后端">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="webgl">WebGL2（完整功能）</SelectItem>
                    <SelectItem value="webgpu">WebGPU（实验，WGSL）</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pg-fps-select" className="text-xs text-muted-foreground">
                  目标帧率
                </label>
                <Select value={String(fps)} onValueChange={(value) => setFps(Number(value))}>
                  <SelectTrigger id="pg-fps-select" data-testid="pg-fps-select" aria-label="目标帧率">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FPS_OPTIONS.map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value === 0 ? "无限制" : `${value} fps`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>动态分辨率（DRS）</span>
                <Switch
                  aria-label="动态分辨率"
                  data-testid="pg-autoscale"
                  checked={autoScale}
                  onCheckedChange={setAutoScale}
                />
              </label>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pg-ink-lock" className="text-xs text-muted-foreground">
                  墨色锁定
                </label>
                <Select value={inkLock} onValueChange={(value) => setInkLock(value as InkLock)}>
                  <SelectTrigger id="pg-ink-lock" data-testid="pg-ink-lock" aria-label="墨色锁定">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">自动（采样壁纸亮度）</SelectItem>
                    <SelectItem value="dark">锁定深色墨</SelectItem>
                    <SelectItem value="light">锁定浅色墨</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
        </ControlGroup>

        {/* readouts */}
        <ControlGroup title="实时读数" mono="READOUT">
          <div className="grid grid-cols-2 gap-2">
            {[
              ["FPS", paused || measuredFps === null ? "—" : measuredFps.toFixed(1)],
              ["渲染耗时", stats ? `${stats.ms} ms` : "—"],
              ["帧间隔", stats ? `${stats.frameGap ?? "—"} ms` : "—"],
              ["画布", stats ? stats.canvas.join(" × ") : "—"],
              ["纹理", stats?.tex ? stats.tex.join(" × ") : "—"],
              ["动态分辨率", stats ? `${stats.scale}×` : "—"],
              [
                "超分 / SSAA",
                stats?.upscale
                  ? `${stats.upscale.mode} · ${stats.upscale.scale}× · SSAA ${stats.upscale.msaa}×`
                  : backend === "webgpu"
                    ? "WGSL blur prepass"
                    : "—",
              ],
              ["状态", stats ? `${stats.mode}${stats.paused.length ? ` (${stats.paused.join(",")})` : ""}` : "—"],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 rounded-lg border border-border bg-secondary/30 px-2.5 py-2">
                <span className="font-mono text-[9px] tracking-[0.12em] text-muted-foreground uppercase">
                  {label}
                </span>
                <span className="font-mono text-[11px] font-semibold break-words tabular-nums">{value}</span>
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-border bg-secondary/30 px-3 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
            <div className="flex items-center justify-between gap-2">
              <span>壁纸采样（measureInk）</span>
              <span className="font-mono text-[11px] text-foreground">
                {ink ? `${ink.lum} / ${ink.content} / ${ink.busy}` : "—"}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span>decideInk() 目标 7:1</span>
              <span className="font-mono text-[11px] text-foreground">
                {autoDecision.ink === "dark" ? "dark" : "light"} · veil ≥ {autoDecision.veil.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="accent">真实渲染器 · vendored 源码</Badge>
            <Badge variant="outline">DPR_CAP 1.5</Badge>
            <Badge variant="outline">SCALES {SCALES.join(" / ")}</Badge>
          </div>
          {isDev ? (
            <div className="rounded-lg border border-border bg-secondary/30 p-2">
              <div className="mb-1 flex items-center justify-between font-mono text-[9px] tracking-[0.12em] text-muted-foreground uppercase">
                <span>frame gap history</span>
                <span>budget {budget.toFixed(1)} ms</span>
              </div>
              <FpsSparkline samples={fpsHistory} budget={budget} width={260} height={54} />
            </div>
          ) : null}
        </ControlGroup>
      </div>

      {/* ───────── developer panels ───────── */}
      {isDev ? (
        <div data-testid="pg-dev-panels" className="flex flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">管线阶段条</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
                  SIMULATED SPLIT
                </span>
              </header>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                阶段耗时按当前实测单帧耗时（{totalMs.toFixed(2)} ms）的比例模拟拆分，用于对照管线结构；不是分阶段 GPU 采样。
              </p>
              <div className="flex flex-col gap-2.5" data-testid="pg-stages">
                {stageWeights.map((stage) => (
                  <div key={stage.name} className="flex items-center gap-3">
                    <span className="w-16 font-mono text-[10px] text-muted-foreground">{stage.name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${Math.round(stage.weight * 100)}%` }}
                      />
                    </div>
                    <span className="w-16 text-right font-mono text-[10px] tabular-nums">
                      {(totalMs * stage.weight).toFixed(2)} ms
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-muted-foreground">
                <span className="rounded border border-border bg-secondary/40 px-1.5 py-0.5">blur={params.blur}px</span>
                <span className="rounded border border-border bg-secondary/40 px-1.5 py-0.5">flow={params.flow}</span>
                <span className="rounded border border-border bg-secondary/40 px-1.5 py-0.5">upscale={upscale}</span>
                <span className="rounded border border-border bg-secondary/40 px-1.5 py-0.5">msaa={msaa}</span>
                <span className="rounded border border-border bg-secondary/40 px-1.5 py-0.5">scale={stats?.scale ?? "—"}</span>
              </div>
            </section>

            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">守卫日志</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
                  GUARD LOG
                </span>
              </header>
              <div
                data-testid="pg-guard-log"
                role="log"
                aria-live="polite"
                className="scrollbar-thin flex max-h-[220px] min-h-[150px] flex-col gap-1 overflow-y-auto rounded-lg border border-white/10 bg-code p-3 font-mono text-[11px] leading-relaxed"
              >
                {logs.length === 0 ? (
                  <span className="text-white/40">等待事件…</span>
                ) : (
                  logs.map((line) => (
                    <div
                      key={line.id}
                      className={cn(
                        "flex gap-2",
                        line.tone === "warn" && "text-amber-300",
                        line.tone === "down" && "text-[#22d3ee]",
                        line.tone === "up" && "text-emerald-300",
                        line.tone === "info" && "text-white/75",
                      )}
                    >
                      <span className="shrink-0 text-white/35">{String(line.id).padStart(2, "0")}</span>
                      <span>{line.text}</span>
                    </div>
                  ))
                )}
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                触发条件：动态分辨率阶梯变化、renderer mode 变化、上下文丢失（L5）、WebGPU 回落。
              </p>
            </section>
          </div>

          <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <header className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">state JSON</h2>
              <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
                useMode().isDev
              </span>
            </header>
            <div data-testid="pg-state-json">
              <CodeBlock
                code={JSON.stringify(stateSnapshot, null, 2)}
                title="state.json"
                copyKey="pg-state-json"
                maxHeight={280}
              />
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <header className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">着色器源码</h2>
              <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
                src/shaders.js
              </span>
            </header>
            <details className="group rounded-lg border border-border bg-secondary/25 p-3">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground select-none group-open:text-foreground">
                FRAGMENT_SHADER · 液态主着色器（GLSL ES 3.00）
              </summary>
              <div className="mt-3">
                <CodeBlock code={FRAGMENT_SHADER} title="FRAGMENT_SHADER" copyKey="pg-frag" maxHeight={340} />
              </div>
            </details>
            <details className="group rounded-lg border border-border bg-secondary/25 p-3">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground select-none group-open:text-foreground">
                BLUR_FRAGMENT_SHADER · 13-tap 泊松高斯模糊预通道
              </summary>
              <div className="mt-3">
                <CodeBlock
                  code={BLUR_FRAGMENT_SHADER}
                  title="BLUR_FRAGMENT_SHADER"
                  copyKey="pg-blur-shader"
                  maxHeight={340}
                />
              </div>
            </details>
          </section>
        </div>
      ) : null}
    </div>
  )
}
