import { GithubIcon } from "@/components/common/icons"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, PageHeader } from "@/components/common/typography"
import { Badge } from "@/components/ui/badge"
import { GITHUB_URL, LIBRARY, LICENSE, SOURCE_GITHUB_URL, VERSION_DISPLAY } from "@/data/site"
import { useMode } from "@/lib/mode"

interface ReleaseEntry {
  version: string
  date: string
  title: string
  summary: string
  items: string[]
  devItems?: string[]
}

const RELEASES: ReleaseEntry[] = [
  {
    version: "v1.1.0",
    date: "2026-12-19",
    title: "渲染器升级为 WebGL2（GLSL ES 3.00）",
    summary:
      "液态玻璃背景整体迁移到 WebGL2：与 DSH Theme Engine 中「液态玻璃背景」「壁纸引擎」两个互斥模块共用的玻璃层保持同源，内置 WebWallGL 场景播放器的画布同样是 WebGL2。",
    items: [
      "WebGL2 渲染器：getContext(\"webgl2\")，主着色器、13-tap 模糊预通道与全部超分着色器改为 GLSL ES 3.00（#version 300 es、in/out、texture()、fragColor）",
      "VAO 共享：layout(location = 0) 固定 aPos，主通道 / 模糊 / 超分共用同一顶点数组状态；帧缓冲纹理改用 sized 内部格式 RGBA8",
      "超分后处理（bilinear / bicubic / Lanczos-2 / FSR1 / TAAU / checker / neural）与 2×2 / 4×4 SSAA 行为保持不变",
      "WebGPU（WGSL）实验后端保留；初始化失败自动回落 WebGL2",
      "probeHardware() 的上下文探测改为 WebGL2；文档、演示页与单元测试同步更新",
      "演示页背景默认改为本机桌面 WGC 实时捕获：经 DSH-Wallpaper-Engine 宿主的 /capture/state 与 /capture/frame.jpg 逐帧透出窗口下层内容（和 DSH 插件同一套 lg-capture.exe），首次连接允许本地网络即可；宿主未启动或失败时自动回退到自绘壁纸 / 上传图片",
      "演示页新增「隐藏 UI」：一键隐藏全站界面只保留整页液态玻璃画布，右上角「显示 UI」或 Esc 恢复",
      "WGC 宿主扩展目标窗口接口（/capture/state?target=foreground|auto|dsh|title:...|class:...|hwnd:...），合成锚点窗口下方全部其他窗口而不只是桌面；演示页默认 target=foreground，并补全面向所有访问者的 3 步说明与失败原因",
      "去掉 UI 下方的 CSS 磨砂玻璃层（main 不再有 52% 霜面 + 16px 模糊，卡片仅保留 6px 轻模糊），液态玻璃着色器画面不再被整页发白遮住",
    ],
    devItems: [
      "src/shaders.js：VERTEX_SHADER / FRAGMENT_SHADER / BLUR_FRAGMENT_SHADER 全部为 #version 300 es，fragColor 输出",
      "src/upscale.js：SPATIAL / EASU / RCAS / TAAU / COPY 五段片元着色器与 POST_VERT 迁移到 GLSL ES 3.00，独立 VAO + RGBA8 目标",
      "src/webgl.js：getContext(\"webgl2\")、createVertexArray()/bindVertexArray()、deleteVertexArray()，6 处 texImage2D 内部格式改为 gl.RGBA8",
      "与 DSH-Theme-Engine client/src/08-shaders.js、10a-upscale.js、10-webgl.js 保持同一套 WebGL2 改动",
      "tests/glass.test.mjs 新增「WebGL2 pipeline」测试：着色器版本、VAO、webgl2 上下文与 RGBA8 目标",
      "WGC 捕获器 lg-capture.exe（tools/capture/lg-capture.cpp）与 /capture 路由从 DSH 插件复制到独立的 DSH-Wallpaper-Engine 宿主，供 liquid-glass-js 演示页远程取帧；页面仅保存宿主地址到 localStorage",
    ],
  },
  {
    version: "v1.0.0",
    date: "2026-12-19",
    title: "首次提取发布：独立的液态玻璃背景引擎",
    summary:
      "从 DSH Theme Engine v.26.12.13.195053 中提取「液态玻璃背景」相关的渲染与墨色逻辑，整理为零依赖纯 ESM 库。原 DSH-Theme-Engine 仓库保持完整、未删除任何代码。",
    items: [
      "WebGL1 渲染器：GLSL ES 1.00 液态主着色器、13-tap 泊松高斯模糊预通道（1–4 次 ping-pong FBO）、420 ms 换壁纸交叉淡入",
      "超分后处理：bilinear / bicubic / Lanczos-2 / FSR1（12-tap EASU + RCAS）/ TAAU / checker / neural 共 8 种模式",
      "SSAA 抗锯齿：2×2 / 4×4 超采样渲染 + boxDown() 精确块平均，受 16 MP 预算限制，与超分互斥",
      "WebGPU（WGSL）实验后端；createRenderer() 初始化失败自动回落 WebGL1",
      "活体纹理：图片、视频、gif / apng 与任意 canvas；黑帧防护最多拒绝 2 帧近黑帧",
      "自适应墨色：measureInk()、decideInk()（WCAG 7:1）、glassTokens()（50+ token）、applyGlassTokens()",
      "五层性能守卫 + 预算回滚 + 上下文丢失计数：attachWindowGuard() / createBudgetGuard() / createContextGuard()",
      "硬件档位：probeHardware() / classifyGpu() / PRESETS / SAFE_FPS / normalizeSettings()",
      "GLASS_CSS 玻璃层样式（薄纱 / sheen / 倒角）、原生交互演示页与 node:test 单元测试",
    ],
    devItems: [
      "新增 container 场景模式（absolute 定位、尺寸跟随容器、CSS 像素 1:1 映射），默认全屏模式保持插件原有桌面映射",
      "WebGPU 后端补齐 container 模式，setMouse 统一为客户端坐标并与 WebGL1 行为一致",
      "移除 DSH 宿主依赖：reportClientError → onLog / onFault 回调，拆分全局函数为显式 ESM 导入",
      "来源映射：src/shaders.js ← client/src/08-shaders.js；src/webgl.js ← 10-webgl.js；src/webgpu.js ← 09-webgpu.js；src/upscale.js ← 10a-upscale.js；src/ink.js ← 05-ink.js + 06-guard.js + 03-settings.js；src/capture.js ← 04-capture.js；src/config.js ← 01-bootstrap.js + 03-settings.js；src/guard.js ← 12-apply.js + 06-guard.js；src/styles.js ← 07-styles.js",
    ],
  },
]

