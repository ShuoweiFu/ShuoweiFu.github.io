import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/common/typography"
import { SimulationView } from "@/components/simulation/SimulationView"
import { SIM_DISCLAIMER } from "@/components/simulation/sim-types"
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
            直接复用 DSH-Theme-Engine 的真实着色器（<code className="font-mono text-xs">client/src/08-shaders.js</code> 的
            FRAGMENT_SHADER 与 13-tap 泊松高斯 BLUR_FRAGMENT_SHADER）和它的渲染参数：域扭曲、指针涟漪、色散、焦散、扫光、饱和度、压暗、
            一次性模糊预通道、动态分辨率与按需挂起，全部按插件原逻辑运行。拖动面板、调滑条，看到的玻璃就是插件渲染出来的那块玻璃。
            <span className="mt-2 block font-mono text-[11px] tracking-[0.06em] text-accent-text">
              SIMULATED · 不连接本地 DSH · 壁纸为本站自绘图片，其余为前端实时计算
            </span>
          </>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">模拟演示 / Simulated</Badge>
          <Badge variant="outline">插件原版 GLSL · WebGL（回退 Canvas2D）</Badge>
          <Badge variant="outline">3 档智能预设</Badge>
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
