import { CheckCircle2, ShieldAlert } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { GlassBackdrop, GlassPanel } from "@/components/common/GlassPanel"
import { ENTRIES, type EntryId } from "@/data/features"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

/** CSS-only preview mock for each of the five entry tabs (no external images). */
export function EntryMock({ id }: { id: EntryId }) {
  if (id === "glass") {
    return (
      <GlassBackdrop className="flex h-full min-h-[220px] items-center justify-center p-5">
        <GlassPanel
          tone="dark"
          eyebrow="LIQUID GLASS / LIVE"
          title="玻璃后面是真实桌面"
          className="w-full max-w-[260px]"
          footer={<><span>blur 10 px</span><span className="text-[#22d3ee]">ink auto · 7.2:1</span></>}
        >
          面板浮在壁纸上，文字自动切换黑白。
        </GlassPanel>
      </GlassBackdrop>
    )
  }
  if (id === "wallpaper") {
    const tiles = [
      { label: "视频", bg: "linear-gradient(135deg,#0e7490,#0f172a)" },
      { label: "场景", bg: "linear-gradient(135deg,#334155,#0e7490)" },
      { label: "网页", bg: "linear-gradient(135deg,#cbd5e1,#475569)" },
      { label: "视频", bg: "linear-gradient(135deg,#164e63,#020617)" },
      { label: "场景", bg: "linear-gradient(135deg,#64748b,#0f172a)" },
      { label: "网页", bg: "linear-gradient(135deg,#22d3ee,#0e7490)" },
    ]
    return (
      <div className="flex h-full min-h-[220px] flex-col gap-3 rounded-xl border border-border bg-secondary/30 p-4">
        <div className="flex items-center gap-2">
          <div className="h-7 flex-1 rounded-md border border-border bg-background px-2.5 font-mono text-[10px] leading-7 text-muted-foreground">
            搜索壁纸…
          </div>
          <div className="rounded-md border border-border bg-background px-2 font-mono text-[10px] leading-7 text-muted-foreground">
            视频 / 场景 / 网页
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {tiles.map((tile, i) => (
            <div
              key={i}
              className="relative aspect-[16/10] overflow-hidden rounded-md border border-border"
              style={{ background: tile.bg }}
            >
              <span className="absolute bottom-1 left-1 rounded-sm bg-black/50 px-1 font-mono text-[8px] text-white">
                {tile.label}
              </span>
            </div>
          ))}
        </div>
        <div className="font-mono text-[10px] text-muted-foreground">
          steamapps/workshop/content/431960 · 库网格示意
        </div>
      </div>
    )
  }
  if (id === "elysia") {
    return (
      <div className="flex h-full min-h-[220px] flex-col justify-between gap-3 rounded-xl border border-dashed border-border bg-secondary/30 p-4">
        <div className="flex items-center gap-2">
          <Badge variant="outline">条件显示</Badge>
          <span className="font-mono text-[10px] text-muted-foreground">/state.elysia.installed</span>
        </div>
        <div className="space-y-1.5">
          {[
            ["画面 · 模糊", "12"],
            ["播放 · 帧率上限", "60"],
            ["玻璃与主题", "只读"],
          ].map(([k, v]) => (
            <div
              key={k}
              className="flex items-center justify-between rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-[10px]"
            >
              <span className="text-muted-foreground">{k}</span>
              <span>{v}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          未安装 elysia395 时不渲染此标签；安装后只读展示其配置，不写回。
        </p>
      </div>
    )
  }
  if (id === "island") {
    return (
      <div className="relative flex h-full min-h-[220px] flex-col items-center justify-between gap-3 overflow-hidden rounded-xl border border-border bg-secondary/30 p-4">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(60% 70% at 30% 20%, #0e7490 0%, transparent 60%), radial-gradient(50% 60% at 80% 80%, #334155 0%, transparent 60%), #0b0f14",
          }}
        />
        <div className="relative flex items-center gap-2.5 rounded-full border border-white/15 bg-[#191919]/90 px-4 py-2 text-white shadow-lg backdrop-blur">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#0a84ff] opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-[#0a84ff]" />
          </span>
          <span className="text-xs font-medium">等待审批</span>
          <span className="h-3 w-px bg-white/20" />
          <span className="font-mono text-[10px] text-white/70">2 会话 · 1 子代理</span>
        </div>
        <div className="relative grid w-full max-w-[280px] gap-1.5">
          {[
            ["待处理", "允许一次 / 拒绝"],
            ["控制台", "峰时 · 已用 · 天气"],
            ["专注计时", "被动停留 25 分钟"],
          ].map(([k, v]) => (
            <div
              key={k}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-[#191919]/80 px-3 py-1.5 text-[10px] text-white/80"
            >
              <span className="font-mono text-white/50">{k}</span>
              <span>{v}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="flex h-full min-h-[220px] flex-col gap-2.5 rounded-xl border border-border bg-secondary/30 p-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">版本</span>
        <Badge variant="accent">26.12.13-195053</Badge>
      </div>
      {[
        ["npm", "已检查"],
        ["git tag", "已检查"],
        ["GitHub Releases", "已检查"],
      ].map(([channel, state]) => (
        <div
          key={channel}
          className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-xs"
        >
          <span className="font-mono text-[11px]">{channel}</span>
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <CheckCircle2 className="size-3.5 text-accent-text" aria-hidden="true" /> {state}
          </span>
        </div>
      ))}
      <div className="mt-auto flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-xs">
        <span className="flex items-center gap-1.5">
          <ShieldAlert className="size-3.5 text-accent-text" aria-hidden="true" /> 诊断日志
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">POST /log/export</span>
      </div>
    </div>
  )
}

export function EntryTabs({ detailed = false }: { detailed?: boolean }) {
  const { isDev } = useMode()
  return (
    <Tabs defaultValue="glass" className="gap-6">
      <TabsList
        aria-label="五个设置页入口"
        className="w-full flex-wrap justify-start sm:w-fit"
      >
        {ENTRIES.map((entry) => (
          <TabsTrigger key={entry.id} value={entry.id} data-testid={`entry-tab-${entry.id}`}>
            <entry.icon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{entry.name}</span>
            <span className="sm:hidden">{entry.name.slice(0, 4)}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {ENTRIES.map((entry) => (
        <TabsContent key={entry.id} value={entry.id}>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-accent-text">{entry.index}</span>
                <h3 className="text-xl font-semibold">{entry.name}</h3>
                <Badge variant={entry.kind === "背景模块" ? "accent" : "default"}>{entry.kind}</Badge>
                <Badge variant="outline">{entry.availability}</Badge>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{entry.summary}</p>
              <ul className="flex flex-col gap-2">
                {(detailed || !isDev ? entry.userPoints : entry.devPoints).map((point) => (
                  <li key={point} className="flex gap-2.5 text-sm leading-relaxed">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] size-1.5 shrink-0 rotate-45 border border-accent-text/70"
                    />
                    <span
                      className={cn(
                        isDev && !detailed && "font-mono text-[12.5px] text-muted-foreground",
                      )}
                    >
                      {point}
                    </span>
                  </li>
                ))}
              </ul>
              {detailed && isDev ? (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/40 p-3.5">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                    开发者备注 / DEV NOTES
                  </span>
                  <ul className="flex flex-col gap-1.5">
                    {entry.devPoints.map((point) => (
                      <li
                        key={point}
                        className="flex gap-2.5 font-mono text-[12px] leading-relaxed text-muted-foreground"
                      >
                        <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 bg-accent-text/60" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {isDev ? (
                <div className="flex flex-wrap gap-1.5">
                  {entry.sources.map((source) => (
                    <code
                      key={source}
                      className="rounded-md border border-border bg-secondary/60 px-2 py-1 font-mono text-[11px]"
                    >
                      {source}
                    </code>
                  ))}
                </div>
              ) : null}
            </div>
            <EntryMock id={entry.id} />
          </div>
        </TabsContent>
      ))}
    </Tabs>
  )
}
