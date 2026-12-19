import { useEffect, useMemo, useRef, useState } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { Segmented } from "@/components/common/Segmented"
import { StatReadout } from "@/components/common/StatReadout"
import { Slider } from "@/components/ui/slider"
import { setLabParams } from "@/lib/lab-store"
import { cn } from "@/lib/utils"

interface GuardStep {
  level: number
  scale: number
  blurLevels: number
  captureFactor: number
  label: string
}

const GUARD: GuardStep[] = [
  { level: 0, scale: 1, blurLevels: 3, captureFactor: 1, label: "L0 全速" },
  { level: 1, scale: 0.8, blurLevels: 3, captureFactor: 1, label: "L1 渲染缩放 0.80" },
  { level: 2, scale: 0.65, blurLevels: 2, captureFactor: 0.85, label: "L2 缩放 0.65 · 模糊 -1 级 · 采集降频" },
  { level: 3, scale: 0.5, blurLevels: 1, captureFactor: 0.6, label: "L3 缩放 0.50 · 隔帧采样 · 采集降频" },
]

interface FrameParts {
  budget: number
  capture: number
  upload: number
  shader: number
  composite: number
  present: number
  total: number
}

function computeFrame(hz: number, captureMs: number, resScale: number, windows: number, levelIdx: number): FrameParts {
  const g = GUARD[levelIdx]
  const budget = 1000 / hz
  const capture = (captureMs + windows * 1.8) * g.captureFactor
  const r = resScale * g.scale
  const upload = 0.45 + 0.85 * r
  const shader = (1.85 + 3.6 * r * r) * (0.85 + g.blurLevels * 0.1)
  const composite = 0.55 + 0.45 * windows + 0.35 * r
  const present = 0.25
  const total = capture + upload + shader + composite + present
  return { budget, capture, upload, shader, composite, present, total }
}

interface HistoryPoint {
  tick: number
  frameMs: number
  budget: number
  level: number
}

interface LogLine {
  id: number
  tone: "info" | "down" | "up" | "warn"
  text: string
}

const STAGE_META = [
  { key: "capture", label: "Capture", color: "bg-foreground/45" },
  { key: "upload", label: "Upload", color: "bg-foreground/25" },
  { key: "shader", label: "Shader", color: "bg-accent" },
  { key: "composite", label: "Composite", color: "bg-accent/55" },
  { key: "present", label: "Present", color: "bg-muted-foreground/40" },
] as const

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

