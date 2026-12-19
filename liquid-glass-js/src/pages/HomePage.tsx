import { useState } from "react"
import { ArrowRight, BookOpen, Pause, Play, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CodeBlock, CommandBox } from "@/components/common/CodeBlock"
import { GlassBackdrop, GlassPanel } from "@/components/common/GlassPanel"
import { GithubIcon } from "@/components/common/icons"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, SectionHeading } from "@/components/common/typography"
import {
  CAPABILITIES,
  GITHUB_URL,
  HERO,
  LIBRARY,
  LICENSE,
  PROBLEMS,
  REQUIREMENTS,
  SOURCE_GITHUB_URL,
  STEPS,
  VERSION_DISPLAY,
} from "@/data/site"
import { useMode } from "@/lib/mode"
import { Link } from "@/lib/router"

const SNIPPETS = [
  {
    mono: "01 / MINIMAL",
    title: "最小接入",
    code: HERO.snippet,
  },
  {
    mono: "02 / BACKEND + LIVE",
    title: "后端选择与活体纹理",
    code: `import { createRenderer } from "liquid-glass-js";

const glass = await createRenderer({
  mode: "webgpu",          // 失败自动回落 WebGL2
  fallbackToWebGL: true,
  container: document.getElementById("stage"),
  onInk: (sample) => console.log("ink probe", sample),
});

const source = document.createElement("canvas"); // 你自己的动画源
await glass.setWallpaperCanvas(source);
glass.start();`,
  },
  {
    mono: "03 / UPSCALE + INK",
    title: "超分 / SSAA 与自适应墨色",
    code: `import { decideInk, glassTokens, applyGlassTokens } from "liquid-glass-js";

glass.setUpscale({ mode: "fsr1", scale: 0.65, msaa: 1 });
// 或 2x2 / 4x4 SSAA（与超分互斥）
glass.setUpscale({ mode: "off", scale: 1, msaa: 2 });

const { ink, veil } = decideInk(sample.content, 0.55, 0.34, true);
applyGlassTokens(
  document.documentElement,
  glassTokens(0.55, veil, ink, { force: "dark" }),
  "dark"
);`,
  },
]

