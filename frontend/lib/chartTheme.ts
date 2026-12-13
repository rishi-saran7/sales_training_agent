import type { CSSProperties } from "react";

// Recharts takes colours as plain values, so these mirror the design tokens in app/globals.css
// (keep them in sync): --border, --text-muted, --surface-2, --border-strong, --text, --primary,
// --success, --customer, --warning.
export const chartColors = {
  grid: "#1E2940",
  axis: "#9AA6BD",
  tooltipBg: "#131B2E",
  tooltipBorder: "#243049",
  tooltipText: "#E6EAF2",
  primary: "#5B8CFF",
  success: "#34D399",
  customer: "#A78BFA",
  warning: "#F5B544",
} as const;

/** Series order: primary, success, customer, warning. */
export const chartSeries = [
  chartColors.primary,
  chartColors.success,
  chartColors.customer,
  chartColors.warning,
] as const;

export const chartFont = {
  tick: 12,
  tickCompact: 11,
} as const;

/** Explicit so Recharts' text measurement and the rendered SVG text always use the same face. */
export const chartFontFamily = "var(--font-inter), Inter, system-ui, -apple-system, sans-serif";

export const axisTickStyle = (compact: boolean) => ({
  fill: chartColors.axis,
  fontSize: compact ? chartFont.tickCompact : chartFont.tick,
  fontFamily: chartFontFamily,
});

const tooltipContentStyle: CSSProperties = {
  background: chartColors.tooltipBg,
  border: `1px solid ${chartColors.tooltipBorder}`,
  borderRadius: 10,
  color: chartColors.tooltipText,
};

const tooltipLabelStyle: CSSProperties = { color: chartColors.tooltipText, fontWeight: 600 };
const tooltipItemStyle: CSSProperties = { color: chartColors.tooltipText };

/** Spread onto <Tooltip />: sets contentStyle, labelStyle AND itemStyle (Recharts needs all three). */
export const tooltipProps = {
  contentStyle: tooltipContentStyle,
  labelStyle: tooltipLabelStyle,
  itemStyle: tooltipItemStyle,
  cursor: { fill: "rgba(91, 140, 255, 0.08)" },
} as const;

export const gridProps = {
  stroke: chartColors.grid,
  strokeDasharray: "3 3",
} as const;

export const axisLineProps = {
  stroke: chartColors.grid,
} as const;

/** Truncate with an ellipsis; the full text stays available in the tooltip. */
export function truncateLabel(value: string, maxChars: number): string {
  if (maxChars < 2 || value.length <= maxChars) return value;
  return `${value.slice(0, maxChars - 1)}…`;
}

/** Y-axis width for category labels: sized from the longest label, clamped to [min, max] px. */
export function categoryAxisWidth(
  labels: string[],
  { charWidth, min, max }: { charWidth: number; min: number; max: number }
): number {
  const longest = labels.reduce((m, l) => Math.max(m, l.length), 0);
  return Math.min(max, Math.max(min, Math.ceil(longest * charWidth) + 12));
}
