import { useCallback, useSyncExternalStore, type AnchorHTMLAttributes } from "react"

/**
 * Tiny hash router.
 *
 * Hash routing keeps GitHub Pages happy: a refresh on /#/docs never asks the
 * static host for a file that does not exist. The hash looks like
 *   #/docs?s=install&mode=dev
 * and the optional ?mode= query is read by the ModeProvider.
 */
export interface RouteInfo {
  /** Normalised path, e.g. "/docs" */
  path: string
  /** Query parameters after the path */
  query: URLSearchParams
  /** Full hash without the leading "#" (used as a change key) */
  raw: string
}

function normalisePath(rawPath: string): string {
  let path = rawPath || "/"
  if (!path.startsWith("/")) path = "/" + path
  if (path.length > 1) path = path.replace(/\/+$/, "")
  return path
}

export function parseHash(hash: string): RouteInfo {
  const raw = hash.replace(/^#/, "") || "/"
  const [pathPart, queryPart = ""] = raw.split("?")
  return {
    path: normalisePath(pathPart),
    query: new URLSearchParams(queryPart),
    raw,
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback)
  window.addEventListener("popstate", callback)
  return () => {
    window.removeEventListener("hashchange", callback)
    window.removeEventListener("popstate", callback)
  }
}

function getSnapshot(): string {
  return window.location.hash || "#/"
}

export function useRoute(): RouteInfo {
  const hash = useSyncExternalStore(subscribe, getSnapshot, () => "#/")
  return parseHash(hash)
}

export function navigate(to: string, options: { replace?: boolean } = {}) {
  const target = "#" + (to.startsWith("#") ? to.slice(1) : to)
  if (window.location.hash === target) {
    // Same URL: still notify listeners so scroll/refresh handlers can re-run.
    window.dispatchEvent(new HashChangeEvent("hashchange"))
    return
  }
  if (options.replace) {
    const url = window.location.pathname + window.location.search + target
    window.history.replaceState(null, "", url)
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  } else {
    window.location.hash = target
  }
}

/** Build "#/path?a=b" strings without losing existing parameters. */
export function buildHref(
  path: string,
  query?: Record<string, string | number | boolean | null | undefined> | URLSearchParams,
): string {
  const params = new URLSearchParams()
  if (query instanceof URLSearchParams) {
    query.forEach((value, key) => params.set(key, value))
  } else if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined || value === false) continue
      params.set(key, String(value))
    }
  }
  const qs = params.toString()
  return `#${normalisePath(path)}${qs ? `?${qs}` : ""}`
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  to: string
  replace?: boolean
}

export function Link({ to, replace, onClick, children, ...rest }: LinkProps) {
  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event)
      if (event.defaultPrevented) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
      event.preventDefault()
      navigate(to, { replace })
    },
    [onClick, replace, to],
  )
  const href = to.startsWith("#") ? to : `#${to}`
  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  )
}

/** Routes registered in the site; also drives the "unknown route" fallback. */
export const ROUTES = ["/", "/simulation", "/features", "/lab", "/docs", "/changelog"] as const
