import { cn } from "@/lib/utils"

interface ScoreRingProps {
  /** 0-10. */
  value: number
  className?: string
}

const RADIUS = 52
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function strokeClass(value: number): string {
  if (value >= 7.5) return "stroke-success"
  if (value >= 5) return "stroke-warning"
  return "stroke-danger"
}

/** Circular overall-score gauge (colour follows the shared score rule: >=7.5 / >=5 / below). */
export function ScoreRing({ value, className }: ScoreRingProps) {
  const safe = Number.isFinite(value) ? value : 0
  const ratio = Math.min(1, Math.max(0, safe / 10))
  return (
    <div
      role="img"
      aria-label={`Overall score ${safe.toFixed(1)} out of 10`}
      className={cn("relative h-36 w-36 shrink-0", className)}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
        <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="10" className="stroke-surface-2" />
        <circle
          cx="60"
          cy="60"
          r={RADIUS}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
          className={strokeClass(safe)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-grotesk text-3xl font-bold tabular-nums text-foreground">{safe.toFixed(1)}</span>
        <span className="text-sm text-text-muted">out of 10</span>
      </div>
    </div>
  )
}
