import type { ReactNode } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const valueVariants = cva("font-grotesk font-bold tabular-nums leading-none", {
  variants: {
    tone: {
      default: "text-foreground",
      primary: "text-primary",
      success: "text-success-fg",
      warning: "text-warning-fg",
      danger: "text-danger-fg",
      customer: "text-customer-fg",
    },
    size: {
      md: "text-xl",
      lg: "text-3xl",
    },
  },
  defaultVariants: { tone: "default", size: "md" },
})

export type StatTone = NonNullable<VariantProps<typeof valueVariants>["tone"]>

interface StatCardProps {
  label: string
  value: ReactNode
  /** Small unit after the value, e.g. "/10", "%", "wpm". */
  suffix?: string
  /** Muted helper line under the value. */
  sub?: string
  tone?: StatTone
  size?: "md" | "lg"
  className?: string
}

export function StatCard({
  label,
  value,
  suffix,
  sub,
  tone = "default",
  size = "md",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-4 md:p-5",
        className
      )}
    >
      <p className="text-sm font-medium text-text-secondary">{label}</p>
      <p className={valueVariants({ tone, size })}>
        {value}
        {suffix ? (
          <span className="ml-1 text-base font-medium text-text-muted">{suffix}</span>
        ) : null}
      </p>
      {sub ? <p className="text-sm text-text-muted">{sub}</p> : null}
    </div>
  )
}

/** Alias: same component, for dense metric grids. */
export const MetricTile = StatCard
