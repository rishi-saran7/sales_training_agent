import { Badge } from "@/components/ui/badge"
import { parseScenarioName } from "@/lib/scenarioName"
import { cn } from "@/lib/utils"

/** Scenario name for session lists: no `custom:` prefix, plus a small "Custom" badge for custom scenarios. */
export function ScenarioName({ scenario, className, truncate = false }: { scenario: string; className?: string; truncate?: boolean }) {
  const { name, isCustom } = parseScenarioName(scenario)
  return (
    <span className={cn("inline-flex min-w-0 max-w-full items-center gap-2", className)} title={name}>
      <span className={cn("min-w-0", truncate ? "truncate" : "break-words")}>{name}</span>
      {isCustom ? (
        <Badge variant="customer" className="shrink-0 px-1.5 py-0 text-xs">
          Custom
        </Badge>
      ) : null}
    </span>
  )
}
