import { ArrowUpRight, BookOpen } from "lucide-react"
import { GithubIcon } from "@/components/common/icons"
import { BrandMark } from "./Header"
import {
  GITHUB_URL,
  LIBRARY,
  LICENSE,
  NAV_ITEMS,
  ELYSIA_URL,
  VERSION_DISPLAY,
} from "@/data/site"
import { Link } from "@/lib/router"

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border">
      <div className="container-page grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-sm font-semibold">DSH Wallpaper Engine</span>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            把 Wallpaper Engine 壁纸带进任何 Web 界面。从 DSH Theme Engine 提取的壁纸引擎核心：Steam / WE 库扫描、视频 / 网页 / 场景三类项目、WebWallGL 场景渲染、沙箱镜像与只读 elysia395 兼容。
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground">
            <span data-testid="footer-version">版本 {VERSION_DISPLAY}</span>
            <span aria-hidden="true">·</span>
            <span>{LICENSE}</span>
            <span aria-hidden="true">·</span>
            <span>提取自 DSH Theme Engine {LIBRARY.sourceVersionDisplay}</span>
          </div>
        </div>

        <nav aria-label="页脚导航" className="flex flex-col gap-2 text-sm">
          <span className="mb-1 font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            SITEMAP
          </span>
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="w-fit text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-col gap-2 text-sm">
          <span className="mb-1 font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            LINKS
          </span>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex w-fit items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <GithubIcon className="size-3.5" /> DSH-Wallpaper-Engine
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
          <a
            href={ELYSIA_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex w-fit items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <GithubIcon className="size-3.5" /> elysia395/dsh-wallpaper-engine（对比）
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
          <Link
            to="/docs"
            className="inline-flex w-fit items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <BookOpen className="size-3.5" aria-hidden="true" /> 技术文档
          </Link>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-1 py-4 font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase sm:flex-row sm:items-center sm:justify-between">
          <span>© DSH Wallpaper Engine contributors · {LICENSE}</span>
          <span>90% minimal + 10% sci-fi · static site · simulated data is labeled</span>
        </div>
      </div>
    </footer>
  )
}
