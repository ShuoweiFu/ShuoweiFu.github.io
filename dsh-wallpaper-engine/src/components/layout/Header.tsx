import { useEffect, useState } from "react"
import { Menu, X } from "lucide-react"
import { GithubIcon } from "@/components/common/icons"
import { AnimatePresence, motion } from "motion/react"
import { Button } from "@/components/ui/button"
import { GITHUB_URL, NAV_ITEMS, VERSION_DISPLAY } from "@/data/site"
import { usePrefersReducedMotion } from "@/lib/hooks"
import { useMode } from "@/lib/mode"
import { Link, useRoute } from "@/lib/router"
import { cn } from "@/lib/utils"
import { DevHelp } from "./DevHelp"
import { ThemeToggle } from "./ThemeToggle"

/** 用户模式 ⇄ 开发者模式 segmented switch. */
export function ModeSwitch({ className }: { className?: string }) {
  const { mode, setMode } = useMode()
  return (
    <div
      role="group"
      aria-label="显示模式切换"
      data-testid="mode-switch"
      className={cn(
        "relative inline-flex items-center rounded-full border border-border bg-secondary/60 p-0.5",
        className,
      )}
    >
      {(["user", "dev"] as const).map((value) => {
        const active = mode === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            data-testid={`mode-${value}`}
            onClick={() => setMode(value)}
            className={cn(
              "relative rounded-full px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:px-3",
              active ? "text-accent-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active ? (
              <motion.span
                layoutId="mode-switch-pill"
                className="absolute inset-0 rounded-full bg-accent-strong"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            ) : null}
            <span className="relative flex items-center gap-1.5 whitespace-nowrap">
              <span className="hidden sm:inline">{value === "user" ? "用户模式" : "开发者模式"}</span>
              <span className="sm:hidden">{value === "user" ? "用户" : "开发"}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      aria-hidden="true"
      className={cn("size-6 shrink-0", className)}
      fill="none"
    >
      <rect x="1" y="1" width="26" height="26" rx="7" className="fill-foreground" />
      <rect
        x="5.5"
        y="5.5"
        width="17"
        height="17"
        rx="4"
        className="fill-[#0891b2]/25 stroke-[#22d3ee]"
        strokeWidth="1.2"
      />
      <path
        d="M7.5 15.5c2.4-4.2 4.4 3.6 6.8-.8s3.6-2.8 5.2-.8"
        className="stroke-background"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

function NavLinks({
  path,
  onNavigate,
  className,
  vertical = false,
}: {
  path: string
  onNavigate?: () => void
  className?: string
  vertical?: boolean
}) {
  return (
    <ul className={cn("flex items-center gap-0.5", vertical && "flex-col items-stretch gap-1", className)}>
      {NAV_ITEMS.map((item) => {
        const active = path === item.to
        return (
          <li key={item.to}>
            <Link
              to={item.to}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                vertical && "px-3 py-2.5 text-[15px]",
                active ? "text-foreground" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
              )}
            >
              {vertical ? (
                <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
                  {item.mono}
                </span>
              ) : null}
              {item.label}
              {active && !vertical ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2.5 -bottom-[13px] h-px bg-accent-text"
                />
              ) : null}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function Header() {
  const { path } = useRoute()
  const [open, setOpen] = useState(false)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    setOpen(false)
  }, [path])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="container-page flex h-14 items-center gap-4">
        <Link
          to="/"
          aria-label="DSH Wallpaper Engine 首页"
          className="flex shrink-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <BrandMark />
          <span className="hidden flex-col leading-none sm:flex">
            <span className="text-[13px] font-semibold tracking-tight">DSH Wallpaper Engine</span>
            <span className="mt-0.5 hidden font-mono text-[9px] tracking-[0.14em] text-muted-foreground uppercase lg:inline">
              {VERSION_DISPLAY}
            </span>
          </span>
        </Link>

        <nav aria-label="主导航" className="mx-3 hidden min-w-0 flex-1 xl:block">
          <NavLinks path={path} className="justify-center" />
        </nav>

        <div className="ml-auto flex items-center gap-1.5 xl:ml-0">
          <ModeSwitch />
          <DevHelp />
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="hidden sm:inline-flex"
          >
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer noopener"
              aria-label="GitHub 仓库"
              title="GitHub 仓库"
            >
              <GithubIcon className="size-4" />
            </a>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="xl:hidden"
            aria-label={open ? "关闭导航菜单" : "打开导航菜单"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            data-testid="mobile-nav-toggle"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.nav
            id="mobile-nav"
            aria-label="移动端导航"
            data-testid="mobile-nav"
            initial={reduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden border-t border-border bg-background xl:hidden"
          >
            <div className="container-page flex flex-col gap-3 py-4">
              <NavLinks path={path} vertical onNavigate={() => setOpen(false)} />
              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="font-mono text-[11px] text-muted-foreground">{VERSION_DISPLAY}</span>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-accent-text hover:underline"
                >
                  <GithubIcon className="size-3.5" /> GitHub
                </a>
              </div>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  )
}
