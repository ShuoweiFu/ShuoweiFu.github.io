import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ChevronDown, Link2, ListTree } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { CodeBlock } from "@/components/common/CodeBlock"
import { CopyButton } from "@/components/common/CopyButton"
import { InlineText, MonoLabel, PageHeader } from "@/components/common/typography"
import { DOC_SECTIONS, type DocBlock, type DocSection } from "@/data/docs"
import { useMode } from "@/lib/mode"
import { buildHref, Link, navigate, useRoute } from "@/lib/router"
import { cn } from "@/lib/utils"

function DocTable({ block }: { block: Extract<DocBlock, { kind: "table" }> }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
              {block.head.map((cell) => (
                <th key={cell} scope="col" className="px-3.5 py-2.5 font-medium whitespace-nowrap">
                  <InlineText text={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i} className="border-b border-border last:border-0 align-top">
                {row.map((cell, j) => (
                  <td
                    key={j}
                    className={cn(
                      "px-3.5 py-3 align-top text-[13px] leading-relaxed text-muted-foreground",
                      j === 0 && "font-medium text-foreground",
                    )}
                  >
                    <InlineText text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {block.note ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          <InlineText text={block.note} />
        </p>
      ) : null}
    </div>
  )
}

function renderBlock(block: DocBlock, index: number): ReactNode {
  switch (block.kind) {
          case "p": {
            if (block.text.startsWith("### ")) {
              return (
                <h3
                  key={index}
                  className="mt-3 flex items-center gap-2 text-base font-semibold first:mt-0"
                >
                  <span aria-hidden="true" className="h-3.5 w-0.5 bg-accent-text" />
                  {block.text.slice(4)}
                </h3>
              )
            }
            return (
              <p key={index} className="text-[14.5px] leading-7 text-foreground/85">
                <InlineText text={block.text} />
              </p>
            )
          }
          case "code":
            return (
              <CodeBlock
                key={index}
                code={block.code}
                lang={block.lang}
                title={block.title}
                copyKey={`doc-code:${index}:${block.title ?? block.code.slice(0, 20)}`}
                maxHeight={460}
              />
            )
          case "table":
            return <DocTable key={index} block={block} />
          case "list": {
            const Tag = block.ordered ? "ol" : "ul"
            return (
              <Tag key={index} className={cn("flex flex-col gap-2 pl-5", block.ordered ? "list-decimal" : "list-disc")}>
                {block.items.map((item, i) => (
                  <li
                    key={i}
                    className="text-[14px] leading-7 text-foreground/85 marker:text-accent-text"
                  >
                    <InlineText text={item} />
                  </li>
                ))}
              </Tag>
            )
          }
          case "callout": {
            const tone = block.tone ?? "info"
            return (
              <aside
                key={index}
                className={cn(
                  "rounded-xl border border-l-2 p-4",
                  tone === "danger"
                    ? "border-destructive/25 border-l-destructive bg-destructive/[0.05]"
                    : tone === "warn"
                      ? "border-amber-500/25 border-l-amber-500 bg-amber-500/[0.05]"
                      : "border-accent/25 border-l-accent bg-accent/[0.04]",
                )}
              >
                {block.title ? (
                  <div className="mb-1 font-mono text-[11px] font-semibold tracking-[0.12em] text-foreground uppercase">
                    {block.title}
                  </div>
                ) : null}
                <p className="text-[13.5px] leading-6 text-foreground/85">
                  <InlineText text={block.text} />
                </p>
              </aside>
            )
          }
          case "faq":
            return (
              <div key={index} className="flex flex-col gap-2">
                {block.items.map((item) => (
                  <details
                    key={item.q}
                    className="group rounded-xl border border-border bg-card open:bg-card"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/60 [&::-webkit-details-marker]:hidden">
                      <span>{item.q}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                      />
                    </summary>
                    <ul className="flex list-disc flex-col gap-1.5 border-t border-border px-8 py-3.5 text-[13.5px] leading-6 text-muted-foreground marker:text-accent-text">
                      {item.a.map((line) => (
                        <li key={line}>
                          <InlineText text={line} />
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            )
  }
}

function DocBlocks({ blocks }: { blocks: DocBlock[] }) {
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((block, index) => renderBlock(block, index))}
    </div>
  )
}

function SectionView({
  section,
  open,
  onOpenChange,
}: {
  section: DocSection
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const shareHref = buildHref("/docs", { s: section.id })
  const content = <DocBlocks blocks={section.blocks} />

  return (
    <section
      id={`doc-${section.id}`}
      data-testid={`doc-section-${section.id}`}
      className="scroll-mt-24 border-b border-border pb-10 last:border-0 last:pb-0"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <MonoLabel tone="muted">{section.mono}</MonoLabel>
          <h2 className="text-2xl font-semibold">{section.title}</h2>
        </div>
        <CopyButton
          text={
            typeof window !== "undefined"
              ? `${window.location.origin}${window.location.pathname}${shareHref}`
              : shareHref
          }
          copyKey={`share:${section.id}`}
          label="复制锚点链接"
          message="章节链接已复制"
          variant="ghost"
          size="xs"
          className="text-muted-foreground"
        />
      </div>

      {section.dev ? (
        <Collapsible open={open} onOpenChange={onOpenChange}>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="mb-4 flex w-full items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-secondary/30 px-3.5 py-2.5 text-left font-mono text-[11px] tracking-[0.08em] text-muted-foreground transition-colors hover:border-accent/40 hover:text-foreground"
            >
              <span>{open ? "收起开发章节" : "开发章节 · 点击展开（开发者模式下默认展开）"}</span>
              <ChevronDown
                aria-hidden="true"
                className={cn("size-4 transition-transform duration-200", open && "rotate-180")}
              />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>{content}</CollapsibleContent>
        </Collapsible>
      ) : (
        content
      )}
    </section>
  )
}

export function DocsPage() {
  const { isDev } = useMode()
  const route = useRoute()
  const requested = route.query.get("s")

  const visibleSections = useMemo(
    () => DOC_SECTIONS.filter((section) => !section.devOnly || isDev),
    [isDev],
  )

  // Dev chapters are expanded by default in developer mode, collapsed otherwise.
  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DOC_SECTIONS.filter((s) => s.dev).map((s) => [s.id, isDev])),
  )
  useEffect(() => {
    setOpenMap(Object.fromEntries(DOC_SECTIONS.filter((s) => s.dev).map((s) => [s.id, isDev])))
  }, [isDev])

  const [activeId, setActiveId] = useState<string>("quickstart")
  const pendingScroll = useRef<string | null>(null)

  const scrollToSection = useCallback(
    (id: string) => {
      const el = document.getElementById(`doc-${id}`)
      if (!el) return false
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" })
      setActiveId(id)
      return true
    },
    [],
  )

  // Deep link #/docs?s=architecture: open dev chapter if needed, then scroll.
  useEffect(() => {
    if (!requested) return
    const section = DOC_SECTIONS.find((s) => s.id === requested)
    if (!section) return
    if (section.devOnly && !isDev) return
    if (section.dev && !openMap[requested]) {
      setOpenMap((prev) => ({ ...prev, [requested]: true }))
    }
    pendingScroll.current = requested
    const raf = requestAnimationFrame(() => {
      window.setTimeout(() => {
        if (pendingScroll.current === requested) {
          scrollToSection(requested)
          pendingScroll.current = null
        }
      }, 80)
    })
    return () => cancelAnimationFrame(raf)
  }, [requested, isDev, openMap, scrollToSection])

  // Track which section is in view for the TOC highlight.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visible?.target.id) setActiveId(visible.target.id.replace(/^doc-/, ""))
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: 0 },
    )
    for (const section of visibleSections) {
      const el = document.getElementById(`doc-${section.id}`)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [visibleSections, openMap])

  const handleMobileSelect = (id: string) => {
    const section = DOC_SECTIONS.find((s) => s.id === id)
    if (!section) return
    if (section.dev) setOpenMap((prev) => ({ ...prev, [id]: true }))
    navigate(buildHref("/docs", { s: id }), { replace: true })
    // Same-section re-selection does not fire the deep-link effect; scroll directly.
    window.setTimeout(() => scrollToSection(id), 60)
  }

  return (
    <>
      <PageHeader
        mono="DOCS / 04"
        title="技术文档"
        description="从仓库 README、docs/DETAIL.md、index.js 与 host/ 源码整理的完整文档：快速开始、架构、路由与原生助手、配置使用、开发构建与 FAQ。每段命令都可一键复制，章节锚点可分享。"
      >
        <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px] text-muted-foreground">
          <span className="rounded-md border border-border bg-card px-2 py-1">来源 README.md</span>
          <span className="rounded-md border border-border bg-card px-2 py-1">docs/DETAIL.md</span>
          <span className="rounded-md border border-border bg-card px-2 py-1">index.js</span>
          <span className="rounded-md border border-border bg-card px-2 py-1">host/*.js</span>
          <span className="rounded-md border border-border bg-card px-2 py-1">locale/*.json</span>
        </div>
      </PageHeader>

      <div className="container-page py-10">
        {/* mobile selector */}
        <label className="mb-6 flex flex-col gap-2 lg:hidden">
          <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
            <ListTree className="mr-1.5 inline size-3.5" aria-hidden="true" />
            文档目录
          </span>
          <select
            aria-label="跳转到文档章节"
            value={requested && visibleSections.some((s) => s.id === requested) ? requested : ""}
            onChange={(event) => handleMobileSelect(event.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
          >
            <option value="" disabled>
              选择章节…
            </option>
            {visibleSections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.title}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          {/* desktop TOC */}
          <aside className="hidden lg:block">
            <nav aria-label="文档目录" className="sticky top-20 flex flex-col gap-1">
              <span className="mb-2 font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
                ON THIS PAGE
              </span>
              {visibleSections.map((section) => {
                const active = activeId === section.id
                return (
                  <Link
                    key={section.id}
                    to={buildHref("/docs", { s: section.id })}
                    onClick={() => {
                      if (section.dev) setOpenMap((prev) => ({ ...prev, [section.id]: true }))
                      setActiveId(section.id)
                    }}
                    aria-current={active ? "location" : undefined}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      active
                        ? "bg-accent/[0.07] text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-3.5 w-0.5 rounded-full transition-colors",
                          active ? "bg-accent-text" : "bg-transparent",
                        )}
                      />
                      {section.title.split("：")[0]}
                    </span>
                    {section.devOnly ? (
                      <span className="font-mono text-[9px] text-accent-text">DEV</span>
                    ) : null}
                  </Link>
                )
              })}
              <div className="mt-4 rounded-lg border border-border bg-secondary/30 p-3 text-[11px] leading-relaxed text-muted-foreground">
                <Link2 className="mb-1 size-3.5 text-accent-text" aria-hidden="true" />
                章节链接形如 <code className="font-mono">#/docs?s=quickstart</code>，可直接分享。
              </div>
            </nav>
          </aside>

          {/* content */}
          <div className="flex min-w-0 flex-col gap-10">
            {visibleSections.map((section) => (
              <SectionView
                key={section.id}
                section={section}
                open={openMap[section.id] ?? false}
                onOpenChange={(open) => setOpenMap((prev) => ({ ...prev, [section.id]: open }))}
              />
            ))}
            {!isDev ? (
              <p className="rounded-xl border border-dashed border-border bg-secondary/30 p-4 text-xs leading-relaxed text-muted-foreground">
                当前是用户模式：开发章节已折叠，开发者附录已隐藏。用顶栏的「开发者模式」或地址后加{" "}
                <code className="font-mono">?mode=dev</code> 查看状态 JSON、路由响应示例与事件流说明。
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </>
  )
}

export default DocsPage
