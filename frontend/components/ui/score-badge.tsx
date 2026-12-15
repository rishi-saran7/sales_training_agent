import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface ScoreBadgeProps {
  score: number | string | null | undefined
  /** Fraction digits to display (one decimal by default). */
  digits?: number
  className?: string
}

/** Score colour rule: >= 7.5 success, >= 5 warning, < 5 danger. */
function scoreVariant(score: number): "success" | "warning" | "destructive" {
  if (score >= 7.5) return "success"
  if (score >= 5) return "warning"
  return "destructive"
}

export function ScoreBadge({ score, digits = 1, className }: ScoreBadgeProps) {
  const numeric = score === null || score === undefined ? NaN : Number(score)
  if (Number.isNaN(numeric)) {
    return (
      <Badge variant="secondary" className={cn(className)} title="Not available for this session">
        —
      </Badge>
    )
  }
  return (
    <Badge variant={scoreVariant(numeric)} className={cn(className)}>
      {numeric.toFixed(digits)}
    </Badge>
  )
}
