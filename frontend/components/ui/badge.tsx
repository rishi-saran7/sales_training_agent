import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "bg-primary-soft text-primary",
        secondary: "bg-neutral-soft text-text-secondary",
        destructive: "bg-danger-soft text-danger-fg",
        outline: "border border-border-strong text-foreground",
        success: "bg-success-soft text-success-fg",
        warning: "bg-warning-soft text-warning-fg",
        customer: "bg-customer-soft text-customer-fg",
        // Complaint statuses: dedicated bg/fg token pairs.
        "status-open": "bg-status-open-bg text-status-open-fg",
        "status-progress": "bg-status-progress-bg text-status-progress-fg",
        "status-resolved": "bg-status-resolved-bg text-status-resolved-fg",
        "status-closed": "bg-status-closed-bg text-status-closed-fg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
