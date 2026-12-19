import { useMemo, useState } from "react"
import { Cpu, Layers, ShieldCheck, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PipelineDiagram } from "@/components/common/PipelineDiagram"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, PageHeader, SectionHeading } from "@/components/common/typography"
import {
  FEATURE_MATRIX,
  MATRIX_FILTERS,
  type MatrixFilter,
} from "@/data/features"
import {
  BACKEND_COMPARE,
  GUARD_LAYERS,
  PARAMS,
  TIERS,
  UPSCALE_ROWS,
} from "@/data/site"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

function FilterChips({
  value,
  onChange,
}: {
  value: MatrixFilter
  onChange: (next: MatrixFilter) => void
}) {
  return (
    <div role="group" aria-label="按分类筛选特性" className="flex flex-wrap gap-1.5">
      {MATRIX_FILTERS.map((filter) => {
        const active = filter.id === value
        return (
          <button
            key={filter.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(filter.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              active
                ? "border-accent bg-accent/10 text-accent-text"
                : "border-border text-muted-foreground hover:border-accent/40 hover:text-foreground",
            )}
          >
            {filter.label}
          </button>
        )
      })}
    </div>
  )
}

const TAG_STYLE: Record<string, string> = {
  超分: "border-accent/30 bg-accent/[0.08] text-accent-text",
  抗锯齿: "border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-600 dark:text-emerald-300",
  回退: "border-border bg-secondary text-muted-foreground",
}

