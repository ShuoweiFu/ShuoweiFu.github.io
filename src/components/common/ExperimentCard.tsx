import { useState, type ReactNode } from "react"
import { ChevronDown, FlaskConical } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"
import { MonoLabel } from "./typography"

export interface ExperimentDevInfo {
  formula?: string
  pseudocode?: string
  sources?: string[]
  notes?: string[]
}

/**
 * Unified frame for every lab experiment:
 * one-line principle → interactive demo → readout/chart → conclusion →
 * developer-only collapsible (formula, pseudocode, source correspondence).
 */
export function ExperimentCard({
  id,
  index,
  title,
  mono,
  principle,
  conclusion,
  readout,
  dev,
  children,
  className,
}: {
  id: string
  index: string
  title: string
  mono: string
  principle: string
  conclusion: string
  readout?: ReactNode
  dev?: ExperimentDevInfo
  children: ReactNode
  className?: string
}) {
  const { isDev } = useMode()
  const [open, setOpen] = useState(false)

  return (
    <section
      id={`exp-${id}`}
      data-testid={`experiment-${id}`}
      aria-labelledby={`exp-title-${id}`}
      className={cn(
        "corner-ticks relative scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-card",
        className,
      )}
    >
      <header className="flex flex-col gap-3 border-b border-border px-5 py-5 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MonoLabel>
            EXP.{index} / {mono}
          </MonoLabel>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
            <FlaskConical className="size-3" aria-hidden="true" />
            Simulated · 前端模拟
          </span>
        </div>
        <h2 id={`exp-title-${id}`} className="text-xl font-semibold sm:text-2xl">
          {title}
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          <span className="mr-2 font-mono text-[10px] tracking-[0.12em] text-foreground uppercase">原理</span>
          {principle}
        </p>
      </header>

      <div className="flex flex-col gap-5 px-5 py-6 sm:px-7">{children}</div>

      {readout ? (
        <div className="border-t border-border bg-secondary/30 px-5 py-4 sm:px-7">{readout}</div>
      ) : null}

      <div className="flex items-start gap-3 border-t border-border px-5 py-4 sm:px-7">
        <span className="mt-0.5 font-mono text-[10px] tracking-[0.14em] text-accent-text uppercase">结论</span>
        <p className="text-sm leading-relaxed text-foreground">{conclusion}</p>
      </div>

      {isDev && dev ? (
        <Collapsible open={open} onOpenChange={setOpen} className="border-t border-border">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase transition-colors hover:bg-secondary/40 hover:text-foreground sm:px-7"
            >
              <span>开发者视角 / DEV VIEW</span>
              <ChevronDown
                aria-hidden="true"
                className={cn("size-4 transition-transform duration-200", open && "rotate-180")}
              />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="grid gap-5 px-5 pb-6 sm:px-7 lg:grid-cols-2">
              {dev.formula ? (
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                    Formula / 公式
                  </span>
                  <pre className="scrollbar-thin overflow-x-auto rounded-lg border border-white/10 bg-code p-3.5 font-mono text-[12px] leading-relaxed text-code-foreground">
                    <code>{dev.formula}</code>
                  </pre>
                </div>
              ) : null}
              {dev.pseudocode ? (
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                    Pseudocode / 伪代码
                  </span>
                  <pre className="scrollbar-thin overflow-x-auto rounded-lg border border-white/10 bg-code p-3.5 font-mono text-[12px] leading-relaxed text-code-foreground">
                    <code>{dev.pseudocode}</code>
                  </pre>
                </div>
              ) : null}
              {dev.sources?.length ? (
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                    对应源码 / Sources
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {dev.sources.map((source) => (
                      <code
                        key={source}
                        className="rounded-md border border-border bg-secondary/60 px-2 py-1 font-mono text-[11px] text-foreground"
                      >
                        {source}
                      </code>
                    ))}
                  </div>
                </div>
              ) : null}
              {dev.notes?.length ? (
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                    备注 / Notes
                  </span>
                  <ul className="flex list-disc flex-col gap-1.5 pl-4 text-xs leading-relaxed text-muted-foreground marker:text-accent-text">
                    {dev.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </section>
  )
}
