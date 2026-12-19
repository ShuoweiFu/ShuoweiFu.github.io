import { useMemo, useState } from "react"
import {
  Check,
  Code2,
  Cpu,
  Languages,
  Layers,
  Maximize2,
  Monitor,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  Volume2,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Reveal } from "@/components/common/Reveal"
import { PipelineDiagram } from "@/components/common/PipelineDiagram"
import { PageHeader, SectionHeading } from "@/components/common/typography"
import { EntryTabs } from "@/components/home/EntryTabs"
import {
  ENTRIES,
  FEATURE_MATRIX,
  MATRIX_FILTERS,
  type EntryId,
  type MatrixFilter,
} from "@/data/features"
import {
  AUDIO_CHAIN,
  BACKENDS,
  BACKEND_API,
  CLOSURE_CHAIN,
  GUARD_LAYERS,
  LANGUAGES,
  TIERS,
  UPSCALE_MODES,
} from "@/data/site"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

const ENTRY_LABEL: Record<EntryId | "appearance" | "performance" | "audio", string> = {
  glass: "液态玻璃背景",
  wallpaper: "壁纸引擎",
  elysia: "elysia395 兼容",
  island: "灵动岛",
  manager: "插件管理",
  appearance: "外观",
  performance: "性能",
  audio: "声音",
}

function FilterChips({
  value,
  onChange,
}: {
  value: MatrixFilter
  onChange: (next: MatrixFilter) => void
}) {
  return (
    <div role="group" aria-label="按分类筛选特性" className="flex flex-wrap gap-1.5">
      {MATRIX_FILTERS.map((filter) => {
        const active = filter.id === value
        return (
          <button
            key={filter.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(filter.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              active
                ? "border-accent bg-accent/10 text-accent-text"
                : "border-border text-muted-foreground hover:border-accent/40 hover:text-foreground",
            )}
          >
            {filter.label}
          </button>
        )
      })}
    </div>
  )
}