export function FrameGuardLab() {
  const [hz, setHz] = useState<"60" | "120">("60")
  const [captureMs, setCaptureMs] = useState(4)
  const [resScale, setResScale] = useState(1)
  const [windows, setWindows] = useState(1)
  const [level, setLevel] = useState(0)
  const [history, setHistory] = useState<HistoryPoint[]>([])
  const [logs, setLogs] = useState<LogLine[]>([])

  const inputsRef = useRef({ hz: 60, captureMs: 4, resScale: 1, windows: 1 })
  inputsRef.current = { hz: Number(hz), captureMs, resScale, windows }
  const levelRef = useRef(0)
  const streakRef = useRef({ over: 0, ok: 0, warned: false })
  const tickRef = useRef(0)
  const logIdRef = useRef(0)

  const pushLog = (tone: LogLine["tone"], text: string) => {
    const id = ++logIdRef.current
    setLogs((prev) => [{ id, tone, text }, ...prev].slice(0, 10))
  }

  const current = useMemo(
    () => computeFrame(Number(hz), captureMs, resScale, windows, level),
    [hz, captureMs, resScale, windows, level],
  )

  // Reset the guard whenever an input changes; the timeline restarts from L0.
  useEffect(() => {
    levelRef.current = 0
    setLevel(0)
    streakRef.current = { over: 0, ok: 0, warned: false }
    tickRef.current = 0
    const first = computeFrame(Number(hz), captureMs, resScale, windows, 0)
    setHistory([{ tick: 0, frameMs: Number(first.total.toFixed(2)), budget: first.budget, level: 0 }])
    const initialTone: LogLine["tone"] = first.total > first.budget * 1.15 ? "warn" : "info"
    const id = ++logIdRef.current
    setLogs([
      {
        id,
        tone: initialTone,
        text: `输入更新 → 守卫重置为 L0：帧时间 ${first.total.toFixed(1)} ms / 预算 ${first.budget.toFixed(1)} ms${
          first.total > first.budget * 1.15 ? "（已超预算×1.15，开始累计）" : "（预算内）"
        }`,
      },
    ])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hz, captureMs, resScale, windows])

  // Simulated guard loop: one tick every 240 ms.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden) return
      const inp = inputsRef.current
      const lvl = levelRef.current
      const frame = computeFrame(inp.hz, inp.captureMs, inp.resScale, inp.windows, lvl)
      const budget = frame.budget
      const tick = ++tickRef.current
      let nextLvl = lvl
      const streak = streakRef.current

      const over = frame.total > budget * 1.15
      if (over) {
        streak.ok = 0
        streak.over += 1
        if (streak.over >= 2 && lvl < GUARD.length - 1) {
          nextLvl = lvl + 1
          streak.over = 0
          streak.warned = false
          const next = computeFrame(inp.hz, inp.captureMs, inp.resScale, inp.windows, nextLvl)
          pushLog(
            "down",
            `连续 ${2} 个慢帧：平均帧时间 ${frame.total.toFixed(1)} ms > 预算 ${budget.toFixed(1)} ms × 1.15 → 模拟降档 ${GUARD[nextLvl].label}（降档后约 ${next.total.toFixed(1)} ms）`,
          )
        } else if (lvl === GUARD.length - 1 && !streak.warned) {
          streak.warned = true
          pushLog(
            "warn",
            `已达最低档位 L3，帧时间 ${frame.total.toFixed(1)} ms 仍超预算 → L5 逃生舱保持待命（真实渲染器 onFault("lost") 切静态半透明遮罩）`,
          )
        }
      } else {
        streak.over = 0
        if (lvl > 0 && frame.total < budget * 0.7) {
          streak.ok += 1
          if (streak.ok >= 8) {
            nextLvl = lvl - 1
            streak.ok = 0
            pushLog("up", `连续 300 个流畅帧达标且余量充足 → 升回 ${GUARD[nextLvl].label}`)
          }
        } else {
          streak.ok = 0
        }
      }

      if (nextLvl !== lvl) {
        levelRef.current = nextLvl
        setLevel(nextLvl)
      }
      setHistory((prev) => {
        const next = [...prev, { tick, frameMs: Number(frame.total.toFixed(2)), budget, level: lvl }]
        return next.length > 40 ? next.slice(next.length - 40) : next
      })
    }, 240)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setLabParams("frame-guard", {
      refreshHz: Number(hz),
      captureMs,
      resolutionScale: resScale,
      occludedWindows: windows,
      guardLevel: level,
      guardLabel: GUARD[level].label,
      frameMs: Number(current.total.toFixed(2)),
      budgetMs: Number(current.budget.toFixed(2)),
    })
  }, [hz, captureMs, resScale, windows, level, current])

  const budget = current.budget
  const total = current.total
  const over = total > budget * 1.15
  const near = !over && total > budget
  const barMax = Math.max(total, budget * 1.25, 0.01)
  const status = over ? "超出预算 ×1.15 → 守卫介入" : near ? "接近预算（容差内）" : "预算内"
  const g = GUARD[level]

  return (
    <ExperimentCard
      id="frame-guard"
      index="03"
      title="帧管线与性能守卫实验"
      mono="FRAME PIPELINE & GUARD"
      principle="一帧由采集、上传、着色、合成、呈现五段耗时组成；当平均帧时间连续超过预算时，守卫逐级降低渲染分辨率、模糊级数与采集频率。"
      conclusion="预算由刷新率决定：60 Hz 只有 16.7 ms，120 Hz 只有 8.3 ms；与其把所有画质拉满，不如让动态分辨率与采集降频兜住底线。"
      dev={{
        formula: [
          "budget      = 1000 / refreshHz              // 60 Hz → 16.67 ms, 120 Hz → 8.33 ms",
          "frameTotal  = capture + upload + shader + composite + present",
          "  capture   = (captureMs + occludedWindows × 1.8) × captureFactor",
          "  upload    = 0.45 + 0.85·r        r = resolutionScale × guard.scale",
          "  shader    = (1.85 + 3.6·r²) × (0.85 + 0.1·blurLevels)",
          "  composite = 0.55 + 0.45·windows + 0.35·r",
          "downgrade when  frameTotal > budget × 1.15  (连续 2 个 tick)",
          "upgrade   when  frameTotal < budget × 0.70  (连续 8 个 tick)",
        ].join("\n"),
        pseudocode: [
          "guardLevels = [L0 scale 1.0, L1 scale 0.8, L2 scale 0.65/blur-1, L3 scale 0.5/skip1/capture 0.6]",
          "each tick:",
          "  frame = simulate(level)",
          "  if frame.total > frame.budget × 1.15: overStreak++; okStreak = 0",
          "    if overStreak >= 2 and level < 3: level++; emit('降档')",
          "  else if level > 0 and frame.total < budget × 0.70: okStreak++",
          "    if okStreak >= 8: level--; emit('升回')",
          "real plugin: 10 个慢帧降一级，300 个流畅帧升一级；超预算 5 s 证据式回滚到安全档",
        ].join("\n"),
        sources: ["src/webgl.js adapt() / armIdle()", "src/guard.js attachWindowGuard / createBudgetGuard", "src/config.js SCALES / PRESETS"],
        notes: [
          "本实验的耗时公式是为演示构造的模拟模型，不是库实测数据；直观对应 src/webgl.js 的五层保护与动态分辨率 1.0 → 0.8 → 0.65 → 0.5。",
          "时间线每 240 ms 推进一格，最多保留 40 格。",
        ],
      }}
      readout={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="frame-readout">
          <StatReadout
            label="当前帧时间"
            value={total.toFixed(1)}
            unit="ms"
            hint={`预算 ${budget.toFixed(1)} ms`}
            tone={over ? "warn" : "accent"}
          />
          <StatReadout label="守卫档位" value={`L${level}`} hint={g.label} />
          <StatReadout label="渲染缩放" value={g.scale.toFixed(2)} hint={`模糊 ${g.blurLevels} 级`} />
          <StatReadout label="状态" value={status} hint={`${hz} Hz · ${windows} 个遮挡窗口`} tone={over ? "warn" : "default"} />
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <div className="flex flex-col gap-4">
          {/* stacked stage bar */}
          <div className="rounded-xl border border-border bg-secondary/25 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                单帧耗时组成 · 模拟
              </span>
              <span
                data-testid="frame-status"
                className={cn(
                  "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                  over
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : near
                      ? "border-border text-muted-foreground"
                      : "border-accent/40 bg-accent/10 text-accent-text",
                )}
              >
                {status}
              </span>
            </div>
            <div className="relative h-7 overflow-hidden rounded-md bg-background">
              <div className="flex h-full">
                {STAGE_META.map(({ key, color }) => {
                  const value = current[key]
                  return (
                    <div
                      key={key}
                      className={cn("h-full transition-[width] duration-200 ease-out", color)}
                      style={{ width: `${(value / barMax) * 100}%` }}
                      title={`${key}: ${value.toFixed(2)} ms`}
                    />
                  )
                })}
              </div>
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-px bg-destructive"
                style={{ left: `${(budget / barMax) * 100}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11px] sm:grid-cols-3">
              {STAGE_META.map(({ key, label }) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="tabular-nums">{current[key].toFixed(2)} ms</span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 border-t border-border pt-1 font-semibold sm:col-span-3">
                <span>合计 / 预算</span>
                <span className={cn("tabular-nums", over && "text-amber-600 dark:text-amber-400")}>
                  {total.toFixed(2)} / {budget.toFixed(2)} ms
                </span>
              </div>
            </div>
          </div>

          {/* timeline */}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                守卫时间线 · 帧时间 (ms) 与预算线
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">tick {history.length ? history[history.length - 1].tick : 0}</span>
            </div>
            <div className="h-[210px] w-full" data-testid="frame-chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 8, right: 14, bottom: 0, left: -10 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
                  <XAxis
                    dataKey="tick"
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}
                    stroke="var(--border)"
                    minTickGap={16}
                  />
                  <YAxis
                    domain={[0, (dataMax: number) => Math.max(Math.ceil(dataMax * 1.15), Math.ceil(budget * 1.5))]}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}
                    stroke="var(--border)"
                    width={58}
                    unit="ms"
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      fontSize: 12,
                      color: "var(--popover-foreground)",
                    }}
                    formatter={(value: unknown) => [`${Number(value).toFixed(2)} ms`, "帧时间"]}
                    labelFormatter={(label: unknown) => `tick ${String(label)}`}
                  />
                  <ReferenceLine
                    y={budget}
                    stroke="var(--destructive)"
                    strokeDasharray="4 4"
                    label={{
                      value: `预算 ${budget.toFixed(1)} ms`,
                      position: "insideTopRight",
                      fontSize: 10,
                      fill: "var(--destructive)",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="frameMs"
                    name="帧时间"
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-secondary/25 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">刷新率 / 预算</span>
              <Segmented
                ariaLabel="刷新率"
                testId="frame-hz"
                size="sm"
                className="w-[150px]"
                value={hz}
                onChange={setHz}
                options={[
                  { value: "60", label: "60 Hz · 16.7" },
                  { value: "120", label: "120 Hz · 8.3" },
                ]}
              />
            </div>
            <SliderRow
              label="采集耗时 captureMs"
              testId="frame-capture"
              value={captureMs}
              min={0}
              max={16}
              step={0.5}
              display={`${captureMs.toFixed(1)} ms`}
              onChange={setCaptureMs}
            />
            <SliderRow
              label="渲染分辨率倍率"
              testId="frame-res"
              value={resScale}
              min={0.5}
              max={1.5}
              step={0.05}
              display={`${resScale.toFixed(2)}×`}
              onChange={setResScale}
            />
            <SliderRow
              label="遮挡窗口数量"
              testId="frame-windows"
              value={windows}
              min={0}
              max={4}
              step={1}
              display={`${windows} 个`}
              onChange={setWindows}
            />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              拖动滑条会把守卫重置到 L0 并重新累计；观察时间线上帧时间如何被逐级拉回预算线附近。
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="mb-2 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
              守卫日志（模拟）
            </div>
            <ol className="scrollbar-thin flex max-h-[188px] flex-col gap-1.5 overflow-y-auto pr-1 font-mono text-[10.5px] leading-relaxed" data-testid="frame-guard-log">
              {logs.map((line) => (
                <li
                  key={line.id}
                  className={cn(
                    "rounded-md border px-2 py-1.5",
                    line.tone === "down"
                      ? "border-amber-500/30 bg-amber-500/[0.07] text-amber-800 dark:text-amber-200"
                      : line.tone === "up"
                        ? "border-accent/30 bg-accent/[0.06]"
                        : line.tone === "warn"
                          ? "border-destructive/30 bg-destructive/[0.06] text-destructive"
                          : "border-border bg-secondary/30 text-muted-foreground",
                  )}
                >
                  {line.text}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </ExperimentCard>
  )
}
