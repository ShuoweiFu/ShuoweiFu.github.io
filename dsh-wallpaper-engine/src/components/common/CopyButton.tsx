import { Check, Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCopy } from "@/lib/hooks"
import { cn } from "@/lib/utils"

export function CopyButton({
  text,
  label,
  copyKey,
  message,
  className,
  variant = "ghost",
  size = "sm",
  showLabel = true,
  ariaLabel,
}: {
  text: string
  ariaLabel?: string
  label?: string
  copyKey?: string
  message?: string
  className?: string
  variant?: "ghost" | "outline" | "default" | "secondary"
  size?: "sm" | "xs" | "icon" | "icon-sm" | "default"
  showLabel?: boolean
}) {
  const { copy, copiedKey } = useCopy()
  const key = copyKey ?? text
  const copied = copiedKey === key
  const accessibleLabel = ariaLabel
    ? `${ariaLabel}${copied ? "（已复制）" : ""}`
    : label
      ? `${label}：${copied ? "已复制" : "复制"}`
      : copied
        ? "已复制"
        : "复制"

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      aria-label={accessibleLabel}
      title={label ?? "复制"}
      className={cn("font-mono text-xs", className)}
      onClick={() => copy(text, { key, message })}
    >
      {copied ? <Check className="text-accent-text" /> : <Copy />}
      {showLabel ? <span>{copied ? "已复制" : (label ?? "复制")}</span> : null}
    </Button>
  )
}