export default function FeaturesPage() {
  const { isDev } = useMode()
  const [filter, setFilter] = useState<MatrixFilter>("all")
  const rows = useMemo(
    () => (filter === "all" ? FEATURE_MATRIX : FEATURE_MATRIX.filter((row) => row.filter === filter)),
    [filter],
  )

  return (
    <>
      <PageHeader
        mono="FEATURES / 02"
        title="特性与渲染管线"
        description={
          <>
            从纹理上传到屏幕输出，liquid-glass-js 的每一段管线都能在 <code className="font-mono text-xs">src/</code>{" "}
            里找到对应实现：13-tap 泊松高斯预通道、GLSL ES 3.00 液态主着色器、8 种超分模式、2×2 / 4×4 SSAA
            盒式解析、WebGPU 实验后端与自适应墨色 token。
          </>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">WebGL2 优先</Badge>
          <Badge variant="outline">WebGPU 实验后端</Badge>
          <Badge variant="outline">FSR1 · TAAU · Bicubic · Lanczos</Badge>
          <Badge variant="outline">SSAA 2×2 / 4×4</Badge>
          <Badge variant="outline">{isDev ? "开发者备注已展开" : "用户视图"}</Badge>
        </div>
      </PageHeader>

      {/* ───────── Pipeline ───────── */}
      <section className="border-b border-border">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.01 / RENDER PIPELINE"
              title="渲染管线"
              description="点击任意阶段查看说明；开发者模式下额外显示实现细节与源码路径。"
            />
          </Reveal>
          <div className="mt-8">
            <PipelineDiagram />
          </div>
        </div>
      </section>

      {/* ───────── Feature matrix ───────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.02 / FEATURE MATRIX"
              title="特性矩阵"
              description="功能 × 用户价值 × 所属模块；开发者模式下多出一列实现备注。支持按分类筛选。"
            />
          </Reveal>
          <div className="mt-6">
            <FilterChips value={filter} onChange={setFilter} />
          </div>
          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <caption className="sr-only">liquid-glass-js 特性矩阵</caption>
              <thead>
                <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">功能</th>
                  <th scope="col" className="px-4 py-3 font-medium">用户价值</th>
                  <th scope="col" className="px-4 py-3 font-medium">所属模块</th>
                  {isDev ? <th scope="col" className="px-4 py-3 font-medium">开发者备注</th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border align-top last:border-0 hover:bg-secondary/20">
                    <th scope="row" className="w-[20%] px-4 py-3 font-medium whitespace-nowrap">
                      {row.name}
                    </th>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.value}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {row.module}
                      </span>
                    </td>
                    {isDev ? (
                      <td className="px-4 py-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                        {row.devNote}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 font-mono text-[10.5px] text-muted-foreground">
            共 {rows.length} 项 · 来源：src/shaders.js · src/webgl.js · src/upscale.js · src/ink.js · src/guard.js · src/config.js
          </p>
        </div>
      </section>

      {/* ───────── Upscale + SSAA ───────── */}
      <section className="border-b border-border">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.03 / UPSCALE + SSAA"
              title="8 种超分模式与 2×2 / 4×4 SSAA"
              description="全部在 WebGL2（GLSL ES 3.00）内完成：没有计算着色器、没有 storage texture。msaa 沿用历史 SSAA 超采样实现，与超分互斥使用。"
            />
          </Reveal>
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
            <Reveal>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <caption className="sr-only">超分与 SSAA 模式表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">模式</th>
                      <th scope="col" className="px-4 py-3 font-medium">实现</th>
                      <th scope="col" className="px-4 py-3 font-medium">类别</th>
                    </tr>
                  </thead>
                  <tbody>
                    {UPSCALE_ROWS.map((row) => (
                      <tr key={row.id} className="border-b border-border align-top last:border-0">
                        <th scope="row" className="w-[26%] px-4 py-3 font-mono text-[12px] font-medium whitespace-nowrap">
                          {row.name}
                        </th>
                        <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.summary}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={cn("rounded-full border px-2 py-0.5 font-mono text-[10px]", TAG_STYLE[row.tag])}>
                            {row.tag}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 font-mono text-[10.5px] text-muted-foreground">
                来源：src/upscale.js · src/webgl.js render() —— FSR1 为 AMD FidelityFX 的 MIT 许可 GLSL ES 3.00 移植。
              </p>
            </Reveal>

            <div className="flex flex-col gap-4">
              <Reveal>
                <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-4 text-accent-text" aria-hidden="true" />
                    <MonoLabel>WHY SSAA</MonoLabel>
                  </div>
                  <h3 className="text-base font-semibold">为什么是 SSAA 而不是 MSAA</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    WebGL2 已支持多重采样 renderbuffer，但为了让 msaa 设置与旧版输出保持一致，仍沿用 SSAA 超采样方案：主着色器以
                    2× / 4× 分辨率渲染到 sceneTarget，再由 <code className="font-mono text-xs">boxDown()</code>{" "}
                    对一个输出像素对应的精确 2×2 / 4×4 源 texel 块做平均——不是一次双线性采样只看中心 4 个 texel。
                  </p>
                  <div className="mt-auto grid grid-cols-2 gap-2 border-t border-border pt-4 font-mono text-[11px]">
                    <div>
                      <div className="text-muted-foreground">2×2 SSAA</div>
                      <div className="mt-0.5 font-semibold">4 点精确平均</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">4×4 SSAA</div>
                      <div className="mt-0.5 font-semibold">16 点 · 16 MP 上限</div>
                    </div>
                  </div>
                </article>
              </Reveal>
              <Reveal delay={0.05}>
                <article className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center gap-2">
                    <Layers className="size-4 text-accent-text" aria-hidden="true" />
                    <MonoLabel>MUTUAL EXCLUSION</MonoLabel>
                  </div>
                  <h3 className="text-base font-semibold">超分与 SSAA 互斥</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    两者都改变内部渲染尺寸：把超采样图像再送进超分器等于反向降采样。{" "}
                    <code className="font-mono text-xs">setUpscale()</code> 中显式传入的一方生效，
                    <code className="font-mono text-xs">normalizeSettings()</code> 在持久化层做同样的约束。
                  </p>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-secondary/50 p-3 font-mono text-[11px] leading-relaxed text-foreground/80">
{`setUpscale({ mode: "fsr1", msaa: 4 }) // → fsr1, msaa 1
setUpscale({ msaa: 4 })               // → off,  msaa 4`}
                  </pre>
                </article>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Params ───────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.04 / PARAMETERS"
              title="外观参数与默认值"
              description="默认值来自 src/config.js DEFAULT_SETTINGS；每个参数都直接驱动着色器或 token 计算。"
            />
          </Reveal>
          <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <caption className="sr-only">外观参数表</caption>
              <thead>
                <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">参数</th>
                  <th scope="col" className="px-4 py-3 font-medium">范围</th>
                  <th scope="col" className="px-4 py-3 font-medium">默认</th>
                  <th scope="col" className="px-4 py-3 font-medium">作用</th>
                </tr>
              </thead>
              <tbody>
                {PARAMS.map((row) => (
                  <tr key={row.name} className="border-b border-border align-top last:border-0">
                    <th scope="row" className="px-4 py-3 font-mono text-[12px] font-medium whitespace-nowrap">
                      {row.name}
                    </th>
                    <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap text-muted-foreground">{row.range}</td>
                    <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap">{row.def}</td>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ───────── Tiers + guards ───────── */}
      <section className="border-b border-border">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.05 / HARDWARE + GUARDS"
              title="硬件自适应档位与五层性能守卫"
              description="probeHardware() 只在本地读取显卡字符串并分类；PRESETS 只写性能参数，不改外观。"
            />
          </Reveal>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Reveal>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                  <caption className="sr-only">硬件自适应档位表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">档位</th>
                      <th scope="col" className="px-4 py-3 font-medium">显卡特征</th>
                      <th scope="col" className="px-4 py-3 font-medium">后端 / 帧率 / DRS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TIERS.map((tier) => (
                      <tr key={tier.id} className="border-b border-border align-top last:border-0">
                        <th scope="row" className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium">{tier.name}</div>
                          <div className="font-mono text-[10px] text-accent-text">{tier.id}</div>
                        </th>
                        <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{tier.gpu}</td>
                        <td className="px-4 py-3 font-mono text-[11px] leading-relaxed whitespace-nowrap">
                          <div>{tier.backend}</div>
                          <div>{tier.fps} fps · DRS {tier.dynamicScale ? "开" : "关"}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>

            <Reveal delay={0.05}>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {GUARD_LAYERS.map((layer) => (
                  <article key={layer.layer} className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-accent-text">{layer.layer}</span>
                      <ShieldCheck className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold">{layer.name}</h3>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">{layer.body}</p>
                    {isDev ? (
                      <code className="mt-auto block truncate border-t border-border pt-2 font-mono text-[10px] text-muted-foreground">
                        {layer.source}
                      </code>
                    ) : null}
                  </article>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────── Backend compare ───────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.06 / BACKENDS"
              title="WebGL2 与 WebGPU 双后端"
              description="两个后端暴露同一组基础接口，但内部实现、异常路径与省电能力不同；WebGPU 是实验性的。"
            />
          </Reveal>
          <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <caption className="sr-only">WebGL2 与 WebGPU 后端能力对比</caption>
              <thead>
                <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">维度</th>
                  <th scope="col" className="px-4 py-3 font-medium">WebGL2（默认）</th>
                  <th scope="col" className="px-4 py-3 font-medium">WebGPU（实验）</th>
                </tr>
              </thead>
              <tbody>
                {BACKEND_COMPARE.map(([dim, gl, gpu]) => (
                  <tr key={dim} className="border-b border-border align-top last:border-0">
                    <th scope="row" className="w-[20%] px-4 py-3 font-medium whitespace-nowrap">
                      {dim}
                    </th>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{gl}</td>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{gpu}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 flex items-center gap-1.5 font-mono text-[10.5px] text-muted-foreground">
            <Cpu className="size-3.5" aria-hidden="true" /> 来源：src/webgl.js · src/webgpu.js · src/renderer.js · src/config.js
          </p>
        </div>
      </section>
    </>
  )
}
