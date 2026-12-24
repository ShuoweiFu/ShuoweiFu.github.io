import { useState } from "react"
import { ArrowRight, BookOpen, Pause, Play, Scale, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CodeBlock, CommandBox } from "@/components/common/CodeBlock"
import { GlassBackdrop, GlassPanel } from "@/components/common/GlassPanel"
import { GithubIcon } from "@/components/common/icons"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, SectionHeading } from "@/components/common/typography"
import {
  CAPABILITIES,
  ELYSIA_URL,
  ENGINE,
  GITHUB_URL,
  HERO,
  LICENSE,
  PROBLEMS,
  PROJECT_TYPES,
  REQUIREMENTS,
  SOURCE_GITHUB_URL,
  STEPS,
  VERSION_DISPLAY,
} from "@/data/site"
import { useMode } from "@/lib/mode"
import { Link } from "@/lib/router"

const SNIPPETS = [
  {
    mono: "01 / HOST ROUTES",
    title: "挂载壁纸宿主",
    code: HERO.snippet,
  },
  {
    mono: "02 / STANDALONE HOST",
    title: "独立 Node 宿主",
    code: `import { wallpaperHostRoutes } from "./src/host/routes.js";

// npm run host → http://127.0.0.1:18787/wallpaper-engine/we
const routes = wallpaperHostRoutes({ basePath: "/wallpaper-engine" });
// { kind, path, resource | handler } —— 与 DSH webServer.register 同契约

// 本机实测：
// GET /we            → installed / current / items
// GET /wwgl/scenes   → 可交给 WebWallGL 的场景项目
// GET /elysia        → 只读 elysia395 配置快照`,
  },
  {
    mono: "03 / WEB SANDBOX",
    title: "网页壁纸沙箱",
    code: `import { createWeClient } from "./src/client/we-client.js";

const client = createWeClient({ apiBase: "/wallpaper-engine" });
const opened = await client.openWeb(item.dir);
// opened.url → /wallpaper-engine/web/index.html

const { props } = await client.webProps(item.dir);
// bool / slider / combo / color / text → 面板控件

// iframe 不带 allow-same-origin；宿主注入内存存储与
// wallpaperPropertyListener 运行时垫片，页面错误经 /web-logs 取回。`,
  },
]

