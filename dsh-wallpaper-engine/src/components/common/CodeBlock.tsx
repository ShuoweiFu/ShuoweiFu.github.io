import { cn } from "@/lib/utils"
import { CopyButton } from "./CopyButton"

export function CodeBlock({
  code,
  lang,
  title,
  className,
  copyKey,
  maxHeight,
}: {
  code: string
  lang?: string
  title?: string
  className?: string
  copyKey?: string
  maxHeight?: number
}) {
  return (
    <div
      className={cn(
        "group/code relative overflow-hidden rounded-xl border border-white/10 bg-code text-code-foreground shadow-sm",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] tracking-[0.12em] text-white/55 uppercase">
          <span aria-hidden="true" className="flex gap-1">
            <span className="size-1.5 rounded-full bg-white/25" />
            <span className="size-1.5 rounded-full bg-white/25" />
            <span className="size-1.5 rounded-full bg-[#22d3ee]/70" />
          </span>
          <span className="truncate">{title ?? lang ?? "code"}</span>
        </div>
        <CopyButton
          text={code}
          copyKey={copyKey ?? `code:${title ?? ""}:${code.slice(0, 24)}`}
          variant="ghost"
          size="xs"
          className="text-white/70 hover:bg-white/10 hover:text-white"
        />
      </div>
      <pre
        className="scrollbar-thin overflow-auto p-4 text-[12.5px] leading-relaxed"
        style={maxHeight ? { maxHeight } : undefined}
      >
        <code className="font-mono whitespace-pre">{code}</code>
      </pre>
    </div>
  )
}

/** One-line command strip with copy button — used in the hero and docs. */
export function CommandBox({
  command,
  className,
  label = "命令",
}: {
  command: string
  className?: string
  label?: string
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border border-border bg-card py-1.5 pr-1.5 pl-3.5",
        className,
      )}
    >
      <span aria-hidden="true" className="font-mono text-xs text-accent-text select-none">
        $
      </span>
      <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-foreground">{command}</code>
      <CopyButton
        text={command}
        label="复制"
        copyKey={`cmd:${command}`}
        message="安装命令已复制"
        variant="secondary"
        size="sm"
        className="shrink-0"
      />
      <span className="sr-only">{label}</span>
    </div>
  )
}
