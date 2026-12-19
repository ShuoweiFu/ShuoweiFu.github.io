import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Box, Check, Download, Film, Globe, Monitor, Pause, Play, RotateCcw, Save, Search, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { CodeBlock } from "@/components/common/CodeBlock"
import { Segmented } from "@/components/common/Segmented"
import { paintWallpaper, type WallpaperId } from "./wallpapers"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

type DemoType = "video" | "scene" | "web" | "app"
type FitId = "cover" | "contain" | "stretch" | "pixel"
type FilterId = "all" | DemoType

interface DemoItem {
  id: string
  title: string
  type: DemoType
  wallpaper: Exclude<WallpaperId, "upload">
  tags: string[]
  file: string
  size: string
}

interface WpProps {
  fit: FitId
  panX: number
  panY: number
  flipX: boolean
  flipY: boolean
  rate: number
  volume: number
  muted: boolean
}

interface SavedPreset {
  name: string
  value: WpProps
}

interface LogLine {
  id: number
  tone: "info" | "ok" | "warn"
  text: string
}

const DEFAULT_WP: WpProps = {
  fit: "cover",
  panX: 50,
  panY: 50,
  flipX: false,
  flipY: false,
  rate: 1,
  volume: 0,
  muted: true,
}
const MAX_PRESETS = 24

const ITEMS: DemoItem[] = [
  { id: "2481001", title: "极光 · 蓝调", type: "video", wallpaper: "aurora", tags: ["Abstract", "4K"], file: "loop.mp4", size: "24.1 MB" },
  { id: "2481002", title: "深海光柱", type: "scene", wallpaper: "ocean", tags: ["Scene", "Water"], file: "scene.pkg", size: "1.2 GB" },
  { id: "2481003", title: "纸墨山水", type: "web", wallpaper: "paper", tags: ["Web", "Ink"], file: "index.html", size: "3.4 MB" },
  { id: "2481004", title: "霓虹雨夜", type: "video", wallpaper: "neon", tags: ["City", "Loop"], file: "rain.webm", size: "42.8 MB" },
  { id: "2481005", title: "花褶极光", type: "scene", wallpaper: "aurora", tags: ["Scene", "Bloom"], file: "scene.pkg", size: "864 MB" },
  { id: "2481006", title: "深海粒子", type: "web", wallpaper: "ocean", tags: ["Web", "Canvas"], file: "index.html", size: "1.8 MB" },
  { id: "2481007", title: "纸墨 · 节气", type: "video", wallpaper: "paper", tags: ["Ink", "Loop"], file: "season.mp4", size: "18.2 MB" },
  { id: "2481008", title: "霓虹天际线", type: "scene", wallpaper: "neon", tags: ["Scene", "City"], file: "scene.pkg", size: "2.4 GB" },
  { id: "2481009", title: "壁纸工具（应用）", type: "app", wallpaper: "ocean", tags: ["Application"], file: "app.exe", size: "—" },
  { id: "2481010", title: "极光桌面", type: "video", wallpaper: "aurora", tags: ["Abstract", "Desktop"], file: "desk.mp4", size: "31.5 MB" },
]

