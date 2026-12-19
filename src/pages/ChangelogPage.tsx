import { useMemo, useState } from "react"
import { ChevronDown, Tag } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, PageHeader } from "@/components/common/typography"
import { GITHUB_URL, LICENSE, PLUGIN, VERSION, VERSION_DISPLAY } from "@/data/site"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

interface TagEntry {
  tag: string
  date: string
  subject: string
}

const TAGS = PLUGIN.tags as TagEntry[]

/** Milestones are release/feature tags picked by their real commit subject, never invented. */
function isMilestone(tag: TagEntry, index: number): boolean {
  if (index === TAGS.length - 1) return true
  return (
    /^release:/i.test(tag.subject) ||
    /^DSH Theme Engine 26\./i.test(tag.subject) ||
    /milestone/i.test(tag.subject) ||
    /Apache-2\.0/.test(tag.subject) ||
    /Theme Engine v\./i.test(tag.subject) ||
    /feat\(/.test(tag.subject)
  )
}

function formatDate(date: string): string {
  const [y, m, d] = date.split("-")
  return `${y}.${m}.${d}`
}

export function ChangelogPage() {
  const { isDev } = useMode()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const groups = useMemo(() => {
    const map = new Map<string, TagEntry[]>()
    for (const tag of TAGS) {
      const list = map.get(tag.date) ?? []
      list.push(tag)
      map.set(tag.date, list)
    }
    return [...map.entries()]
  }, [])

  const dateRange = TAGS.length
    ? `${formatDate(TAGS[TAGS.length - 1].date)} — ${formatDate(TAGS[0].date)}`
    : "—"

  return (
    <>
      <PageHeader
        mono="CHANGELOG / 05"
        title="更新日志"
        description={
          <>
            下面全部条目直接生成自仓库的 <code className="font-mono text-xs">git tag</code>（tag 名、日期、提交主题），共{" "}
            <strong className="text-foreground">{PLUGIN.tagCount}</strong> 个 tag；没有完整独立 CHANGELOG 文件时不编造日期与条目。版本号规则为{" "}
            <code className="font-mono text-xs">v.&lt;年&gt;.&lt;月&gt;.&lt;日&gt;.&lt;时&gt;&lt;分&gt;&lt;秒&gt;</code>（西安授时）。
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="accent">当前 {VERSION_DISPLAY}</Badge>
          <Badge variant="outline">{LICENSE}</Badge>
          <Badge variant="outline">{dateRange}</Badge>
          <a
            href={`${GITHUB_URL}/tags`}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-accent-text hover:underline"
          >
            <Tag className="size-3.5" aria-hidden="true" /> GitHub tags
          </a>
        </div>
      </PageHeader>

      <div className="container-page py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="flex min-w-0 flex-col gap-10">
            {groups.map(([date, tags], groupIndex) => {
              const milestones = tags.filter((tag) => isMilestone(tag, TAGS.indexOf(tag)))
              const others = tags.filter((tag) => !isMilestone(tag, TAGS.indexOf(tag)))
              const isOpen = isDev || expanded[date]
              const visible = isOpen ? tags : milestones.length > 0 ? milestones : tags.slice(0, 3)
              const hiddenCount = tags.length - visible.length

              return (
                <Reveal key={date} delay={Math.min(groupIndex * 0.04, 0.16)}>
                  <section aria-labelledby={`date-${date}`} className="relative">
                    <div className="mb-4 flex items-baseline gap-3">
                      <h2
                        id={`date-${date}`}
                        className="font-mono text-lg font-semibold tracking-tight tabular-nums"
                      >
                        {formatDate(date)}
                      </h2>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {tags.length} 个 tag
                        {groupIndex === 0 ? " · 最新" : ""}
                      </span>
                      <span aria-hidden="true" className="h-px flex-1 bg-border" />
                    </div>

                    <ol className="relative ml-1.5 flex flex-col gap-2.5 border-l border-border pl-5">
                      {visible.map((tag) => {
                        const milestone = isMilestone(tag, TAGS.indexOf(tag))
                        const latest = tag.tag === TAGS[0]?.tag
                        return (
                          <li key={tag.tag} className="relative">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "absolute top-[15px] -left-[25.5px] size-2 rotate-45 border",
                                latest
                                  ? "border-accent bg-accent"
                                  : milestone
                                    ? "border-accent bg-background"
                                    : "border-border bg-background",
                              )}
                            />
                            <article
                              className={cn(
                                "flex flex-col gap-1.5 rounded-xl border p-4 transition-colors sm:flex-row sm:items-start sm:justify-between sm:gap-4",
                                latest
                                  ? "border-accent/50 bg-accent/[0.04]"
                                  : milestone
                                    ? "border-border bg-card"
                                    : "border-border/70 bg-card/60",
                              )}
                            >
                              <div className="flex min-w-0 flex-col gap-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <code className="font-mono text-sm font-semibold text-foreground">
                                    {tag.tag}
                                  </code>
                                  {latest ? <Badge variant="accent">LATEST</Badge> : null}
                                  {milestone && !latest ? <Badge variant="default">RELEASE</Badge> : null}
                                </div>
                                <p
                                  className={cn(
                                    "text-sm leading-relaxed",
                                    milestone ? "text-foreground/90" : "text-muted-foreground",
                                  )}
                                >
                                  {tag.subject}
                                </p>
                              </div>
                              {isDev ? (
                                <code className="shrink-0 font-mono text-[10px] text-muted-foreground">
                                  git tag {tag.tag}
                                </code>
                              ) : null}
                            </article>
                          </li>
                        )
                      })}
                    </ol>

                    {!isDev && hiddenCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => ({ ...prev, [date]: true }))}
                        className="mt-3 ml-1.5 inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-accent/40 hover:text-foreground"
                      >
                        <ChevronDown className="size-3.5" aria-hidden="true" />
                        展开当天其余 {hiddenCount} 个 tag
                        {others.length > 0 ? "（修复与文档提交）" : ""}
                      </button>
                    ) : null}
                  </section>
                </Reveal>
              )
            })}
          </div>

          <aside className="flex flex-col gap-4">
            <div className="sticky top-20 flex flex-col gap-4">
              <div className="corner-ticks relative flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
                <MonoLabel tone="muted">CURRENT / 当前版本</MonoLabel>
                <div className="font-mono text-2xl font-semibold tracking-tight">{VERSION_DISPLAY}</div>
                <dl className="flex flex-col gap-1.5 font-mono text-[11px] text-muted-foreground">
                  <div className="flex justify-between gap-2">
                    <dt>package.json</dt>
                    <dd className="text-foreground">{VERSION}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>license</dt>
                    <dd className="text-foreground">{LICENSE}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>tags</dt>
                    <dd className="text-foreground">{PLUGIN.tagCount}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/30 p-4 text-xs leading-relaxed text-muted-foreground">
                <span className="font-mono text-[10px] tracking-[0.14em] uppercase">版本号说明</span>
                <p>
                  package.json 的 version 必须是合法 semver，所以用「同日日期 + 时间」作为预发布号：
                  <code className="font-mono text-[11px] text-foreground">26.12.13-195053</code>。展示时加{" "}
                  <code className="font-mono text-[11px] text-foreground">v.</code> 并把连字符换成点号：
                  <code className="font-mono text-[11px] text-foreground">v.26.12.13.195053</code>。
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-4 text-xs leading-relaxed text-muted-foreground">
                <span className="font-mono text-[10px] tracking-[0.14em] uppercase">如何更新</span>
                <p>
                  插件管理 → 更新与下载会同时查询 npm、git tag、GitHub Releases 三个渠道，结果缓存 10 分钟；安装新版本仍走{" "}
                  <code className="font-mono text-[11px] text-foreground">plugin_manager install_bundle</code>。
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  )
}

export default ChangelogPage
