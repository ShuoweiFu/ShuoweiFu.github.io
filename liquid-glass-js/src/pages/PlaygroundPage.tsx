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
        title="交互演示：液态玻璃"
        description={
          <>
            本页直接运行 <code className="font-mono text-xs">liquid-glass-js</code> 仓库里的真实渲染器（
            <code className="font-mono text-xs">src/webgl.js</code>、<code className="font-mono text-xs">src/upscale.js</code>）：
            域扭曲、指针涟漪、色散、焦散、扫光、13-tap 模糊预通道、8 种超分模式、2×2 / 4×4 SSAA 与自适应墨色全部真实执行。
            液态玻璃画布现在固定铺满整个网页背景，移动指针可在整页上看到涟漪；decideInk() + glassTokens() 按壁纸自动切换全站墨色与玻璃面板；调滑条与超分 / SSAA 选项，看到的就是这个库渲染出来的玻璃。
            <span className="mt-2 block font-mono text-[11px] tracking-[0.06em] text-accent-text">
              REAL RENDERER · 背景默认由本机 WGC 实时捕获（经 DSH-Wallpaper-Engine 宿主透出窗口下层内容，与 DSH 插件同一套 lg-capture.exe）· 未启动宿主时自动回退到自绘壁纸 / 上传图片
            </span>
          </>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">真实 WebGL2 / WebGPU 渲染</Badge>
          <Badge variant="outline">8 种超分 + 2×2 / 4×4 SSAA</Badge>
          <Badge variant="outline">3 档硬件预设</Badge>
          <Badge variant="outline">{isDev ? "开发者面板已展开" : "基础控件"}</Badge>
        </div>
      </PageHeader>

      <div className="container-page py-8 sm:py-10">
        <PlaygroundView />
      </div>
    </>
  )
}
