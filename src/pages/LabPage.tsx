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
import { OcclusionLab } from "@/components/lab/OcclusionLab"
import { SpectrumLab } from "@/components/lab/SpectrumLab"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

const EXPERIMENT_LINKS = [
  { id: "ink", index: "01", title: "自适应墨色" },
  { id: "frost", index: "02", title: "折射与霜密度" },
  { id: "frame-guard", index: "03", title: "帧管线与性能守卫" },
  { id: "occlusion", index: "04", title: "被遮挡窗口合成" },
  { id: "fsr1", index: "05", title: "超分（FSR1）对比" },
  { id: "spectrum", index: "06", title: "音频频谱（音域回响）" },
]

const BACKEND_COMPARE = [
  ["状态", "默认 / 推荐", "实验"],
  ["着色语言", "GLSL ES（client/src/10-webgl.js）", "WGSL（client/src/09-webgpu.js）"],
  ["模糊", "13-tap 泊松高斯，1–4 次 ping-pong FBO", "独立模糊前置通道"],
  ["初始化失败", "—", "拿不到 adapter 或初始化失败时自动回落 WebGL"],
  ["运行中丢失", "webglcontextlost → L5 逃生舱（静态半透明遮罩）", "device.lost → 触发第五层保护"],
  ["flow = 0 按需挂起", "已接入（≤ 0.02 时 1.5 s 后完全挂起）", "尚未接入（省电请用 WebGL）"],
  ["对上层接口", "start / stop / dispose / setParams / … / stats", "同一组接口，上层无需区分后端"],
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
    question: "背景亮度 L = 0.50 时，自适应墨色应选择哪种文字？",
    options: ["深色字", "浅色字"],
    answer: 0,
    explain: "黑字对比度 (0.50 + 0.05) / 0.05 = 11:1；白字对比度 1.05 / 0.55 ≈ 1.9:1，所以选深色墨。",
  },
  {
    id: "budget",
    question: "120 Hz 刷新率下，单帧时间预算约为多少？",
    options: ["33.3 ms", "16.7 ms", "8.3 ms"],
    answer: 2,
    explain: "1000 / 120 ≈ 8.33 ms；60 Hz 才是 16.7 ms。",
  },
  {
    id: "fsr1",
    question: "DSH Theme Engine 的 FSR1 上采样由哪两段组成？",
    options: ["双线性 + Lanczos", "12-tap EASU + RCAS", "棋盘混合 + TAA", "纯双线性一次采样"],
    answer: 1,
    explain: "client/src/10a-upscale.js 中是 AMD FidelityFX FSR1 的 MIT 许可移植：12-tap EASU + RCAS。",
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
                      "rounded-lg border px-3 py-1.5 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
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
        description="六个可交互实验，把液态玻璃背后的机制拆开看：自适应墨色、折射与霜密度、帧管线与性能守卫、被遮挡窗口合成、FSR1 超分、128 段音频频谱。每个实验遵循同一结构——一句话原理 → 交互演示 → 实时读数/图表 → 结论；开发者模式下多出可折叠的「开发者视角」（公式、伪代码、源码对应）。"
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="accent">6 个交互实验</Badge>
          <Badge variant="outline">Simulated · 前端模拟</Badge>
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
            <OcclusionLab />
          </Reveal>
          <Reveal>
            <FsrLab />
          </Reveal>
          <Reveal>
            <SpectrumLab />
          </Reveal>
        </div>

        {/* Bonus: backend comparison + quiz */}
        <section className="mt-16 border-t border-border pt-12" aria-labelledby="bonus-title">
          <Reveal>
            <SectionHeading
              mono="BONUS / BACKENDS + QUIZ"
              title="加分项：双后端能力对比与数学小测验"
              description="WebGL 与 WebGPU 暴露同一组接口，但内部实现、异常路径与省电能力不同；下面三题检查你有没有把前面的原理实验真正看懂。"
            />
          </Reveal>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <Reveal>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <caption className="sr-only">WebGL 与 WebGPU 后端能力对比表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">维度</th>
                      <th scope="col" className="px-4 py-3 font-medium">WebGL</th>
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
                来源：README「双后端」「五层保护」「已知边界」与 client/src/10-webgl.js、09-webgpu.js。
              </p>
            </Reveal>

            <Reveal delay={0.05}>
              <div className="flex flex-col gap-3">
                <MonoLabel>QUIZ / 色彩 · 延迟 · 超分</MonoLabel>
                <MiniQuiz />
              </div>
            </Reveal>
          </div>
        </section>

        <p className="mt-10 rounded-xl border border-dashed border-border bg-secondary/30 p-4 text-xs leading-relaxed text-muted-foreground">
          关于数据：本页所有实验的读数、图表与日志都在浏览器内由前端按公开公式或示意模型实时计算（Simulated），不连接本地 DSH，也不代表插件在你的机器上的真实性能；与源码对应的常量、公式和文件路径已在各实验的「开发者视角」中标注。
        </p>
      </div>
    </>
  )
}
