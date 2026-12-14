export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

export function formatDate(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleString() : "Unknown";
}

/** `null`/`undefined` -> "N/A"; with `digits`, fixed-decimal; otherwise the value as received. */
export function formatScore(
  score: number | string | null | undefined,
  digits?: number
): string {
  if (score === null || score === undefined) return "N/A";
  return digits === undefined ? String(score) : Number(score).toFixed(digits);
}

/** "in_progress" -> "In progress". */
export function formatStatus(status: string): string {
  const spaced = status.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** `format(value)` for a measured number, `null` (rendered as "—") when it was not measured. */
export function mapNum(
  value: number | null | undefined,
  format: (value: number) => string
): string | null {
  return value === null || value === undefined || !Number.isFinite(value) ? null : format(value);
}

/** Human label for a speaking-rate band ("very_slow" -> "Very slow"). */
export function paceText(label: string | null | undefined): string | undefined {
  if (!label) return undefined;
  const spaced = label.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
