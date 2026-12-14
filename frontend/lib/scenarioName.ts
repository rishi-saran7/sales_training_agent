/** Custom scenarios are stored as `custom:<name>` in `call_sessions.scenario`. Display only: stored values are unchanged. */
const CUSTOM_PREFIX = "custom:"

export interface ScenarioLabel {
  /** The name to show (without the `custom:` prefix). */
  name: string
  isCustom: boolean
}

export function parseScenarioName(raw: string | null | undefined): ScenarioLabel {
  const value = raw ?? ""
  if (value.toLowerCase().startsWith(CUSTOM_PREFIX)) {
    return { name: value.slice(CUSTOM_PREFIX.length).trim() || "Custom scenario", isCustom: true }
  }
  return { name: value || "Unknown", isCustom: false }
}

/** Plain-text label for places that cannot render a badge (chart axes, aria-labels). */
export function scenarioDisplayText(raw: string | null | undefined): string {
  const { name, isCustom } = parseScenarioName(raw)
  return isCustom ? `${name} (custom)` : name
}
