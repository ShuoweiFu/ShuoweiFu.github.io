import type { ReactNode } from "react"
import { BlurFade } from "@/components/ui/blur-fade"
import { usePrefersReducedMotion } from "@/lib/hooks"

/**
 * Entrance reveal built on Magic UI's BlurFade (src/components/ui/blur-fade.tsx,
 * sourced from magicui.design). By default it plays on mount rather than on
 * intersection, so off-screen sections are never left hidden (print, find-in-page,
 * full-page captures). Falls back to a plain div under reduced motion.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  inView = false,
}: {
  children: ReactNode
  className?: string
  delay?: number
  inView?: boolean
}) {
  const reduced = usePrefersReducedMotion()
  if (reduced) return <div className={className}>{children}</div>
  return (
    <BlurFade
      className={className}
      delay={delay}
      duration={0.45}
      offset={8}
      blur="4px"
      inView={inView}
      inViewMargin="-40px"
    >
      {children}
    </BlurFade>
  )
}
