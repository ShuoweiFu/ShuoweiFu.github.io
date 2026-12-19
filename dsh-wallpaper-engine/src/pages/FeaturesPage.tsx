import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { PipelineDiagram } from "@/components/common/PipelineDiagram"
import { Reveal } from "@/components/common/Reveal"
import { MonoLabel, PageHeader, SectionHeading } from "@/components/common/typography"
import { FEATURE_MATRIX, MATRIX_FILTERS, MODULES, type MatrixFilter } from "@/data/features"
import {
  GUARD_LAYERS,
  HOST_LIMITS,
  PROJECT_TYPES,
  ROUTES,
  WEBWALLGL_SUPPORT,
  WP_PARAMS,
} from "@/data/site"
import { useMode } from "@/lib/mode"
import { cn } from "@/lib/utils"

function FilterChips({ value, onChange }: { value: MatrixFilter; onChange: (next: MatrixFilter) => void }) {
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

const STATUS_STYLE: Record<string, string> = {
  支持: "border-accent/30 bg-accent/[0.08] text-accent-text",
  部分: "border-amber-500/35 bg-amber-500/[0.08] text-amber-700 dark:text-amber-300",
  不保证: "border-destructive/35 bg-destructive/[0.08] text-destructive",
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
        mono="FEATURES / 03"
        title="特性与架构"
        description={
          <>
            从 Steam 库扫描到 WebWallGL 场景绘制，壁纸引擎的每一段都能在{" "}
            <code className="font-mono text-xs">src/</code> 里找到对应实现：宿主桥、项目分流、网页沙箱镜像、PKGV 包表、
            HLSL → GLSL ES 3.00 翻译、WebGL2 渲染、宿主路由与独立示例宿主。
          </>
        }
      >
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="accent">视频 / 网页 / 场景三类分流</Badge>
          <Badge variant="outline">WebGL2 WebWallGL 精简子集</Badge>
          <Badge variant="outline">opaque-origin 沙箱</Badge>
          <Badge variant="outline">18 条宿主路由</Badge>
          <Badge variant="outline">{isDev ? "开发者备注已展开" : "用户视图"}</Badge>
        </div>
      </PageHeader>

      {/* Pipeline */}
      <section className="border-b border-border">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.01 / PIPELINE"
              title="壁纸引擎管线"
              description="点击任意阶段查看说明；开发者模式下额外显示实现细节与源码路径。"
            />
          </Reveal>
          <div className="mt-8">
            <PipelineDiagram />
          </div>
        </div>
      </section>

      {/* Feature matrix */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.02 / FEATURE MATRIX"
              title="特性矩阵"
              description="功能 × 用户价值 × 所属模块；开发者模式下多出一列实现备注，并支持按分类筛选。"
            />
          </Reveal>
          <div className="mt-6">
            <FilterChips value={filter} onChange={setFilter} />
          </div>
          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <caption className="sr-only">DSH Wallpaper Engine 特性矩阵</caption>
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
                    <th scope="row" className="w-[19%] px-4 py-3 font-medium whitespace-nowrap">
                      {row.name}
                    </th>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.value}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {row.module}
                      </span>
                    </td>
                    {isDev ? (
                      <td className="px-4 py-3 font-mono text-[11px] leading-relaxed text-muted-foreground">{row.devNote}</td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 font-mono text-[10.5px] text-muted-foreground">
            共 {rows.length} 项 · 来源：src/host/* · src/client/wwgl-*.js
          </p>
        </div>
      </section>

      {/* Project types */}
      <section className="border-b border-border">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.03 / PROJECT TYPES"
              title="三类项目怎么处理"
              description="视频直接流式读取；网页在沙箱 iframe 里镜像；场景交给 WebWallGL；应用 / 其他只展示预览图。"
            />
          </Reveal>
          <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <caption className="sr-only">Wallpaper Engine 项目类型处理表</caption>
              <thead>
                <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">类型</th>
                  <th scope="col" className="px-4 py-3 font-medium">路由</th>
                  <th scope="col" className="px-4 py-3 font-medium">处理方式</th>
                </tr>
              </thead>
              <tbody>
                {PROJECT_TYPES.map((row) => (
                  <tr key={row.type} className="border-b border-border align-top last:border-0">
                    <th scope="row" className="w-[12%] px-4 py-3 font-mono text-[12px] font-medium whitespace-nowrap">
                      {row.type}
                    </th>
                    <td className="w-[22%] px-4 py-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                      {row.route}
                    </td>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
                      {row.handling}
                      <span className="mt-1 block text-[11.5px] text-muted-foreground/80">{row.note}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* WebWallGL support */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.04 / WEBWALLGL SUBSET"
              title="WebWallGL 支持范围"
              description="WebWallGL 是精简子集，不是 Wallpaper Engine 完整实现；不支持的图层 / 着色器会被记录并跳过。"
            />
          </Reveal>
          <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <caption className="sr-only">WebWallGL 支持范围表</caption>
              <thead>
                <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">项</th>
                  <th scope="col" className="px-4 py-3 font-medium">状态</th>
                  <th scope="col" className="px-4 py-3 font-medium">说明</th>
                </tr>
              </thead>
              <tbody>
                {WEBWALLGL_SUPPORT.map((row) => (
                  <tr key={row.item} className="border-b border-border align-top last:border-0">
                    <th scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                      {row.item}
                    </th>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={cn("rounded-full border px-2 py-0.5 font-mono text-[10px]", STATUS_STYLE[row.status])}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Properties + routes */}
      <section className="border-b border-border">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.05 / PROPS + ROUTES"
              title="属性面板与宿主路由"
              description="宿主路由契约与 DSH Theme Engine 提取前保持一致，只是默认前缀改为 /wallpaper-engine。"
            />
          </Reveal>
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <Reveal>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <caption className="sr-only">壁纸属性参数表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">属性</th>
                      <th scope="col" className="px-4 py-3 font-medium">范围 / 默认</th>
                      <th scope="col" className="px-4 py-3 font-medium">作用</th>
                    </tr>
                  </thead>
                  <tbody>
                    {WP_PARAMS.map((row) => (
                      <tr key={row.name} className="border-b border-border align-top last:border-0">
                        <th scope="row" className="px-4 py-3 font-mono text-[12px] font-medium whitespace-nowrap">
                          {row.name}
                        </th>
                        <td className="px-4 py-3 font-mono text-[11px] leading-relaxed whitespace-nowrap text-muted-foreground">
                          {row.range}
                          <span className="block text-foreground/80">默认 {row.def}</span>
                        </td>
                        <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
            <Reveal delay={0.05}>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <caption className="sr-only">壁纸宿主路由表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">方法</th>
                      <th scope="col" className="px-4 py-3 font-medium">路由（默认前缀 /wallpaper-engine）</th>
                      <th scope="col" className="px-4 py-3 font-medium">作用</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ROUTES.map((row) => (
                      <tr key={row.method + row.path} className="border-b border-border align-top last:border-0">
                        <td className="px-4 py-2.5 font-mono text-[10px] whitespace-nowrap text-accent-text">{row.method}</td>
                        <th scope="row" className="px-4 py-2.5 font-mono text-[11px] font-medium break-all">
                          {row.path}
                        </th>
                        <td className="px-4 py-2.5 text-[12.5px] leading-relaxed text-muted-foreground">{row.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Limits + guards */}
      <section className="border-b border-border bg-secondary/25">
        <div className="container-page py-12 sm:py-16">
          <Reveal>
            <SectionHeading
              mono="SYS.06 / LIMITS + SAFETY"
              title="边界上限与安全约束"
              description="面对第三方壁纸目录、网页脚本与超大场景包，宿主用硬上限与只读约束把风险挡在渲染链路之外。"
            />
          </Reveal>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Reveal>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <caption className="sr-only">宿主硬上限表</caption>
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      <th scope="col" className="px-4 py-3 font-medium">项</th>
                      <th scope="col" className="px-4 py-3 font-medium">上限</th>
                      <th scope="col" className="px-4 py-3 font-medium">说明</th>
                    </tr>
                  </thead>
                  <tbody>
                    {HOST_LIMITS.map((row) => (
                      <tr key={row.name} className="border-b border-border align-top last:border-0">
                        <th scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                          {row.name}
                        </th>
                        <td className="px-4 py-3 font-mono text-[12px] whitespace-nowrap">{row.value}</td>
                        <td className="px-4 py-3 text-[12.5px] leading-relaxed text-muted-foreground">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {GUARD_LAYERS.map((layer) => (
                <Reveal key={layer.layer}>
                  <article className="flex h-full flex-col gap-1.5 rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-accent-text">{layer.layer}</span>
                      <MonoLabel tone="muted">SAFE</MonoLabel>
                    </div>
                    <h3 className="text-sm font-semibold">{layer.name}</h3>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">{layer.body}</p>
                    {isDev ? (
                      <code className="mt-auto block truncate border-t border-border pt-2 font-mono text-[10px] text-muted-foreground">
                        {layer.source}
                      </code>
                    ) : null}
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Modules (dev) */}
      {isDev ? (
        <section className="border-b border-border">
          <div className="container-page py-12 sm:py-16">
            <Reveal>
              <SectionHeading
                mono="SYS.07 / MODULE MAP"
                title="模块与提取来源"
                description="每个文件都对应 DSH-Theme-Engine 的具体来源；提取后的独立仓库新增了路由表、客户端封装与示例宿主。"
              />
            </Reveal>
            <div className="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <caption className="sr-only">模块与提取来源表</caption>
                <thead>
                  <tr className="border-b border-border bg-secondary/40 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                    <th scope="col" className="px-4 py-3 font-medium">文件</th>
                    <th scope="col" className="px-4 py-3 font-medium">职责</th>
                    <th scope="col" className="px-4 py-3 font-medium">来源</th>
                  </tr>
                </thead>
                <tbody>
                  {MODULES.map((row) => (
                    <tr key={row.path} className="border-b border-border align-top last:border-0">
                      <th scope="row" className="px-4 py-3 font-mono text-[11.5px] font-medium whitespace-nowrap">
                        {row.path}
                      </th>
                      <td className="px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{row.role}</td>
                      <td className="px-4 py-3 font-mono text-[11px] leading-relaxed text-muted-foreground">{row.origin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}
    </>
  )
}
