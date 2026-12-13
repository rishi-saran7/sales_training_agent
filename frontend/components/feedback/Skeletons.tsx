import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** Card-shaped placeholder (title line + a few text lines). Decorative: pair with a live "loading" region. */
export function CardSkeleton({ className, lines = 3 }: { className?: string; lines?: number }) {
  return (
    <div
      className={cn("space-y-3 rounded-2xl border border-border bg-card p-5", className)}
    >
      <Skeleton className="h-5 w-1/3" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={i === lines - 1 ? "h-4 w-2/3" : "h-4 w-full"} />
      ))}
    </div>
  )
}

/** KPI tile placeholder. */
export function StatSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-3 rounded-xl border border-border bg-card p-4 md:p-5", className)}>
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-8 w-1/3" />
    </div>
  )
}

interface TableRowsSkeletonProps {
  rows?: number
  columns?: number
  className?: string
}

export function TableRowsSkeleton({ rows = 5, columns = 4, className }: TableRowsSkeletonProps) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4">
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton key={c} className="h-5 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Chart placeholder; `className` sets the height (e.g. "h-56"). */
export function ChartSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-56 w-full rounded-xl sm:h-64", className)} />
}
