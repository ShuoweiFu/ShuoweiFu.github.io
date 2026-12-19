import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Monospace numeric readout used across the simulation and experiments. */
export function StatReadout({
  label,
  value,
  unit,
  hint,
  tone = "default",
  className,
}: {
  label: string
  value: ReactNode
  unit?: string
  hint?: string
  tone?: "default" | "accent" | "warn"
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-lg border border-border bg-card/70 px-3 py-2.5",
        className,
      )}
    >
      <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </span>
      <span
        className={cn(
          "font-mono text-lg leading-none font-semibold tabular-nums",
          tone === "accent" && "text-accent-text",
          tone === "warn" && "text-amber-600 dark:text-amber-400",
        )}
      >
        {value}
        {unit ? <span className="ml-0.5 text-[11px] font-normal text-muted-foreground">{unit}</span> : null}
      </span>
      {hint ? <span className="text-[11px] leading-snug text-muted-foreground">{hint}</span> : null}
    </div>
  )
}