const TYPE_COLOR: Record<string, string> = {
  video: "border-accent/40 bg-accent/10 text-accent-text",
  web: "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  scene: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  app: "border-border bg-secondary text-muted-foreground",
}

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
                <Link to="/compare">
                  <Scale /> 对比 elysia395
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="h-11 px-5">
                <Link to="/docs">
                  <BookOpen /> 技术文档
                </Link>
              </Button>
            </div>

            <CommandBox
              command={HERO.cloneCommand}
              className="w-full max-w-md bg-card/80 backdrop-blur"
              label="克隆仓库"
            />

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
                <dd>DSH Theme Engine {ENGINE.sourceVersionDisplay}</dd>
              </div>
            </dl>
          </div>

          <Reveal delay={0.1} className="relative">
            <div className="relative">
              <MonoLabel tone="muted" className="mb-3">
                SPECIMEN 01 / 三类项目分流（CSS MOCK）
              </MonoLabel>
              <GlassBackdrop className="p-5 sm:p-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10"
                  style={{
                    background:
                      "radial-gradient(45% 60% at 70% 30%, rgba(34,211,238,0.35), transparent 60%), radial-gradient(40% 55% at 20% 80%, rgba(251,191,36,0.2), transparent 60%)",
                    backgroundSize: "160% 160%",
                    animation: paused ? "none" : "drift 14s ease-in-out infinite alternate",
                    animationPlayState: paused ? "paused" : "running",
                  }}
                />
                <GlassPanel
                  tone="dark"
                  eyebrow="WALLPAPER ENGINE · VIDEO / WEB / SCENE"
                  title="把 Wallpaper Engine 壁纸带进任何 Web 界面"
                  footer={
                    <>
                      <span>3 类项目 · 1 套路由</span>
                      <span className="text-[#22d3ee]">RANGE · SANDBOX · WEBWALLGL</span>
                    </>
                  }
                >
                  Steam / Wallpaper Engine 库扫描与切换，视频走 Range 流，网页在 opaque-origin 沙箱里镜像，
                  场景交给 WebWallGL 精简引擎实时渲染——全部来自 Theme Engine 壁纸中枢的真实实现。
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
                ["COMPARE", ELYSIA_URL.replace("https://", "")],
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
              description="Wallpaper Engine 的壁纸不是一种文件：视频、网页、场景各有各的读法、隔离要求与渲染方式。"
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

      {/* ───────────────────── Project types ───────────────────── */}
      <section className="border-b border-border">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.03 / THREE PROJECT TYPES"
              title="三种壁纸项目，三种处理方式"
              description="宿主只暴露一个库状态与一套路由；每一类项目都走最合适的读取 / 隔离 / 渲染路径。"
            />
          </Reveal>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {PROJECT_TYPES.map((row, i) => (
              <Reveal key={row.type} delay={i * 0.05}>
                <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-[0.1em] uppercase ${TYPE_COLOR[row.type] ?? ""}`}
                    >
                      {row.type}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">0{i + 1}</span>
                  </div>
                  <code className="block truncate rounded-md border border-border bg-secondary/50 px-2 py-1 font-mono text-[10px] text-muted-foreground">
                    {row.route}
                  </code>
                  <p className="text-[13px] leading-relaxed text-foreground/85">{row.handling}</p>
                  <p className="mt-auto border-t border-border pt-3 text-[11.5px] leading-relaxed text-muted-foreground">
                    {row.note}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────── Code integration ───────────────────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.04 / INTEGRATION"
              title="三段代码接入"
              description="宿主模块零 npm 依赖、纯 ESM；客户端 WebWallGL 是按顺序加载的 IIFE，挂载到 window.__DSH_WWGL。"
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

      {/* ───────────────────── Compare teaser ───────────────────── */}
      <section className="border-b border-border">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.05 / VS ELYSIA395"
              title="与 elysia395/dsh-wallpaper-engine 的关系"
              description="不是同一个项目，也不是 fork：一个是从 DSH Theme Engine 提取的壁纸引擎核心，一个是独立完整的 DSH 壁纸插件。"
            />
          </Reveal>
          <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-center">
            <Reveal>
              <article className="flex h-full flex-col gap-2 rounded-xl border border-accent/40 bg-card p-5">
                <span className="font-mono text-[10px] tracking-[0.14em] text-accent-text uppercase">THIS REPO</span>
                <h3 className="text-base font-semibold">DSH-Wallpaper-Engine</h3>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  提取自 DSH Theme Engine 的壁纸中枢（Apache-2.0）：宿主模块 + 路由表 + 客户端 WebWallGL + 示例宿主；
                  不带完整插件壳、玻璃外观、吉祥物与设置 UI。
                </p>
              </article>
            </Reveal>
            <Reveal delay={0.05}>
              <article className="flex h-full flex-col gap-2 rounded-xl border border-border bg-card p-5">
                <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                  ELYSIA395 / MIT
                </span>
                <h3 className="text-base font-semibold">dsh-wallpaper-engine</h3>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  独立开发的完整 DSH 插件：Scene / Web / Video 实时渲染、液态玻璃子包、吉祥物、头像、特效、3D 视差、
                  壁纸库筛选 / 隐藏 / 轮播与整套外观预设，可一键安装。
                </p>
              </article>
            </Reveal>
            <Reveal delay={0.1}>
              <Button asChild variant="outline" className="w-full lg:w-auto">
                <Link to="/compare">
                  查看逐项对比 <ArrowRight />
                </Link>
              </Button>
            </Reveal>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline">两边无代码依赖</Badge>
            <Badge variant="outline">DSH Theme Engine 只读 elysia 配置做兼容展示</Badge>
            <Badge variant="outline">本仓库不写入 elysia 任何文件</Badge>
          </div>
        </div>
      </section>

      {/* ───────────────────── Steps ───────────────────── */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-14 sm:py-20">
          <Reveal>
            <SectionHeading
              mono="SYS.06 / QUICK START"
              title="三步上手"
              description="挂载路由、扫描分流、消费壁纸。第一次使用照着做，全程不超过一分钟。"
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
              <MonoLabel>SYS.07 / NEXT</MonoLabel>
              <h2 className="text-2xl font-semibold">先在浏览器里逛一遍壁纸中枢</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                交互演示模拟库网格、类型筛选、三种项目处理与完整属性面板（对齐 / 平移 / 翻转 / 倍速 / 静音 / 预设导入导出），
                全部读数来自前端模拟并明确标注。
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="accent">前端模拟 · Simulated</Badge>
                <Badge variant="outline">视频 / 网页 / 场景</Badge>
                <Badge variant="outline">属性面板 + 预设</Badge>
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