export function HomePage() {
  const { isDev } = useMode()
  const [paused, setPaused] = useState(false)

  return (
    <>
      {/* ───────────────────────── Hero ───────────────────────── */}
      <section className="relative overflow-hidden border-b border-border">
        <div aria-hidden="true" className="bg-fade-grid absolute inset-0" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-[-10%] h-[420px] w-[520px] rounded-full bg-accent/10 blur-3xl"
          style={{ animation: paused ? "none" : "pulse 9s ease-in-out infinite" }}
        />
        <div className="container-page relative grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:gap-14 lg:py-24">
          <div className="flex flex-col items-start gap-5">
            <MonoLabel>{HERO.eyebrow}</MonoLabel>
            <div className="flex flex-col gap-3">
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-[3.4rem] lg:leading-[1.05]">
                {HERO.title}
              </h1>
              <p className="text-xl font-medium tracking-tight text-foreground sm:text-2xl">{HERO.tagline}</p>
              <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground text-pretty sm:text-base">
                {HERO.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button asChild size="lg" className="h-11 px-5">
                <Link to="/demo">
                  进入交互演示 <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5 bg-background/70">
                <Link to="/docs">
                  <BookOpen /> 查看技术文档
                </Link>
              </Button>
            </div>

            <CommandBox command={HERO.cloneCommand} className="w-full max-w-md bg-card/80 backdrop-blur" label="克隆仓库" />

            <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">版本</dt>
                <dd data-testid="hero-version">{VERSION_DISPLAY}</dd>
              </div>
              <span aria-hidden="true">/</span>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-accent-text" aria-hidden="true" />
                <dt className="sr-only">许可证</dt>
                <dd>{LICENSE}</dd>
              </div>
              <span aria-hidden="true">/</span>
              <div>
                <dt className="sr-only">提取自</dt>
                <dd>DSH Theme Engine {LIBRARY.sourceVersionDisplay}</dd>
              </div>
            </dl>
          </div>

          <Reveal delay={0.1} className="relative">
            <div className="relative">
              <MonoLabel tone="muted" className="mb-3">
                SPECIMEN 01 / 玻璃示意（CSS MOCK）
              </MonoLabel>
              <GlassBackdrop className="p-5 sm:p-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10"
                  style={{
                    background:
                      "radial-gradient(45% 60% at 70% 30%, rgba(34,211,238,0.35), transparent 60%), radial-gradient(40% 55% at 20% 80%, rgba(139,92,246,0.22), transparent 60%)",
                    backgroundSize: "160% 160%",
                    animation: paused ? "none" : "drift 14s ease-in-out infinite alternate",
                    animationPlayState: paused ? "paused" : "running",
                  }}
                />
                <GlassPanel
                  tone="dark"
                  eyebrow="LIQUID GLASS · ADAPTIVE INK"
                  title="把一块会流动的玻璃放进任何网页"
                  footer={
                    <>
                      <span>7.0:1 · WCAG AA</span>
                      <span className="text-[#22d3ee]">INK AUTO</span>
                    </>
                  }
                >
                  域扭曲、指针涟漪、色散、焦散与扫光都在片元着色器里实时计算；在 WebGL2 上运行（GLSL ES 3.00），文字颜色由
                  decideInk() 按 WCAG 对比度自动选择。
                </GlassPanel>
              </GlassBackdrop>

              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  示意动画 / CSS mock
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setPaused((v) => !v)}
                  aria-pressed={paused}
                  className="font-mono text-[10px] tracking-[0.08em] text-muted-foreground"
                >
                  {paused ? <Play /> : <Pause />}
                  {paused ? "恢复背景动效" : "暂停背景动效"}
                </Button>
              </div>
            </div>
          </Reveal>
        </div>

        {isDev ? (
          <div className="container-page relative pb-8">
            <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border font-mono text-[11px] sm:grid-cols-3">
              {[
                ["REPO", GITHUB_URL.replace("https://", "")],
                ["SOURCE", SOURCE_GITHUB_URL.replace("https://", "")],
                ["EXTRACTED", `${LIBRARY.extractedAt} · from ${LIBRARY.sourceVersionDisplay}`],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1 bg-card/85 px-3.5 py-2.5 backdrop-blur">
                  <span className="text-[10px] tracking-[0.14em] text-muted-foreground">{k}</span>
                  <span className="truncate text-foreground">{v}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* ───────────────────── Problems ───────────────────── */}
      <section className="border-b border-border">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.01 / WHY IT EXISTS"
              title="它解决什么问题"
              description="把玻璃做得好看只是第一步：可读性、性能与分辨率互相牵制，这个库用三套机制逐一拆解。"
            />
          </Reveal>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {PROBLEMS.map((problem, i) => (
              <Reveal key={problem.id} delay={i * 0.06}>
                <article className="corner-ticks relative flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-colors hover:border-accent/40">
                  <div className="flex items-center justify-between">
                    <MonoLabel tone="muted">{problem.index}</MonoLabel>
                    <span className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                      {problem.label}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold">{problem.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{problem.body}</p>
                  <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                        → 答案
                      </span>
                      <span className="text-sm font-medium text-accent-text">{problem.answer}</span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xl font-semibold tabular-nums">{problem.metric}</div>
                      <div className="text-[10px] text-muted-foreground">{problem.metricLabel}</div>
                    </div>
                  </div>
                  {isDev ? (
                    <code className="block truncate rounded-md border border-border bg-secondary/50 px-2 py-1 font-mono text-[10px] text-muted-foreground">
                      {problem.source}
                    </code>
                  ) : null}
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── Capabilities ───────────────────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.02 / CAPABILITIES"
              title="核心能力概览"
              description="全部来自提取后的真实源码（src/ 目录）；每一项都有对应模块与导出 API。"
            />
          </Reveal>
          <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap, i) => (
              <Reveal key={cap.index} delay={(i % 4) * 0.05} className="bg-card">
                <article className="group flex h-full flex-col gap-3 bg-card p-5 transition-colors hover:bg-card/60">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-2xl font-semibold text-accent-text/80 tabular-nums transition-colors group-hover:text-accent-text">
                      {cap.index}
                    </span>
                    <span className="font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase">
                      {cap.mono}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold">{cap.title}</h3>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">{cap.summary}</p>
                  {isDev ? (
                    <code className="mt-auto block truncate border-t border-border pt-3 font-mono text-[10px] text-muted-foreground">
                      {cap.source}
                    </code>
                  ) : null}
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── Code integration ───────────────────── */}
      <section className="border-b border-border">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.03 / INTEGRATION"
              title="三段代码接入"
              description={'纯 ESM、零依赖。可以直接在浏览器里用 <script type="module"> 运行，也可以打包进 React / Vue / 任意前端工程。'}
            />
          </Reveal>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {SNIPPETS.map((item, i) => (
              <Reveal key={item.mono} delay={i * 0.06} className="min-w-0">
                <div className="flex h-full flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <MonoLabel tone="muted">{item.mono}</MonoLabel>
                    <span className="text-xs font-medium text-muted-foreground">{item.title}</span>
                  </div>
                  <CodeBlock code={item.code} title={item.title} copyKey={`home-${item.mono}`} maxHeight={330} />
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── Steps ───────────────────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.04 / QUICK START"
              title="三步上手"
              description="引入、选纹理、调参数。第一次使用照着做，全程不超过一分钟。"
            />
          </Reveal>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <Reveal key={step.index} delay={i * 0.06}>
                <li className="relative flex h-full list-none flex-col gap-3 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-3xl font-semibold text-accent-text/70 tabular-nums">
                      {step.index}
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                      {step.mono}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  {step.code ? (
                    <code className="mt-auto block overflow-x-auto rounded-md border border-border bg-secondary/60 px-2.5 py-2 font-mono text-[11px] whitespace-pre text-foreground">
                      {step.code}
                    </code>
                  ) : null}
                </li>
              </Reveal>
            ))}
          </ol>

          <Reveal delay={0.1}>
            <div className="mt-8 rounded-xl border border-border bg-card p-5">
              <div className="mb-3 flex items-center gap-2">
                <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                  运行环境
                </span>
              </div>
              <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {REQUIREMENTS.map((req) => (
                  <div key={req.item} className="flex gap-2 text-sm">
                    <dt className="shrink-0 font-mono text-xs leading-6 text-muted-foreground">{req.item}</dt>
                    <dd className="leading-6 text-foreground/90">{req.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────────────────── Closing band ───────────────────── */}
      <section className="container-page py-14 sm:py-16">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-9">
          <div aria-hidden="true" className="bg-grid absolute inset-0 opacity-60" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="flex max-w-xl flex-col gap-2">
              <MonoLabel>SYS.05 / NEXT</MonoLabel>
              <h2 className="text-2xl font-semibold">先在浏览器里摸一摸这块玻璃</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                交互演示直接运行本仓库提取出的液体玻璃渲染器：8 种超分模式、2×2 / 4×4 SSAA、WebGL2 / WebGPU 双后端与自适应墨色读数，全部真实生效。
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="accent">真实 WebGL 渲染</Badge>
                <Badge variant="outline">zero dependency</Badge>
                <Badge variant="outline">pure ESM</Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button asChild size="lg">
                <Link to="/demo">
                  进入交互演示 <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener">
                  <GithubIcon className="size-4" /> GitHub
                </a>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <Link to="/docs">技术文档</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default HomePage