const TYPE_META: Record<DemoType, { label: string; cls: string; icon: typeof Film; mode: string }> = {
  video: { label: "视频 video", cls: "border-accent/40 bg-accent/10 text-accent-text", icon: Film, mode: "Range 媒体流 · streamFile() 206" },
  scene: { label: "场景 scene", cls: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300", icon: Box, mode: "WebWallGL 精简子集 · /wwgl/manifest" },
  web: { label: "网页 web", cls: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", icon: Globe, mode: "opaque-origin 沙箱 · /web/open" },
  app: { label: "应用 app", cls: "border-border bg-secondary text-muted-foreground", icon: Monitor, mode: "仅预览图 · 无法直接应用" },
}

const FIT_IDS: FitId[] = ["cover", "contain", "stretch", "pixel"]

function sanitizeWp(raw: unknown): WpProps | null {
  if (!raw || typeof raw !== "object") return null
  const value = raw as Record<string, unknown>
  const out: WpProps = { ...DEFAULT_WP }
  if (typeof value.fit === "string" && FIT_IDS.includes(value.fit as FitId)) out.fit = value.fit as FitId
  const num = (key: keyof WpProps, min: number, max: number, fallback: number) => {
    const n = Number(value[key as string])
    if (Number.isFinite(n)) (out[key as keyof WpProps] as number) = Math.min(max, Math.max(min, n))
    else (out[key as keyof WpProps] as number) = fallback
  }
  num("panX", 0, 100, out.panX)
  num("panY", 0, 100, out.panY)
  num("rate", 0.25, 2, out.rate)
  num("volume", 0, 1, out.volume)
  if (typeof value.flipX === "boolean") out.flipX = value.flipX
  if (typeof value.flipY === "boolean") out.flipY = value.flipY
  if (typeof value.muted === "boolean") out.muted = value.muted
  return out
}

/** Normalise either { wp: {...} } or a bare parameter object (matches the host preset import). */
function parsePresetImport(text: string): WpProps | null {
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === "object" && parsed.wp && typeof parsed.wp === "object") return sanitizeWp(parsed.wp)
    return sanitizeWp(parsed)
  } catch {
    return null
  }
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
  disabled,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  display: string
  onChange: (value: number) => void
  testId?: string
  disabled?: boolean
}) {
  return (
    <div className={cn("flex flex-col gap-2", disabled && "opacity-50")}>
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
        disabled={disabled}
        onValueChange={(next) => onChange(next[0] ?? value)}
      />
    </div>
  )
}

