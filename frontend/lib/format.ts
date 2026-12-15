export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

function parseDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date + time everywhere ("Dec 14, 2026, 3:42 PM"); "—" when there is no (valid) date. */
export function formatDate(iso: string | null | undefined): string {
  const date = parseDate(iso);
  return date ? date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
}

/** Short date for chart ticks ("Dec 14"). */
export function formatShortDate(iso: string | null | undefined): string {
  const date = parseDate(iso);
  return date ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—";
}

/** Time of day ("3:42 PM"). */
export function formatTime(iso: string | null | undefined): string {
  const date = parseDate(iso);
  return date ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "";
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

function isYesterday(date: Date, now: Date): boolean {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return isSameDay(date, yesterday);
}

/** Short stamp for list rows: the time today, "Yesterday", otherwise a short date. */
export function formatListTime(iso: string | null | undefined): string {
  const date = parseDate(iso);
  if (!date) return "";
  const now = new Date();
  if (isSameDay(date, now)) return formatTime(iso);
  if (isYesterday(date, now)) return "Yesterday";
  return formatShortDate(iso);
}

/** Heading above a day of chat messages: "Today", "Yesterday", otherwise "Monday, December 14". */
export function formatDayHeading(iso: string | null | undefined): string {
  const date = parseDate(iso);
  if (!date) return "";
  const now = new Date();
  if (isSameDay(date, now)) return "Today";
  if (isYesterday(date, now)) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

/** Scores are shown with one decimal everywhere ("7.5"); "—" when there is no score. */
export function formatScore(score: number | string | null | undefined, digits = 1): string {
  if (score === null || score === undefined || score === "") return "—";
  const numeric = Number(score);
  return Number.isFinite(numeric) ? numeric.toFixed(digits) : "—";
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
