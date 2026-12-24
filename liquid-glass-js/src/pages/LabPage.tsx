import { Badge } from "@/components/ui/badge"
import { Reveal } from "@/components/common/Reveal"
import { PageHeader, SectionHeading } from "@/components/common/typography"
import { DevExportButton } from "@/components/lab/DevExportButton"
import { FrameGuardLab } from "@/components/lab/FrameGuardLab"
import { FrostSplitLab } from "@/components/lab/FrostSplitLab"
import { FsrLab } from "@/components/lab/FsrLab"
import { InkLab } from "@/components/lab/InkLab"
import { SsaaLab } from "@/components/lab/SsaaLab"
import { BACKEND_COMPARE } from "@/data/site"
import { useMode } from "@/lib/mode"

const EXPERIMENT_LINKS = [
  { id: "ink", index: "01", title: "自适应墨色" },
  { id: "frost", index: "02", title: "折射与霜密度" },
  { id: "frame-guard", index: "03", title: "帧管线与性能守卫" },
  { id: "fsr1", index: "04", title: "超分（FSR1）原理" },
  { id: "ssaa", index: "05", title: "真实超分与 SSAA" },
]

function scrollToExperiment(id: string) {
  const el = document.getElementById(`exp-${id}`)
  if (!el) return
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" })
}

export default function LabPage() {
  const { isDev } = useMode()

  return (
    <>
      <PageHeader
        mono="LAB / 04"
        title="原理实验"
        description="五个可交互实验，把液态玻璃背后的机制拆开看：自适应墨色、折射与霜密度、帧管线与性能守卫、FSR1 超分原理，以及直接调用库里真实 WebGL2 createUpscaler() 的超分与 SSAA 对比。每个实验遵循同一结构——一句话原理 → 交互演示 → 实时读数/图表 → 结论；开发者模式下多出可折叠的「开发者视角」（公式、伪代码、源码对应）。"
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="accent">5 个交互实验</Badge>
          <Badge variant="outline">EXP.06 为真实 GLSL 执行</Badge>
          <Badge variant="outline">其余为前端模拟 / 教学近似</Badge>
          <Badge variant="outline">{isDev ? "开发者视角已启用" : "演示 + 结论"}</Badge>
          {isDev ? <DevExportButton className="ml-auto" /> : null}
        </div>
      </PageHeader>

      <div className="container-page py-8 sm:py-10">
        <nav aria-label="实验目录" className="mb-8 flex flex-wrap gap-1.5">
          {EXPERIMENT_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToExperiment(item.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-accent/50 hover:text-foreground"
            >
              <span className="text-accent-text">{item.index}</span>
              {item.title}
            </button>
          ))}
        </nav>

        <div className="flex flex-col gap-8">
          <Reveal>
            <InkLab />
          </Reveal>
          <Reveal>
            <FrostSplitLab />
          </Reveal>
          <Reveal>
            <FrameGuardLab />
          </Reveal>
          <Reveal>
            <FsrLab />
          </Reveal>
          <Reveal>
            <SsaaLab />
          </Reveal>
        </div>

        {/* Bonus: backend comparison */}
        <section className="mt-16 border-t border-border pt-12" aria-labelledby="bonus-title">
          <Reveal>
            <SectionHeading
              mono="BONUS / BACKENDS"
              title="加分项：双后端能力对比"
              description="WebGL2 与 WebGPU 暴露同一组基础接口，但内部实现、异常路径与省电能力不同。"
            />
          </Reveal>

          <div className="mt-8 max-w-4xl">
            <Reveal>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <caption className="sr-only">WebGL2 与 WebGPU 后端能力对比表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">维度</th>
                      <th scope="col" className="px-4 py-3 font-medium">WebGL2</th>
                      <th scope="col" className="px-4 py-3 font-medium">WebGPU</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BACKEND_COMPARE.map(([dim, gl, gpu]) => (
                      <tr key={dim} className="border-b border-border align-top last:border-0">
                        <th scope="row" className="w-[24%] px-4 py-3 font-medium whitespace-nowrap">
                          {dim}
                        </th>
                        <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{gl}</td>
                        <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{gpu}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 font-mono text-[10.5px] leading-relaxed text-muted-foreground">
                来源：src/webgl.js · src/webgpu.js · src/renderer.js · src/config.js。
              </p>
            </Reveal>
          </div>
        </section>

        <p className="mt-10 rounded-xl border border-dashed border-border bg-secondary/30 p-4 text-xs leading-relaxed text-muted-foreground">
          关于数据：EXP.06 直接运行 vendored 的 `createUpscaler()`（真实 WebGL2 GLSL）；其余实验的读数、图表与日志在浏览器内由前端按公开公式或示意模型实时计算（Simulated / 教学近似），不代表你在目标设备上的真实性能；与源码对应的常量、公式和文件路径已在各实验的「开发者视角」中标注。
        </p>
      </div>
    </>
  )
}
