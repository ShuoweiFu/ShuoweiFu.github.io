import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { createPortal } from "react-dom"
import {
  AudioLines,
  Box,
  Check,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Film,
  FolderUp,
  Globe,
  HardDrive,
  Monitor,
  Pause,
  Play,
  Plug,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Unplug,
  Upload,
  Video,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { CodeBlock } from "@/components/common/CodeBlock"
import { CopyButton } from "@/components/common/CopyButton"
import { Segmented } from "@/components/common/Segmented"
import { paintWallpaper, type WallpaperId } from "./wallpapers"
import {
  deleteUpload,
  fileKey,
  formatBytes,
  generateVideoThumbnail,
  getStoredFile,
  listUploads,
  loadWwgl,
  localVirtualUrl,
  makeUploadId,
  mimeForPath,
  parseScenePkg,
  parseWebProperties,
  putPackage,
  putStoredFile,
  putUpload,
  registerLocalServiceWorker,
  thumbnailFromCanvas,
  type LocalUpload,
  type PackageEntry,
  type WebProp,
} from "@/lib/local-media"
import { choosePageTheme, usePageGlassTheme } from "@/lib/page-glass"
import { FIT_IDS as LIQUID_FIT_IDS, createLiquidCanvas, type LiquidRenderer } from "@/vendor/liquid-glass/index.js"
import { sampleInkFromCssColor, sampleInkFromSource, sampleInkFromUrl, type PageInkSample } from "@/lib/page-ink"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

type DemoType = "video" | "scene" | "web" | "app"
type SourceId = "demo" | "bridge" | "local"
type FitId = "cover" | "contain" | "stretch" | "pixel"
type FilterId = "all" | DemoType
type RenderMode = "sim" | "video" | "image" | "web" | "scene"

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

interface BridgeItem {
  id: string
  title: string
  type: string
  file: string
  filePath: string
  dir?: string
  preview?: string
  tags?: string[]
  size?: number
}

interface BridgeState {
  status: "disconnected" | "connecting" | "connected" | "error"
  baseUrl: string
  installed?: boolean
  running?: boolean
  items: BridgeItem[]
  current?: BridgeItem | null
  error?: string
}

interface LibEntry {
  key: string
  source: SourceId
  id: string
  title: string
  type: DemoType
  file: string
  sizeLabel: string
  tags: string[]
  wallpaper?: Exclude<WallpaperId, "upload">
  thumb?: string
  dir?: string
  filePath?: string
  upload?: LocalUpload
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
const PAGE_SIZE = 24
const YUYU_WALLPAPER_ID = "3747222633"
const DEFAULT_BRIDGE_URL = "http://127.0.0.1:18787/wallpaper-engine"
const BRIDGE_URL_KEY = "we-site-bridge-url"

/** 音域回响 exposes its own light/dark switch as a boolean light|day|bright property. */
function detectLightProp(props: Record<string, unknown>): { key: string; scheme: "light" | "dark" } | null {
  for (const key of Object.keys(props)) {
    const raw = props[key]
    const flag = raw && typeof raw === "object" && !Array.isArray(raw) && "value" in raw ? (raw as { value?: unknown }).value : raw
    if (typeof flag === "boolean" && /light|day|bright/i.test(key)) return { key, scheme: flag ? "light" : "dark" }
  }
  return null
}

/** Wallpaper Engine color properties are "r g b" with 0..1 floats. */
function weColorToHex(value: unknown): string {
  const parts = String(value ?? "1 1 1").trim().split(/\s+/).map((n) => Math.min(1, Math.max(0, Number(n) || 0)))
  const [r = 1, g = 1, b = 1] = parts
  const byte = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0")
  return `#${byte(r)}${byte(g)}${byte(b)}`
}

function hexToWeColor(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return "1 1 1"
  const value = parseInt(match[1], 16)
  const channel = (shift: number) => (Math.floor((value >> shift) & 255) / 255).toFixed(3)
  return `${channel(16)} ${channel(8)} ${channel(0)}`
}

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

const TYPE_META: Record<DemoType, { label: string; cls: string; icon: typeof Film }> = {
  video: { label: "视频 video", cls: "border-accent/40 bg-accent/10 text-accent-text", icon: Film },
  scene: { label: "场景 scene", cls: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300", icon: Box },
  web: { label: "网页 web", cls: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", icon: Globe },
  app: { label: "应用 app", cls: "border-border bg-secondary text-muted-foreground", icon: Monitor },
}

const FIT_IDS: FitId[] = ["cover", "contain", "stretch", "pixel"]

function mapBridgeType(type: string): DemoType {
  if (type === "video") return "video"
  if (type === "scene") return "scene"
  if (type === "web") return "web"
  return "app"
}

function sanitizeWp(raw: unknown): WpProps | null {
  if (!raw || typeof raw !== "object") return null
  const value = raw as Record<string, unknown>
  const out: WpProps = { ...DEFAULT_WP }
  if (typeof value.fit === "string" && FIT_IDS.includes(value.fit as FitId)) out.fit = value.fit as FitId
  const num = (key: "panX" | "panY" | "rate" | "volume", min: number, max: number, fallback: number) => {
    const n = Number(value[key])
    out[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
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

function parsePresetImport(text: string): WpProps | null {
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === "object" && parsed.wp && typeof parsed.wp === "object") return sanitizeWp(parsed.wp)
    return sanitizeWp(parsed)
  } catch {
    return null
  }
}

function errorText(error: unknown): string {
  const value = error as { message?: string } | null
  return String(value?.message ?? error ?? "未知错误")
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
  const [selectedKey, setSelectedKey] = useState("demo:2481001")
  const [appliedKey, setAppliedKey] = useState("demo:2481001")
  const [sourceTab, setSourceTab] = useState<SourceId>("demo")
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

  // Local bridge (DSH-Wallpaper-Engine host) + browser-cached uploads.
  const [bridgeUrl, setBridgeUrl] = useState(DEFAULT_BRIDGE_URL)
  const [bridge, setBridge] = useState<BridgeState>({ status: "disconnected", baseUrl: "", items: [] })
  const [uploads, setUploads] = useState<LocalUpload[]>([])
  const [localVideoUrl, setLocalVideoUrl] = useState("")
  const [bridgeWebUrl, setBridgeWebUrl] = useState("")
  const [localWebUrl, setLocalWebUrl] = useState("")
  const [sceneStatus, setSceneStatus] = useState("")
  const [sceneError, setSceneError] = useState("")
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [webPropsSchema, setWebPropsSchema] = useState<WebProp[]>([])
  const [webPropValues, setWebPropValues] = useState<Record<string, unknown>>({})
  const [frameLoadedTick, setFrameLoadedTick] = useState(0)
  const [audioState, setAudioState] = useState<"idle" | "requesting" | "live" | "needs-user" | "denied">("idle")
  const [audioDetail, setAudioDetail] = useState("")
  const [inkSample, setInkSample] = useState<PageInkSample | null>(null)
  const [inkLock, setInkLock] = useState<"auto" | "dark" | "light">("auto")
  const [glassLock, setGlassLock] = useState<"auto" | "dark" | "light">("auto")
  const [uiHidden, setUiHidden] = useState(false)
  const [glassTint, setGlassTint] = useState(0.55)
  const [glassVeil, setGlassVeil] = useState(0.34)
  const [liquidState, setLiquidState] = useState<"loading" | "on" | "fallback">("loading")
  const [bridgeThumbs, setBridgeThumbs] = useState<Record<string, string>>({})
  const [localThumbs, setLocalThumbs] = useState<Record<string, string>>({})

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const liquidHostRef = useRef<HTMLDivElement | null>(null)
  const liquidRef = useRef<LiquidRenderer | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const audioPumpRef = useRef<{ stop: () => void } | null>(null)
  const bridgeThumbMapRef = useRef<Record<string, string>>({})
  const bridgeThumbFailedRef = useRef<Set<string>>(new Set())
  const localThumbMapRef = useRef<Record<string, string>>({})
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const sceneHostRef = useRef<HTMLDivElement | null>(null)
  const playerRef = useRef<{ dispose?: () => void; setPaused?: (value: boolean) => void } | null>(null)
  const videoInputRef = useRef<HTMLInputElement | null>(null)
  const webFileInputRef = useRef<HTMLInputElement | null>(null)
  const webDirInputRef = useRef<HTMLInputElement | null>(null)
  const scenePkgInputRef = useRef<HTMLInputElement | null>(null)
  const sceneDirInputRef = useRef<HTMLInputElement | null>(null)

  // Hide-UI mode: #root is hidden via CSS so only the full-page wallpaper stays.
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

  const wpRef = useRef(wp)
  wpRef.current = wp
  const playingRef = useRef(playing)
  playingRef.current = playing

  const pushLog = useCallback((tone: LogLine["tone"], text: string) => {
    logId.current += 1
    const line = { id: logId.current, tone, text }
    setLogs((prev) => [...prev.slice(-39), line])
  }, [])

  const updateWp = useCallback(<K extends keyof WpProps>(key: K, value: WpProps[K]) => {
    setWp((prev) => ({ ...prev, [key]: value }))
  }, [])

  const refreshUploads = useCallback(async () => {
    const list = await listUploads()
    setUploads(list)
    return list
  }, [])

  useEffect(() => {
    void refreshUploads()
  }, [refreshUploads])

  const saveLocalThumb = useCallback(async (id: string, blob: Blob) => {
    try {
      await putStoredFile(id, "thumbnail", blob, "image/jpeg")
      if (localThumbMapRef.current[id]) return
      const url = URL.createObjectURL(blob)
      localThumbMapRef.current[id] = url
      setLocalThumbs((prev) => ({ ...prev, [id]: url }))
    } catch {
      /* thumbnail is optional */
    }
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

  /* ───────── unified library entries: demo + bridge (real WE) + local uploads ───────── */
  const entries = useMemo<LibEntry[]>(() => {
    const demo: LibEntry[] = ITEMS.map((item) => ({
      key: `demo:${item.id}`,
      source: "demo",
      id: item.id,
      title: item.title,
      type: item.type,
      file: item.file,
      sizeLabel: item.size,
      tags: item.tags,
      wallpaper: item.wallpaper,
      thumb: thumbUrls[item.wallpaper],
    }))
    const bridgeEntries: LibEntry[] = bridge.items.map((item) => ({
      key: `bridge:${item.id}`,
      source: "bridge",
      id: item.id,
      title: item.title,
      type: mapBridgeType(item.type),
      file: item.file,
      sizeLabel: typeof item.size === "number" ? formatBytes(item.size) : "—",
      tags: item.tags ?? [],
      thumb: undefined,
      dir: item.dir,
      filePath: item.filePath,
    }))
    const localEntries: LibEntry[] = uploads.map((upload) => ({
      key: `local:${upload.id}`,
      source: "local",
      id: upload.id,
      title: upload.sceneTitle ? `${upload.sceneTitle} · ${upload.name}` : upload.name,
      type: upload.kind,
      file: upload.name,
      sizeLabel: `${formatBytes(upload.size)} · ${upload.files} 文件`,
      tags: ["本地缓存"],
      upload,
    }))
    return [...demo, ...bridgeEntries, ...localEntries]
  }, [bridge.baseUrl, bridge.items, thumbUrls, uploads])

  const selected = useMemo(
    () => entries.find((entry) => entry.key === selectedKey) ?? entries[0],
    [entries, selectedKey],
  )
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  const applied = useMemo(() => entries.find((entry) => entry.key === appliedKey) ?? null, [appliedKey, entries])

  // Keep the selection valid when bridge items / uploads change.
  useEffect(() => {
    if (!entries.some((entry) => entry.key === selectedKey)) setSelectedKey(entries[0]?.key ?? "")
  }, [entries, selectedKey])

  const renderMode: RenderMode = useMemo(() => {
    if (!selected) return "sim"
    if (selected.source === "demo") return "sim"
    if (selected.type === "video") return "video"
    if (selected.type === "scene") return "scene"
    if (selected.type === "web") return "web"
    return "image"
  }, [selected])

  const meta = TYPE_META[selected.type]
  const TypeIcon = meta.icon

  const sourceCounts = useMemo(
    () => ({
      demo: entries.filter((entry) => entry.source === "demo").length,
      bridge: entries.filter((entry) => entry.source === "bridge").length,
      local: entries.filter((entry) => entry.source === "local").length,
    }),
    [entries],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((entry) => {
      if (entry.source !== sourceTab) return false
      if (filter !== "all" && entry.type !== filter) return false
      if (!q) return true
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.id.includes(q) ||
        entry.file.toLowerCase().includes(q) ||
        entry.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        entry.type.includes(q)
      )
    })
  }, [entries, filter, query, sourceTab])

  const visibleEntries = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [sourceTab, filter, query, bridge.items, uploads.length])

  /* ───────── wallpaper preview thumbnails ───────── */
  // Bridge (real WE library) previews: fetched as Blobs via CORS /we/preview so
  // they also work on HTTPS pages and can be sampled for adaptive ink.
  useEffect(() => {
    if (bridge.status !== "connected" || !bridge.baseUrl) return
    let cancelled = false
    const targets = visibleEntries.filter(
      (entry) => entry.source === "bridge" && !bridgeThumbMapRef.current[entry.key] && !bridgeThumbFailedRef.current.has(entry.key),
    )
    if (!targets.length) return
    let index = 0
    const worker = async () => {
      while (!cancelled && index < targets.length) {
        const entry = targets[index]
        index += 1
        try {
          const response = await fetch(`${bridge.baseUrl}/we/preview?id=${encodeURIComponent(entry.id)}`, { cache: "no-store" })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const blob = await response.blob()
          if (cancelled) return
          const url = URL.createObjectURL(blob)
          bridgeThumbMapRef.current[entry.key] = url
          setBridgeThumbs((prev) => ({ ...prev, [entry.key]: url }))
        } catch {
          bridgeThumbFailedRef.current.add(entry.key)
        }
      }
    }
    void Promise.all([0, 1, 2, 3, 4, 5].map(() => worker()))
    return () => {
      cancelled = true
    }
  }, [visibleEntries, bridge.status, bridge.baseUrl])

  useEffect(() => {
    if (bridge.status === "connected") return
    for (const url of Object.values(bridgeThumbMapRef.current)) URL.revokeObjectURL(url)
    bridgeThumbMapRef.current = {}
    bridgeThumbFailedRef.current.clear()
    setBridgeThumbs({})
  }, [bridge.status])

  useEffect(
    () => () => {
      for (const url of Object.values(bridgeThumbMapRef.current)) URL.revokeObjectURL(url)
      bridgeThumbMapRef.current = {}
    },
    [],
  )

  // Local upload thumbnails stored in IndexedDB (video frame / scene capture / project preview).
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      for (const upload of uploads) {
        if (cancelled) return
        if (localThumbMapRef.current[upload.id]) continue
        const stored = await getStoredFile(upload.id, "thumbnail")
        if (stored?.blob && !cancelled) {
          const url = URL.createObjectURL(stored.blob)
          localThumbMapRef.current[upload.id] = url
          setLocalThumbs((prev) => ({ ...prev, [upload.id]: url }))
        }
      }
      for (const id of Object.keys(localThumbMapRef.current)) {
        if (uploads.some((upload) => upload.id === id)) continue
        URL.revokeObjectURL(localThumbMapRef.current[id])
        delete localThumbMapRef.current[id]
        setLocalThumbs((prev) => {
          const next = { ...prev }
          delete next[id]
          return next
        })
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [uploads])

  useEffect(
    () => () => {
      for (const url of Object.values(localThumbMapRef.current)) URL.revokeObjectURL(url)
      localThumbMapRef.current = {}
    },
    [],
  )

  const thumbFor = useCallback(
    (entry: LibEntry | null | undefined): string | undefined => {
      if (!entry) return undefined
      if (entry.source === "bridge") return bridgeThumbs[entry.key]
      if (entry.source === "local") return localThumbs[entry.id]
      return entry.thumb
    },
    [bridgeThumbs, localThumbs],
  )

  /* ───────── adaptive ink sampling → page glass theme ───────── */
  // Demo simulated wallpapers: sample the procedural canvas directly.
  useEffect(() => {
    if (renderMode !== "sim" || !selected?.wallpaper) return
    const sample = sampleInkFromSource(paintWallpaper(selected.wallpaper))
    if (sample) setInkSample(sample)
  }, [renderMode, selected?.wallpaper, selected?.key])

  // Bridge entries (video / web / scene / app): sample their real /we/preview image.
  useEffect(() => {
    if (selected?.source !== "bridge" || renderMode === "scene") return
    const url = bridgeThumbs[selected.key]
    if (!url) return
    let alive = true
    sampleInkFromUrl(url).then((sample) => {
      if (alive && sample) setInkSample(sample)
    })
    return () => {
      alive = false
    }
  }, [selected?.key, selected?.source, bridgeThumbs, renderMode])

  // Local web / scene previews: sample cached thumbnail if available.
  useEffect(() => {
    if (selected?.source !== "local" || renderMode === "video" || renderMode === "scene") return
    const url = localThumbs[selected.id]
    if (!url) return
    let alive = true
    sampleInkFromUrl(url).then((sample) => {
      if (alive && sample) setInkSample(sample)
    })
    return () => {
      alive = false
    }
  }, [selected?.id, selected?.source, localThumbs, renderMode])

  // Local video: sample frames as the video decodes.
  useEffect(() => {
    if (renderMode !== "video" || selected?.source !== "local" || !playing) return
    const timer = window.setInterval(() => {
      const video = videoRef.current
      if (!video || video.readyState < 2) return
      const sample = sampleInkFromSource(video, video.videoWidth, video.videoHeight)
      if (sample) setInkSample(sample)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [renderMode, selected?.source, playing, localVideoUrl])

  // Default sample for entries without a readable picture (e.g. web iframe before surface report).
  useEffect(() => {
    if (renderMode === "web" && !thumbFor(selected)) {
      setInkSample({ lum: 0.25, content: 0.25, busy: 0.05 })
    }
  }, [renderMode, selected, thumbFor])

  const activeSample = useMemo<PageInkSample>(() => inkSample ?? { lum: 0.3, content: 0.3, busy: 0.05 }, [inkSample])
  const pageTheme = useMemo(
    () =>
      choosePageTheme(activeSample, {
        tint: glassTint,
        veil: glassVeil,
        inkLock,
        glassLock,
        target: 7,
      }),
    [activeSample, inkLock, glassLock, glassTint, glassVeil],
  )
  const inkPolarity: "dark" | "light" = pageTheme.ink
  const glassMode: "light" | "dark" = pageTheme.mode
  const pageTokens = pageTheme.tokens
  const inkContrast = pageTheme.contrast
  usePageGlassTheme(true, pageTokens, glassMode, inkPolarity)

  const selectedThumb = thumbFor(selected)

  /* ───────── liquid-glass-js full-page glass layer ───────── */
  // The wallpaper itself is rendered through the vendored liquid-glass-js
  // WebGL2 shader (same code as the DSH plugin), so the background is a real
  // liquid-glass surface rather than a CSS blur/frost imitation.
  useEffect(() => {
    const host = liquidHostRef.current
    if (!host) return
    let renderer: LiquidRenderer | null = null
    try {
      renderer = createLiquidCanvas({
        container: host,
        onFault: (kind) => {
          if (kind === "lost") setLiquidState("fallback")
        },
        onLog: (message) => {
          if (message) pushLog("warn", `liquid-glass-js: ${message}`)
        },
      })
    } catch {
      renderer = null
    }
    if (!renderer) {
      setLiquidState("fallback")
      return
    }
    renderer.setParams({ blur: 4, flow: 0.55, sat: 1.3, dim: 0.03 })
    renderer.start()
    liquidRef.current = renderer
    setLiquidState("on")
    const onMove = (event: PointerEvent) => {
      renderer?.setMouse?.(event.clientX, event.clientY)
      renderer?.wake?.()
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onMove, { passive: true })
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onMove)
      liquidRef.current = null
      renderer?.dispose()
    }
  }, [pushLog])

  // Keep the liquid glass uniforms aligned with the property panel.
  useEffect(() => {
    const renderer = liquidRef.current
    if (!renderer) return
    const baked = renderMode === "sim"
    renderer.setParams({
      blur: 4,
      flow: 0.55,
      sat: 1.3,
      dim: 0.03,
      fit: baked ? 0 : Math.max(0, LIQUID_FIT_IDS.indexOf(wp.fit)),
      pan: baked ? [0.5, 0.5] : [wp.panX / 100, wp.panY / 100],
      flip: baked ? [0, 0] : [wp.flipX ? 1 : 0, wp.flipY ? 1 : 0],
    })
  }, [renderMode, wp.fit, wp.panX, wp.panY, wp.flipX, wp.flipY, liquidState])

  useEffect(() => {
    liquidRef.current?.setPaused?.("manual", !playing)
  }, [playing, liquidState])

  /* ───────── simulated preview canvas: UV mapping follows uFit / uPan / uFlip ───────── */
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
      const item = selectedRef.current
      if (!item || item.source !== "demo" || !item.wallpaper) return
      const current = wpRef.current
      if (playingRef.current) phase += dt * current.rate
      const { w: W, h: H, dpr } = measure()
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
      const panX = current.panX / 100
      const panY = current.panY / 100
      // uv = (screenUv - pan) * fitScale + 0.5  →  screen = (uv - 0.5)/fitScale + pan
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
        for (let i = 0; i < 28; i += 1) {
          const px = ((i * 97.13 + phase * (8 + (i % 5) * 3)) % (W + 20)) - 10
          const py = (((i * 53.7 - phase * (6 + (i % 3) * 4)) % (H + 20)) + (H + 20)) % (H + 20) - 10
          ctx.fillStyle = `rgba(253,224,138,${0.25 + (i % 4) * 0.08})`
          ctx.beginPath()
          ctx.arc(px, py, 1.2 + (i % 3) * 0.8, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    raf = requestAnimationFrame(draw)
    const ro = new ResizeObserver(() => {
      lastPaint = 0
    })
    ro.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  /* ───────── local uploaded video: load blob from IndexedDB into a Blob URL ───────── */
  useEffect(() => {
    if (renderMode !== "video" || selected?.source !== "local" || !selected.upload) {
      setLocalVideoUrl("")
      return
    }
    let alive = true
    let objectUrl = ""
    getStoredFile(selected.id, "video")
      .then((stored) => {
        if (!alive || !stored) return
        objectUrl = URL.createObjectURL(stored.blob)
        setLocalVideoUrl(objectUrl)
      })
      .catch((error) => {
        if (alive) pushLog("warn", `读取本地视频缓存失败：${errorText(error)}`)
      })
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setLocalVideoUrl("")
    }
  }, [renderMode, selected?.id, selected?.source, selected?.upload, pushLog])

  const videoSrc =
    renderMode === "video"
      ? selected.source === "local"
        ? localVideoUrl
        : selected.source === "bridge" && selected.filePath
          ? `${bridge.baseUrl}/media?path=${encodeURIComponent(selected.filePath)}`
          : ""
      : ""

  // Feed the selected wallpaper into the liquid glass renderer.
  useEffect(() => {
    const renderer = liquidRef.current
    const host = liquidHostRef.current
    if (!renderer || !host) return
    const useGlass = renderMode === "sim" || renderMode === "video" || renderMode === "image"
    host.style.display = useGlass ? "block" : "none"
    if (!useGlass) return
    let cancelled = false
    let retry = 0
    let relayRaf = 0
    const feed = async (): Promise<void> => {
      if (cancelled) return
      try {
        if (renderMode === "sim") {
          const source = canvasRef.current
          if (!source || source.width <= 1 || source.height <= 1) {
            retry = window.setTimeout(() => void feed(), 100)
            return
          }
          await renderer.setWallpaperCanvas?.(source)
        } else if (renderMode === "image") {
          if (!selectedThumb) return
          await renderer.setWallpaper(selectedThumb, "image")
        } else if (renderMode === "video") {
          const video = videoRef.current
          if (!video || video.readyState < 2) {
            retry = window.setTimeout(() => void feed(), 150)
            return
          }
          const relay = document.createElement("canvas")
          const paint = () => {
            if (cancelled) return
            if (video.videoWidth > 0 && video.videoHeight > 0) {
              const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight))
              const w = Math.max(2, Math.round(video.videoWidth * scale))
              const h = Math.max(2, Math.round(video.videoHeight * scale))
              if (relay.width !== w) relay.width = w
              if (relay.height !== h) relay.height = h
              try {
                relay.getContext("2d")?.drawImage(video, 0, 0, w, h)
              } catch {
                /* cross-origin video may be unreadable; raw video stays visible */
              }
            }
            relayRaf = requestAnimationFrame(paint)
          }
          paint()
          await renderer.setWallpaperCanvas?.(relay)
        }
      } catch {
        /* keep the raw wallpaper visible under the glass layer */
      }
    }
    void feed()
    return () => {
      cancelled = true
      if (retry) window.clearTimeout(retry)
      if (relayRaf) cancelAnimationFrame(relayRaf)
    }
  }, [renderMode, selected?.key, selectedThumb, videoSrc, liquidState])

  // Keep the <video> element in sync with the property panel.
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.playbackRate = wp.rate
    video.volume = Math.min(1, Math.max(0, wp.volume))
    video.muted = wp.muted
    if (playing) {
      void video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [playing, wp.rate, wp.volume, wp.muted, videoSrc])

  /* ───────── bridge web wallpaper: ask the local host to mirror the folder ───────── */
  useEffect(() => {
    if (renderMode !== "web" || selected?.source !== "bridge" || !selected.dir) {
      setBridgeWebUrl("")
      return
    }
    let alive = true
    setBridgeWebUrl("")
    fetch(`${bridge.baseUrl}/web/open?dir=${encodeURIComponent(selected.dir)}`, { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { ok?: boolean; url?: string; error?: string }) => {
        if (!alive) return
        if (!data?.ok) throw new Error(data?.error || "open failed")
        const url = new URL(data.url || "/web/index.html", `${bridge.baseUrl}/`).href
        setBridgeWebUrl(url)
        pushLog("info", `/web/open → ${url}`)
      })
      .catch((error) => {
        if (!alive) return
        setBridgeWebUrl("")
        pushLog("warn", `本机网页壁纸打开失败：${errorText(error)}`)
      })
    return () => {
      alive = false
    }
  }, [renderMode, selected?.key, selected?.source, selected?.id, selected?.dir, bridge.baseUrl, pushLog])

  /* ───────── local uploaded web wallpaper: cached files via Service Worker ───────── */
  useEffect(() => {
    if (renderMode !== "web" || selected?.source !== "local" || !selected.upload) {
      setLocalWebUrl("")
      return
    }
    let alive = true
    registerLocalServiceWorker()
      .then(async (reg) => {
        if (!alive) return
        if (!reg) throw new Error("Service Worker 不可用")
        const virtual = localVirtualUrl(`web/${selected.id}/index.html`)
        // Wait until the worker actually intercepts the virtual path before
        // pointing the iframe at it (otherwise the first navigation can race
        // activation and fall through to the host's 404/SPA fallback page).
        for (let attempt = 0; attempt < 30 && alive; attempt += 1) {
          const probe = await fetch(virtual, { cache: "no-store" }).catch(() => null)
          if (probe && probe.headers.get("x-we-local") === "1") break
          await new Promise((resolve) => window.setTimeout(resolve, 100))
        }
        if (alive) setLocalWebUrl(virtual)
      })
      .catch((error) => {
        if (alive) pushLog("warn", `本地网页壁纸加载失败：${errorText(error)}`)
      })
    return () => {
      alive = false
      setLocalWebUrl("")
    }
  }, [renderMode, selected?.id, selected?.source, selected?.upload, pushLog])

  const webSrc = renderMode === "web" ? (selected.source === "bridge" ? bridgeWebUrl : localWebUrl) : ""

  /* ───────── scene wallpapers: real WebWallGL Player (local bridge or cached upload) ───────── */
  useEffect(() => {
    if (renderMode !== "scene" || !selected) return
    let disposed = false
    const host = sceneHostRef.current
    if (!host) return
    setSceneError("")
    setSceneStatus("loading")
    const entry = selected
    let captureTimer = 0
    let captureInterval = 0
    const sampleScene = () => {
      if (disposed) return
      const canvasEl = sceneHostRef.current?.querySelector("canvas") as HTMLCanvasElement | null
      if (!canvasEl || !canvasEl.width || !canvasEl.height) return
      const sample = sampleInkFromSource(canvasEl)
      if (sample) setInkSample(sample)
      if (entry.source === "local" && !localThumbMapRef.current[entry.id]) {
        void thumbnailFromCanvas(canvasEl).then((blob) => {
          if (blob && !disposed) void saveLocalThumb(entry.id, blob)
        })
      }
    }
    const run = async () => {
      try {
        let apiBase = ""
        let sceneId = entry.id
        if (entry.source === "bridge") {
          apiBase = bridge.baseUrl
        } else if (entry.source === "local") {
          const reg = await registerLocalServiceWorker()
          if (!reg) throw new Error("Service Worker 不可用，无法读取本地场景缓存")
          apiBase = localVirtualUrl(`package/${entry.id}`)
          sceneId = "local"
        } else {
          return
        }
        const WWGL = await loadWwgl()
        if (disposed) return
        const container = sceneHostRef.current
        if (!container) return
        container.replaceChildren()
        if (!WWGL.createPlayer) throw new Error("WebWallGL Player 不可用")
        const player = WWGL.createPlayer(container, {
          apiBase,
          maxDpr: 1.5,
          maxPixels: 1600 * 900,
          maxSide: 1600,
          targetFps: 60,
          autoQuality: true,
          pauseWhenHidden: true,
          pauseOffscreen: false,
          preserveDrawingBuffer: true,
          scripts: true,
          msaa: 1,
        }) as {
          load(sceneId: string): Promise<unknown>
          on(type: string, fn: (value: unknown) => void): void
          dispose(): void
          setPaused?(value: boolean): void
        }
        playerRef.current = player
        player.on("state", (raw) => {
          if (disposed) return
          const state = raw as {
            phase?: string
            width?: number
            height?: number
            error?: unknown
            diagnostics?: { unsupported?: string[] }
          }
          if (state.phase === "ready") {
            setSceneStatus(`ready · ${state.width ?? "?"}×${state.height ?? "?"}`)
            const unsupported = state.diagnostics?.unsupported ?? []
            pushLog(
              "ok",
              `WebWallGL ready · ${entry.title} · ${state.width}×${state.height}${unsupported.length ? ` · unsupported ${unsupported.length}` : ""}`,
            )
            for (const note of unsupported.slice(0, 4)) pushLog("warn", `unsupported: ${note}`)
            if (!captureInterval) {
              captureTimer = window.setTimeout(sampleScene, 550)
              captureInterval = window.setInterval(sampleScene, 2500)
            }
          } else if (state.phase === "error") {
            const message = errorText(state.error)
            setSceneError(message)
            setSceneStatus("error")
            pushLog("warn", `WebWallGL error: ${message}`)
          } else if (state.phase) {
            setSceneStatus(state.phase)
          }
        })
        player.on("error", (raw) => {
          if (disposed) return
          const message = errorText(raw)
          setSceneError(message)
          pushLog("warn", `WebWallGL error: ${message}`)
        })
        if (!playingRef.current) player.setPaused?.(true)
        await player.load(sceneId)
      } catch (error) {
        if (!disposed) {
          const message = errorText(error)
          setSceneError(message)
          setSceneStatus("error")
          pushLog("warn", `WebWallGL 加载失败：${message}`)
        }
      }
    }
    void run()
    return () => {
      disposed = true
      if (captureTimer) window.clearTimeout(captureTimer)
      if (captureInterval) window.clearInterval(captureInterval)
      try {
        playerRef.current?.dispose?.()
      } catch {
        /* already disposed */
      }
      playerRef.current = null
      sceneHostRef.current?.replaceChildren()
    }
  }, [renderMode, selected?.key, selected?.source, selected?.id, selected?.title, bridge.baseUrl, pushLog, saveLocalThumb])

  // Pause / resume the WebWallGL scene with the preview toggle.
  useEffect(() => {
    if (renderMode !== "scene") return
    try {
      playerRef.current?.setPaused?.(!playing)
    } catch {
      /* player not ready yet */
    }
  }, [playing, renderMode, selectedKey])

  /* ───────── web wallpaper runtime: properties (incl. 音域回响 switch) + audio spectrum ───────── */
  const stopWebAudio = useCallback(() => {
    const pump = audioPumpRef.current
    audioPumpRef.current = null
    try {
      pump?.stop()
    } catch {
      /* already stopped */
    }
    setAudioState("idle")
    setAudioDetail("")
  }, [])

  const beginHostAudio = useCallback(
    async (frame: HTMLIFrameElement): Promise<boolean> => {
      const base = bridge.baseUrl
      if (!base) return false
      let probe: { ok?: boolean; running?: boolean } | null = null
      try {
        const response = await fetch(`${base}/audio/spectrum`, { cache: "no-store" })
        if (!response.ok) return false
        probe = (await response.json()) as { ok?: boolean; running?: boolean }
      } catch {
        return false
      }
      if (!probe || !(probe.ok || probe.running)) return false
      let stopped = false
      let got = false
      let pollTimer = 0
      let timeoutTimer = 0
      const controller = new AbortController()
      const pump = {
        stop: () => {
          if (stopped) return
          stopped = true
          controller.abort()
          if (pollTimer) window.clearInterval(pollTimer)
          if (timeoutTimer) window.clearTimeout(timeoutTimer)
          fetch(`${base}/audio/stop`, { cache: "no-store" }).catch(() => {})
          if (audioPumpRef.current === pump) audioPumpRef.current = null
          setAudioState((state) => (state === "live" ? "idle" : state))
        },
      }
      audioPumpRef.current = pump
      const pushBins = (raw: unknown) => {
        if (stopped) return
        const list = Array.isArray(raw) ? raw : []
        const bins = new Array<number>(128)
        for (let i = 0; i < 128; i += 1) {
          const value = Number(list[i])
          bins[i] = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
        }
        try {
          frame.contentWindow?.postMessage({ __lg: "audio", bins }, "*")
        } catch {
          /* frame gone */
        }
        if (!got) {
          got = true
          setAudioState("live")
          setAudioDetail("本机宿主频谱 · 128 bins")
          pushLog("ok", "音频响应壁纸：收到本机宿主 128 段频谱（/audio/stream）")
        }
      }
      setAudioState("requesting")
      setAudioDetail("等待本机宿主频谱…")
      const poll = () => {
        if (pollTimer || stopped) return
        pollTimer = window.setInterval(async () => {
          if (stopped) return
          try {
            const beat = (await fetch(`${base}/audio/spectrum`, { cache: "no-store" }).then((r) => r.json())) as {
              ok?: boolean
              bins?: number[]
            }
            if (beat?.ok && Array.isArray(beat.bins)) pushBins(beat.bins)
          } catch {
            /* keep polling until stopped */
          }
        }, 16)
      }
      void (async () => {
        try {
          const response = await fetch(`${base}/audio/stream`, { cache: "no-store", signal: controller.signal })
          if (!response.ok || !response.body) throw new Error(`status ${response.status}`)
          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ""
          for (;;) {
            const { value, done } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            let cut = buffer.indexOf("\n\n")
            while (cut >= 0) {
              const block = buffer.slice(0, cut)
              buffer = buffer.slice(cut + 2)
              cut = buffer.indexOf("\n\n")
              const line = block.split("\n").find((row) => row.startsWith("data: "))
              if (!line) continue
              try {
                const beat = JSON.parse(line.slice(6)) as { bins?: number[] }
                if (beat && Array.isArray(beat.bins)) pushBins(beat.bins)
              } catch {
                /* half-written frame */
              }
            }
          }
        } catch {
          /* stream ended or aborted */
        }
        if (!stopped && !got) poll()
      })()
      timeoutTimer = window.setTimeout(() => {
        if (got || stopped) return
        pump.stop()
        setAudioState("needs-user")
        setAudioDetail("本机宿主没有返回频谱（可能缺少 lg-audio.exe），请点击「启用系统音频」")
      }, 900)
      return true
    },
    [bridge.baseUrl, pushLog],
  )

  const beginCaptureAudio = useCallback(
    async (frame: HTMLIFrameElement) => {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("当前浏览器不支持 getDisplayMedia")
      setAudioState("requesting")
      setAudioDetail("请在弹窗中选择要共享的标签页 / 屏幕，并勾选「共享音频」…")
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      const tracks = stream.getAudioTracks()
      for (const track of stream.getVideoTracks()) {
        track.stop()
        stream.removeTrack(track)
      }
      if (!tracks.length) {
        for (const track of stream.getTracks()) track.stop()
        throw new Error("没有选中音频轨道（请在弹窗里勾选「共享音频」）")
      }
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) {
        for (const track of tracks) track.stop()
        throw new Error("AudioContext 不可用")
      }
      const ctx = new Ctor()
      if (ctx.state === "suspended") await ctx.resume().catch(() => {})
      const source = ctx.createMediaStreamSource(new MediaStream(tracks))
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.72
      source.connect(analyser)
      const raw = new Uint8Array(analyser.frequencyBinCount)
      const timer = window.setInterval(() => {
        analyser.getByteFrequencyData(raw)
        const bins = new Array<number>(128)
        for (let i = 0; i < 128; i += 1) bins[i] = (raw[i] ?? 0) / 255
        try {
          frame.contentWindow?.postMessage({ __lg: "audio", bins }, "*")
        } catch {
          /* frame gone */
        }
      }, 16)
      const pump = {
        stop: () => {
          window.clearInterval(timer)
          for (const track of stream.getTracks()) track.stop()
          ctx.close().catch(() => {})
          if (audioPumpRef.current === pump) audioPumpRef.current = null
        },
      }
      audioPumpRef.current = pump
      setAudioState("live")
      setAudioDetail("系统音频 · 128 bins")
      pushLog("ok", "音频响应壁纸：已启用系统音频捕获（getDisplayMedia + AnalyserNode 128 bins）")
    },
    [pushLog],
  )

  const startWebAudio = useCallback(
    async (fromUser: boolean) => {
      const frame = iframeRef.current
      if (!frame || audioPumpRef.current) return
      // A real click must open the system-audio picker immediately: never wait
      // on the host helper first (a host without lg-audio.exe would swallow the
      // gesture and leave the button doing nothing).
      if (fromUser) {
        try {
          await beginCaptureAudio(frame)
        } catch (error) {
          setAudioState("denied")
          setAudioDetail(errorText(error))
          pushLog("warn", `系统音频未启用：${errorText(error)}`)
          toast.info("未启用系统音频：继续使用内置合成谱")
        }
        return
      }
      if (bridge.status === "connected") {
        setAudioState("requesting")
        setAudioDetail("正在尝试本机宿主频谱…")
        const started = await beginHostAudio(frame)
        if (started) return
      }
      if (audioPumpRef.current) return
      setAudioState("needs-user")
      setAudioDetail("点击「启用系统音频」后送入 128 段真实频谱；未授权时使用内置合成谱")
    },
    [beginCaptureAudio, beginHostAudio, bridge.status, pushLog],
  )

  const toggleWebAudio = () => {
    if (audioPumpRef.current) {
      stopWebAudio()
      pushLog("info", "已停止系统音频，音频响应壁纸回到内置合成谱")
    } else {
      void startWebAudio(true)
    }
  }

  // Listen for the sandboxed web wallpaper asking for audio; cleanup on change/unmount.
  useEffect(() => {
    if (renderMode !== "web" || !webSrc) return
    setAudioState("idle")
    setAudioDetail("")
    const onMessage = (event: MessageEvent) => {
      const frame = iframeRef.current
      if (!frame || event.source !== frame.contentWindow) return
      const data = event.data as { __lg?: string; kind?: string; text?: string } | null
      if (!data || data.__lg !== "frame") return
      if (data.kind === "audio") {
        pushLog("info", `网页壁纸请求音频频谱（${data.text || "listener registered"}）`)
        void startWebAudio(false)
      } else if (data.kind === "surface") {
        const sample = sampleInkFromCssColor(String(data.text || ""))
        if (sample) setInkSample(sample)
      }
    }
    window.addEventListener("message", onMessage)
    return () => {
      window.removeEventListener("message", onMessage)
      stopWebAudio()
    }
  }, [renderMode, webSrc, startWebAudio, stopWebAudio, pushLog])

  // Load the web wallpaper's own property schema (bridge /web/props or cached project.json).
  useEffect(() => {
    let alive = true
    setWebPropsSchema([])
    setWebPropValues({})
    setFrameLoadedTick(0)
    if (renderMode !== "web" || !selected) return
    const applySchema = (props: WebProp[], origin: string) => {
      const values: Record<string, unknown> = {}
      for (const prop of props) if (prop.type !== "text") values[prop.key] = prop.value
      setWebPropsSchema(props)
      setWebPropValues(values)
      if (props.length) pushLog("info", `读取网页壁纸自有属性 ${props.length} 项（${origin}）`)
    }
    if (selected.source === "bridge" && selected.dir) {
      fetch(`${bridge.baseUrl}/web/props?dir=${encodeURIComponent(selected.dir)}`, { cache: "no-store" })
        .then((response) => response.json())
        .then((data: { props?: WebProp[] }) => {
          if (alive) applySchema(Array.isArray(data?.props) ? data.props : [], "/web/props")
        })
        .catch((error) => {
          if (alive) pushLog("warn", `读取网页壁纸属性失败：${errorText(error)}`)
        })
    } else if (selected.source === "local" && selected.upload?.webProps?.length) {
      applySchema(selected.upload.webProps, "project.json")
    }
    return () => {
      alive = false
    }
  }, [renderMode, selected, bridge.baseUrl, pushLog])

  // Push property edits to the iframe (shim applies them via applyUserProperties).
  useEffect(() => {
    if (renderMode !== "web" || !webSrc || webPropsSchema.length === 0) return
    try {
      iframeRef.current?.contentWindow?.postMessage({ __lg: "props", props: webPropValues }, "*")
    } catch {
      /* frame gone */
    }
  }, [renderMode, webSrc, webPropsSchema, webPropValues, frameLoadedTick])

  const lightSwitch = useMemo(() => detectLightProp(webPropValues), [webPropValues])
  const isYuyuWeb =
    renderMode === "web" &&
    selected?.type === "web" &&
    ((selected.source === "bridge" && selected.id === YUYU_WALLPAPER_ID) || lightSwitch !== null)
  const audioStatusText =
    audioState === "live"
      ? `实时频谱 · ${audioDetail}`
      : audioState === "requesting"
        ? "正在请求音频…"
        : audioState === "denied"
          ? `未启用系统音频（${audioDetail}）· 使用内置合成谱`
          : audioState === "needs-user"
            ? `${audioDetail || "点击启用系统音频"} · 当前使用内置合成谱`
            : "内置合成谱（未启用系统音频）"

  /* ───────── bridge connect / disconnect ───────── */
  const connectBridge = async (options: { baseUrl?: string; silent?: boolean } = {}) => {
    const base = ((options.baseUrl ?? bridgeUrl).trim() || DEFAULT_BRIDGE_URL).replace(/\/+$/, "")
    setBridge({ status: "connecting", baseUrl: base, items: [] })
    pushLog("info", `${options.silent ? "自动重连" : "连接"}本机宿主 ${base}/we …`)
    try {
      const response = await fetch(`${base}/we`, { cache: "no-store" })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = (await response.json()) as {
        ok?: boolean
        error?: string
        installed?: boolean
        running?: boolean
        current?: BridgeItem | null
        items?: BridgeItem[]
      }
      if (!data || data.ok === false) throw new Error(data?.error || "invalid response")
      const items = Array.isArray(data.items) ? data.items : []
      setBridge({
        status: "connected",
        baseUrl: base,
        installed: Boolean(data.installed),
        running: Boolean(data.running),
        items,
        current: data.current ?? null,
      })
      pushLog(
        "ok",
        `本机宿主已连接：installed=${Boolean(data.installed)} · items=${items.length}${data.running ? " · WE 运行中" : ""}${data.current ? ` · 当前「${data.current.title}」` : ""}`,
      )
      try {
        window.localStorage.setItem(BRIDGE_URL_KEY, base)
      } catch {
        /* storage may be blocked */
      }
      if (!options.silent) {
        toast.success(
          data.installed ? `已连接本机 Wallpaper Engine（${items.length} 项）` : "已连接本地宿主，但未检测到 Wallpaper Engine",
        )
      }
      if (data.current?.id && items.some((item) => item.id === data.current?.id)) setAppliedKey(`bridge:${data.current.id}`)
      if (items.length) {
        setSourceTab("bridge")
        setSelectedKey(`bridge:${items[0].id}`)
      }
    } catch (error) {
      const message = errorText(error)
      if (options.silent) {
        // Auto-reconnect on page load is best effort: stay disconnected quietly.
        setBridge({ status: "disconnected", baseUrl: "", items: [] })
        pushLog("info", "自动重连本机宿主失败（npm run host 可能未启动），点「连接」可手动重试")
        return
      }
      setBridge({ status: "error", baseUrl: base, items: [], error: message })
      pushLog("warn", `连接本机宿主失败：${message}（请在本机运行 DSH-Wallpaper-Engine 的 npm run host）`)
      toast.error(`连接失败：${message}`)
    }
  }

  const disconnectBridge = () => {
    try {
      window.localStorage.removeItem(BRIDGE_URL_KEY)
    } catch {
      /* storage may be blocked */
    }
    setBridge({ status: "disconnected", baseUrl: "", items: [] })
    pushLog("info", "已断开本机 Wallpaper Engine 宿主")
    if (sourceTab === "bridge") setSourceTab("demo")
    if (appliedKey.startsWith("bridge:")) setAppliedKey("demo:2481001")
  }

  // If this browser connected to a local host before, reconnect automatically on visit.
  useEffect(() => {
    let stored = ""
    try {
      stored = window.localStorage.getItem(BRIDGE_URL_KEY) || ""
    } catch {
      return
    }
    if (!stored) return
    // Migrate the old default port (8787 can fall inside a Windows excluded
    // port block) to 18787 so returning visitors keep auto-connecting.
    const migrated = stored.replace(/:8787(?=\/|$)/, ":18787")
    if (migrated !== stored) {
      stored = migrated
      try {
        window.localStorage.setItem(BRIDGE_URL_KEY, stored)
      } catch {
        /* storage may be blocked */
      }
    }
    setBridgeUrl(stored)
    void connectBridge({ baseUrl: stored, silent: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ───────── custom uploads (cached in IndexedDB, served via Service Worker) ───────── */
  const selectLocal = (id: string) => {
    setSourceTab("local")
    setSelectedKey(`local:${id}`)
  }

  const handleVideoFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const id = makeUploadId()
      await putStoredFile(id, "video", file, mimeForPath(file.name, file.type || "video/mp4"))
      const thumb = await generateVideoThumbnail(file)
      if (thumb) await putStoredFile(id, "thumbnail", thumb, "image/jpeg")
      await putUpload({ id, kind: "video", name: file.name, size: file.size, createdAt: Date.now(), files: 1 })
      await refreshUploads()
      selectLocal(id)
      pushLog("ok", `本地上传视频「${file.name}」→ IndexedDB（刷新后仍在本机）`)
      toast.success("视频已缓存到本机浏览器（IndexedDB）")
    } catch (error) {
      pushLog("warn", `视频上传失败：${errorText(error)}`)
      toast.error(`上传失败：${errorText(error)}`)
    }
  }

  const handleWebFiles = async (list: FileList | File[] | null, single: boolean) => {
    const files = Array.from(list ?? [])
    if (!files.length) return
    try {
      const id = makeUploadId()
      let name = ""
      let total = 0
      let count = 0
      if (single) {
        const file = files[0]
        await putStoredFile(id, "index.html", file, "text/html; charset=utf-8")
        name = file.name
        total = file.size
        count = 1
      } else {
        const withPaths = files.map((file) => ({
          file,
          path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
        }))
        const indexEntry = withPaths
          .filter((item) => /(^|\/)index\.html?$/i.test(item.path))
          .sort((a, b) => a.path.length - b.path.length)[0]
        if (!indexEntry) throw new Error("文件夹里没有 index.html")
        const fileName = indexEntry.path.split("/").pop() ?? "index.html"
        const rootPrefix = indexEntry.path.slice(0, indexEntry.path.length - fileName.length)
        const folderName = rootPrefix.split("/").filter(Boolean)[0] || "web wallpaper"
        for (const item of withPaths) {
          let rel = item.path
          if (rootPrefix && rel.startsWith(rootPrefix)) rel = rel.slice(rootPrefix.length)
          else if (!rootPrefix && rel.startsWith(folderName + "/")) rel = rel.slice(folderName.length + 1)
          rel = rel.replace(/^\/+/, "")
          if (!rel) continue
          await putStoredFile(id, rel, item.file, mimeForPath(rel, item.file.type))
          total += item.file.size
          count += 1
        }
        if (!(await getStoredFile(id, "index.html")) && !(await getStoredFile(id, "index.htm"))) {
          throw new Error("index.html 必须在文件夹根目录")
        }
        name = folderName
      }
      let webProps: WebProp[] | undefined
      if (!single) {
        const withPaths = files.map((file) => ({
          file,
          path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
        }))
        const projectEntry = withPaths.find((item) => /(^|\/)project\.json$/i.test(item.path))
        if (projectEntry) {
          const projectText = await projectEntry.file.text()
          const parsed = parseWebProperties(projectText)
          if (parsed.length) webProps = parsed
          try {
            const projectJson = JSON.parse(projectText) as { preview?: unknown }
            const previewName = typeof projectJson?.preview === "string" ? projectJson.preview.split("\\").join("/").toLowerCase() : ""
            if (previewName) {
              const match = withPaths.find((item) => item.path.toLowerCase().endsWith("/" + previewName) || item.path.toLowerCase() === previewName)
              if (match && (/^image\//i.test(match.file.type || "") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(match.file.name))) {
                await putStoredFile(id, "thumbnail", match.file, mimeForPath(match.file.name, match.file.type))
              }
            }
          } catch {
            /* preview is optional */
          }
        }
      }
      await putUpload({ id, kind: "web", name, size: total, createdAt: Date.now(), files: count, webProps })
      await registerLocalServiceWorker()
      await refreshUploads()
      selectLocal(id)
      pushLog("ok", `本地上传网页壁纸「${name}」· ${count} 个文件 → IndexedDB + Service Worker 沙箱镜像`)
      toast.success("网页壁纸已缓存（刷新后仍可运行）")
    } catch (error) {
      pushLog("warn", `网页壁纸上传失败：${errorText(error)}`)
      toast.error(`网页壁纸上传失败：${errorText(error)}`)
    }
  }

  const handleScenePkg = async (file: File | undefined) => {
    if (!file) return
    try {
      const record = await parseScenePkg(file)
      const id = makeUploadId()
      await putStoredFile(id, "package.pkg", file, "application/octet-stream")
      await putPackage(id, { ...record, blobKey: fileKey(id, "package.pkg") })
      await putUpload({
        id,
        kind: "scene",
        name: file.name,
        size: file.size,
        createdAt: Date.now(),
        files: 1,
        sceneTitle: record.title,
      })
      await registerLocalServiceWorker()
      await refreshUploads()
      selectLocal(id)
      pushLog("ok", `本地上传场景包「${file.name}」· ${record.entries.length} 个条目 · 已解析 scene.json`)
      toast.success("scene.pkg 已缓存到本机，正在用 WebWallGL 播放")
    } catch (error) {
      pushLog("warn", `场景包上传失败：${errorText(error)}`)
      toast.error(`场景包解析失败：${errorText(error)}`)
    }
  }

  const handleSceneDir = async (list: FileList | File[] | null) => {
    const files = Array.from(list ?? [])
    if (!files.length) return
    try {
      const withPaths = files.map((file) => ({
        file,
        path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
      }))
      const sceneEntry = withPaths
        .filter((item) => /(^|\/)scene\.json$/i.test(item.path))
        .sort((a, b) => a.path.length - b.path.length)[0]
      if (!sceneEntry) throw new Error("文件夹里没有 scene.json（散装场景）")
      const sceneJson = await sceneEntry.file.text()
      let title: string | undefined
      let parsedScene: { title?: string; project?: { title?: string } }
      try {
        parsedScene = JSON.parse(sceneJson)
      } catch {
        throw new Error("scene.json 不是合法 JSON")
      }
      title = parsedScene?.title ?? parsedScene?.project?.title
      const id = makeUploadId()
      const fileName = sceneEntry.path.split("/").pop() ?? "scene.json"
      const rootPrefix = sceneEntry.path.slice(0, sceneEntry.path.length - fileName.length)
      const folderName = rootPrefix.split("/").filter(Boolean)[0] || "scene"
      const entriesList: PackageEntry[] = []
      let total = 0
      for (const item of withPaths) {
        let rel = item.path
        if (rootPrefix && rel.startsWith(rootPrefix)) rel = rel.slice(rootPrefix.length)
        else if (!rootPrefix && rel.startsWith(folderName + "/")) rel = rel.slice(folderName.length + 1)
        rel = rel.replace(/^\/+/, "")
        if (!rel) continue
        await putStoredFile(id, rel, item.file, mimeForPath(rel, item.file.type))
        entriesList.push({ name: rel, offset: 0, size: item.file.size })
        total += item.file.size
      }
      await putPackage(id, { kind: "dir", entries: entriesList, sceneJson, title })
      await putUpload({
        id,
        kind: "scene",
        name: folderName,
        size: total,
        createdAt: Date.now(),
        files: entriesList.length,
        sceneTitle: title,
      })
      await registerLocalServiceWorker()
      await refreshUploads()
      selectLocal(id)
      pushLog("ok", `本地上传散装场景「${folderName}」· ${entriesList.length} 个文件 → IndexedDB + Service Worker`)
      toast.success("场景文件夹已缓存到本机，正在用 WebWallGL 播放")
    } catch (error) {
      pushLog("warn", `场景文件夹上传失败：${errorText(error)}`)
      toast.error(`场景文件夹上传失败：${errorText(error)}`)
    }
  }

  const removeUpload = async (upload: LocalUpload) => {
    try {
      await deleteUpload(upload.id)
      await refreshUploads()
      if (selectedKey === `local:${upload.id}`) {
        setSourceTab("demo")
        setSelectedKey("demo:2481001")
      }
      if (appliedKey === `local:${upload.id}`) setAppliedKey("demo:2481001")
      pushLog("info", `删除本地缓存「${upload.name}」`)
      toast.success("已从本机缓存删除")
    } catch (error) {
      toast.error(`删除失败：${errorText(error)}`)
    }
  }

  /* ───────── property / preset actions ───────── */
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
    const source = /"wp"\s*:/.test(importText) ? "{ wp }" : "直接参数对象"
    pushLog("ok", `导入预设成功（${source}）：${JSON.stringify(parsed)}`)
    toast.success("已导入预设参数")
  }

  /* ───────── apply (demo simulated / bridge real POST /we/apply / local simulated) ───────── */
  const applySelected = async () => {
    if (!selected) return
    if (selected.source === "bridge") {
      if (selected.type === "app") {
        pushLog("warn", `applyWeWallpaper(${selected.id}) 跳过：app 项目只能以预览图展示`)
        toast.info("应用（app）项目只能以预览图展示，无法直接应用")
        return
      }
      try {
        const response = await fetch(`${bridge.baseUrl}/we/apply`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: selected.id }),
        })
        const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; title?: string }
        if (!response.ok || data.ok === false) throw new Error(data.error || `HTTP ${response.status}`)
        setAppliedKey(selected.key)
        pushLog("ok", `POST /we/apply { id: "${selected.id}" } → 本机 Wallpaper Engine 已切换「${data.title ?? selected.title}」`)
        toast.success(`已让本机 Wallpaper Engine 切换：${data.title ?? selected.title}`)
      } catch (error) {
        const message = errorText(error)
        pushLog("warn", `POST /we/apply 失败：${message}`)
        toast.error(`切换失败：${message}`)
      }
      return
    }
    if (selected.source === "local") {
      setAppliedKey(selected.key)
      pushLog("ok", `本地缓存壁纸设为当前：${selected.title}（IndexedDB 持久化，刷新后仍在）`)
      toast.success(`已设为当前壁纸（本地缓存）：${selected.title}`)
      return
    }
    const itemMeta = TYPE_META[selected.type]
    if (selected.type === "app") {
      pushLog("warn", `applyWeWallpaper(${selected.id}) 跳过：app 项目只能以预览图展示`)
      toast.info("应用（app）项目只能以预览图展示，无法直接应用")
      return
    }
    setAppliedKey(selected.key)
    pushLog("ok", `POST /we/apply { id: "${selected.id}" } → 模拟切换「${selected.title}」· ${itemMeta.label}`)
    toast.success(`已应用（模拟）：${selected.title}`)
  }

  /* ───────── derived labels / styles ───────── */
  const modeLabel = (() => {
    if (!selected) return ""
    if (selected.source === "demo") {
      if (selected.type === "video") return "模拟示例 · Range 媒体流 streamFile() 206"
      if (selected.type === "scene") return "模拟示例 · WebWallGL 精简子集 → /wwgl/manifest"
      if (selected.type === "web") return "模拟示例 · opaque-origin 沙箱 → /web/open"
      return "模拟示例 · 仅预览图 · 无法直接应用"
    }
    if (selected.source === "bridge") {
      if (selected.type === "video") return "本机 WE · /media Range 流式播放"
      if (selected.type === "scene") return "本机 WE · WebWallGL 实时渲染（/wwgl/manifest）"
      if (selected.type === "web") return "本机 WE · /web/open 沙箱镜像"
      return "本机 WE · /we/preview 仅预览图"
    }
    if (selected.type === "video") return "本地缓存 · IndexedDB Blob URL 播放"
    if (selected.type === "scene") return "本地缓存 · Service Worker + WebWallGL"
    return "本地缓存 · Service Worker 沙箱 iframe"
  })()

  const mediaStyle: CSSProperties = {
    objectFit: wp.fit === "cover" ? "cover" : wp.fit === "contain" ? "contain" : "fill",
    imageRendering: wp.fit === "pixel" ? "pixelated" : undefined,
    transform: `translate(${wp.panX - 50}%, ${wp.panY - 50}%) scale(${wp.flipX ? -1 : 1}, ${wp.flipY ? -1 : 1})`,
    transformOrigin: "center",
  }
  const boxTransform = `translate(${wp.panX - 50}%, ${wp.panY - 50}%) scale(${wp.flipX ? -1 : 1}, ${wp.flipY ? -1 : 1})`

  const sourceError =
    renderMode === "web" && selected.source === "bridge" && !selected.dir
      ? "该项目没有可用目录"
      : ""

  /* ───────── dev-only sample payloads ───────── */
  const sampleWeState = useMemo(() => {
    if (bridge.status === "connected") {
      return JSON.stringify(
        {
          ok: true,
          source: "live local bridge",
          baseUrl: bridge.baseUrl,
          installed: bridge.installed,
          running: bridge.running,
          current: bridge.current ?? null,
          items: bridge.items.slice(0, 3),
        },
        null,
        2,
      )
    }
    return JSON.stringify(
      {
        ok: true,
        source: "simulated",
        installed: true,
        installRoot: "D:\\\\Steam\\\\steamapps\\\\common\\\\wallpaper_engine",
        roots: ["D:\\\\Steam"],
        running: true,
        steamRunning: true,
        current: {
          id: applied?.source === "demo" ? applied.id : applied?.id ?? ITEMS[0].id,
          title: applied?.title ?? ITEMS[0].title,
          type: applied?.source === "demo" ? applied.type : applied?.type ?? "video",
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
    )
  }, [applied, bridge])

  const sampleManifest = useMemo(() => {
    if (!selected || selected.type !== "scene") return null
    if (selected.source === "local") {
      return JSON.stringify(
        {
          ok: true,
          id: "local",
          scene: "(来自本地上传并缓存的 scene.json)",
          apiBase: localVirtualUrl(`package/${selected.id}`),
          note: "由 Service Worker 从 IndexedDB 返回 manifest 与按 offset/length 切片的 entry",
          entries: [{ path: "scene.json", size: 18420, type: "application/json; charset=utf-8" }],
        },
        null,
        2,
      )
    }
    return JSON.stringify(
      {
        ok: true,
        source: selected.source === "bridge" ? "live local bridge" : "simulated",
        id: selected.id,
        title: selected.title,
        ...(selected.source === "bridge" ? { apiBase: bridge.baseUrl } : { filePath: `...\\\\431960\\\\${selected.id}\\\\scene.pkg` }),
        entries: [
          { path: "scene.json", size: 18420, type: "application/json; charset=utf-8" },
          { path: "materials/particle/particle.tex", size: 1048576, type: "application/octet-stream" },
          { path: "shaders/effect.frag", size: 3120, type: "text/plain; charset=utf-8" },
        ],
      },
      null,
      2,
    )
  }, [bridge.baseUrl, selected])

  const stateSnapshot = {
    library: "dsh-wallpaper-engine@1.1.0",
    simulated: selected?.source === "demo",
    sourceTab,
    selected: selected
      ? { key: selected.key, source: selected.source, id: selected.id, title: selected.title, type: selected.type, file: selected.file }
      : null,
    appliedKey,
    wp,
    preview: {
      renderMode,
      fitNote: "uv = (screenUv - pan) * fitScale + 0.5",
      smoothing: wp.fit !== "pixel",
      playing,
      sceneStatus: renderMode === "scene" ? sceneStatus : undefined,
      sceneError: renderMode === "scene" && sceneError ? sceneError : undefined,
    },
    bridge: {
      status: bridge.status,
      baseUrl: bridge.baseUrl || bridgeUrl,
      installed: bridge.installed ?? null,
      running: bridge.running ?? null,
      items: bridge.items.length,
      error: bridge.error ?? null,
    },
    webRuntime:
      renderMode === "web"
        ? {
            audio: { state: audioState, detail: audioDetail },
            props: webPropsSchema.map((prop) => ({ key: prop.key, type: prop.type, value: webPropValues[prop.key] })),
            yuyu: isYuyuWeb,
            lightSwitch,
          }
        : null,
    localCache: {
      storage: "IndexedDB dsh-we-local",
      uploads: uploads.map((u) => ({ id: u.id, kind: u.kind, name: u.name, files: u.files, size: u.size })),
      serviceWorker: typeof navigator !== "undefined" && "serviceWorker" in navigator && navigator.serviceWorker.controller ? "active" : "not controlling yet",
    },
    presets: { count: presets.length, max: MAX_PRESETS, names: presets.map((p) => p.name) },
    elysiaCompat: { installed: true, readOnly: true, source: "config.json", groups: ["look", "playback", "glass", "library", "other"] },
  }

  return (
    <div className="flex flex-col gap-5">
      {/* ───────── local bridge + custom uploads ───────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="bridge-title">
          <header className="flex items-center justify-between gap-2">
            <h2 id="bridge-title" className="flex items-center gap-1.5 text-sm font-semibold">
              <Plug className="size-4 text-accent-text" aria-hidden="true" /> 连接本机 Wallpaper Engine
            </h2>
            <span
              data-testid="pg-bridge-status"
              className={cn(
                "rounded-full border px-2 py-0.5 font-mono text-[9.5px] tracking-[0.08em] uppercase",
                bridge.status === "connected"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : bridge.status === "error"
                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : "border-border bg-secondary text-muted-foreground",
              )}
            >
              {bridge.status === "connected"
                ? `已连接 · ${bridge.items.length} 项`
                : bridge.status === "connecting"
                  ? "连接中…"
                  : bridge.status === "error"
                    ? "连接失败"
                    : "未连接"}
            </span>
          </header>
          <div className="flex flex-wrap gap-2">
            <input
              type="url"
              value={bridgeUrl}
              onChange={(event) => setBridgeUrl(event.target.value)}
              aria-label="本机宿主地址"
              data-testid="pg-bridge-url"
              disabled={bridge.status === "connected" || bridge.status === "connecting"}
              className="h-9 min-w-[200px] flex-1 rounded-md border border-input bg-background px-3 font-mono text-[12px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-60"
            />
            {bridge.status === "connected" ? (
              <Button type="button" size="sm" variant="outline" data-testid="pg-bridge-connect" onClick={disconnectBridge}>
                <Unplug /> 断开
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                data-testid="pg-bridge-connect"
                disabled={bridge.status === "connecting"}
                onClick={() => void connectBridge()}
              >
                <Plug /> {bridge.status === "connecting" ? "连接中…" : "连接"}
              </Button>
            )}
          </div>
          <div className="rounded-lg border border-border bg-secondary/30 p-3 text-[12px] leading-relaxed">
            <p className="font-medium text-foreground">怎么用？就 3 步：</p>
            <ol className="mt-1.5 flex list-decimal flex-col gap-1.5 pl-5 text-muted-foreground marker:font-mono marker:text-[11px] marker:text-accent-text">
              <li>
                在电脑上打开 <b className="text-foreground">DSH-Wallpaper-Engine</b> 文件夹；还没有的话先看下面「第一次用」里的下载命令。
              </li>
              <li>
                在这个文件夹里打开终端（PowerShell / CMD），运行{" "}
                <span className="inline-flex flex-wrap items-center gap-1.5 align-middle" data-testid="pg-copy-host">
                  <code className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground">npm run host</code>
                  <CopyButton
                    text="npm run host"
                    ariaLabel="复制 npm run host 命令"
                    copyKey="bridge-npm-host"
                    message="已复制：npm run host"
                    size="xs"
                    variant="secondary"
                    label="复制"
                  />
                </span>
                ，看到{" "}
                <code className="rounded bg-background px-1 py-0.5 font-mono text-[11px] text-foreground">
                  host on http://127.0.0.1:18787/wallpaper-engine
                </code>{" "}
                后<b className="text-foreground">不要关那个黑窗口</b>。
              </li>
              <li>
                回到这里，地址栏不用改，点右上角黑色的 <b className="text-foreground">连接</b> 按钮。
              </li>
            </ol>
          </div>
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            为什么要这样？这个网页在浏览器里运行，出于安全不能自己打开你电脑上的程序或读取 Steam 文件夹；必须先在你电脑上启动一个“本机助手”（就是上面第
            2 步的 <code className="font-mono text-[11px]">npm run host</code>），网页再通过{" "}
            <code className="font-mono text-[11px]">http://127.0.0.1:18787</code> 跟它说话。连接后看到的壁纸库、预览图、视频和场景都来自你电脑上真实的
            Wallpaper Engine。
          </p>
          <p className="flex flex-wrap items-center gap-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
            如果你在 <b className="text-foreground">DSH-Theme-Engine 总目录</b>里（已经加过快捷脚本），也可以直接运行：
            <span className="inline-flex items-center gap-1.5" data-testid="pg-copy-wallpaper-host">
              <code className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground">npm run wallpaper:host</code>
              <CopyButton
                text="npm run wallpaper:host"
                ariaLabel="复制 npm run wallpaper:host 命令"
                copyKey="bridge-wallpaper-host"
                message="已复制：npm run wallpaper:host"
                size="xs"
                variant="secondary"
                label="复制"
              />
            </span>
          </p>
          <details className="rounded-lg border border-border bg-background/60 px-3 py-2 text-[11.5px]">
            <summary className="cursor-pointer font-medium text-foreground select-none">第一次用？点这里展开命令（均带复制按钮）</summary>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock
                code={`git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine.git
cd DSH-Wallpaper-Engine
npm run host`}
                title="PowerShell · 首次使用"
                copyKey="bridge-quickstart"
              />
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span>
                  如果 git 报 <code className="font-mono">SSL certificate</code> 错误，把第一行换成：
                </span>
                <code className="rounded bg-secondary/60 px-2 py-1 font-mono text-[10.5px] text-foreground">
                  git -c http.sslVerify=false clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine.git
                </code>
                <CopyButton
                  text="git -c http.sslVerify=false clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine.git"
                  ariaLabel="复制带 SSL 绕过参数的 git clone 命令"
                  copyKey="bridge-clone-ssl"
                  message="已复制 clone 命令"
                  size="xs"
                  variant="secondary"
                  label="复制"
                />
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                想先确认助手真的在跑：新标签页打开{" "}
                <a
                  href="http://127.0.0.1:18787/wallpaper-engine/we"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-mono text-accent-text underline-offset-2 hover:underline"
                >
                  http://127.0.0.1:18787/wallpaper-engine/we
                </a>
                ，看到一大段 JSON（里面有 <code className="font-mono">"installed": true</code>）就说明正常。
              </p>
            </div>
          </details>
          {bridge.status === "connected" ? (
            <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-2 text-[11.5px] leading-relaxed text-foreground/85">
              {bridge.installed
                ? `连接成功！读到本机 Wallpaper Engine 里 ${bridge.items.length} 个壁纸${bridge.current ? `，桌面正在用的是「${bridge.current.title}」` : ""}。切到下方「壁纸库 → 本机 WE」就能挑壁纸；点「应用选中项」会真的让 Wallpaper Engine 切换壁纸。`
                : "连上了本机助手，但没在电脑上找到 Wallpaper Engine（/we 返回 installed: false）。你仍然可以用下面的「自定义上传」。"}
            </p>
          ) : null}
          {bridge.status === "error" ? (
            <div
              className="rounded-lg border border-destructive/25 bg-destructive/[0.05] px-3 py-2 text-[11.5px] leading-relaxed text-destructive"
              data-testid="pg-bridge-error"
            >
              <p className="font-medium">连不上本机助手。</p>
              <p className="mt-1">
                {/fetch|network|failed/i.test(bridge.error || "")
                  ? "浏览器访问 http://127.0.0.1:18787 没有任何回应——最常见的原因是第 2 步的 npm run host 还没运行，或者那个黑窗口已经被关掉了。"
                  : `本机助手返回了错误：${bridge.error}`}
              </p>
              <p className="mt-1">
                请重新按上面 3 步做一遍；如果你已经开着 npm run host，检查一下端口是不是 18787（被占用时可以换端口启动，再把上面的地址改成对应端口）。
              </p>
            </div>
          ) : null}
        </section>

        <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="uploads-title">
          <header className="flex items-center justify-between gap-2">
            <h2 id="uploads-title" className="flex items-center gap-1.5 text-sm font-semibold">
              <HardDrive className="size-4 text-accent-text" aria-hidden="true" /> 自定义上传（本机缓存）
            </h2>
            <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">IndexedDB + SW</span>
          </header>
          <div className="flex flex-wrap gap-2">
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*,.mp4,.webm,.mkv,.mov,.m4v"
              style={{ display: "none" }}
              data-testid="pg-upload-video"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ""
                void handleVideoFile(file)
              }}
            />
            <Button type="button" size="sm" variant="outline" onClick={() => videoInputRef.current?.click()}>
              <Video /> 上传视频
            </Button>

            <input
              ref={webFileInputRef}
              type="file"
              accept=".html,.htm"
              style={{ display: "none" }}
              data-testid="pg-upload-web-file"
              onChange={(event) => {
                const list = event.target.files ? Array.from(event.target.files) : []
                event.target.value = ""
                void handleWebFiles(list, true)
              }}
            />
            <Button type="button" size="sm" variant="outline" onClick={() => webFileInputRef.current?.click()}>
              <FileUp /> 上传单个 HTML
            </Button>
            <input
              ref={webDirInputRef}
              type="file"
              multiple
              webkitdirectory=""
              style={{ display: "none" }}
              data-testid="pg-upload-web-dir"
              onChange={(event) => {
                const list = event.target.files ? Array.from(event.target.files) : []
                event.target.value = ""
                void handleWebFiles(list, false)
              }}
            />
            <Button type="button" size="sm" variant="outline" onClick={() => webDirInputRef.current?.click()}>
              <FolderUp /> 上传网页文件夹
            </Button>

            <input
              ref={scenePkgInputRef}
              type="file"
              accept=".pkg"
              style={{ display: "none" }}
              data-testid="pg-upload-scene-pkg"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ""
                void handleScenePkg(file)
              }}
            />
            <Button type="button" size="sm" variant="outline" onClick={() => scenePkgInputRef.current?.click()}>
              <Box /> 上传 scene.pkg
            </Button>
            <input
              ref={sceneDirInputRef}
              type="file"
              multiple
              webkitdirectory=""
              style={{ display: "none" }}
              data-testid="pg-upload-scene-dir"
              onChange={(event) => {
                const list = event.target.files ? Array.from(event.target.files) : []
                event.target.value = ""
                void handleSceneDir(list)
              }}
            />
            <Button type="button" size="sm" variant="outline" onClick={() => sceneDirInputRef.current?.click()}>
              <FolderUp /> 上传场景文件夹
            </Button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            上传的<b className="text-foreground">视频 / 网页（文件夹或单 HTML）/ 场景（scene.pkg 或含 scene.json 的文件夹）</b>
            会写入本机浏览器 IndexedDB（<code className="font-mono text-[11px]">dsh-we-local</code>），刷新后依然保留；网页与场景由 Service
            Worker 从缓存提供 <code className="font-mono text-[11px]">./__local/</code> 虚拟路径，场景用真实 WebWallGL 引擎渲染。
            数据只保存在本机当前浏览器，不会上传到任何服务器。提示：Chromium 的 Service Worker 不会拦截 opaque-origin（无{" "}
            <code className="font-mono text-[11px]">allow-same-origin</code>）子框的导航，因此本地缓存的网页壁纸使用带{" "}
            <code className="font-mono text-[11px]">allow-same-origin</code> 的 sandbox 并由垫片替换 localStorage；只上传你信任的网页文件。
          </p>
          {uploads.length > 0 ? (
            <ul className="flex flex-col gap-1.5" data-testid="pg-upload-list">
              {uploads.map((upload) => (
                <li
                  key={upload.id}
                  data-testid={`pg-upload-row-${upload.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/25 px-2.5 py-1.5"
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left text-xs hover:underline"
                    onClick={() => selectLocal(upload.id)}
                  >
                    <span className="font-mono text-[10px] text-accent-text">{upload.kind}</span>{" "}
                    <span className="font-medium">{upload.name}</span>
                    <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                      {formatBytes(upload.size)} · {upload.files} 文件
                    </span>
                  </button>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    aria-label={`删除本地缓存 ${upload.name}`}
                    data-testid={`pg-upload-delete-${upload.id}`}
                    onClick={() => void removeUpload(upload)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed border-border px-3 py-2 text-[11.5px] text-muted-foreground">
              还没有本地上传。试试上传单个 HTML、一段视频，或一个 scene.pkg；刷新页面后它们仍会出现在「本地上传」里。
            </p>
          )}
        </section>
      </div>

      {/* ───────── full-page wallpaper layer + now-playing bar ───────── */}
      {createPortal(
        <div className="we-page-wallpaper" data-testid="pg-page-wallpaper">
          <canvas
            ref={canvasRef}
            data-testid="pg-preview"
            aria-label={`全网页壁纸：${selected?.title ?? ""}（${meta.label}），当前对齐 ${wp.fit}，平移 ${wp.panX}/${wp.panY}`}
            className={cn("absolute inset-0 block h-full w-full", renderMode === "sim" ? "" : "hidden")}
          />
          {renderMode === "video" && videoSrc ? (
            <video
              key={videoSrc}
              ref={videoRef}
              data-testid="pg-video"
              src={videoSrc}
              poster={selectedThumb}
              crossOrigin={selected.source === "bridge" ? "anonymous" : undefined}
              className="absolute inset-0 h-full w-full bg-black"
              style={mediaStyle}
              loop
              playsInline
              autoPlay
              onLoadedData={(event) => {
                const video = event.currentTarget
                if (video.readyState < 2) return
                const sample = sampleInkFromSource(video, video.videoWidth, video.videoHeight)
                if (sample) setInkSample(sample)
              }}
            />
          ) : null}
          {renderMode === "image" && selectedThumb ? (
            <img
              data-testid="pg-image"
              src={selectedThumb}
              alt={`${selected?.title ?? "壁纸"} 预览图（仅预览，无法直接应用）`}
              className="absolute inset-0 h-full w-full bg-black"
              style={mediaStyle}
              onLoad={(event) => {
                const img = event.currentTarget
                const sample = sampleInkFromSource(img, img.naturalWidth, img.naturalHeight)
                if (sample) setInkSample(sample)
              }}
            />
          ) : null}
          {renderMode === "web" && webSrc ? (
            <iframe
              key={webSrc}
              ref={iframeRef}
              data-testid="pg-iframe"
              title={`网页壁纸：${selected?.title ?? ""}`}
              src={webSrc}
              onLoad={() => setFrameLoadedTick((tick) => tick + 1)}
              sandbox={
                selected?.source === "local" ? "allow-scripts allow-pointer-lock allow-same-origin" : "allow-scripts allow-pointer-lock"
              }
              className="absolute inset-0 h-full w-full border-0 bg-white"
              style={{ transform: boxTransform, transformOrigin: "center" }}
            />
          ) : null}
          {renderMode === "scene" ? (
            <div
              ref={sceneHostRef}
              data-testid="pg-scene-host"
              className="absolute inset-0 overflow-hidden"
              style={{ transform: boxTransform, transformOrigin: "center" }}
            />
          ) : null}
          <div
            ref={liquidHostRef}
            data-testid="pg-liquid-glass"
            className="pointer-events-none absolute inset-0 z-[2]"
          />
          {renderMode === "scene" && sceneStatus === "error" ? (
            <div className="absolute inset-x-4 bottom-4 z-10 mx-auto max-w-md rounded-xl border border-amber-400/30 bg-black/70 p-4 text-center text-xs text-white/85">
              <div className="mb-1 font-mono text-[10px] tracking-[0.14em] text-amber-300 uppercase">WEBWALLGL ERROR</div>
              <div className="break-words">{sceneError || "场景加载失败"}</div>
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

      {renderMode === "web" && !webSrc ? (
        <div className="rounded-xl border border-dashed border-border bg-card/80 px-4 py-3 text-xs text-muted-foreground">
          {sourceError || `正在准备网页壁纸沙箱（${selected?.source === "local" ? "Service Worker 缓存" : "本机 /web/open 镜像"}）…`}
        </div>
      ) : null}
      {renderMode === "scene" && sceneStatus && sceneStatus !== "ready" && sceneStatus !== "error" ? (
        <div className="rounded-xl border border-border bg-card/80 px-4 py-3 text-xs text-muted-foreground">
          WebWallGL 正在加载场景（{sceneStatus}）…
        </div>
      ) : null}

      <div data-testid="pg-stage" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px]", meta.cls)}>
                <TypeIcon className="size-3" aria-hidden="true" /> {meta.label}
              </span>
              <span className="rounded-full border border-border bg-secondary/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                {selected?.source === "demo" ? "示例" : selected?.source === "bridge" ? "本机 WE" : "本地缓存"} · {selected?.id}
              </span>
              {applied?.key === selected?.key ? (
                <span
                  className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-300"
                  data-testid="pg-current"
                >
                  当前壁纸
                </span>
              ) : null}
              <span className="rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 font-mono text-[9.5px] tracking-[0.08em] text-accent-text uppercase">
                全网页背景 · full page
              </span>
            </div>
            <h2 className="truncate text-lg font-semibold tracking-tight sm:text-xl">{selected?.title}</h2>
            <span className="truncate font-mono text-[10.5px] text-muted-foreground">{modeLabel}</span>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="pg-pause"
              aria-pressed={!playing}
              onClick={() => setPlaying((v) => !v)}
            >
              {playing ? <Pause /> : <Play />}
              {playing ? "暂停预览" : "恢复预览"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="pg-hide-ui"
              onClick={() => setUiHidden(true)}
              title="隐藏所有界面，只保留整页壁纸（Esc 恢复）"
            >
              <EyeOff /> 隐藏 UI
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 font-mono text-[10.5px] text-muted-foreground">
          <span data-testid="pg-props-summary">
            fit={wp.fit} · pan={wp.panX}/{wp.panY} · flip={wp.flipX ? "X" : "-"}/{wp.flipY ? "Y" : "-"} · rate={wp.rate.toFixed(2)}× ·{" "}
            {wp.muted ? "muted" : `vol=${wp.volume.toFixed(2)}`}
          </span>
          <span>
            {selected?.file} · {selected?.sizeLabel}
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* ───────── library ───────── */}
        <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-4" aria-labelledby="library-title">
          <header className="flex items-center justify-between gap-2">
            <h2 id="library-title" className="text-sm font-semibold">
              壁纸库
            </h2>
            <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
              {sourceTab === "demo" ? "SIMULATED LIBRARY" : sourceTab === "bridge" ? "LOCAL /we BRIDGE" : "INDEXEDDB CACHE"}
            </span>
          </header>
          <Segmented
            options={[
              { value: "demo", label: `模拟示例 (${sourceCounts.demo})` },
              { value: "bridge", label: `本机 WE (${sourceCounts.bridge})` },
              { value: "local", label: `本地上传 (${sourceCounts.local})` },
            ]}
            value={sourceTab}
            onChange={(value) => {
              const next = value as SourceId
              setSourceTab(next)
              const list = entries.filter((entry) => entry.source === next)
              if (list.length && !list.some((entry) => entry.key === selectedKey)) setSelectedKey(list[0].key)
            }}
            ariaLabel="壁纸来源"
            testId="pg-source"
            size="sm"
          />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题 / 标签 / 文件名 / id…"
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
          <div
            className="scrollbar-thin grid max-h-[min(72vh,760px)] auto-rows-max grid-cols-1 content-start gap-3 overflow-y-auto pr-1.5 sm:grid-cols-2"
            data-testid="pg-library"
          >
            {visibleEntries.map((entry) => {
              const itemMeta = TYPE_META[entry.type]
              const active = entry.key === selected?.key
              const isCurrent = entry.key === applied?.key
              const ItemIcon = itemMeta.icon
              const thumbSrc = thumbFor(entry)
              return (
                <button
                  key={entry.key}
                  type="button"
                  data-testid={`pg-item-${entry.id}`}
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedKey(entry.key)
                    pushLog("info", `选择 ${entry.title}（${entry.source} · ${entry.type}）`)
                  }}
                  className={cn(
                    "group flex flex-col overflow-hidden rounded-lg border bg-background text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                    active ? "border-accent ring-1 ring-accent/40" : "border-border hover:border-accent/40",
                  )}
                >
                  <span className="relative block aspect-video w-full shrink-0 overflow-hidden bg-secondary">
                    <span className="absolute inset-0 z-0 flex items-center justify-center bg-gradient-to-br from-secondary via-muted to-secondary text-muted-foreground">
                      <ItemIcon className="size-6 opacity-60" aria-hidden="true" />
                    </span>
                    {thumbSrc ? (
                      <img
                        src={thumbSrc}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="relative z-[1] block h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.035]"
                        onError={(event) => {
                          event.currentTarget.style.display = "none"
                        }}
                      />
                    ) : null}
                    <span
                      className={cn(
                        "absolute top-1.5 left-1.5 z-10 rounded-sm border px-1.5 py-0.5 font-mono text-[8.5px] uppercase backdrop-blur",
                        itemMeta.cls,
                      )}
                    >
                      {entry.type}
                    </span>
                    {isCurrent ? (
                      <span className="absolute top-1.5 right-1.5 z-10 inline-flex items-center gap-0.5 rounded-sm bg-emerald-500/85 px-1.5 py-0.5 font-mono text-[8.5px] text-white">
                        <Check className="size-2.5" aria-hidden="true" /> 当前
                      </span>
                    ) : null}
                  </span>
                  <span className="flex flex-col gap-1 px-3 py-2.5">
                    <span className="truncate text-[13.5px] font-medium">{entry.title}</span>
                    <span className="truncate font-mono text-[10.5px] text-muted-foreground">
                      {entry.id} · {entry.file}
                    </span>
                  </span>
                </button>
              )
            })}
            {filtered.length === 0 ? (
              <p className="col-span-full rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                {sourceTab === "bridge"
                  ? bridge.status === "connected"
                    ? "本机 Wallpaper Engine 库里没有匹配的项目。"
                    : "尚未连接本机宿主：在上方「连接本机 Wallpaper Engine」里点连接，或点击下方按钮运行 npm run host。"
                  : sourceTab === "local"
                    ? "还没有本地上传：在上方「自定义上传」里上传视频 / 网页 / 场景，缓存后会出现在这里。"
                    : `没有匹配「${query}」的项目。试试清空搜索或切换类型筛选。`}
              </p>
            ) : null}
          </div>
          {filtered.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span data-testid="pg-library-range">
                显示 {Math.min(visibleCount, filtered.length)} / {filtered.length} 项（当前来源共{" "}
                {entries.filter((e) => e.source === sourceTab).length} 项，缩略图按需懒加载）
              </span>
              {filtered.length > visibleEntries.length ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  data-testid="pg-load-more"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                >
                  加载更多（还有 {filtered.length - visibleEntries.length} 项）
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="font-mono text-[10.5px] text-muted-foreground">
              当前壁纸：{applied?.title ?? "—"}
            </span>
            <Button type="button" size="sm" variant="outline" data-testid="pg-apply" onClick={() => void applySelected()}>
              {selected?.source === "bridge" ? "应用选中项（真实 POST /we/apply）" : "应用选中项"}
            </Button>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            来源说明：<b>模拟示例</b>为本站自绘缩略图与模拟数据；<b>本机 WE</b> 来自本机宿主 <code className="font-mono">/we</code> 的实时响应；<b>本地上传</b>{" "}
            保存在本机 IndexedDB。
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
            <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-secondary/25 p-3" data-testid="pg-ink-panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <span aria-hidden="true" className="size-2 rotate-45 bg-accent" /> 自适应墨色检测 · ink
                </span>
                <span className="font-mono text-[10px] text-muted-foreground" data-testid="pg-ink-lum">
                  lum {activeSample.lum.toFixed(2)} · content {activeSample.content.toFixed(2)} · busy {activeSample.busy.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-md border border-border bg-background/40 px-2 py-1.5">
                  <span className="block font-mono text-[9px] tracking-[0.1em] text-muted-foreground uppercase">墨色</span>
                  <b data-testid="pg-ink-decision">{inkPolarity === "dark" ? "深色墨" : "浅色墨"}</b>
                </div>
                <div className="rounded-md border border-border bg-background/40 px-2 py-1.5">
                  <span className="block font-mono text-[9px] tracking-[0.1em] text-muted-foreground uppercase">玻璃</span>
                  <b data-testid="pg-ink-mode">{glassMode === "light" ? "浅色玻璃" : "深色玻璃"}</b>
                </div>
                <div className="rounded-md border border-border bg-background/40 px-2 py-1.5">
                  <span className="block font-mono text-[9px] tracking-[0.1em] text-muted-foreground uppercase">对比度 / 目标</span>
                  <b data-testid="pg-contrast">{inkContrast.toFixed(1)}:1 / 7:1</b>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10.5px] leading-relaxed text-muted-foreground">
                  decideInk() + glassTokens() 写入全站 --background / --card / --foreground 等变量，整页文字与玻璃随壁纸变色。
                </span>
                <Select value={inkLock} onValueChange={(value) => setInkLock(value as "auto" | "dark" | "light")}>
                  <SelectTrigger data-testid="pg-ink-lock" aria-label="墨色锁定" className="h-8 w-[132px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">自动检测</SelectItem>
                    <SelectItem value="dark">锁定深色墨</SelectItem>
                    <SelectItem value="light">锁定浅色墨</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/70 pt-2" data-testid="pg-glass-controls">
                <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                  玻璃深浅
                  <Select value={glassLock} onValueChange={(value) => setGlassLock(value as "auto" | "dark" | "light")}>
                    <SelectTrigger data-testid="pg-glass-lock" aria-label="玻璃深浅" className="h-7 w-[112px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">自动</SelectItem>
                      <SelectItem value="dark">深色玻璃</SelectItem>
                      <SelectItem value="light">浅色玻璃</SelectItem>
                    </SelectContent>
                  </Select>
                </span>
                <label className="flex min-w-[120px] flex-1 items-center gap-2 text-[10.5px] text-muted-foreground">
                  着色 {glassTint.toFixed(2)}
                  <Slider
                    aria-label="玻璃着色"
                    data-testid="pg-glass-tint"
                    className="flex-1"
                    min={0}
                    max={1}
                    step={0.05}
                    value={[glassTint]}
                    onValueChange={(next) => setGlassTint(next[0] ?? glassTint)}
                  />
                </label>
                <label className="flex min-w-[120px] flex-1 items-center gap-2 text-[10.5px] text-muted-foreground">
                  霜面 {glassVeil.toFixed(2)}
                  <Slider
                    aria-label="玻璃霜面浓度"
                    data-testid="pg-glass-veil"
                    className="flex-1"
                    min={0}
                    max={1}
                    step={0.05}
                    value={[glassVeil]}
                    onValueChange={(next) => setGlassVeil(next[0] ?? glassVeil)}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] text-muted-foreground">
                <span>
                  玻璃渲染：liquid-glass-js WebGL2 · {liquidState === "on" ? "运行中" : liquidState === "loading" ? "初始化…" : "回退静态"}
                </span>
                <span>色散/流动 0.55 · 模糊 4px</span>
              </div>
            </div>
            {renderMode === "web" ? (
              <div className="flex flex-col gap-3 rounded-lg border border-border bg-secondary/25 p-3" data-testid="pg-web-runtime">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 text-xs font-medium">
                      <AudioLines className="size-3.5 text-accent-text" aria-hidden="true" /> 音频响应网页壁纸 · 音频与自有属性
                    </span>
                    <span className="text-[11px] leading-relaxed text-muted-foreground" data-testid="pg-audio-status">
                      {audioStatusText}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant={audioState === "live" ? "outline" : "secondary"}
                    data-testid="pg-audio-toggle"
                    onClick={toggleWebAudio}
                  >
                    {audioState === "live" ? "停止系统音频" : audioState === "requesting" ? "等待授权…" : "启用系统音频"}
                  </Button>
                </div>
                {audioState !== "live" ? (
                  <p className="text-[10.5px] leading-relaxed text-muted-foreground">
                    点击「启用系统音频」后，在浏览器弹窗里选择要共享的标签页 / 屏幕，并勾选「共享音频 / Share audio」；
                    所有调用 wallpaperRegisterAudioListener 的音频响应网页壁纸都会收到 128 段频谱。未授权时使用内置合成谱。
                  </p>
                ) : null}
                {isYuyuWeb ? (
                  <div
                    data-testid="pg-yuyu-scheme"
                    className="rounded-md border border-accent/30 bg-accent/[0.06] px-2.5 py-1.5 text-[11px] leading-relaxed text-foreground/85"
                  >
                    明暗适配（适用于所有自带浅色/深色开关的网页壁纸）：
                    {lightSwitch
                      ? `检测到 ${lightSwitch.key} = ${lightSwitch.scheme === "light"} → 画面为${lightSwitch.scheme === "light" ? "浅色" : "深色"}（玻璃跟随画面取${lightSwitch.scheme === "light" ? "浅色" : "深色"}，文字取反为${lightSwitch.scheme === "light" ? "深色墨" : "浅色墨"}）`
                      : "该壁纸未声明 bool 型浅色开关（light / day / bright）"}
                  </div>
                ) : null}
                {webPropsSchema.length > 0 ? (
                  <div className="flex flex-col gap-2" data-testid="pg-web-props">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
                        WEB WALLPAPER PROPS · {webPropsSchema.length}
                      </span>
                      <span className="font-mono text-[9px] text-muted-foreground">滚动查看 ↕</span>
                    </div>
                    <div className="scrollbar-thin flex max-h-[clamp(200px,38vh,360px)] flex-col gap-2.5 overflow-y-auto rounded-md border border-border/70 bg-background/30 p-2 pr-2.5">
                    {webPropsSchema.map((prop) => {
                      if (prop.type === "text") {
                        return (
                          <p key={prop.key} className="text-[11px] leading-relaxed text-muted-foreground">
                            {prop.text}
                          </p>
                        );
                      }
                      if (prop.type === "bool") {
                        return (
                          <label
                            key={prop.key}
                            className="flex items-center justify-between gap-3 rounded-md border border-border bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground"
                          >
                            <span>{prop.text}</span>
                            <Switch
                              aria-label={prop.text}
                              data-testid={`pg-webprop-${prop.key}`}
                              checked={Boolean(webPropValues[prop.key])}
                              onCheckedChange={(v) => setWebPropValues((prev) => ({ ...prev, [prop.key]: v }))}
                            />
                          </label>
                        );
                      }
                      if (prop.type === "slider") {
                        const value = Number(webPropValues[prop.key] ?? prop.min ?? 0)
                        return (
                          <RangeField
                            key={prop.key}
                            label={prop.text}
                            value={value}
                            min={prop.min ?? 0}
                            max={prop.max ?? 1}
                            step={prop.step ?? 0.01}
                            display={value.toFixed(2)}
                            onChange={(v) => setWebPropValues((prev) => ({ ...prev, [prop.key]: v }))}
                            testId={`pg-webprop-${prop.key}`}
                          />
                        );
                      }
                      if (prop.type === "combo") {
                        return (
                          <div key={prop.key} className="flex flex-col gap-1.5">
                            <span className="text-xs text-muted-foreground">{prop.text}</span>
                            <Select
                              value={String(webPropValues[prop.key] ?? "")}
                              onValueChange={(v) => setWebPropValues((prev) => ({ ...prev, [prop.key]: v }))}
                            >
                              <SelectTrigger data-testid={`pg-webprop-${prop.key}`} aria-label={prop.text}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {(prop.options ?? []).map((option, index) => (
                                  <SelectItem key={`${String(option.value)}-${index}`} value={String(option.value)}>
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        );
                      }
                      if (prop.type === "color") {
                        return (
                          <label key={prop.key} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                            <span>{prop.text}</span>
                            <input
                              type="color"
                              aria-label={prop.text}
                              data-testid={`pg-webprop-${prop.key}`}
                              value={weColorToHex(webPropValues[prop.key])}
                              onChange={(event) =>
                                setWebPropValues((prev) => ({ ...prev, [prop.key]: hexToWeColor(event.target.value) }))
                              }
                              className="h-7 w-12 cursor-pointer rounded border border-border bg-transparent"
                            />
                          </label>
                        );
                      }
                      return null;
                    })}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    该网页壁纸没有声明 project.json 属性；也可以在播放音频时点「启用系统音频」，把声音变成 128 段频谱送给它。
                  </p>
                )}
              </div>
            ) : null}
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
                示例画布按插件 UV 语义重绘：<code className="font-mono">uv = (screenUv − pan) × fitScale + 0.5</code>；真实
                视频 / 网页 / 场景同样吃这套属性。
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
                <h2 className="text-sm font-semibold">操作 / 联动日志</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">EVENT LOG</span>
              </header>
              <div
                data-testid="pg-guard-log"
                role="log"
                aria-live="polite"
                className="scrollbar-thin flex max-h-[240px] min-h-[160px] flex-col gap-1 overflow-y-auto rounded-lg border border-white/10 bg-code p-3 font-mono text-[11px] leading-relaxed"
              >
                {logs.length === 0 ? (
                  <span className="text-white/40">等待操作（选择壁纸 / 连接本机 / 上传 / 应用 / 改属性）…</span>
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
                连接本机宿主、WebWallGL 场景状态、Service Worker / IndexedDB 缓存与操作语义都会记录在这里。
              </p>
            </section>

            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">state / props JSON</h2>
                <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">useMode().isDev</span>
              </header>
              <div data-testid="pg-state-json">
                <CodeBlock code={JSON.stringify(stateSnapshot, null, 2)} title="state.json" copyKey="pg-state-json" maxHeight={320} />
              </div>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">GET /wallpaper-engine/we</h2>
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
                  当前选中项目是「{meta.label}」，不经过 WebWallGL。选择一个 <code className="font-mono">场景 scene</code>{" "}
                  项目（模拟示例 / 本机 WE / 本地上传的 scene.pkg 或场景文件夹）可查看 /wwgl/manifest 的条目表示例与 unsupported
                  preflight 报告。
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
