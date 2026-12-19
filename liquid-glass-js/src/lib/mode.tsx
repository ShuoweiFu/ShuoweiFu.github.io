import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { parseHash } from "./router"

/**
 * Global information-density switch.
 *
 * "user"  — plain language, results first, no code paths or internal names.
 * "dev"   — mono annotations, pipeline stages, JSON, shaders, source paths.
 *
 * Persisted in localStorage; ?mode=dev / #/xxx?mode=dev deep-links override it.
 * Both modes render the same components; only useMode().isDev branches content.
 */
export type Mode = "user" | "dev"

const STORAGE_KEY = "liquid-glass-site-mode"

interface ModeContextValue {
  mode: Mode
  isDev: boolean
  setMode: (mode: Mode) => void
  toggleMode: () => void
}

const ModeContext = createContext<ModeContextValue | null>(null)

function fromSearch(): Mode | null {
  if (typeof window === "undefined") return null
  const value = new URLSearchParams(window.location.search).get("mode")
  return value === "dev" || value === "user" ? value : null
}

function fromHash(): Mode | null {
  if (typeof window === "undefined") return null
  const value = parseHash(window.location.hash).query.get("mode")
  return value === "dev" || value === "user" ? value : null
}

function readStoredMode(): Mode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === "dev" || stored === "user") return stored
  } catch {
    /* ignore */
  }
  return "user"
}

function readInitialMode(): Mode {
  // ?mode=dev in the query string or inside the hash (#/docs?mode=dev) wins once;
  // afterwards the user's toggle is persisted in localStorage.
  return fromSearch() ?? fromHash() ?? readStoredMode()
}

export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>(readInitialMode)

  // Deep links (#/docs?mode=dev) can arrive later through hash navigation.
  useEffect(() => {
    const syncFromHash = () => {
      const value = fromHash()
      if (value) setModeState(value)
    }
    syncFromHash()
    window.addEventListener("hashchange", syncFromHash)
    return () => window.removeEventListener("hashchange", syncFromHash)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.mode = mode
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      /* ignore */
    }
  }, [mode])

  const setMode = useCallback((next: Mode) => setModeState(next), [])
  const toggleMode = useCallback(() => setModeState((prev) => (prev === "dev" ? "user" : "dev")), [])

  // Alt+M flips the mode without touching route or experiment state.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "m") {
        event.preventDefault()
        toggleMode()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [toggleMode])

  const value = useMemo(
    () => ({ mode, isDev: mode === "dev", setMode, toggleMode }),
    [mode, setMode, toggleMode],
  )
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>
}

export function useMode(): ModeContextValue {
  const ctx = useContext(ModeContext)
  if (!ctx) throw new Error("useMode must be used inside <ModeProvider>")
  return ctx
}
