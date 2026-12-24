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
            <b className="text-foreground">联动本机 Wallpaper Engine</b>：在本机运行{" "}
            <code className="font-mono text-xs">DSH-Wallpaper-Engine</code> 的 <code className="font-mono text-xs">npm run host</code>
            （默认 http://127.0.0.1:18787/wallpaper-engine，已带 CORS），页面上方点「连接」即可读取真实 WE 库：视频走
            /media Range 流、场景由 WebWallGL 实时渲染、网页经 /web/open 沙箱镜像，并可真实 POST /we/apply 让 WE 切换壁纸。{" "}
            <b className="text-foreground">自定义上传</b>：视频、网页（单 HTML 或文件夹）、场景（scene.pkg 或含 scene.json
            的文件夹）写入本机 IndexedDB 持久缓存，刷新后仍在；网页与场景由 Service Worker 虚拟路径提供并用真实 WebWallGL
            引擎渲染。未连接本机时仍保留模拟示例。
            <span className="mt-2 block font-mono text-[11px] tracking-[0.06em] text-accent-text">
              LOCAL BRIDGE + LOCAL CACHE · 模拟示例标注 Simulated · 壁纸缩略图由本站程序化自绘
            </span>
          </>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">本机联动 · 本地缓存</Badge>
          <Badge variant="outline">视频 / 网页 / 场景三类分流</Badge>
          <Badge variant="outline">模拟示例已标注 Simulated</Badge>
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
