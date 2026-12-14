import type { ReactNode } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { Unavailable, UNAVAILABLE_TEXT, isMissing } from "@/components/data/Unavailable"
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
  /** `null` / `undefined` means "not measured": the tile shows "—" with a tooltip instead of a number. */
  value: ReactNode | null
  /** Small unit after the value, e.g. "/10", "%", "wpm". */
  suffix?: string
  /** Muted helper line under the value (hidden when the value is missing). */
  sub?: string
  /** Tooltip text for a missing value. */
  missingText?: string
  tone?: StatTone
  size?: "md" | "lg"
  className?: string
}

export function StatCard({
  label,
  value,
  suffix,
  sub,
  missingText = UNAVAILABLE_TEXT,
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
      {isMissing(value) ? (
        <p className={valueVariants({ tone: "default", size })}>
          <Unavailable text={missingText} />
        </p>
      ) : (
        <>
          <p className={valueVariants({ tone, size })}>
            {value}
            {suffix ? (
              <span className="ml-1 text-base font-medium text-text-muted">{suffix}</span>
            ) : null}
          </p>
          {sub ? <p className="text-sm text-text-muted">{sub}</p> : null}
        </>
      )}
    </div>
  )
}

/** Alias: same component, for dense metric grids. */
export const MetricTile = StatCard