export function PlaygroundView() {
  const { isDev } = useMode()
  const [selectedId, setSelectedId] = useState("2481001")
  const [appliedId, setAppliedId] = useState("2481001")
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<FilterId>("all")
  const [wp, setWp] = useState<WpProps>(DEFAULT_WP)
  const [playing, setPlaying] = useState(true)
  const [presetName, setPresetName] = useState("")
  const [presets, setPresets] = useState<SavedPreset[]>([])
  const [exportText, setExportText] = useState("")
  const [importText, setImportText] = useState("")
  const [logs, setLogs] = useState<LogLine[]>([])
  const logId = useRef(0)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const wpRef = useRef(wp)
  wpRef.current = wp
  const playingRef = useRef(playing)
  playingRef.current = playing

  const selected = ITEMS.find((item) => item.id === selectedId) ?? ITEMS[0]
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  const applied = ITEMS.find((item) => item.id === appliedId) ?? null

  const pushLog = useCallback((tone: LogLine["tone"], text: string) => {
    logId.current += 1
    const line = { id: logId.current, tone, text }
    setLogs((prev) => [...prev.slice(-39), line])
  }, [])

  const updateWp = useCallback(<K extends keyof WpProps>(key: K, value: WpProps[K]) => {
    setWp((prev) => ({ ...prev, [key]: value }))
  }, [])

  /* ───────── thumbnail data URLs from the shared procedural painters ───────── */
  const thumbUrls = useMemo(() => {
    const map: Record<string, string> = {}
    if (typeof document === "undefined") return map
    for (const id of ["aurora", "ocean", "paper", "neon"] as const) {
      const source = paintWallpaper(id)
      const thumb = document.createElement("canvas")
      thumb.width = 480
      thumb.height = 300
      thumb.getContext("2d")?.drawImage(source, 0, 0, thumb.width, thumb.height)
      map[id] = thumb.toDataURL("image/jpeg", 0.85)
    }
    return map
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ITEMS.filter((item) => {
      if (filter !== "all" && item.type !== filter) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.id.includes(q) ||
        item.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        item.type.includes(q)
      )
    })
  }, [filter, query])

  /* ───────── live preview: UV mapping follows the plugin's fit / pan / flip semantics ───────── */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    let raf = 0
    let last = performance.now()
    let lastPaint = 0
    let phase = 0

    const measure = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(1.5, window.devicePixelRatio || 1)
      const w = Math.max(1, Math.round(rect.width * dpr))
      const h = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      return { w: rect.width || 1, h: rect.height || 1, dpr }
    }

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      if (now - lastPaint < 33) return
      const dt = Math.min(0.2, (now - last) / 1000)
      last = now
      lastPaint = now
      const current = wpRef.current
      if (playingRef.current) phase += dt * current.rate
      const { w: W, h: H, dpr } = measure()
      const item = selectedRef.current
      const tex = paintWallpaper(item.wallpaper)
      const TW = tex.width
      const TH = tex.height

      // fitScale in UV space, mirroring FRAGMENT_SHADER's fit branches.
      let fsx = 1
      let fsy = 1
      if (current.fit === "cover") {
        const k = Math.max(W / TW, H / TH)
        fsx = W / (TW * k)
        fsy = H / (TH * k)
      } else if (current.fit === "contain") {
        const k = Math.min(W / TW, H / TH)
        fsx = W / (TW * k)
        fsy = H / (TH * k)
      }
      // stretch & pixel: fitScale = (1,1); pixel additionally disables smoothing.
      const panX = current.panX / 100
      const panY = current.panY / 100
      // uv = (screenUv - pan) * fitScale + 0.5  →  inverse: screen = (uv - 0.5)/fitScale + pan
      const sx = (W * (current.flipX ? -1 : 1)) / (TW * fsx)
      const tx = (W * ((current.flipX ? 1 : 0) - 0.5)) / fsx + W * panX
      const sy = (H * (current.flipY ? -1 : 1)) / (TH * fsy)
      const ty = (H * ((current.flipY ? 1 : 0) - 0.5)) / fsy + H * panY

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = "#05070c"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.imageSmoothingEnabled = current.fit !== "pixel"
      ctx.imageSmoothingQuality = "high"
      ctx.setTransform(sx * dpr, 0, 0, sy * dpr, tx * dpr, ty * dpr)
      ctx.drawImage(tex, 0, 0, TW, TH)
      ctx.restore()

      // Simulated playback motion: a slow light sweep whose speed follows `rate`.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (item.type === "video" || item.type === "web" || item.type === "scene") {
        const bandX = (((phase * 0.22) % 1.6) - 0.3) * W
        const grad = ctx.createLinearGradient(bandX - W * 0.05, 0, bandX + W * 0.12, H)
        grad.addColorStop(0, "rgba(255,255,255,0)")
        grad.addColorStop(0.5, item.type === "scene" ? "rgba(251,191,36,0.10)" : "rgba(255,255,255,0.09)")
        grad.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, W, H)
      }
      if (item.type === "scene") {
        // A few drifting particles stand in for the WebWallGL particle pass.
        for (let i = 0; i < 28; i += 1) {
          const px = ((i * 97.13 + phase * (8 + (i % 5) * 3)) % (W + 20)) - 10
          const py = ((i * 53.7 - phase * (6 + (i % 3) * 4)) % (H + 20) + (H + 20)) % (H + 20) - 10
          ctx.fillStyle = `rgba(253,224,138,${0.25 + (i % 4) * 0.08})`
          ctx.beginPath()
          ctx.arc(px, py, 1.2 + (i % 3) * 0.8, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    raf = requestAnimationFrame(draw)
    const ro = new ResizeObserver(() => {
      // Size is re-read every draw; observe only so resizing repaints promptly.
      lastPaint = 0
    })
    ro.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  /* ───────── actions ───────── */
  const applySelected = () => {
    const meta = TYPE_META[selected.type]
    if (selected.type === "app") {
      pushLog("warn", `applyWeWallpaper(${selected.id}) 跳过：app 项目只能以预览图展示`)
      toast.info("应用（app）项目只能以预览图展示，无法直接应用")
      return
    }
    setAppliedId(selected.id)
    pushLog("ok", `POST /we/apply { id: "${selected.id}" } → 模拟切换「${selected.title}」· ${meta.mode}`)
    toast.success(`已应用（模拟）：${selected.title}`)
  }

  const resetWp = () => {
    setWp(DEFAULT_WP)
    pushLog("info", "恢复默认：fit=cover pan=50/50 flip=off rate=1 volume=0 muted=on")
  }

  const savePreset = () => {
    const name = presetName.trim() || `预设 ${presets.length + 1}`
    if (presets.length >= MAX_PRESETS) {
      toast.error(`预设最多 ${MAX_PRESETS} 条（与插件上限一致）`)
      pushLog("warn", `预设已满（${MAX_PRESETS} 条），拒绝保存「${name}」`)
      return
    }
    setPresets((prev) => [...prev, { name, value: { ...wp } }])
    setPresetName("")
    pushLog("ok", `保存预设「${name}」：${JSON.stringify(wp)}`)
    toast.success(`已保存预设「${name}」`)
  }

  const loadPreset = (preset: SavedPreset) => {
    setWp(preset.value)
    pushLog("info", `加载预设「${preset.name}」`)
  }

  const deletePreset = (name: string) => {
    setPresets((prev) => prev.filter((p) => p.name !== name))
    pushLog("info", `删除预设「${name}」`)
  }

  const exportCurrent = () => {
    setExportText(JSON.stringify({ wp }, null, 2))
    pushLog("info", `导出当前参数 → { wp: ${JSON.stringify(wp)} }`)
  }

  const importPreset = () => {
    const parsed = parsePresetImport(importText)
    if (!parsed) {
      toast.error("导入失败：JSON 无法解析或不是参数对象")
      pushLog("warn", "导入预设失败：JSON 无法解析")
      return
    }
    setWp(parsed)
    const source = /"wp"\s*:/.test(importText) ? '{ wp }' : "直接参数对象"
    pushLog("ok", `导入预设成功（${source}）：${JSON.stringify(parsed)}`)
    toast.success("已导入预设参数")
  }

  /* ───────── dev-only sample payloads ───────── */
  const sampleWeState = useMemo(
    () =>
      JSON.stringify(
        {
          ok: true,
          installed: true,
          installRoot: "D:\\\\Steam\\\\steamapps\\\\common\\\\wallpaper_engine",
          roots: ["D:\\\\Steam"],
          running: true,
          steamRunning: true,
          current: {
            id: applied?.id ?? ITEMS[0].id,
            title: applied?.title ?? ITEMS[0].title,
            type: applied?.type ?? "video",
            filePath: `...\\\\431960\\\\${applied?.id ?? ITEMS[0].id}\\\\${applied?.file ?? "loop.mp4"}`,
          },
          items: ITEMS.slice(0, 3).map((item) => ({
            id: item.id,
            title: item.title,
            type: item.type,
            file: item.file,
            size: item.size,
            tags: item.tags,
          })),
          monitors: [{ monitor: "0", file: "..." }],
          recent: ITEMS.slice(0, 2).map((i) => i.title),
        },
        null,
        2,
      ),
    [applied],
  )

  const sampleManifest =
    selected.type === "scene"
      ? JSON.stringify(
          {
            ok: true,
            id: selected.id,
            title: selected.title,
            filePath: `...\\\\431960\\\\${selected.id}\\\\scene.pkg`,
            size: 1288490188,
            entries: [
              { path: "scene.json", size: 18420, type: "application/json; charset=utf-8" },
              { path: "materials/particle/particle.tex", size: 1048576, type: "application/octet-stream" },
              { path: "shaders/effect.frag", size: 3120, type: "text/plain; charset=utf-8" },
            ],
          },
          null,
          2,
        )
      : null

  const stateSnapshot = {
    library: "dsh-wallpaper-engine@1.0.0",
    simulated: true,
    selected: { id: selected.id, title: selected.title, type: selected.type, file: selected.file },
    appliedId,
    wp,
    wpDefaults: DEFAULT_WP,
    preview: {
      fitScaleNote: "uv = (screenUv - pan) * fitScale + 0.5",
      smoothing: wp.fit !== "pixel",
      playing,
    },
    presets: { count: presets.length, max: MAX_PRESETS, names: presets.map((p) => p.name) },
    elysiaCompat: { installed: true, readOnly: true, source: "config.json", groups: ["look", "playback", "glass", "library", "other"] },
  }

  const meta = TYPE_META[selected.type]
  const TypeIcon = meta.icon

  return (
    <div className="flex flex-col gap-5">
      {/* ───────── preview stage ───────── */}
      <div
        data-testid="pg-stage"
        className="relative overflow-hidden rounded-2xl border border-border bg-[#05070c]"
      >
        <canvas
          ref={canvasRef}
          data-testid="pg-preview"
          aria-label={`壁纸预览：${selected.title}（${meta.label}），当前对齐 ${wp.fit}，平移 ${wp.panX}/${wp.panY}`}
          className="block aspect-[16/10] max-h-[460px] w-full"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/65 to-transparent p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-1.5 text-white">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px]", meta.cls)}>
                <TypeIcon className="size-3" aria-hidden="true" /> {meta.label}
              </span>
              <span className="rounded-full border border-white/20 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-white/75">
                id {selected.id}
              </span>
              {applied?.id === selected.id ? (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-200" data-testid="pg-current">
                  当前壁纸
                </span>
              ) : null}
            </div>
            <h2 className="truncate text-lg font-semibold tracking-tight sm:text-xl">{selected.title}</h2>
            <span className="truncate font-mono text-[10.5px] text-white/65">{meta.mode}</span>
          </div>
          <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
            <button
              type="button"
              data-testid="pg-pause"
              aria-pressed={!playing}
              onClick={() => setPlaying((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/45 px-3 py-1.5 font-mono text-[11px] text-white/90 backdrop-blur transition-colors hover:bg-black/65 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
            >
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              {playing ? "暂停预览" : "恢复预览"}
            </button>
            <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 font-mono text-[9px] tracking-[0.12em] text-white/65 uppercase">
              Simulated preview
            </span>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-black/70 to-transparent p-4 font-mono text-[10.5px] text-white/80 sm:p-5">
          <span data-testid="pg-props-summary">
            fit={wp.fit} · pan={wp.panX}/{wp.panY} · flip={wp.flipX ? "X" : "-"}/{wp.flipY ? "Y" : "-"} · rate={wp.rate.toFixed(2)}× ·{" "}
            {wp.muted ? "muted" : `vol=${wp.volume.toFixed(2)}`}
          </span>
          <span className="text-white/50">{selected.file} · {selected.size}</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        {/* ───────── library ───────── */}
        <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-4" aria-labelledby="library-title">
          <header className="flex items-center justify-between gap-2">
            <h2 id="library-title" className="text-sm font-semibold">
              壁纸库
            </h2>
            <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">WALLPAPER CENTER · MOCK</span>
          </header>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题 / 标签 / id…（例如 极光、Scene、2481002）"
              aria-label="搜索壁纸库"
              data-testid="pg-search"
              className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
            />
          </div>
          <Segmented
            options={[
              { value: "all", label: "全部" },
              { value: "video", label: "视频" },
              { value: "scene", label: "场景" },
              { value: "web", label: "网页" },
              { value: "app", label: "应用" },
            ]}
            value={filter}
            onChange={(value) => setFilter(value as FilterId)}
            ariaLabel="按类型筛选壁纸"
            testId="pg-filter"
            size="sm"
          />
          <div className="scrollbar-thin grid max-h-[360px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3" data-testid="pg-library">
            {filtered.map((item) => {
              const itemMeta = TYPE_META[item.type]
              const active = item.id === selectedId
              const isCurrent = item.id === appliedId
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`pg-item-${item.id}`}
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedId(item.id)
                    pushLog("info", `选择 ${item.id}「${item.title}」· ${itemMeta.mode}`)
                  }}
                  className={cn(
                    "group flex flex-col overflow-hidden rounded-lg border bg-background text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                    active ? "border-accent ring-1 ring-accent/40" : "border-border hover:border-accent/40",
                  )}
                >
                  <span className="relative block aspect-[16/10] overflow-hidden bg-secondary">
                    <img src={thumbUrls[item.wallpaper]} alt="" className="block h-full w-full object-cover" />
                    <span className={cn("absolute top-1.5 left-1.5 rounded-sm border px-1.5 py-0.5 font-mono text-[8.5px] uppercase backdrop-blur", itemMeta.cls)}>
                      {item.type}
                    </span>
                    {isCurrent ? (
                      <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-sm bg-emerald-500/85 px-1.5 py-0.5 font-mono text-[8.5px] text-white">
                        <Check className="size-2.5" aria-hidden="true" /> 当前
                      </span>
                    ) : null}
                  </span>
                  <span className="flex flex-col gap-0.5 px-2 py-1.5">
                    <span className="truncate text-[12px] font-medium">{item.title}</span>
                    <span className="truncate font-mono text-[9.5px] text-muted-foreground">{item.id} · {item.file}</span>
                  </span>
                </button>
              )
            })}
            {filtered.length === 0 ? (
              <p className="col-span-full rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                没有匹配「{query}」的项目。试试清空搜索或切换类型筛选。
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="font-mono text-[10.5px] text-muted-foreground">
              {filtered.length} / {ITEMS.length} 项 · 当前壁纸：{applied?.title ?? "—"}
            </span>
            <Button type="button" size="sm" variant="outline" data-testid="pg-apply" onClick={applySelected}>
              应用选中项（模拟 /we/apply）
            </Button>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            列表、缩略图与 <code className="font-mono">/we</code> 响应均为本站模拟数据（Simulated）；缩略图由本站程序化自绘。
          </p>
        </section>

        {/* ───────── properties + presets ───────── */}
        <div className="flex min-w-0 flex-col gap-4">
          <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-4" aria-labelledby="props-title">
            <header className="flex items-center justify-between gap-2">
              <h2 id="props-title" className="text-sm font-semibold">
                属性面板
              </h2>
              <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">PROPERTIES · WP</span>
            </header>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pg-fit" className="text-xs text-muted-foreground">
                对齐方式 fit
              </label>
              <Select value={wp.fit} onValueChange={(value) => updateWp("fit", value as FitId)}>
                <SelectTrigger id="pg-fit" data-testid="pg-fit" aria-label="对齐方式">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cover">cover · 覆盖（默认）</SelectItem>
                  <SelectItem value="contain">contain · 包含（留黑边）</SelectItem>
                  <SelectItem value="stretch">stretch · 拉伸铺满</SelectItem>
                  <SelectItem value="pixel">pixel · 逐像素（不插值）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <RangeField
                label="位置 X（panX）"
                value={wp.panX}
                min={0}
                max={100}
                step={1}
                display={`${wp.panX}`}
                onChange={(v) => updateWp("panX", Math.round(v))}
                testId="pg-panx"
              />
              <RangeField
                label="位置 Y（panY）"
                value={wp.panY}
                min={0}
                max={100}
                step={1}
                display={`${wp.panY}`}
                onChange={(v) => updateWp("panY", Math.round(v))}
                testId="pg-pany"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
                <span>水平翻转 flipX</span>
                <Switch aria-label="水平翻转" data-testid="pg-flipx" checked={wp.flipX} onCheckedChange={(v) => updateWp("flipX", v)} />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
                <span>垂直翻转 flipY</span>
                <Switch aria-label="垂直翻转" data-testid="pg-flipy" checked={wp.flipY} onCheckedChange={(v) => updateWp("flipY", v)} />
              </label>
            </div>
            <RangeField
              label="播放速度 rate（视频 / 动态图倍速）"
              value={wp.rate}
              min={0.25}
              max={2}
              step={0.05}
              display={`${wp.rate.toFixed(2)}×`}
              onChange={(v) => updateWp("rate", Number(v.toFixed(2)))}
              testId="pg-rate"
            />
            <RangeField
              label="音量 volume"
              value={wp.volume}
              min={0}
              max={1}
              step={0.05}
              display={wp.muted ? "静音中" : wp.volume.toFixed(2)}
              onChange={(v) => updateWp("volume", Number(v.toFixed(2)))}
              testId="pg-volume"
              disabled={wp.muted}
            />
            <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
              <span>静音 muted（只切 muted，不重新加载视频）</span>
              <Switch aria-label="静音" data-testid="pg-muted" checked={wp.muted} onCheckedChange={(v) => updateWp("muted", v)} />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <span className="text-[11px] leading-relaxed text-muted-foreground">
                预览按插件 UV 语义实时渲染：<code className="font-mono">uv = (screenUv − pan) × fitScale + 0.5</code>
              </span>
              <Button type="button" size="sm" variant="ghost" data-testid="pg-reset" onClick={resetWp}>
                <RotateCcw /> 恢复默认
              </Button>
            </div>
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="presets-title">
            <header className="flex items-center justify-between gap-2">
              <h2 id="presets-title" className="text-sm font-semibold">
                预设与导入导出
              </h2>
              <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
                PRESETS · {presets.length}/{MAX_PRESETS}
              </span>
            </header>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(event) => setPresetName(event.target.value)}
                placeholder="预设名称（可留空自动命名）"
                aria-label="预设名称"
                data-testid="pg-preset-name"
                className="h-9 min-w-[160px] flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
              />
              <Button type="button" size="sm" data-testid="pg-preset-save" onClick={savePreset}>
                <Save /> 保存当前参数
              </Button>
            </div>
            <ul className="flex flex-col gap-1.5" data-testid="pg-preset-list">
              {presets.length === 0 ? (
                <li className="rounded-lg border border-dashed border-border px-3 py-2 text-[11.5px] text-muted-foreground">
                  还没有预设：调好属性后点「保存当前参数」，最多 {MAX_PRESETS} 条，只保存参数不保存壁纸。
                </li>
              ) : (
                presets.map((preset, index) => (
                  <li key={`${preset.name}-${index}`} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/25 px-2.5 py-1.5">
                    <span className="min-w-0 truncate text-xs">
                      <span className="font-medium">{preset.name}</span>
                      <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                        {preset.value.fit} · {preset.value.panX}/{preset.value.panY}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <Button type="button" size="xs" variant="ghost" onClick={() => loadPreset(preset)}>
                        加载
                      </Button>
                      <Button type="button" size="xs" variant="ghost" onClick={() => deletePreset(preset.name)} aria-label={`删除预设 ${preset.name}`}>
                        <Trash2 />
                      </Button>
                    </span>
                  </li>
                ))
              )}
            </ul>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Button type="button" size="sm" variant="outline" data-testid="pg-export" onClick={exportCurrent}>
                  <Download /> 导出当前参数
                </Button>
                <textarea
                  readOnly
                  value={exportText}
                  aria-label="导出 JSON"
                  data-testid="pg-export-text"
                  placeholder='{ "wp": { ... } }'
                  className="scrollbar-thin h-[92px] w-full resize-none rounded-lg border border-border bg-secondary/30 p-2.5 font-mono text-[11px] leading-relaxed outline-none"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Button type="button" size="sm" variant="outline" data-testid="pg-import-btn" onClick={importPreset}>
                  <Upload /> 导入 JSON
                </Button>
                <textarea
                  value={importText}
                  onChange={(event) => setImportText(event.target.value)}
                  aria-label="导入 JSON"
                  data-testid="pg-import"
                  placeholder='粘贴 { "wp": {...} } 或直接参数对象'
                  className="scrollbar-thin h-[92px] w-full resize-none rounded-lg border border-border bg-background p-2.5 font-mono text-[11px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring"
                />
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              导入时既接受 <code className="font-mono">{'{ "wp": { ... } }'}</code> 也接受直接参数对象；超出范围的值会被夹到合法区间。
            </p>
          </section>
        </div>
      </div>

      {/* ───────── developer panels ───────── */}
      {isDev ? (
        <div data-testid="pg-dev-panels" className="flex flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">操作 / 守卫日志</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">SIMULATED LOG</span>
              </header>
              <div
                data-testid="pg-guard-log"
                role="log"
                aria-live="polite"
                className="scrollbar-thin flex max-h-[240px] min-h-[160px] flex-col gap-1 overflow-y-auto rounded-lg border border-white/10 bg-code p-3 font-mono text-[11px] leading-relaxed"
              >
                {logs.length === 0 ? (
                  <span className="text-white/40">等待操作（选择壁纸 / 应用 / 改属性 / 预设）…</span>
                ) : (
                  logs.map((line) => (
                    <div
                      key={line.id}
                      className={cn(
                        "flex gap-2",
                        line.tone === "ok" && "text-emerald-300",
                        line.tone === "warn" && "text-amber-300",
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
                操作会记录对应的宿主路由调用语义（/we/apply、/wwgl/manifest、预设导入导出等），均为前端模拟。
              </p>
            </section>

            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">state / props JSON</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">useMode().isDev</span>
              </header>
              <div data-testid="pg-state-json">
                <CodeBlock code={JSON.stringify(stateSnapshot, null, 2)} title="state.json" copyKey="pg-state-json" maxHeight={280} />
              </div>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">GET /wallpaper-engine/we（模拟响应）</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">weState()</span>
              </header>
              <CodeBlock code={sampleWeState} title="/we" copyKey="pg-we" maxHeight={260} />
            </section>
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">场景包 / WebWallGL 示例</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">/wwgl/manifest</span>
              </header>
              {sampleManifest ? (
                <CodeBlock code={sampleManifest} title="/wwgl/manifest" copyKey="pg-manifest" maxHeight={260} />
              ) : (
                <p className="rounded-lg border border-dashed border-border bg-secondary/25 p-4 text-[12px] leading-relaxed text-muted-foreground">
                  当前选中项目是「{meta.label}」，不经过 WebWallGL。在壁纸库中选择一个 <code className="font-mono">场景 scene</code>{" "}
                  项目（例如 2481002 深海光柱）可查看 /wwgl/manifest 的条目表示例与 unsupported preflight 报告。
                </p>
              )}
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                WebWallGL 是精简子集：不支持的图层 / 着色器记录到 unsupported 后跳过；场景脚本在页面环境运行，不是安全沙箱。
              </p>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export { FIT_IDS }
