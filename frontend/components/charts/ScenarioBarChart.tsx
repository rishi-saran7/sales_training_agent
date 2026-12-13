"use client"

import { useMemo } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { ChartCard, type ChartHeight } from "@/components/charts/ChartCard"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import {
  axisLineProps,
  axisTickStyle,
  categoryAxisWidth,
  chartColors,
  gridProps,
  tooltipProps,
  truncateLabel,
} from "@/lib/chartTheme"
import type { ScenarioChartPoint } from "@/lib/types"

interface ScenarioBarChartProps {
  /** Already shaped by the page's useMemo (`{ scenario, avgOverallScore, count }`). */
  data: ScenarioChartPoint[]
  title?: string
  description?: string
  height?: ChartHeight
  className?: string
}

/** Horizontal bars: average score per scenario. Long scenario names truncate (full name in the tooltip). */
export function ScenarioBarChart({
  data,
  title = "Average score by scenario",
  description,
  height = "md",
  className,
}: ScenarioBarChartProps) {
  const compact = useMediaQuery("(max-width: 639px)")

  const rows = data

  const charWidth = compact ? 5.5 : 6.2
  const yWidth = useMemo(
    () =>
      categoryAxisWidth(
        rows.map((r) => r.scenario),
        { charWidth, min: 56, max: compact ? 104 : 180 }
      ),
    [rows, charWidth, compact]
  )
  const maxChars = Math.max(4, Math.floor((yWidth - 44) / (charWidth + 0.8)))
  const tick = axisTickStyle(compact)

  return (
    <ChartCard
      title={title}
      description={description}
      height={height}
      className={className}
      empty={rows.length === 0}
      emptyMessage="No scenario data yet."
      ariaLabel={`Bar chart of average overall score (0 to 10) for ${rows.length} scenarios.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 10]}
            ticks={[0, 2, 4, 6, 8, 10]}
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
          />
          <YAxis
            type="category"
            dataKey="scenario"
            width={yWidth}
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
            tickFormatter={(value: string) => truncateLabel(value, maxChars)}
          />
          <Tooltip {...tooltipProps} />
          <Bar
            dataKey="avgOverallScore"
            name="Avg score"
            fill={chartColors.success}
            radius={[0, 6, 6, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
