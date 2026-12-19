import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/common/typography"
import { PlaygroundView } from "@/components/playground/PlaygroundView"
import { useMode } from "@/lib/mode"

export default function PlaygroundPage() {
  const { isDev } = useMode()
  return (
    <>
      <PageHeader
        mono="PLAYGROUND / 01"
        title="交互演示：壁纸中枢"
        description={
          <>
            用前端模拟还原 DSH Wallpaper Engine 的壁纸中枢：模拟库网格与类型筛选（视频 / 场景 / 网页 / 应用）、
            三类项目处理说明、完整属性面板（对齐 / 位置 / 翻转 / 倍速 / 音量 / 静音）与预设保存 / 导入导出。
            预览画布按插件<a className="font-mono text-xs"> uFit / uPan / uFlip </a>的同一套 UV 公式实时重绘。
            <span className="mt-2 block font-mono text-[11px] tracking-[0.06em] text-accent-text">
              SIMULATED · 不连接本机 Wallpaper Engine · 壁纸缩略图为本站程序化自绘
            </span>
          </>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">模拟演示 / Simulated</Badge>
          <Badge variant="outline">视频 / 网页 / 场景三类分流</Badge>
          <Badge variant="outline">属性面板 + 24 条预设上限</Badge>
          <Badge variant="outline">{isDev ? "开发者面板已展开" : "基础控件"}</Badge>
        </div>
      </PageHeader>

      <div className="container-page py-8 sm:py-10">
        <PlaygroundView />
      </div>
    </>
  )
}
