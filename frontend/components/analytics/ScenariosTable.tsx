import { Pencil, Trash2 } from "lucide-react"

import { StatusBadge } from "@/components/data/StatusBadge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { CustomScenario, TraineeItem } from "@/lib/types"

interface ScenariosTableProps {
  scenarios: CustomScenario[]
  traineeList: TraineeItem[]
  onEdit: (scenario: CustomScenario) => void
  onDelete: (scenarioId: string) => void
}

function assignedTo(scenario: CustomScenario, traineeList: TraineeItem[]): string {
  if (!scenario.assigned_to) return "All trainees"
  return traineeList.find((t) => t.user_id === scenario.assigned_to)?.email || scenario.assigned_to
}

function persona(scenario: CustomScenario): string {
  return [scenario.persona_sex, scenario.persona_age].filter(Boolean).join(" · ") || "—"
}

function Actions({
  scenario,
  onEdit,
  onDelete,
}: {
  scenario: CustomScenario
  onEdit: (scenario: CustomScenario) => void
  onDelete: (scenarioId: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onEdit(scenario)}
        aria-label={`Edit ${scenario.title}`}
      >
        <Pencil aria-hidden="true" /> Edit
      </Button>
      <Button
        variant="danger-soft"
        size="sm"
        onClick={() => onDelete(scenario.id)}
        aria-label={`Delete ${scenario.title}`}
      >
        <Trash2 aria-hidden="true" /> Delete
      </Button>
    </div>
  )
}

/** Table (>= 768px) / card list (below) of the trainer's custom scenarios. */
export function ScenariosTable({ scenarios, traineeList, onEdit, onDelete }: ScenariosTableProps) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Title</TableHead>
              <TableHead>Persona</TableHead>
              <TableHead>Assigned to</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scenarios.map((scenario) => (
              <TableRow key={scenario.id}>
                <TableCell className="max-w-[320px] font-medium text-foreground">
                  {scenario.title}
                </TableCell>
                <TableCell className="text-text-secondary">
                  {scenario.persona_name ? (
                    <span className="block text-foreground">{scenario.persona_name}</span>
                  ) : null}
                  {persona(scenario)}
                </TableCell>
                <TableCell className="max-w-[240px] break-all text-text-secondary">
                  {assignedTo(scenario, traineeList)}
                </TableCell>
                <TableCell>
                  <StatusBadge status={scenario.status} />
                </TableCell>
                <TableCell>
                  <Actions scenario={scenario} onEdit={onEdit} onDelete={onDelete} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="space-y-3 md:hidden">
        {scenarios.map((scenario) => (
          <li
            key={scenario.id}
            className="space-y-3 rounded-xl border border-border bg-surface-2 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words text-base font-semibold text-foreground">
                {scenario.title}
              </p>
              <StatusBadge status={scenario.status} />
            </div>
            <dl className="space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-text-muted">Persona</dt>
                <dd className="min-w-0 break-words text-text-secondary">
                  {[scenario.persona_name, persona(scenario)].filter((v) => v && v !== "—").join(" · ") || "—"}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-text-muted">Assigned to</dt>
                <dd className="min-w-0 break-all text-text-secondary">
                  {assignedTo(scenario, traineeList)}
                </dd>
              </div>
            </dl>
            <Actions scenario={scenario} onEdit={onEdit} onDelete={onDelete} />
          </li>
        ))}
      </ul>
    </>
  )
}
