import { ArrowUpRight, BookOpen } from "lucide-react"
import { GithubIcon } from "@/components/common/icons"
import { BrandMark } from "./Header"
import { GITHUB_URL, LICENSE, NAV_ITEMS, NPM_URL, PLUGIN, VERSION_DISPLAY } from "@/data/site"
import { Link } from "@/lib/router"

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border">
      <div className="container-page grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-sm font-semibold">DSH Theme Engine</span>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            桌面在玻璃后面，壁纸归你管。DeepSeek Harness 桌面端的主题引擎插件：只做界面，不注册 agent 工具，不消耗 token。
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground">
            <span data-testid="footer-version">版本 {VERSION_DISPLAY}</span>
            <span aria-hidden="true">·</span>
            <span>{LICENSE}</span>
            <span aria-hidden="true">·</span>
            <span>{PLUGIN.tagCount} 个 git tag</span>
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
            <GithubIcon className="size-3.5" /> GitHub 仓库
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
          <a
            href={NPM_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex w-fit items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="font-mono text-xs">npm</span> dsh-theme-engine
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
          <span>© DSH Theme Engine contributors · {LICENSE}</span>
          <span>90% minimal + 10% sci-fi · static site · simulated data is labeled</span>
        </div>
      </div>
    </footer>
  )
}
