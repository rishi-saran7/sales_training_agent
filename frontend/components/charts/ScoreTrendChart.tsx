"use client"

import {
  CartesianGrid,
  Line,
  LineChart,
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
  chartColors,
  gridProps,
  tooltipProps,
} from "@/lib/chartTheme"
import type { TrendChartPoint } from "@/lib/types"

interface ScoreTrendChartProps {
  /** Already shaped by the page's useMemo (`{ date, overall_score }`). */
  data: TrendChartPoint[]
  title?: string
  description?: string
  height?: ChartHeight
  className?: string
}

export function ScoreTrendChart({
  data,
  title = "Overall score trend",
  description,
  height = "md",
  className,
}: ScoreTrendChartProps) {
  const compact = useMediaQuery("(max-width: 639px)")

  const points = data

  const tick = axisTickStyle(compact)

  return (
    <ChartCard
      title={title}
      description={description}
      height={height}
      className={className}
      empty={points.length === 0}
      emptyMessage="Complete a session to see your score trend."
      ariaLabel={`Line chart of overall score (0 to 10) across ${points.length} sessions.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: compact ? 20 : 28, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis
            dataKey="date"
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
            minTickGap={compact ? 24 : 12}
            interval="preserveStartEnd"
            padding={{ left: 12, right: 24 }}
          />
          <YAxis
            domain={[0, 10]}
            ticks={[0, 2, 4, 6, 8, 10]}
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
            width={compact ? 44 : 52}
            label={{
              value: "Score /10",
              angle: -90,
              position: "insideLeft",
              offset: 8,
              style: { ...tick, textAnchor: "middle" },
            }}
          />
          <Tooltip {...tooltipProps} />
          <Line
            type="monotone"
            dataKey="overall_score"
            name="Score"
            stroke={chartColors.primary}
            strokeWidth={3}
            dot={{ r: 3, fill: chartColors.primary }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
