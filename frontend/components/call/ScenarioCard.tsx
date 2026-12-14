import { Lock } from "lucide-react"

import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { CustomScenarioItem } from "@/lib/types"

interface ScenarioCardProps {
  standardScenarios: ReadonlyArray<{ id: string; name: string }>
  scenarioId: string
  customScenarios: CustomScenarioItem[]
  selectedCustomScenario: CustomScenarioItem | null
  /** Description of the active scenario (standard or custom). */
  description: string
  locked: boolean
  onStandardChange: (id: string) => void
  onCustomChange: (id: string) => void
}

export function ScenarioCard({
  standardScenarios,
  scenarioId,
  customScenarios,
  selectedCustomScenario,
  description,
  locked,
  onStandardChange,
  onCustomChange,
}: ScenarioCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>
          <h2>Scenario</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="standard-scenario">Standard scenario</Label>
          <NativeSelect
            id="standard-scenario"
            value={scenarioId}
            onChange={(event) => onStandardChange(event.target.value)}
            disabled={locked}
          >
            {standardScenarios.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.name}
              </option>
            ))}
          </NativeSelect>
        </div>

        {customScenarios.length > 0 ? (
          <div className="grid gap-2">
            <Label htmlFor="custom-scenario">Custom scenario</Label>
            <NativeSelect
              id="custom-scenario"
              value={selectedCustomScenario?.id ?? ""}
              onChange={(event) => onCustomChange(event.target.value)}
              disabled={locked}
            >
              <option value="">Select a custom scenario</option>
              {customScenarios.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.title}
                  {cs.assigned_to !== null ? " (Assigned to you)" : ""}
                </option>
              ))}
            </NativeSelect>
          </div>
        ) : null}

        {description ? <p className="text-base text-text-secondary">{description}</p> : null}

        {locked ? (
          <p className="flex items-center gap-2 text-base text-text-muted">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            Locked during the call
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
