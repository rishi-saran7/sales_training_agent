import type { ReactNode } from "react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** Fixed chart heights (px at sm+ / smaller below 640px). Literal classes so Tailwind can see them. */
const HEIGHT_CLASS = {
  sm: "h-44 sm:h-56",
  md: "h-56 sm:h-64",
  lg: "h-64 sm:h-80",
} as const

export type ChartHeight = keyof typeof HEIGHT_CLASS

export interface ChartCardProps {
  title: string
  description?: string
  actions?: ReactNode
  height?: ChartHeight
  /** Screen-reader summary of what the chart shows (e.g. "Line chart: overall score over the last 8 sessions"). */
  ariaLabel: string
  /** Show the empty message instead of the chart. */
  empty?: boolean
  emptyMessage?: string
  className?: string
  children: ReactNode
}

/**
 * Card shell for charts. The plot area has an explicit height, which `ResponsiveContainer`
 * (inside `children`) needs in order to size itself.
 */
export function ChartCard({
  title,
  description,
  actions,
  height = "md",
  ariaLabel,
  empty = false,
  emptyMessage = "No data yet.",
  className,
  children,
}: ChartCardProps) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </CardHeader>
      <CardContent>
        <div className={cn("w-full min-w-0 overflow-x-clip", HEIGHT_CLASS[height])}>
          {empty ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border-strong px-4 text-center text-base text-text-secondary">
              {emptyMessage}
            </div>
          ) : (
            <div role="img" aria-label={ariaLabel} className="h-full w-full">
              {children}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
