import { GithubIcon } from "@/components/common/icons"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, PageHeader } from "@/components/common/typography"
import { Badge } from "@/components/ui/badge"
import { ELYSIA_URL, ENGINE, GITHUB_URL, LICENSE, SOURCE_GITHUB_URL, VERSION_DISPLAY } from "@/data/site"
import { useMode } from "@/lib/mode"
import { Link } from "@/lib/router"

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
    date: "2026-12-20",
    title: "本机联动、本地缓存、音域回响适配与库网格分页",
    summary:
      "交互演示从纯模拟升级为可直连本机 DSH-Wallpaper-Engine 宿主，并支持视频 / 网页 / 场景的本地上传与持久缓存；补全音域回响（音频响应网页壁纸）的 128 段频谱、自有属性面板与明暗开关适配；修复 578 项真实库一次性渲染的问题。",
    items: [
      "「连接本机 Wallpaper Engine」面板改写为人话 3 步指引；直连本机宿主（默认 http://127.0.0.1:18787/wallpaper-engine，CORS + OPTIONS），读取真实 WE 库并真实调用 POST /we/apply 切换壁纸",
      "本机 WE 视频走 /media Range 流、场景由 WebWallGL 实时渲染、网页经 /web/open 沙箱镜像",
      "自定义上传视频、网页（单 HTML 或文件夹）、场景（scene.pkg 或含 scene.json 的文件夹）写入本机 IndexedDB（dsh-we-local），刷新后仍在；网页与场景由 Service Worker 的 ./__local/ 虚拟路径提供",
      "音域回响适配：垫片 wallpaperRegisterAudioListener + 父页面 128 bins 推送（宿主 /audio/stream SSE、getDisplayMedia 系统音频捕获、失败时合成谱兜底）",
      "网页壁纸自有属性面板（project.json 的 bool / slider / combo / color / text），支持音域回响自带明暗开关并给出玻璃 / 墨色极性说明",
      "壁纸库分页：每次只渲染 24 项缩略图（loading=lazy + decoding=async），提供「加载更多」，搜索 / 筛选 / 切换来源自动回到首屏",
      "壁纸预览图：本机 WE 预览通过 CORS /we/preview 拉取并缓存为 blob 缩略图；本地上传的视频抽帧、scene.pkg/场景文件夹由 WebWallGL 首帧截图、网页读取 project.json preview 图，全部持久化在本机 IndexedDB",
      "全网页壁纸：选中的壁纸（模拟画布 / 视频 / 网页 iframe / WebWallGL 场景 / 本地上传）固定铺满整个网页背景，页面头部、卡片、输入框切换为玻璃面板",
      "自适应墨色：对壁纸 24×24 采样（lum / content / busy），由 liquid-glass-js 的 decideInk() + glassTokens() 选择玻璃极性与墨色并把 --background / --card / --foreground / --we-page-frost 等 token 写入全站 CSS 变量，目标 WCAG 7:1，支持手动锁定墨色",
      "音频响应网页壁纸（含音域回响）通用适配：面板与日志不再写死某张壁纸；点「启用系统音频」立即打开浏览器系统音频选择（不再被宿主频谱探测阻塞），并给出勾选共享音频提示；网页壁纸自有属性列表改为限高滚动区，长设置面板不再把页面拉长",
      "整页壁纸改由 vendored liquid-glass-js WebGL2 着色器渲染（流动、色散、指针涟漪），去掉整页 CSS 高斯模糊与霜面遮罩；属性面板新增玻璃深浅（自动 / 深色玻璃 / 浅色玻璃）、玻璃着色与霜面浓度滑条",
      "修复本机 / 上传壁纸缩略图不显示：卡片在 flex 列布局中 aspect-ratio 容器高度塌陷为 0，补 w-full shrink-0 后预览图正常铺满",
      "宿主新增 WGC 捕获路由 /capture/state、/capture/frame.jpg、/capture/stop（复制 DSH 插件的 lg-capture.exe 与 streaming helper），与 DSH 插件一样透出窗口下层内容，供 liquid-glass-js 站点作实时玻璃背景",
      "演示页新增「隐藏 UI」：一键隐藏页头、面板与页脚，只保留整页壁纸，右上角「显示 UI」或 Esc 恢复；壁纸库改为 2 列大号 16:9 卡片滚动区（桌面约 294×165，最大高度 min(72vh,760px)）",
    ],
    devItems: [
      "仓库新增 src/client/we-audio.js（createWebWallpaperBridge / detectYuyuScheme / resolveWallpaperScheme / paneModeForScheme / inkForScheme，YUYU_WALLPAPER_ID = 3747222633）与 4 项测试；仓库版本升至 1.1.0",
      "本地网页壁纸上传解析项目内 project.json 为 WebProp schema 并随 IndexedDB 记录保存，Service Worker 将默认属性注入 HTML 垫片",
      "E2E 增至 13 条：覆盖网页属性与明暗开关、合成频谱驱动、大库 60 项分页加载、本地缓存刷新持久化、模拟宿主联动、全网页壁纸/7:1 墨色切换、深浅玻璃锁定、liquid-glass-js 画布与缩略图实际高度",
      "liquid-glass-js 站点演示页同步改为全网页液态玻璃画布 + 同一套自适应墨色页面主题（page-glass.ts）",
    ],
  },
  {
    version: "v1.0.0",
    date: "2026-12-19",
    title: "首次提取发布：独立的壁纸引擎核心",
    summary:
      "从 DSH Theme Engine v.26.12.13.195053 中提取「壁纸中枢」相关的宿主与客户端实现，整理为零 npm 依赖的 ESM 模块、宿主路由表、独立 Node 示例宿主与 13 项单元测试。原 DSH-Theme-Engine 仓库保持完整、未删除任何代码。",
    items: [
      "Steam / Wallpaper Engine 库扫描：注册表 + libraryfolders.vdf 合并库根，workshop 431960 的 project.json 解析、去重与排序，config.json 当前壁纸与进程状态",
      "三类项目分流：视频 Range 媒体流（206 / 后缀范围 / 416）、网页壁纸 opaque-origin 沙箱镜像（垫片 + project.json 属性 schema）、场景交给 WebWallGL、应用类只展示预览图",
      "WebWallGL 场景引擎：PKGV 包表按条目读取、LZ4 / TEX / DXT / JPEG 解码、HLSL/Cg → GLSL ES 3.00 翻译、CPU 粒子近似、WebGL2 渲染与 MSAA 多重采样解析",
      "宿主路由表 wallpaperHostRoutes() / registerWallpaperHost()：/we、/we/apply、/we/preview、/elysia、/wwgl/*、/fs、/media、/web/*、/audio/*，默认前缀 /wallpaper-engine",
      "独立 Node 示例宿主 examples/server.mjs（npm run host），实现了与 DSH webServer.register 相同的契约",
      "音频 loopback（Electron getDisplayMedia 应答）与 128-bin 频谱 SSE 推送（lg-audio.exe 可选）",
      "elysia395 兼容：只读检测兄弟壁纸插件并归一化其 config.json（look / playback / glass / library / other 分组），从不写入任何文件",
      "文档：README / README.en / docs/DIFFERENCES.md，明确说明与 elysia395/dsh-wallpaper-engine（MIT）的区别",
    ],
    devItems: [
      "路由表由 DSH Theme Engine index.js 中 /liquid-glass/we*、/wwgl/*、/fs、/media、/web*、/audio* 路由块整理为 Fetch 风格 resource + POST handler，默认前缀改为 /wallpaper-engine；接入 Theme Engine 时传 basePath: \"/liquid-glass\"",
      "src/client/wwgl-player.js 默认 apiBase 与 src/client/wwgl-scene.js 默认 baseUrl 同步改为 /wallpaper-engine；web-frame.js 的 openWebRoot() 返回 URL 同步",
      "新增 src/client/we-client.js（封装 13-we.js 调用的路由）与 examples/server.mjs（独立宿主）",
      "测试：tests/wallpaper.test.mjs、tests/wwgl.test.mjs 适配提取布局；新增 tests/host.test.mjs 覆盖路由表、elysia 归一化与 MIME 规则；共 13 项通过",
      "桌面捕获输出路由 /liquid-glass/wallpaper 依赖 Theme Engine 抓屏助手与液态玻璃渲染器，未提取；host/wallpaper.js 保留 detectWallpaper / readWallpaperEngine / streamFile / mimeOf",
      "与原项目的关系：本仓库不打包 bin/*.exe、不带 cordis.patch.yml / DSH 插件声明与设置页 React UI；与 elysia395/dsh-wallpaper-engine 无代码依赖",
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
            DSH Wallpaper Engine 的版本时间线与上游提取基线。版本号、日期与条目均来自本库仓库提交与 DSH-Theme-Engine 的真实
            git tag，不编造日期与功能。
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Badge variant="accent">当前 {VERSION_DISPLAY}</Badge>
          <Badge variant="outline">{LICENSE}</Badge>
          <Badge variant="outline">提取自 DSH Theme Engine {ENGINE.sourceVersionDisplay}</Badge>
          <Link to="/compare" className="inline-flex items-center gap-1 font-mono text-[11px] text-accent-text hover:underline">
            与 elysia395 的区别 →
          </Link>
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
                提取基线：<span className="font-mono">{ENGINE.sourceVersionDisplay}</span>（2026-12-13）。
                液态玻璃渲染、灵动岛、插件管理与设置页 UI 不在本仓库范围内；本仓库只保留壁纸引擎核心。
              </p>
              <div className="mt-3 flex flex-col gap-1.5 text-xs">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 font-mono text-accent-text hover:underline"
                >
                  <GithubIcon className="size-3.5" /> DSH-Wallpaper-Engine
                </a>
                <a
                  href={SOURCE_GITHUB_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 font-mono text-muted-foreground hover:text-foreground hover:underline"
                >
                  <GithubIcon className="size-3.5" /> DSH-Theme-Engine（来源）
                </a>
                <a
                  href={ELYSIA_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 font-mono text-muted-foreground hover:text-foreground hover:underline"
                >
                  <GithubIcon className="size-3.5" /> elysia395/dsh-wallpaper-engine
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
