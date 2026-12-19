import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] leading-none font-medium tracking-[0.08em] whitespace-nowrap uppercase transition-colors",
  {
    variants: {
      variant: {
        default: "border-border bg-secondary/70 text-foreground",
        accent: "border-accent/35 bg-accent/10 text-accent-text",
        outline: "border-border text-muted-foreground",
        solid: "border-transparent bg-foreground text-background",
      },
    },
    defaultVariants: { variant: "default" },
  },
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