export default function ChangelogPage() {
  const { isDev } = useMode()

  return (
    <>
      <PageHeader
        mono="CHANGELOG / 05"
        title="更新日志"
        description={
          <>
            liquid-glass-js 的版本时间线与上游提取基线。版本号、日期与条目均来自本库仓库提交与 DSH-Theme-Engine 的真实
            git tag，不编造日期与功能。
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="accent">当前 {VERSION_DISPLAY}</Badge>
          <Badge variant="outline">{LICENSE}</Badge>
          <Badge variant="outline">提取自 DSH Theme Engine {LIBRARY.sourceVersionDisplay}</Badge>
          <a
            href={`${SOURCE_GITHUB_URL}/tags`}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-accent-text hover:underline"
          >
            <GithubIcon className="size-3.5" aria-hidden="true" /> 上游 tags
          </a>
        </div>
      </PageHeader>

      <div className="container-page py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="flex min-w-0 flex-col gap-10">
            {RELEASES.map((release) => (
              <Reveal key={release.version}>
                <section aria-labelledby={`release-${release.version}`} className="relative">
                  <div className="mb-4 flex items-baseline gap-3">
                    <h2
                      id={`release-${release.version}`}
                      className="font-mono text-lg font-semibold tracking-tight tabular-nums"
                    >
                      {release.date}
                    </h2>
                    <span className="font-mono text-[11px] text-muted-foreground">{release.version} · 最新</span>
                    <span aria-hidden="true" className="h-px flex-1 bg-border" />
                  </div>

                  <article className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                    <h3 className="text-xl font-semibold">{release.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{release.summary}</p>

                    <ul className="mt-5 flex flex-col gap-2">
                      {release.items.map((item, i) => (
                        <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-foreground/85">
                          <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rotate-45 bg-accent" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    {isDev && release.devItems ? (
                      <div className="mt-5 border-t border-border pt-4">
                        <div className="mb-2 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                          Developer notes
                        </div>
                        <ul className="flex flex-col gap-1.5">
                          {release.devItems.map((item, i) => (
                            <li key={i} className="font-mono text-[11px] leading-relaxed text-muted-foreground">
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </article>
                </section>
              </Reveal>
            ))}
          </div>

          <aside className="flex flex-col gap-3">
            <div className="rounded-xl border border-border bg-card p-4">
              <MonoLabel tone="muted">UPSTREAM SOURCE</MonoLabel>
              <h3 className="mt-2 text-sm font-semibold">DSH Theme Engine</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                提取基线：<span className="font-mono">{LIBRARY.sourceVersionDisplay}</span>（2026-12-13）。
                上游持续迭代的桌面捕获、壁纸引擎、灵动岛与插件管理不在本库范围内；本库只保留液态玻璃背景渲染管线。
              </p>
              <div className="mt-3 flex flex-col gap-1.5 text-xs">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 font-mono text-accent-text hover:underline"
                >
                  <GithubIcon className="size-3.5" /> liquid-glass-js
                </a>
                <a
                  href={SOURCE_GITHUB_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 font-mono text-muted-foreground hover:text-foreground hover:underline"
                >
                  <GithubIcon className="size-3.5" /> DSH-Theme-Engine
                </a>
              </div>
            </div>
            <div className="rounded-xl border border-dashed border-border bg-secondary/30 p-4 text-xs leading-relaxed text-muted-foreground">
              本站网页本身不单独记录每条提交；后续版本请以 GitHub 仓库的 tags 与提交记录为准。
            </div>
          </aside>
        </div>
      </div>
    </>
  )
}
