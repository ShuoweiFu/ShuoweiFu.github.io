import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/common/typography"
import { SimulationView } from "@/components/simulation/SimulationView"
import { SIM_DISCLAIMER, TIER_CONFIG } from "@/components/simulation/sim-types"
import { useMode } from "@/lib/mode"

export default function SimulationPage() {
  const { isDev } = useMode()
  return (
    <>
      <PageHeader
        mono="SIMULATION / 01"
        title="实时模拟：液态玻璃"
        description={
          <>
            用浏览器里真实可行的 WebGL2（不支持时回退 Canvas2D）重绘一块液态玻璃：4 套程序化壁纸与本地图片上传、可拖拽可缩放的玻璃面板、片元着色器折射 / 模糊 / 霜面 / 着色、自适应墨色对比度读数，以及一套模拟的五层性能守卫。
            <span className="mt-2 block font-mono text-[11px] tracking-[0.06em] text-accent-text">
              SIMULATED · 不连接本地 DSH · 所有数值由前端生成
            </span>
          </>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">模拟演示 / Simulated</Badge>
          <Badge variant="outline">WebGL2 优先 · Canvas2D 回退</Badge>
          <Badge variant="outline">{Object.keys(TIER_CONFIG).length} 档性能</Badge>
          <Badge variant="outline">{isDev ? "开发者面板已展开" : "基础控件"}</Badge>
        </div>
      </PageHeader>

      <div className="container-page py-8 sm:py-10">
        <SimulationView />
        <p className="sr-only">{SIM_DISCLAIMER}</p>
      </div>
    </>
  )
}
