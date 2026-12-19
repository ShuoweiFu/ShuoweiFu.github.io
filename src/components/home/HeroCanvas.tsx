import { useEffect, useRef } from "react"
import { usePrefersReducedMotion } from "@/lib/hooks"

/**
 * Ambient hero background: a hairline grid that bends around two slow glass
 * blobs (a 2D stand-in for refraction). Very low contrast, 30 fps cap, pauses
 * when scrolled out of view, when the tab hides, or when the user pauses it.
 */
export function HeroCanvas({ paused }: { paused: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const reduced = usePrefersReducedMotion()
  const pausedRef = useRef(paused || reduced)
  pausedRef.current = paused || reduced

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let width = 0
    let height = 0
    let dpr = 1
    let raf = 0
    let lastDraw = 0
    let visible = true
    const start = performance.now()

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const blobsAt = (t: number) => [
      {
        x: width * (0.72 + 0.08 * Math.sin(t * 0.00021)),
        y: height * (0.34 + 0.1 * Math.cos(t * 0.00017)),
        r: Math.max(120, Math.min(width, height) * 0.32),
        s: 0.9,
      },
      {
        x: width * (0.42 + 0.1 * Math.cos(t * 0.00015 + 1.3)),
        y: height * (0.72 + 0.08 * Math.sin(t * 0.00019 + 0.6)),
        r: Math.max(90, Math.min(width, height) * 0.24),
        s: -0.7,
      },
    ]

    const draw = (now: number) => {
      const t = now - start
      ctx.clearRect(0, 0, width, height)
      const blobs = blobsAt(t)
      const step = 32
      const dark = document.documentElement.classList.contains("dark")
      const lineBase = dark ? "232,234,237" : "11,13,16"

      const displaced = (x: number, y: number) => {
        let dx = 0
        let dy = 0
        for (const b of blobs) {
          const vx = x - b.x
          const vy = y - b.y
          const d2 = vx * vx + vy * vy
          const falloff = Math.exp(-d2 / (b.r * b.r * 0.55))
          // Push points outward along a gentle swirl so lines look bent, not torn.
          dx += (vx * 0.75 - vy * 0.35) * falloff * b.s * 0.18
          dy += (vy * 0.75 + vx * 0.35) * falloff * b.s * 0.18
        }
        return [x + dx, y + dy] as const
      }

      // Vertical + horizontal grid polylines.
      ctx.lineWidth = 1
      for (let x = step; x < width; x += step) {
        ctx.beginPath()
        let first = true
        for (let y = 0; y <= height + step; y += step) {
          const [px, py] = displaced(x, y)
          if (first) {
            ctx.moveTo(px, py)
            first = false
          } else ctx.lineTo(px, py)
        }
        ctx.strokeStyle = `rgba(${lineBase},${dark ? 0.055 : 0.045})`
        ctx.stroke()
      }
      for (let y = step; y < height; y += step) {
        ctx.beginPath()
        let first = true
        for (let x = 0; x <= width + step; x += step) {
          const [px, py] = displaced(x, y)
          if (first) {
            ctx.moveTo(px, py)
            first = false
          } else ctx.lineTo(px, py)
        }
        ctx.strokeStyle = `rgba(${lineBase},${dark ? 0.055 : 0.045})`
        ctx.stroke()
      }

      // Two faint refraction blossoms.
      for (const b of blobs) {
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r)
        g.addColorStop(0, `rgba(8,145,178,${dark ? 0.16 : 0.1})`)
        g.addColorStop(0.55, `rgba(34,211,238,${dark ? 0.05 : 0.035})`)
        g.addColorStop(1, "rgba(8,145,178,0)")
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (pausedRef.current || !visible || document.hidden) return
      if (now - lastDraw < 33) return
      lastDraw = now
      draw(now)
    }

    resize()
    draw(start)
    const observer = new ResizeObserver(() => {
      resize()
      draw(performance.now() - start)
    })
    observer.observe(canvas)
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0.02 },
    )
    io.observe(canvas)
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      io.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="hero-canvas"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  )
}
