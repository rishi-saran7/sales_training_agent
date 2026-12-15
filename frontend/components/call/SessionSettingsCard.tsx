import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface SessionSettingsCardProps {
  coachHintsEnabled: boolean
  autoDifficultyEnabled: boolean
  onToggleCoachHints: () => void
  onToggleAutoDifficulty: () => void
}

interface SettingRowProps {
  id: string
  label: string
  help: string
  checked: boolean
  onToggle: () => void
}

function SettingRow({ id, label, help, checked, onToggle }: SettingRowProps) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <Label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5">
        <span className="text-base font-medium text-foreground">{label}</span>
        <span className="text-sm font-normal text-text-secondary">{help}</span>
      </Label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={() => onToggle()}
        // The track is 36x20 with a 2px border (insets are measured from the padding box); the invisible ::after grows the touch target to 52x44.
        className="relative after:absolute after:-inset-x-[10px] after:-inset-y-[14px] after:content-['']"
      />
    </div>
  )
}

export function SessionSettingsCard({
  coachHintsEnabled,
  autoDifficultyEnabled,
  onToggleCoachHints,
  onToggleAutoDifficulty,
}: SessionSettingsCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>
          <h2>Session settings</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <SettingRow
          id="setting-coach-hints"
          label="Coach hints"
          help="Short tips while the customer talks."
          checked={coachHintsEnabled}
          onToggle={onToggleCoachHints}
        />
        <SettingRow
          id="setting-auto-difficulty"
          label="Auto difficulty"
          help="Adjusts the customer to your level."
          checked={autoDifficultyEnabled}
          onToggle={onToggleAutoDifficulty}
        />
      </CardContent>
    </Card>
  )
}