/** Pure CSS mock of the settings page — stands in for a screenshot (no external images). */
function SettingsMock() {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border bg-secondary/50 px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
          <span className="flex gap-1" aria-hidden="true">
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-border" />
            <span className="size-2 rounded-full bg-accent/60" />
          </span>
          主题引擎 · 主工作区
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">CSS MOCK</span>
      </div>
      <div className="grid gap-0 md:grid-cols-[150px_1fr]">
        <div className="flex flex-row flex-wrap gap-1.5 border-b border-border bg-secondary/25 p-3 md:flex-col md:border-r md:border-b-0">
          {ENTRIES.map((entry) => (
            <div
              key={entry.id}
              className={cn(
                "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs",
                entry.id === "glass" ? "bg-background font-medium shadow-sm" : "text-muted-foreground",
              )}
            >
              <entry.icon className="size-3.5" aria-hidden="true" />
              {entry.name}
            </div>
          ))}
        </div>
        <div className="grid gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold">液态玻璃背景</div>
              <div className="text-[11px] text-muted-foreground">外观 · 渲染与状态 · 实时指标</div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="accent">跟随主题</Badge>
              <Badge variant="outline">WebGL</Badge>
              <Badge variant="outline">60 FPS</Badge>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["背景模糊", 10, 48, "10 px"],
              ["背景饱和", 1.4, 2.4, "1.4"],
              ["玻璃着色", 55, 100, "55%"],
              ["霜面浓度", 34, 100, "34%"],
              ["壁纸压暗", 8, 60, "8%"],
              ["液态流动", 0.9, 1.5, "0.9"],
            ].map(([label, value, max, display]) => (
              <div key={String(label)} className="flex flex-col gap-1.5 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-mono text-[11px]">{display}</span>
                </div>
                <div className="h-1 rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${Math.min(100, (Number(value) / Number(max)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["FPS", "60"],
              ["分辨率", "1344×895"],
              ["帧耗时", "10.4 ms"],
              ["累计帧", "18,204"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-border bg-secondary/30 px-3 py-2">
                <div className="font-mono text-[9px] tracking-[0.12em] text-muted-foreground uppercase">{k}</div>
                <div className="font-mono text-sm font-semibold tabular-nums">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function FeaturesPage() {
  const { isDev } = useMode()
  const [filter, setFilter] = useState<MatrixFilter>("all")

  const rows = useMemo(
    () => FEATURE_MATRIX.filter((row) => filter === "all" || row.tags.includes(filter)),
    [filter],
  )

  return (
    <>
      <PageHeader
        mono="FEATURES / 03"
        title="产品细节"
        description="五个入口、一条渲染管线、一张特性矩阵，以及硬件档位、双后端、遮挡合成、FSR1 与语言支持。所有参数与入口名称均来自 DSH-Theme-Engine 仓库的 README 与源码；凡标注「示意」的图形均为 CSS/SVG 模拟。"
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">5 个入口</Badge>
          <Badge variant="outline">{FEATURE_MATRIX.length} 项特性</Badge>
          <Badge variant="outline">3 档硬件配置</Badge>
          <Badge variant="outline">8 种语言</Badge>
        </div>
      </PageHeader>

      {/* five entries detail */}
      <section id="entries" className="container-page scroll-mt-24 py-14 sm:py-18">
        <Reveal>
          <SectionHeading
            mono="SYS.01 / FIVE ENTRIES"
            title="五个入口标签详情"
            description="设置页顶部是五个标签。前三个是互斥的背景模块，同一时间只有一块玻璃在供背景；后两个不是背景。切换标签时插件会自动把背景来源指向对应模块。"
          />
        </Reveal>
        <Reveal delay={0.05} className="mt-8">
          <EntryTabs detailed />
        </Reveal>
      </section>

      {/* pipeline */}
      <section id="pipeline" className="scroll-mt-24 border-y border-border bg-secondary/25">
        <div className="container-page py-14 sm:py-18">
          <Reveal>
            <SectionHeading
              mono="SYS.02 / RENDER PIPELINE"
              title="渲染管线"
              description={
                isDev
                  ? "从背景来源到全屏画布共五个阶段。点击节点查看说明与对应源码路径。"
                  : "从背景来源到全屏画布共五个阶段。点击任意节点，看看每一步在做什么。"
              }
            />
          </Reveal>
          <Reveal delay={0.05} className="mt-8">
            <PipelineDiagram />
          </Reveal>
          <p className="mt-4 font-mono text-[11px] text-muted-foreground">
            管线图为示意图；实际实现含 13-tap 泊松高斯 1–4 次 ping-pong、纹理长边 ≤ 2048，以及 WebGPU 独立模糊前置通道。
          </p>
        </div>
      </section>

      {/* feature matrix */}
      <section id="matrix" className="container-page scroll-mt-24 py-14 sm:py-18">
        <Reveal>
          <SectionHeading
            mono="SYS.03 / FEATURE MATRIX"
            title="特性矩阵"
            description="功能 × 用户价值 × 所属入口 × 开发者备注。支持按标签筛选。"
          />
          <div className="mt-6">
            <FilterChips value={filter} onChange={setFilter} />
          </div>
        </Reveal>

        <Reveal delay={0.05} className="mt-5">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {/* desktop table */}
            <table className="hidden w-full border-collapse text-left text-sm md:table">
              <caption className="sr-only">特性矩阵：功能、用户价值、所属入口与开发者备注</caption>
              <thead>
                <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">功能</th>
                  <th scope="col" className="px-4 py-3 font-medium">用户价值</th>
                  <th scope="col" className="px-4 py-3 font-medium">所属入口</th>
                  {isDev ? <th scope="col" className="px-4 py-3 font-medium">开发者备注</th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0 hover:bg-secondary/20">
                    <th scope="row" className="w-[22%] px-4 py-3 align-top font-semibold">
                      {row.name}
                    </th>
                    <td className="px-4 py-3 align-top leading-relaxed text-muted-foreground">{row.value}</td>
                    <td className="w-[15%] px-4 py-3 align-top">
                      <Badge variant={row.entry === "glass" ? "accent" : "default"}>{ENTRY_LABEL[row.entry]}</Badge>
                    </td>
                    {isDev ? (
                      <td className="w-[30%] px-4 py-3 align-top">
                        <code className="font-mono text-[11px] leading-relaxed text-muted-foreground">
                          {row.devNote}
                        </code>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* mobile cards */}
            <ul className="divide-y divide-border md:hidden">
              {rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{row.name}</span>
                    <Badge variant={row.entry === "glass" ? "accent" : "default"}>{ENTRY_LABEL[row.entry]}</Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{row.value}</p>
                  {isDev ? (
                    <code className="font-mono text-[11px] leading-relaxed text-muted-foreground">{row.devNote}</code>
                  ) : null}
                </li>
              ))}
            </ul>
            {rows.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">该筛选下没有条目。</p>
            ) : null}
          </div>
        </Reveal>
      </section>

      {/* hardware & guards */}
      <section id="performance" className="scroll-mt-24 border-y border-border bg-secondary/25">
        <div className="container-page flex flex-col gap-10 py-14 sm:py-18">
          <Reveal>
            <SectionHeading
              mono="SYS.04 / PERFORMANCE"
              title="硬件自适应与五层性能守卫"
              description="启动时在本地读取显卡名称并分类成三档，不联网、不上报。智能预设只写性能参数（后端、帧率、动态分辨率、遮挡合成），不碰壁纸和观感。"
            />
          </Reveal>

          <Reveal delay={0.04}>
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <caption className="sr-only">硬件自适应档位表</caption>
                <thead>
                  <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                    <th scope="col" className="px-4 py-3 font-medium">档位</th>
                    <th scope="col" className="px-4 py-3 font-medium">显卡特征</th>
                    <th scope="col" className="px-4 py-3 font-medium">后端</th>
                    <th scope="col" className="px-4 py-3 font-medium">帧率</th>
                    <th scope="col" className="px-4 py-3 font-medium">动态分辨率</th>
                    <th scope="col" className="px-4 py-3 font-medium">遮挡合成</th>
                  </tr>
                </thead>
                <tbody>
                  {TIERS.map((tier) => (
                    <tr key={tier.id} className="border-b border-border last:border-0">
                      <th scope="row" className="px-4 py-3.5 align-top">
                        <div className="font-semibold">{tier.name}</div>
                        <div className="font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
                          {tier.label}
                        </div>
                      </th>
                      <td className="max-w-[300px] px-4 py-3.5 align-top text-[13px] leading-relaxed text-muted-foreground">
                        {tier.gpu}
                        {isDev ? (
                          <div className="mt-1 font-mono text-[10px] text-muted-foreground/80">{tier.note}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-[12px]">{tier.backend}</td>
                      <td className="px-4 py-3.5 align-top font-mono text-[12px] tabular-nums">{tier.fps}</td>
                      <td className="px-4 py-3.5 align-top">
                        {tier.dynamicScale ? (
                          <Check className="size-4 text-accent-text" aria-label="支持" />
                        ) : (
                          <X className="size-4 text-muted-foreground" aria-label="不支持" />
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        {tier.occludedComposite ? (
                          <Check className="size-4 text-accent-text" aria-label="支持" />
                        ) : (
                          <X className="size-4 text-muted-foreground" aria-label="不支持" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
              手动帧率 24 / 30 / 40 / 48 / 60 / 90 / 120 / 144 / 无限制；手动帧率超过本机安全档，或核显开到 40 FPS 以上时，面板显示 ⚠。高端档请求 high-performance GPU，其他档提示 low-power。
            </p>
          </Reveal>

          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <Reveal>
              <ol className="grid gap-3 sm:grid-cols-2">
                {GUARD_LAYERS.map((layer) => (
                  <li key={layer.layer} className="rounded-xl border border-border bg-card p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-accent-text">{layer.layer}</span>
                      <ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold">{layer.name}</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{layer.mechanism}</p>
                  </li>
                ))}
                <li className="rounded-xl border border-dashed border-accent/40 bg-accent/[0.04] p-4 sm:col-span-2">
                  <div className="mb-1.5 font-mono text-[10px] tracking-[0.14em] text-accent-text uppercase">
                    + 证据式回滚
                  </div>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    手动帧率超出安全档后，运行中连续 5 秒超预算（max(30, 1000 / fps × 1.4)）会自动回落到本机安全档，并在面板上提示。
                  </p>
                </li>
              </ol>
            </Reveal>

            <Reveal delay={0.06}>
              <div className="flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <Cpu className="size-4 text-accent-text" aria-hidden="true" />
                  <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                    README 实测基线 · i7-12700H / Iris Xe
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    ["单帧渲染 1680×1119（scale 1.0）", "16.9 ms"],
                    ["单帧渲染 1344×895（scale 0.8，默认）", "≈10–11 ms"],
                    ["插件显存增量", "20–25 MB"],
                    ["捕获一帧（WGC + 合成 + JPEG）", "≈32 ms 均值 · 8 fps 上限"],
                    ["桌面静止时", "零编码、零重绘"],
                    ["窗口在 DSH 下方移动后的延迟", "约 0.25–0.4 s"],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-border bg-secondary/30 p-3">
                      <dt className="text-[11px] leading-snug text-muted-foreground">{label}</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-auto text-[11px] leading-relaxed text-muted-foreground">
                  数值是 README 记录的该机实测，不同显卡 / DPI 会不同；面板里的 ms、gap、渲染分辨率、累计帧可实时对照。
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* backends + visual pipeline extras */}
      <section id="backends" className="container-page scroll-mt-24 py-14 sm:py-18">
        <Reveal>
          <SectionHeading
            mono="SYS.05 / BACKENDS & VISUAL PIPELINE"
            title="双后端、遮挡合成、FSR1 与更多"
            description="两种后端暴露同一组接口，上层代码不需要区分；被遮挡窗口合成、FSR1 超分与 SSAA、八种语言和 dsh-claude-style 共存各自独立成层。"
          />
        </Reveal>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {BACKENDS.map((backend, i) => (
            <Reveal key={backend.name} delay={i * 0.05}>
              <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-lg font-semibold">
                    <Layers className="size-4 text-accent-text" aria-hidden="true" />
                    {backend.name}
                  </h3>
                  <Badge variant={i === 0 ? "accent" : "outline"}>{backend.status}</Badge>
                </div>
                <ul className="flex flex-col gap-2">
                  {backend.points.map((point) => (
                    <li key={point} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
                      <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rotate-45 border border-accent-text/70" />
                      {point}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                  <span className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">接口</span>
                  <code className="font-mono text-[10.5px] text-muted-foreground">{BACKEND_API}</code>
                </div>
                {isDev ? (
                  <code className="font-mono text-[10px] text-muted-foreground">{backend.source}</code>
                ) : null}
              </article>
            </Reveal>
          ))}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {/* occlusion */}
          <Reveal>
            <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <Monitor className="size-4 text-accent-text" aria-hidden="true" />
                被遮挡窗口合成
              </h3>
              <div className="relative h-36 overflow-hidden rounded-lg border border-border bg-[#0f172a]">
                <div className="absolute inset-0 bg-grid opacity-30" aria-hidden="true" />
                <div className="absolute bottom-2 left-3 rounded border border-white/20 bg-white/10 px-2 py-1 font-mono text-[9px] text-white/80">
                  Progman 桌面底图
                </div>
                <div className="absolute top-4 right-6 h-16 w-28 rounded border border-sky-300/30 bg-sky-400/20 backdrop-blur-sm">
                  <span className="absolute top-1 left-1.5 font-mono text-[8px] text-sky-100">编辑器</span>
                </div>
                <div className="absolute top-1/2 left-1/2 h-20 w-40 -translate-x-1/2 -translate-y-1/2 rounded-md border border-white/25 bg-[#0b0d10]/70 p-2 backdrop-blur">
                  <span className="font-mono text-[8px] tracking-[0.1em] text-cyan-300">DSH 窗口（玻璃）</span>
                  <div className="mt-1.5 space-y-1" aria-hidden="true">
                    <div className="h-1 w-4/5 rounded bg-white/25" />
                    <div className="h-1 w-3/5 rounded bg-white/15" />
                  </div>
                </div>
                <div className="absolute bottom-2 right-3 rounded border border-cyan-300/30 bg-cyan-400/15 px-2 py-1 font-mono text-[9px] text-cyan-100">
                  被遮住的真实像素
                </div>
              </div>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                WGC 抓 <code className="font-mono text-[11px]">Progman</code> 作底图，按 z-order 从最底层往上合成 DSH 下方可见窗口；整幅缩到长边 1600 px、JPEG q82，只发布变化帧。
              </p>
              <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3 font-mono text-[10px] text-muted-foreground">
                {CLOSURE_CHAIN.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
            </article>
          </Reveal>

          {/* FSR1 */}
          <Reveal delay={0.05}>
            <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <Maximize2 className="size-4 text-accent-text" aria-hidden="true" />
                FSR1 超分与 SSAA
              </h3>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 p-3" aria-hidden="true">
                <div className="grid flex-1 grid-cols-4 gap-0.5">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <span key={i} className="aspect-video rounded-[2px] bg-accent/30" />
                  ))}
                </div>
                <span className="font-mono text-[10px] text-muted-foreground">50–100%</span>
                <span className="font-mono text-[12px] text-accent-text">→</span>
                <div className="grid flex-1 grid-cols-8 gap-[1px]">
                  {Array.from({ length: 32 }).map((_, i) => (
                    <span key={i} className="aspect-video rounded-[1px] bg-accent/60" />
                  ))}
                </div>
              </div>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                先以较低内部分辨率渲染，再用空间或时间算法放大。FSR1 是 AMD FidelityFX 的 <strong>12-tap EASU + RCAS</strong>（MIT 许可移植）。
              </p>
              <div className="mt-auto flex flex-wrap gap-1.5 border-t border-border pt-3">
                {UPSCALE_MODES.map((mode) => (
                  <span
                    key={mode.id}
                    title={mode.note}
                    className={cn(
                      "rounded-md border px-1.5 py-0.5 font-mono text-[10px]",
                      mode.id === "fsr1"
                        ? "border-accent/50 bg-accent/10 text-accent-text"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {mode.name}
                  </span>
                ))}
                <span className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  2×2 / 4×4 SSAA
                </span>
              </div>
              <p className="font-mono text-[10px] text-muted-foreground">
                超分与 SSAA 二选一；WebGL1 没有硬件 MSAA，这里用 SSAA 超采样替代。
              </p>
            </article>
          </Reveal>

          {/* audio + languages + claude-style */}
          <Reveal delay={0.1}>
            <div className="flex h-full flex-col gap-4">
              <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
                <h3 className="flex items-center gap-2 text-base font-semibold">
                  <Volume2 className="size-4 text-accent-text" aria-hidden="true" />
                  声音与律动 · 音域回响
                </h3>
                <div className="flex items-end gap-[2px]" aria-hidden="true">
                  {Array.from({ length: 32 }).map((_, i) => (
                    <span
                      key={i}
                      className="flex-1 rounded-t-[1px] bg-accent/55"
                      style={{ height: `${8 + 22 * Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23))}px` }}
                    />
                  ))}
                </div>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  <code className="font-mono text-[11px]">audioBeat = RMS×2.1 + 低频×0.95</code> 做快攻慢放包络，输出 0–1 的 <code className="font-mono text-[11px]">uBeat</code>：低音落下时液面起伏、高光呼吸。音域回响这类网页壁纸要读系统声音才会动，启用后按 128 段频谱送进页面；被拒绝时回落到内置合成谱。
                </p>
                <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
                  {AUDIO_CHAIN.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </div>
              </article>

              <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
                <h3 className="flex items-center gap-2 text-base font-semibold">
                  <Languages className="size-4 text-accent-text" aria-hidden="true" />
                  八种语言
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {LANGUAGES.map((lang) => (
                    <span
                      key={lang.code}
                      className="rounded-md border border-border bg-secondary/40 px-2 py-1 text-xs"
                    >
                      {lang.name}
                      <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">{lang.code}</span>
                    </span>
                  ))}
                </div>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  设置页文案跟随 DSH 的 locale 服务；八套字典共享同一键序，测试会校验键集合与顺序完全一致。
                </p>
              </article>
            </div>
          </Reveal>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Reveal>
            <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <Code2 className="size-4 text-accent-text" aria-hidden="true" />
                与 dsh-claude-style 共存
              </h3>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                两者共存时谁也不修改谁：皮肤在 <code className="font-mono text-[11px]">body</code> 上打自己的{" "}
                <code className="font-mono text-[11px]">data-dsh-claude-style</code> 标记，插件只读它；当皮肤在场、引擎已启用且确有一层壁纸在画时，适配层才加上壁纸协议标记{" "}
                <code className="font-mono text-[11px]">data-we-wallpaper</code>，任一条件消失立即摘掉。
              </p>
              <div className="mt-auto flex flex-wrap gap-1.5 border-t border-border pt-3 font-mono text-[10px] text-muted-foreground">
                <code>client/src/22-claude-style.js</code>
                <code>· 纯客户端，无宿主路由，不依赖皮肤版本</code>
              </div>
            </article>
          </Reveal>
          <Reveal delay={0.05}>
            <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <SlidersHorizontal className="size-4 text-accent-text" aria-hidden="true" />
                已知边界（README 摘录）
              </h3>
              <ul className="grid gap-1.5 text-[13px] leading-relaxed text-muted-foreground sm:grid-cols-2">
                {[
                  "只映射主显示器；副屏不拼接",
                  "被遮挡的 UWP / DRM / 最小化窗口可能是空表面，跳过不贴黑",
                  "WebGPU 尚未接入 flow = 0 的按需挂起，省电请用 WebGL",
                  "场景壁纸为 WebWallGL 精简子集，不支持的图层跳过并提示",
                  "场景脚本在页面 realm 执行，不是安全沙箱，可在场景详情关闭",
                  "elysia395 分支目前是检测 + 只读展示，接管与迁移仍在完善",
                  "灵动岛目前是 Web 呈现端，用户可见硬件差异（GPU / 温度不显示）",
                  "非 Windows 平台没有遮挡合成；官方包标记 win32",
                ].map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true" className="mt-[7px] size-1 size-1 shrink-0 bg-muted-foreground/60" />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          </Reveal>
        </div>
      </section>

      {/* settings mock / screenshot placeholder */}
      <section className="border-t border-border bg-secondary/25">
        <div className="container-page py-14 sm:py-18">
          <Reveal>
            <SectionHeading
              mono="SYS.06 / SPECIMEN"
              title="设置页示意"
              description="仓库没有随站点分发截图；这里用 CSS 重绘了设置页的布局骨架，仅作视觉示意（Simulated / CSS Mock），不代表实际像素。"
            />
          </Reveal>
          <Reveal delay={0.05} className="mt-8">
            <SettingsMock />
          </Reveal>
          <p className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <Terminal className="size-3.5" aria-hidden="true" />
            真实界面在安装插件后：DSH 左侧边栏 → 主题引擎 → 右侧主工作区整页铺开
          </p>
        </div>
      </section>
    </>
  )
}

export default FeaturesPage
