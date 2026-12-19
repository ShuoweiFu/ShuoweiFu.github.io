import { lazy, Suspense, useEffect, useRef } from "react"
import { motion } from "motion/react"
import { RotateCcw } from "lucide-react"
import { Footer } from "@/components/layout/Footer"
import { Header } from "@/components/layout/Header"
import { MonoLabel } from "@/components/common/typography"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { HomePage } from "@/pages/HomePage"
import { usePrefersReducedMotion } from "@/lib/hooks"
import { ModeProvider } from "@/lib/mode"
import { Link, useRoute } from "@/lib/router"
import { ThemeProvider } from "@/lib/theme"

// Route pages are code-split so the first paint (home) stays light;
// the canvas-heavy simulation and lab load only when visited.
const SimulationPage = lazy(() => import("@/pages/SimulationPage"))
const LabPage = lazy(() => import("@/pages/LabPage"))
const FeaturesPage = lazy(() => import("@/pages/FeaturesPage"))
const DocsPage = lazy(() => import("@/pages/DocsPage"))
const ChangelogPage = lazy(() => import("@/pages/ChangelogPage"))

function RouteFallback({ label }: { label: string }) {
  return (
    <div className="container-page flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <MonoLabel tone="muted">LOADING MODULE / {label}</MonoLabel>
      <div className="h-1 w-40 overflow-hidden rounded-full bg-secondary">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-accent" />
      </div>
      <span className="sr-only">正在加载页面</span>
    </div>
  )
}

function NotFound() {
  return (
    <div className="container-page flex min-h-[55vh] flex-col items-start justify-center gap-4 py-16">
      <MonoLabel>ERR.404 / ROUTE NOT FOUND</MonoLabel>
      <h1 className="text-3xl font-semibold">这个路由不存在</h1>
      <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
        可用的页面：首页、实时模拟、产品细节、原理实验、技术文档、更新日志。
      </p>
      <Button asChild variant="outline">
        <Link to="/">
          <RotateCcw /> 回到首页
        </Link>
      </Button>
    </div>
  )
}

function Routes() {
  const route = useRoute()
  const reduced = usePrefersReducedMotion()
  const lastPath = useRef(route.path)

  // Scroll restoration: top on route change; section anchors are handled by the
  // target page once its lazy chunk has mounted.
  useEffect(() => {
    const pathChanged = lastPath.current !== route.path
    lastPath.current = route.path
    if (route.query.has("s")) return
    if (pathChanged || route.path === "/simulation") {
      window.scrollTo({ top: 0, behavior: "auto" })
    }
  }, [route.path, route.raw, route.query])

  let page: React.ReactNode
  let label = "PAGE"
  switch (route.path) {
    case "/":
      page = <HomePage />
      label = "HOME"
      break
    case "/simulation":
      page = <SimulationPage />
      label = "SIMULATION"
      break
    case "/features":
      page = <FeaturesPage />
      label = "FEATURES"
      break
    case "/lab":
      page = <LabPage />
      label = "LAB"
      break
    case "/docs":
      page = <DocsPage />
      label = "DOCS"
      break
    case "/changelog":
      page = <ChangelogPage />
      label = "CHANGELOG"
      break
    default:
      page = <NotFound />
      label = "404"
  }

  return (
    <motion.main
      id="main"
      tabIndex={-1}
      key={route.path}
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-[60vh]"
    >
      <Suspense fallback={<RouteFallback label={label} />}>{page}</Suspense>
    </motion.main>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ModeProvider>
        <TooltipProvider>
          <a
            href="#main"
            onClick={(event) => {
              // Never let the skip link rewrite the hash route.
              event.preventDefault()
              const main = document.getElementById("main")
              main?.focus()
              main?.scrollIntoView({ block: "start" })
            }}
            className="sr-only z-50 rounded-md bg-foreground px-3 py-2 text-sm text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
          >
            跳到主要内容
          </a>
          <div className="flex min-h-screen flex-col overflow-x-clip">
            <Header />
            <div className="flex-1">
              <Routes />
            </div>
            <Footer />
          </div>
          <Toaster position="bottom-right" closeButton />
        </TooltipProvider>
      </ModeProvider>
    </ThemeProvider>
  )
}
