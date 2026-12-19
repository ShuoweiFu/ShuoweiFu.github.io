import { ArrowUpRight, Scale } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Reveal } from "@/components/common/Reveal"
import { GithubIcon } from "@/components/common/icons"
import { MonoLabel, PageHeader, SectionHeading } from "@/components/common/typography"
import { DIFFERENCES, ELYSIA_URL, ENGINE, GITHUB_URL } from "@/data/site"
import { useMode } from "@/lib/mode"

const TAKEAWAYS = [
  {
    title: "来源不同",
    body: "本仓库从 DSH Theme Engine 的内置壁纸中枢提取（Apache-2.0）；elysia395/dsh-wallpaper-engine 是独立开发的完整 DSH 插件（MIT）。两者没有代码依赖，也不是 fork 关系。",
  },
  {
    title: "形态不同",
    body: "本仓库是可嵌入的壁纸引擎核心：宿主模块 + 路由表 + 客户端 WebWallGL + 独立示例宿主，不带完整 DSH 插件壳与外观系统。elysia395 是开箱即用的插件，自带液态玻璃、吉祥物、头像、特效与预设等整套体验。",
  },
  {
    title: "共存方式",
    body: "DSH Theme Engine 检测到 elysia395 插件时，把「elysia395 壁纸引擎兼容」作为互斥背景模块展示，并只读其 config.json 做分组快照；不导入其模块、不写任何配置。本仓库的 elysia-compat.js 同样只读。",
  },
]

