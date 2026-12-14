import { Unavailable } from "@/components/data/Unavailable"
import { cn } from "@/lib/utils"
import type { StatTone } from "@/components/data/StatCard"

interface ScoreBarProps {
  label: string
  /** 0-10; values outside the range are clamped for the bar, shown as given. `null` = not available ("—"). */
  value: number | null | undefined
  /** Override the colour; default follows the score rule (>=7.5 success, >=5 warning, else danger). */
  tone?: Exclude<StatTone, "default">
  className?: string
}

const toneClass: Record<Exclude<StatTone, "default">, string> = {
  primary: "fill-primary",
  success: "fill-success",
  warning: "fill-warning",
  danger: "fill-danger",
  customer: "fill-customer",
}

function scoreTone(value: number): Exclude<StatTone, "default"> {
  if (value >= 7.5) return "success"
  if (value >= 5) return "warning"
  return "danger"
}

export function ScoreBar({ label, value, tone, className }: ScoreBarProps) {
  const missing = value === null || value === undefined || !Number.isFinite(value)
  const safe = missing ? 0 : (value as number)
  const pct = Math.min(100, Math.max(0, (safe / 10) * 100))
  const resolved = tone ?? scoreTone(safe)

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-base text-text-secondary">{label}</span>
        <span className="font-grotesk text-base font-semibold tabular-nums text-foreground">
          {missing ? (
            <Unavailable />
          ) : (
            <>
              {safe.toFixed(1)}
              <span className="text-text-muted">/10</span>
            </>
          )}
        </span>
      </div>
      <svg
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={missing ? undefined : safe}
        aria-valuetext={missing ? "Not available" : undefined}
        className="block h-2 w-full"
      >
        <rect width="100%" height="100%" rx="4" className="fill-surface-2" />
        {missing ? null : <rect width={`${pct}%`} height="100%" rx="4" className={toneClass[resolved]} />}
      </svg>
    </div>
  )
}
