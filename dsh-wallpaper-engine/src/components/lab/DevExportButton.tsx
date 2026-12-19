import { useState } from "react"
import { toast } from "sonner"
import { Bug } from "lucide-react"
import { Button } from "@/components/ui/button"
import { VERSION_DISPLAY } from "@/data/site"
import { copyDebugInfo } from "@/lib/lab-store"

/** Developer-mode helper: copies a JSON snapshot of the current experiment parameters. */
export function DevExportButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false)
  const handle = async () => {
    setBusy(true)
    try {
      await copyDebugInfo(VERSION_DISPLAY)
      toast.success("已复制给 AI 的调试信息 JSON（含当前实验参数）")
    } catch {
      toast.error("复制失败，请手动复制页面中的状态 JSON")
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handle}
      disabled={busy}
      data-testid="copy-debug-info"
      className={className}
    >
      <Bug /> 复制给 AI 的调试信息
    </Button>
  )
}
