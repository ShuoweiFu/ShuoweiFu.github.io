import { useEffect, useState } from "react"
import { Keyboard } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DevExportButton } from "@/components/lab/DevExportButton"
import { Link } from "@/lib/router"
import { useMode } from "@/lib/mode"

const SHORTCUTS: [string, string][] = [
  ["Alt + M", "切换 用户模式 ⇄ 开发者模式"],
  ["?", "打开本快捷键面板"],
  ["Esc", "关闭弹层 / 移动端菜单"],
  ["方向键", "移动取色窗口或玻璃面板（聚焦后）"],
  ["Shift + 方向键", "调整玻璃面板尺寸"],
  ["← →", "移动分屏线（折射实验 / 超分实验）"],
]

/** Developer-mode-only shortcut cheatsheet + "copy debug info for AI" entry point. */
export function DevHelp() {
  const { isDev } = useMode()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isDev) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "?" || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return
      event.preventDefault()
      setOpen((v) => !v)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isDev])

  if (!isDev) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="开发者快捷键与调试信息"
          title="快捷键（?）"
          data-testid="dev-help"
        >
          <Keyboard />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>开发者工具 · 快捷键</DialogTitle>
          <DialogDescription>
            当前为开发者模式：显示公式、伪代码、源码路径、管线阶段与状态 JSON。
          </DialogDescription>
        </DialogHeader>
        <dl className="grid gap-2 rounded-lg border border-border bg-secondary/30 p-3.5">
          {SHORTCUTS.map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between gap-4 text-sm">
              <dt>
                <kbd className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px]">
                  {keys}
                </kbd>
              </dt>
              <dd className="text-right text-xs text-muted-foreground">{desc}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-2">
          <DevExportButton />
          <Button asChild variant="ghost" size="sm">
            <Link to="/lab" onClick={() => setOpen(false)}>
              前往原理实验
            </Link>
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          「复制给 AI 的调试信息」会导出 JSON：插件版本、当前路由，以及你在实时模拟与各实验里调过的参数，便于贴进对话排查。
        </p>
      </DialogContent>
    </Dialog>
  )
}
