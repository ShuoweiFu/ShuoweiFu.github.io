import { useEffect, useRef } from "react"

/** Tiny canvas polyline of recent frame intervals with a dashed budget line. */
export function FpsSparkline({
  samples,
  budget,
  width = 120,
  height = 34,
  className,
}: {
  samples: number[]
  budget: number
  width?: number
  height?: number
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr)
    if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)

    const data = samples.slice(-48)
    const maxSample = data.reduce((m, v) => Math.max(m, v), 0)
    const yMax = Math.max(34, budget * 2.2, maxSample * 1.15)
    const pad = 3
    const xAt = (i: number) => pad + (i / 47) * (width - pad * 2)
    const yAt = (v: number) => height - pad - Math.min(1, v / yMax) * (height - pad * 2)

    // budget line
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = "rgba(255,255,255,0.38)"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, yAt(budget))
    ctx.lineTo(width, yAt(budget))
    ctx.stroke()
    ctx.restore()

    if (data.length > 1) {
      // fill
      const grad = ctx.createLinearGradient(0, 0, 0, height)
      grad.addColorStop(0, "rgba(34,211,238,0.32)")
      grad.addColorStop(1, "rgba(34,211,238,0)")
      ctx.beginPath()
      data.forEach((v, i) => {
        const x = xAt(i)
        const y = yAt(v)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.lineTo(xAt(data.length - 1), height)
      ctx.lineTo(xAt(0), height)
      ctx.closePath()
      ctx.fillStyle = grad
      ctx.fill()

      // line
      ctx.beginPath()
      data.forEach((v, i) => {
        const x = xAt(i)
        const y = yAt(v)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.strokeStyle = "#22d3ee"
      ctx.lineWidth = 1.4
      ctx.lineJoin = "round"
      ctx.stroke()

      // latest dot
      const lastX = xAt(data.length - 1)
      const lastY = yAt(data[data.length - 1])
      ctx.beginPath()
      ctx.arc(lastX, lastY, 2, 0, Math.PI * 2)
      ctx.fillStyle = "#22d3ee"
      ctx.fill()
    }
  }, [samples, budget, width, height])

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`最近帧时间曲线，预算 ${budget.toFixed(1)} 毫秒`}
      style={{ width, height }}
      className={className}
    />
  )
}
