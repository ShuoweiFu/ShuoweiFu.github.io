import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { PIPELINE_NODES } from "@/data/features"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"
import { MonoLabel } from "./typography"

/**
 * Hand-drawn (SVG/CSS) rendering pipeline diagram. Every node is a real button:
 * clicking shows its explanation; in developer mode the detail adds the
 * implementation notes and the exact source files.
 */
export function PipelineDiagram() {
  const { isDev } = useMode()
  const [selected, setSelected] = useState(PIPELINE_NODES[0].id)
  const node = PIPELINE_NODES.find((n) => n.id === selected) ?? PIPELINE_NODES[0]

  return (
    <div className="flex flex-col gap-5">
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label="渲染管线阶段">
        {PIPELINE_NODES.map((item, index) => {
          const active = item.id === selected
          return (
            <li key={item.id} className="relative">
              <button
                type="button"
                data-testid={`pipeline-node-${item.id}`}
                aria-pressed={active}
                onClick={() => setSelected(item.id)}
                className={cn(
                  "group flex h-full w-full flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                  active
                    ? "border-accent/60 bg-accent/[0.06]"
                    : "border-border bg-card hover:border-accent/35 hover:bg-secondary/40",
                )}
              >
                <span className="flex w-full items-center justify-between font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                  STAGE {item.index}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rotate-45 border transition-colors",
                      active ? "border-accent bg-accent" : "border-border bg-transparent",
                    )}
                  />
                </span>
                <span className="text-sm font-semibold">{item.title}</span>
                <span className="font-mono text-[10px] tracking-[0.12em] text-accent-text uppercase">
                  {item.mono}
                </span>
              </button>
              {index < PIPELINE_NODES.length - 1 ? (
                <ChevronRight
                  aria-hidden="true"
                  className="absolute top-1/2 -right-2.5 z-10 hidden size-4 -translate-y-1/2 text-muted-foreground/60 lg:block"
                />
              ) : null}
            </li>
          )
        })}
      </ol>

      <div className="grid gap-6 rounded-xl border border-border bg-card p-5 sm:p-6 lg:grid-cols-[1fr_220px]">
        <div className="flex flex-col gap-3">
          <MonoLabel>
            {node.index} / {node.mono}
          </MonoLabel>
          <h3 className="text-lg font-semibold">{node.title}</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{node.summary}</p>
          {isDev ? (
            <>
              <p className="rounded-lg border border-border bg-secondary/40 p-3.5 font-mono text-[12px] leading-relaxed text-muted-foreground">
                {node.devDetail}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {node.sources.map((source) => (
                  <code
                    key={source}
                    className="rounded-md border border-border bg-secondary/60 px-2 py-1 font-mono text-[11px]"
                  >
                    {source}
                  </code>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <svg
          viewBox="0 0 220 150"
          role="img"
          aria-label={`渲染管线示意图：当前选中第 ${node.index} 阶段 ${node.title}`}
          className="mx-auto hidden h-auto w-full max-w-[220px] lg:block"
        >
          <g className="stroke-border" strokeWidth="1" fill="none">
            <rect x="10" y="10" width="200" height="130" rx="10" />
            <line x1="26" y1="75" x2="194" y2="75" />
            <line x1="65" y1="40" x2="65" y2="110" strokeDasharray="2 4" />
          </g>
          {PIPELINE_NODES.map((item, i) => {
            const cx = 26 + i * 42
            const active = item.id === selected
            return (
              <g key={item.id}>
                <circle
                  cx={cx}
                  cy={75}
                  r={active ? 9 : 6}
                  className={cn(
                    "transition-colors",
                    active ? "fill-accent stroke-accent" : "fill-card stroke-border",
                  )}
                  strokeWidth="1.2"
                />
                <text
                  x={cx}
                  y={active ? 102 : 98}
                  textAnchor="middle"
                  className={cn(
                    "font-mono text-[9px]",
                    active ? "fill-accent-text" : "fill-muted-foreground",
                  )}
                >
                  {item.index}
                </text>
              </g>
            )
          })}
          <text x="110" y="30" textAnchor="middle" className="fill-muted-foreground font-mono text-[8px] tracking-[0.16em]">
            TEXTURE → PRESENT
          </text>
        </svg>
      </div>
    </div>
  )
}
