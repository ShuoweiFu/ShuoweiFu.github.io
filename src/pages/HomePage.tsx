import { useState } from "react"
import {
  ArrowRight,
  BookOpen,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { GlassBackdrop, GlassPanel } from "@/components/common/GlassPanel"
import { CommandBox } from "@/components/common/CodeBlock"
import { GithubIcon } from "@/components/common/icons"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, SectionHeading } from "@/components/common/typography"
import { EntryTabs } from "@/components/home/EntryTabs"
import { HeroCanvas } from "@/components/home/HeroCanvas"
import {
  CAPABILITIES,
  GITHUB_URL,
  HERO,
  LICENSE,
  NPM_URL,
  PLUGIN,
  PROBLEMS,
  REQUIREMENTS,
  STEPS,
  VERSION_DISPLAY,
} from "@/data/site"
import { useMode } from "@/lib/mode"
import { Link } from "@/lib/router"

export function HomePage() {
  const { isDev } = useMode()
  const [paused, setPaused] = useState(false)

  return (
    <>
      {/* ───────────────────────── Hero ───────────────────────── */}
      <section className="relative overflow-hidden border-b border-border">
        <div aria-hidden="true" className="bg-fade-grid absolute inset-0" />
        <HeroCanvas paused={paused} />
        <div className="container-page relative grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:gap-14 lg:py-24">
          <div className="flex flex-col items-start gap-5">
            <MonoLabel>{HERO.eyebrow}</MonoLabel>
            <div className="flex flex-col gap-3">
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-[3.4rem] lg:leading-[1.05]">
                {HERO.title}
              </h1>
              <p className="text-xl font-medium tracking-tight text-foreground sm:text-2xl">
                {HERO.tagline}
              </p>
              <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground text-pretty sm:text-base">
                {HERO.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button asChild size="lg" className="h-11 px-5">
                <Link to="/simulation">
                  进入实时模拟 <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5 bg-background/70">
                <Link to="/docs">
                  <BookOpen /> 查看技术文档
                </Link>
              </Button>
            </div>

            <CommandBox command={HERO.npmCommand} className="w-full max-w-md bg-card/80 backdrop-blur" />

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
                <dt className="sr-only">平台</dt>
                <dd>Windows 11 · Win10 20348+</dd>
              </div>
            </dl>
          </div>

          <Reveal delay={0.1} className="relative">
            <div className="relative">
              <MonoLabel tone="muted" className="mb-3">
                SPECIMEN 01 / 玻璃示意（CSS MOCK）
              </MonoLabel>
              <GlassBackdrop className="p-5 sm:p-7">
                <GlassPanel
                  tone="dark"
                  eyebrow="LIQUID GLASS · ADAPTIVE INK"
                  title="桌面在玻璃后面"
                  footer={
                    <>
                      <span>7.2:1 · WCAG AA</span>
                      <span className="text-[#22d3ee]">INK AUTO</span>
                    </>
                  }
                >
                  玻璃后面是真实桌面：图标、被 DSH 压住的编辑器与浏览器，按屏幕坐标 1:1 映射进来。
                </GlassPanel>
              </GlassBackdrop>

              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  模拟演示 / Simulated preview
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
                ["NPM", NPM_URL.replace("https://", "")],
                ["TAGS", `${PLUGIN.tagCount} git tags · latest ${PLUGIN.latestTag ?? "—"}`],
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
              description="不是「给窗口换个背景」这么简单：取图、可读性、性能与后端差异互相牵制，插件用三套机制逐一拆解。"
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
              description="全部来自插件 README 与源码。它只做界面：不注册 agent 工具、不向提示词塞内容、不消耗 token。"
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

      {/* ───────────────────── Five entries ───────────────────── */}
      <section className="border-b border-border">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.03 / FIVE ENTRIES"
              title="设置页顶部的五个入口"
              description="前三个是互斥的背景模块，同一时间只有一块玻璃在供背景；灵动岛是叠加层，插件管理是工具，两者都不会改写你当前的背景来源。"
            />
          </Reveal>
          <Reveal delay={0.05} className="mt-8">
            <EntryTabs />
          </Reveal>
        </div>
      </section>

      {/* ───────────────────── Steps ───────────────────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.04 / QUICK START"
              title="三步上手"
              description="安装、刷新、调整。第一次使用照着做，全程不超过一分钟。"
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
                    <code className="mt-auto block overflow-x-auto rounded-md border border-border bg-secondary/60 px-2.5 py-2 font-mono text-[11px] whitespace-nowrap text-foreground">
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
                <Sparkles className="size-4 text-accent-text" aria-hidden="true" />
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
                实时模拟用 WebGL2 在前端重绘液态玻璃，原理实验把墨色、霜面、性能守卫、遮挡合成、FSR1 与 128 段频谱拆开给你看。
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="accent">模拟演示 / Simulated</Badge>
                <Badge variant="outline">package {PLUGIN.version}</Badge>
                <Badge variant="outline">{PLUGIN.tagCount} tags</Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button asChild size="lg">
                <Link to="/simulation">
                  进入实时模拟 <ArrowRight />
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
