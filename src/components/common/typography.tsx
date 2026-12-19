import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Small monospace engineering label, e.g. "SYS.01 / GLASS PIPELINE". */
export function MonoLabel({
  children,
  className,
  tone = "accent",
  as: Tag = "span",
}: {
  children: ReactNode
  className?: string
  tone?: "accent" | "muted"
  as?: "span" | "p" | "div"
}) {
  return (
    <Tag
      className={cn(
        "inline-flex items-center gap-2 font-mono text-[11px] leading-none font-medium tracking-[0.16em] uppercase",
        tone === "accent" ? "text-accent-text" : "text-muted-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-px w-4", tone === "accent" ? "bg-accent-text/70" : "bg-border")}
      />
      {children}
    </Tag>
  )
}

/** Inline renderer for the small markdown subset used in data files: **bold** and `code`. */
export function InlineText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={index} className="font-semibold text-foreground">
              {part.slice(2, -2)}
            </strong>
          )
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={index}
              className="rounded border border-border/70 bg-secondary/80 px-1 py-0.5 font-mono text-[0.84em] break-words text-foreground"
            >
              {part.slice(1, -1)}
            </code>
          )
        }
        return <span key={index}>{part}</span>
      })}
    </>
  )
}

export function SectionHeading({
  mono,
  title,
  description,
  align = "left",
  className,
}: {
  mono: string
  title: string
  description?: string
  align?: "left" | "center"
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex max-w-2xl flex-col gap-3",
        align === "center" && "mx-auto items-center text-center",
        className,
      )}
    >
      <MonoLabel>{mono}</MonoLabel>
      <h2 className="text-2xl font-semibold sm:text-3xl">{title}</h2>
      {description ? (
        <p className="text-[15px] leading-relaxed text-muted-foreground text-pretty">{description}</p>
      ) : null}
    </div>
  )
}

export function PageHeader({
  mono,
  title,
  description,
  children,
}: {
  mono: string
  title: string
  description: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="border-b border-border">
      <div className="container-page relative pt-10 pb-9 sm:pt-14 sm:pb-12">
        <div
          aria-hidden="true"
          className="bg-grid-sm pointer-events-none absolute inset-0 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]"
        />
        <div className="relative flex flex-col gap-4">
          <MonoLabel>{mono}</MonoLabel>
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <div className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground text-pretty">
            {description}
          </div>
          {children}
        </div>
      </div>
    </header>
  )
}
