"use client"

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts"

import { ChartCard, type ChartHeight } from "@/components/charts/ChartCard"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { axisTickStyle, chartColors, tooltipProps } from "@/lib/chartTheme"

interface RadarChartCardProps {
  /** Rows such as `{ metric: "Clarity", value: 7.5 }` (see lib/radar.ts). */
  data: Array<Record<string, string | number>>
  /** Key holding the axis label (e.g. "metric" or "skill"). */
  labelKey: string
  /** Key holding the 0-10 value (e.g. "value" or "score"). */
  valueKey: string
  title: string
  description?: string
  color?: string
  height?: ChartHeight
  className?: string
}

export function RadarChartCard({
  data,
  labelKey,
  valueKey,
  title,
  description,
  color = chartColors.primary,
  height = "md",
  className,
}: RadarChartCardProps) {
  const compact = useMediaQuery("(max-width: 639px)")

  return (
    <ChartCard
      title={title}
      description={description}
      height={height}
      className={className}
      empty={data.length === 0}
      emptyMessage="Not enough data yet."
      ariaLabel={`Radar chart (0 to 10): ${data
        .map((row) => `${row[labelKey]} ${Number(row[valueKey]).toFixed(1)}`)
        .join(", ")}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius={compact ? "62%" : "72%"}>
          <PolarGrid stroke={chartColors.grid} />
          <PolarAngleAxis dataKey={labelKey} tick={axisTickStyle(compact)} />
          <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
          <Radar
            dataKey={valueKey}
            stroke={color}
            fill={color}
            fillOpacity={0.3}
            strokeWidth={2}
          />
          <Tooltip {...tooltipProps} />
        </RadarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
