import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { StatReadout } from "@/components/common/StatReadout"
import { setLabParams } from "@/lib/lab-store"
import { cn } from "@/lib/utils"

type WinId = "A" | "B"
interface Rect {
  x: number
  y: number
  w: number
  h: number
}
type Windows = Record<WinId, Rect>

const STAGE_H = 340
const CAPTURE_FPS = 8 // 模拟：每个活动窗口 8 fps 捕获（与插件流式捕获上限一致）
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

function covers(outer: Rect, inner: Rect): boolean {
  return (
    outer.x <= inner.x + 0.5 &&
    outer.y <= inner.y + 0.5 &&
    outer.x + outer.w >= inner.x + inner.w - 0.5 &&
    outer.y + outer.h >= inner.y + inner.h - 0.5
  )
}

function WindowChrome({
  id,
  rect,
  occluded,
  active,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onKeyDown,
  className,
}: {
  id: WinId
  rect: Rect
  occluded: boolean
  active: boolean
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  className?: string
}) {
  return (
    <div
      data-testid={`occ-window-${id}`}
      data-occluded={occluded ? "true" : "false"}
      role="group"
      tabIndex={0}
      aria-label={`可拖动窗口 ${id}${id === "A" ? "（编辑器）" : "（浏览器，位于上层）"}：方向键移动${
        occluded ? "；当前被完全遮挡，已跳过捕获" : "；当前参与捕获"
      }`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
      className={cn(
        "absolute flex touch-none flex-col overflow-hidden rounded-xl border shadow-lg outline-none select-none focus-visible:ring-2 focus-visible:ring-cyan-300/90",
        occluded
          ? "cursor-grab border-dashed border-amber-300/60 bg-amber-950/50"
          : "cursor-grab border-white/15 bg-[#0e131b]/95 active:cursor-grabbing",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-2 border-b px-2.5 py-1.5 font-mono text-[10px]",
          occluded ? "border-amber-300/25 text-amber-100" : "border-white/10 text-white/80",
        )}
      >
        <span className="truncate">
          {id} · {id === "A" ? "编辑器" : "浏览器"}
        </span>
        <span
          className={cn(
            "shrink-0 rounded-sm px-1 py-0.5 text-[9px] tracking-[0.08em] uppercase",
            occluded ? "bg-amber-400/25 text-amber-50" : "bg-cyan-400/20 text-cyan-100",
          )}
        >
          {occluded ? "静态复用" : active ? "8 fps 捕获" : "活动"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2.5">
        <div className="flex gap-1" aria-hidden="true">
          {[18, 26, 14, 22, 12].map((w, i) => (
            <span
              key={i}
              className={cn("h-1.5 rounded-full", occluded ? "bg-amber-200/30" : "bg-cyan-300/50")}
              style={{ width: w }}
            />
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-1.5" aria-hidden="true">
          {[86, 72, 92, 64, 80].map((w, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 rounded-full",
                occluded
                  ? "bg-amber-100/15"
                  : "motion-safe:animate-pulse bg-white/15 [animation-delay:var(--d)]",
              )}
              style={{ width: `${w}%`, ["--d" as string]: `${i * 140}ms` }}
            />
          ))}
        </div>
        {occluded ? (
          <span className="font-mono text-[9px] leading-snug text-amber-100/80">
            被 B 完全遮挡 → 跳过捕获，沿用上一帧静态画面
          </span>
        ) : (
          <span className="font-mono text-[9px] leading-snug text-white/45">
            画面持续变化 → 每 tick 合成 + 编码
          </span>
        )}
      </div>
    </div>
  )
}

export function OcclusionLab() {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ w: 0, h: STAGE_H })
  const [windows, setWindows] = useState<Windows | null>(null)
  const dragRef = useRef<{ id: WinId; dx: number; dy: number } | null>(null)
  const [counters, setCounters] = useState({ baseline: 0, actual: 0, seconds: 0 })

  // Stage measuring + initial window layout
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const layout = (W: number, H: number, prev: Windows | null): Windows => {
      if (!prev) {
        const wa = clamp(W * 0.3, 132, 216)
        const ha = clamp(H * 0.42, 104, 140)
        const wb = clamp(W * 0.34, 150, 244)
        const hb = clamp(H * 0.46, 112, 156)
        return {
          A: { x: Math.round(W * 0.06), y: Math.round(H - ha - 22), w: Math.round(wa), h: Math.round(ha) },
          B: { x: Math.round(W * 0.36), y: 26, w: Math.round(wb), h: Math.round(hb) },
        }
      }
      const fix = (r: Rect): Rect => ({
        ...r,
        x: clamp(r.x, 0, Math.max(0, W - r.w)),
        y: clamp(r.y, 0, Math.max(0, H - r.h)),
      })
      return { A: fix(prev.A), B: fix(prev.B) }
    }
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth
      const h = el.clientHeight || STAGE_H
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
      setWindows((prev) => layout(w, h, prev))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const occluded = Boolean(windows && covers(windows.B, windows.A))
  const occludedRef = useRef(occluded)
  occludedRef.current = occluded

  // Simulated capture counters (4 ticks per second)
  useEffect(() => {
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.5, (now - last) / 1000)
      last = now
      if (document.hidden) return
      const activeWindows = occludedRef.current ? 1 : 2
      setCounters((prev) => ({
        baseline: prev.baseline + 2 * CAPTURE_FPS * dt,
        actual: prev.actual + activeWindows * CAPTURE_FPS * dt,
        seconds: prev.seconds + dt,
      }))
    }, 250)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    setLabParams("occlusion", {
      windowA: windows?.A ?? null,
      windowB: windows?.B ?? null,
      fullyOccluded: occluded,
      activeCaptureWindows: occluded ? 1 : 2,
      captureFpsPerWindow: CAPTURE_FPS,
      simulatedSeconds: Number(counters.seconds.toFixed(1)),
      baselineCaptures: Math.round(counters.baseline),
      actualCaptures: Math.round(counters.actual),
    })
  }, [windows, occluded, counters])

  const onPointerDown = (id: WinId) => (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!windows) return
    const stage = stageRef.current?.getBoundingClientRect()
    if (!stage) return
    if (event.pointerType === "mouse" && event.button !== 0) return
    const rect = windows[id]
    dragRef.current = { id, dx: event.clientX - stage.left - rect.x, dy: event.clientY - stage.top - rect.y }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const stage = stageRef.current?.getBoundingClientRect()
    if (!drag || !stage) return
    const px = event.clientX - stage.left - drag.dx
    const py = event.clientY - stage.top - drag.dy
    setWindows((prev) => {
      if (!prev) return prev
      const r = prev[drag.id]
      return {
        ...prev,
        [drag.id]: {
          ...r,
          x: Math.round(clamp(px, 0, Math.max(0, stage.width - r.w))),
          y: Math.round(clamp(py, 0, Math.max(0, stage.height - r.h))),
        },
      }
    })
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    dragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* ignore */
    }
  }

  const onKeyDown = (id: WinId) => (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 24 : 10
    let dx = 0
    let dy = 0
    if (event.key === "ArrowLeft") dx = -step
    else if (event.key === "ArrowRight") dx = step
    else if (event.key === "ArrowUp") dy = -step
    else if (event.key === "ArrowDown") dy = step
    else return
    event.preventDefault()
    setWindows((prev) => {
      if (!prev) return prev
      const r = prev[id]
      return {
        ...prev,
        [id]: {
          ...r,
          x: clamp(r.x + dx, 0, Math.max(0, size.w - r.w)),
          y: clamp(r.y + dy, 0, Math.max(0, size.h - r.h)),
        },
      }
    })
  }

  const snapCover = () => {
    setWindows((prev) => {
      if (!prev) return prev
      // place B centered over A, if B is smaller keep it inside A's bounds — enlarge isn't needed as B >= A by layout
      const a = prev.A
      const b = prev.B
      const x = clamp(a.x + (a.w - b.w) / 2, 0, Math.max(0, size.w - b.w))
      const y = clamp(a.y + (a.h - b.h) / 2, 0, Math.max(0, size.h - b.h))
      return { ...prev, B: { ...b, x: Math.round(x), y: Math.round(y) } }
    })
  }

  const saved = counters.baseline - counters.actual
  const savedPct = counters.baseline > 0 ? (saved / counters.baseline) * 100 : 0

  return (
    <ExperimentCard
      id="occlusion"
      index="04"
      title="被遮挡窗口合成实验"
      mono="OCCLUSION COMPOSITE"
      principle="位于 DSH 下方的窗口若被另一个窗口完全盖住，就改用上一帧静态画面 / 降频捕获——眼睛看不见的变化，没必要重新合成与编码。"
      conclusion="桌面与窗口只在画面真的变化时才发布新帧：16×16 亮度指纹不变就零编码、零重绘；被完全遮挡的窗口直接跳过捕获。"
      dev={{
        formula: [
          "captureRate = 8 fps（流式循环，正常）",
          "activeWindows = 2 − (B 完全覆盖 A ? 1 : 0)",
          "actual   = activeWindows × captureRate × t",
          "baseline = 2 × captureRate × t",
          "saved    = baseline − actual",
        ].join("\n"),
        pseudocode: [
          "每 tick：",
          "  排掉帧池里的排队帧",
          "  for win in windowsBelowDSH (z-order 从底到顶):",
          "    if win 可见且未被完全遮挡: 合成进画布",
          "  fingerprint16x16 = luminanceGrid(composite)",
          "  if fingerprint == previous: return        // 不编码、不发布",
          "  jpeg = encode(composite, q82); publish({\"event\":\"frame\", ...})",
          "",
          "宿主：probe 每 1.1 s 比较窗口几何指纹；流式失败进入冷却 30 s → 60 s → … → 10 min",
        ].join("\n"),
        sources: ["host/helper.js", "tools/capture/lg-capture.cpp", "README.md"],
        notes: [
          "本实验用「每个活动窗口 8 fps」计数来量化节省，属于示意模型；真实插件以合成结果 16×16 亮度指纹判断是否发布。",
          "把窗口 B 拖到完全盖住窗口 A（可用「让 B 对齐覆盖 A」按钮），观察 A 变为静态复用。",
        ],
      }}
      readout={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="occlusion-readout">
          <StatReadout
            label="活动捕获窗口"
            value={`${occluded ? 1 : 2} / 2`}
            hint={occluded ? "A 被完全遮挡，跳过捕获" : "两个窗口都参与合成"}
            tone="accent"
          />
          <StatReadout
            label="模拟捕获次数"
            value={`${Math.round(counters.actual)} / ${Math.round(counters.baseline)}`}
            hint={`已模拟 ${counters.seconds.toFixed(1)} s · 实际 / 基线`}
          />
          <StatReadout label="节省的捕获" value={Math.round(saved)} hint={`≈ 每分钟 ${occluded ? CAPTURE_FPS * 60 : 0} 次（模拟）`} tone="accent" />
          <StatReadout label="节省比例" value={`${savedPct.toFixed(0)}%`} hint="基线 = 2 窗口 × 8 fps" />
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div
          ref={stageRef}
          data-testid="occ-stage"
          className="relative h-[340px] w-full overflow-hidden rounded-xl border border-border"
          style={{
            background:
              "radial-gradient(80% 90% at 15% 15%, #0e7490 0%, transparent 55%), radial-gradient(70% 80% at 90% 85%, #1e293b 0%, transparent 60%), linear-gradient(140deg, #0b1220 0%, #111c2c 50%, #0a0f18 100%)",
          }}
        >
          <div aria-hidden="true" className="bg-grid absolute inset-0 opacity-40" />
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1 font-mono text-[10px] text-white/70">
            <span className="rounded-md border border-white/10 bg-black/35 px-2 py-1 backdrop-blur-sm">
              DESKTOP · 位于 DSH 之下的应用窗口（模拟）
            </span>
            <span>z-order：A（下） → B（上）</span>
          </div>

          {windows ? (
            <>
              <WindowChrome
                id="A"
                rect={windows.A}
                occluded={occluded}
                active={!occluded}
                onPointerDown={onPointerDown("A")}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onKeyDown={onKeyDown("A")}
              />
              <WindowChrome
                id="B"
                rect={windows.B}
                occluded={false}
                active
                onPointerDown={onPointerDown("B")}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onKeyDown={onKeyDown("B")}
              />
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs leading-relaxed text-muted-foreground">
            拖动 A / B 两个窗口（聚焦后可用方向键）：B 在上层。当 B 完全覆盖 A 时，A 自动切换为静态复用并停止计入捕获次数。
          </p>
          <button
            type="button"
            onClick={snapCover}
            className="rounded-md border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-accent/50 hover:text-foreground"
          >
            让 B 对齐覆盖 A
          </button>
        </div>
      </div>
    </ExperimentCard>
  )
}
