import { useState } from "react"
import { Check, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, PageHeader, SectionHeading } from "@/components/common/typography"
import { DevExportButton } from "@/components/lab/DevExportButton"
import { FrameGuardLab } from "@/components/lab/FrameGuardLab"
import { FrostSplitLab } from "@/components/lab/FrostSplitLab"
import { FsrLab } from "@/components/lab/FsrLab"
import { InkLab } from "@/components/lab/InkLab"
import { SsaaLab } from "@/components/lab/SsaaLab"
import { BACKEND_COMPARE } from "@/data/site"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

const EXPERIMENT_LINKS = [
  { id: "ink", index: "01", title: "自适应墨色" },
  { id: "frost", index: "02", title: "折射与霜密度" },
  { id: "frame-guard", index: "03", title: "帧管线与性能守卫" },
  { id: "fsr1", index: "04", title: "超分（FSR1）原理" },
  { id: "ssaa", index: "05", title: "真实超分与 SSAA" },
]

interface QuizQuestion {
  id: string
  question: string
  options: string[]
  answer: number
  explain: string
}

const QUIZ: QuizQuestion[] = [
  {
    id: "ink",
    question: "背景亮度 L = 0.50 时，decideInk() 应选择哪种文字？",
    options: ["深色字", "浅色字"],
    answer: 0,
    explain: "黑字对比度 (0.50 + 0.05) / 0.05 = 11:1；白字对比度 1.05 / 0.55 ≈ 1.9:1，所以选深色墨。",
  },
  {
    id: "ssaa",
    question: "liquid-glass-js 里的「SSAA 4×4」是怎么实现的？",
    options: [
      "WebGL1 硬件 MSAA 扩展 4×",
      "内部 4× 渲染，boxDown() 对精确 4×4 texel 块做 16 点平均",
      "先 FSR1 放大 4 倍再锐化",
      "四次双线性采样取平均",
    ],
    answer: 1,
    explain: "WebGL1 没有通用的硬件 MSAA FBO；src/upscale.js 的 boxDown() 在 ratio ≥ 3 时对 16 个源 texel 求平均。",
  },
  {
    id: "fsr1",
    question: "FSR1 超分由哪两段组成？",
    options: ["双线性 + Lanczos", "12-tap EASU + RCAS", "棋盘混合 + TAA", "纯双线性一次采样"],
    answer: 1,
    explain: "src/upscale.js 是 AMD FidelityFX FSR1 的 MIT 许可移植：12-tap EASU 放大 + RCAS（uSharp = 0.8）锐化。",
  },
]

function MiniQuiz() {
  const [picked, setPicked] = useState<Record<string, number>>({})
  return (
    <div className="flex flex-col gap-4" data-testid="lab-quiz">
      {QUIZ.map((q) => {
        const choice = picked[q.id]
        const answered = choice !== undefined
        const correct = answered && choice === q.answer
        return (
          <fieldset key={q.id} className="rounded-xl border border-border bg-card p-4">
            <legend className="px-1 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
              Q · {q.id}
            </legend>
            <p className="mb-3 text-sm font-medium">{q.question}</p>
            <div className="flex flex-wrap gap-2">
              {q.options.map((option, i) => {
                const isChoice = choice === i
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setPicked((prev) => ({ ...prev, [q.id]: i }))}
                    aria-pressed={isChoice}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-left text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      isChoice
                        ? correct
                          ? "border-accent bg-accent/10 text-accent-text"
                          : "border-destructive bg-destructive/10 text-destructive"
                        : "border-border text-muted-foreground hover:border-accent/40 hover:text-foreground",
                    )}
                  >
                    {option}
                  </button>
                )
              })}
            </div>
            {answered ? (
              <p
                className={cn(
                  "mt-3 flex items-start gap-1.5 text-xs leading-relaxed",
                  correct ? "text-accent-text" : "text-destructive",
                )}
                role="status"
              >
                {correct ? (
                  <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <X className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {correct ? "正确。" : `再想想——正确答案是「${q.options[q.answer]}」。`}
                  {q.explain}
                </span>
              </p>
            ) : null}
          </fieldset>
        )
      })}
    </div>
  )
}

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
        description="五个可交互实验，把液态玻璃背后的机制拆开看：自适应墨色、折射与霜密度、帧管线与性能守卫、FSR1 超分原理，以及直接调用库里真实 WebGL1 createUpscaler() 的超分与 SSAA 对比。每个实验遵循同一结构——一句话原理 → 交互演示 → 实时读数/图表 → 结论；开发者模式下多出可折叠的「开发者视角」（公式、伪代码、源码对应）。"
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

        {/* Bonus: backend comparison + quiz */}
        <section className="mt-16 border-t border-border pt-12" aria-labelledby="bonus-title">
          <Reveal>
            <SectionHeading
              mono="BONUS / BACKENDS + QUIZ"
              title="加分项：双后端能力对比与数学小测验"
              description="WebGL1 与 WebGPU 暴露同一组基础接口，但内部实现、异常路径与省电能力不同；下面三题检查你有没有把前面的原理实验真正看懂。"
            />
          </Reveal>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <Reveal>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <caption className="sr-only">WebGL1 与 WebGPU 后端能力对比表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">维度</th>
                      <th scope="col" className="px-4 py-3 font-medium">WebGL1</th>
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

            <Reveal delay={0.05}>
              <div className="flex flex-col gap-3">
                <MonoLabel>QUIZ / 墨色 · SSAA · 超分</MonoLabel>
                <MiniQuiz />
              </div>
            </Reveal>
          </div>
        </section>

        <p className="mt-10 rounded-xl border border-dashed border-border bg-secondary/30 p-4 text-xs leading-relaxed text-muted-foreground">
          关于数据：EXP.06 直接运行 vendored 的 `createUpscaler()`（真实 WebGL1 GLSL）；其余实验的读数、图表与日志在浏览器内由前端按公开公式或示意模型实时计算（Simulated / 教学近似），不代表你在目标设备上的真实性能；与源码对应的常量、公式和文件路径已在各实验的「开发者视角」中标注。
        </p>
      </div>
    </>
  )
}
