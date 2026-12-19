import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Presentational liquid-glass pane (CSS mock). Used on the home page preview
 * and as a Storybook specimen — the real simulation renders its glass in WebGL.
 */
export function GlassPanel({
  tone = "light",
  eyebrow,
  title,
  children,
  className,
  footer,
}: {
  tone?: "light" | "dark"
  eyebrow?: string
  title: string
  children?: ReactNode
  className?: string
  footer?: ReactNode
}) {
  const light = tone === "light"
  return (
    <div
      data-tone={tone}
      className={cn(
        "corner-ticks relative isolate overflow-hidden rounded-2xl border backdrop-blur-xl transition-[transform,box-shadow] duration-300 ease-out",
        light
          ? "border-white/70 bg-white/55 text-[#0b0d10] shadow-[0_24px_60px_-24px_rgba(11,13,16,0.35),inset_0_1px_0_rgba(255,255,255,0.9)]"
          : "border-white/15 bg-[#0e1217]/70 text-[#e8eaed] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.14)]",
        className,
      )}
    >
      {/* sheen + grain */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br to-transparent",
          light ? "from-white/60 via-transparent to-cyan-100/20" : "from-white/10 via-transparent to-cyan-400/5",
        )}
      />
      <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 -z-10 opacity-[0.06] mix-blend-overlay" />
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-6 top-0 h-px",
          light ? "bg-white/90" : "bg-white/25",
        )}
      />
      <div className="flex flex-col gap-3 p-5">
        {eyebrow ? (
          <span
            className={cn(
              "font-mono text-[10px] tracking-[0.16em] uppercase",
              light ? "text-[#0e7490]" : "text-[#22d3ee]",
            )}
          >
            {eyebrow}
          </span>
        ) : null}
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        {children ? (
          <div className={cn("text-sm leading-relaxed", light ? "text-[#333a45]" : "text-white/75")}>
            {children}
          </div>
        ) : null}
        {footer ? (
          <div
            className={cn(
              "mt-1 flex items-center justify-between border-t pt-3 font-mono text-[11px]",
              light ? "border-black/10 text-[#4b5563]" : "border-white/10 text-white/60",
            )}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Decorative backdrop that shows the glass pane against something colourful. */
export function GlassBackdrop({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div className={cn("relative isolate overflow-hidden rounded-2xl border border-border", className)}>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 80% at 15% 20%, #0e7490 0%, transparent 55%), radial-gradient(50% 70% at 85% 15%, #e2e8f0 0%, transparent 50%), radial-gradient(70% 90% at 70% 90%, #0b0d10 0%, transparent 60%), linear-gradient(140deg, #dbeafe 0%, #94a3b8 45%, #0f172a 100%)",
        }}
      />
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10 opacity-40 mix-blend-overlay" />
      {children}
    </div>
  )
}