export default function ComparePage() {
  const { isDev } = useMode()

  return (
    <>
      <PageHeader
        mono="COMPARE / 02"
        title="对比 elysia395"
        description={
          <>
            <strong className="text-foreground">DSH Wallpaper Engine</strong> 与{" "}
            <a
              href={ELYSIA_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="font-medium text-accent-text underline-offset-2 hover:underline"
            >
              elysia395/dsh-wallpaper-engine
            </a>{" "}
            解决的是同一个大方向——把本机 Wallpaper Engine 壁纸带进 DeepSeek Harness 界面——但两者来源、形态与覆盖范围不同。
            下面基于 DSH Theme Engine 源码与 elysia395 仓库公开 README / package 信息整理，不臆测未公开实现。
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="accent">本仓库 · Apache-2.0</Badge>
          <Badge variant="outline">elysia395 · MIT</Badge>
          <Badge variant="outline">无代码依赖</Badge>
          <Badge variant="outline">{isDev ? "开发者模式：显示来源路径" : "用户视图"}</Badge>
        </div>
      </PageHeader>

      <div className="container-page py-10 sm:py-14">
        {/* Two cards */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Reveal>
            <article className="corner-ticks relative flex h-full flex-col gap-3 rounded-2xl border border-accent/40 bg-card p-5 sm:p-6">
              <MonoLabel>THIS REPO / EXTRACTED CORE</MonoLabel>
              <h2 className="text-xl font-semibold">DSH Wallpaper Engine</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                从 DSH Theme Engine 壁纸中枢提取出来的<strong className="text-foreground">可嵌入引擎核心</strong>
                ：Steam / WE 库扫描与切换、视频 / 网页 / 场景三类项目处理、opaque-origin 网页镜像、WebWallGL 精简场景引擎、
                Range 媒体流、音频 loopback 与 128-bin 频谱、只读 elysia 兼容。宿主路由契约与 DSH 相同，另有独立 Node 示例宿主。
              </p>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-auto inline-flex w-fit items-center gap-1.5 font-mono text-xs text-accent-text hover:underline"
              >
                <GithubIcon className="size-3.5" /> ShuoweiFu/DSH-Wallpaper-Engine
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </a>
            </article>
          </Reveal>
          <Reveal delay={0.05}>
            <article className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <MonoLabel tone="muted">UPSTREAM-STYLE FULL PLUGIN</MonoLabel>
              <h2 className="text-xl font-semibold">elysia395/dsh-wallpaper-engine</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                一个<strong className="text-foreground">独立、开箱即用的完整 DSH 插件</strong>（MIT 许可）：Scene / Web / Video
                实时渲染、液态玻璃子包 <code className="font-mono text-xs">wallpaper-engine-glass</code>（可单独停用）、吉祥物、
                会话头像、点击 / 拖尾特效、3D 视差、可选桌宠联动、壁纸库筛选 / 隐藏 / 轮播、自定义图片 / 视频上传、外观预设整套导入导出等。
              </p>
              <a
                href={ELYSIA_URL}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-auto inline-flex w-fit items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                <GithubIcon className="size-3.5" /> elysia395/dsh-wallpaper-engine
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </a>
            </article>
          </Reveal>
        </div>

        {/* Takeaways */}
        <section className="mt-12" aria-labelledby="takeaways-title">
          <div className="grid gap-4 md:grid-cols-3">
            {TAKEAWAYS.map((item, i) => (
              <Reveal key={item.title} delay={i * 0.05}>
                <article className="flex h-full flex-col gap-2 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-center gap-2">
                    <Scale className="size-4 text-accent-text" aria-hidden="true" />
                    <h3 className="text-sm font-semibold">{item.title}</h3>
                  </div>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">{item.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Full table */}
        <section className="mt-14 border-t border-border pt-12" aria-labelledby="diff-table-title">
          <Reveal>
            <SectionHeading
              mono="SYS.01 / SIDE BY SIDE"
              title="逐项对比"
              description={
                isDev
                  ? "共 " + DIFFERENCES.length + " 个维度；来源：DSH-Theme-Engine 源码 + elysia395 仓库公开 README/package。"
                  : "从来源、形态、壁纸类型处理、外观系统到许可的完整对照。"
              }
            />
          </Reveal>
          <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm" data-testid="compare-table">
              <caption className="sr-only">DSH Wallpaper Engine 与 elysia395/dsh-wallpaper-engine 对比表</caption>
              <thead>
                <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th scope="col" className="w-[16%] px-4 py-3 font-medium">维度</th>
                  <th scope="col" className="w-[42%] px-4 py-3 font-medium">DSH-Wallpaper-Engine（本仓库）</th>
                  <th scope="col" className="w-[42%] px-4 py-3 font-medium">elysia395/dsh-wallpaper-engine</th>
                </tr>
              </thead>
              <tbody>
                {DIFFERENCES.map((row) => (
                  <tr key={row.dim} className="border-b border-border align-top last:border-0 hover:bg-secondary/20">
                    <th scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                      {row.dim}
                    </th>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-foreground/85">{row.us}</td>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.elysia}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 font-mono text-[10.5px] leading-relaxed text-muted-foreground">
            来源：{ENGINE.sourceRepoUrl.replace("https://", "")} 壁纸中枢源码 · {ELYSIA_URL.replace("https://", "")} README / package.json
          </p>
        </section>

        {/* Honest boundaries */}
        <section className="mt-14 border-t border-border pt-12">
          <Reveal>
            <SectionHeading
              mono="SYS.02 / WHAT WE DON'T DO"
              title="本仓库明确不做的部分"
              description="把边界写清楚，比把功能列表拉长更有用。"
            />
          </Reveal>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {[
              {
                title: "不打包原生二进制",
                body: "不带 bin/lg-audio.exe、bin/lg-capture.exe；音频频谱助手缺失时优雅降级，桌面捕获输出路由留在 DSH Theme Engine。",
              },
              {
                title: "不包含 DSH 设置页 UI",
                body: "13-we.js 的库网格 / 属性面板 React 实现仍在 DSH Theme Engine；本仓库提供其调用的宿主路由与 we-client 封装。",
              },
              {
                title: "不替代完整插件体验",
                body: "如果你要的是一键安装、带液态玻璃与吉祥物的完整 DSH 壁纸插件，elysia395/dsh-wallpaper-engine 是更直接的选择；需要可嵌入、可审计、与 Theme Engine 同源的壁纸引擎核心时用本仓库。",
              },
            ].map((item, i) => (
              <Reveal key={item.title} delay={i * 0.05}>
                <article className="flex h-full flex-col gap-2 rounded-xl border border-dashed border-border bg-secondary/25 p-5">
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">{item.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
