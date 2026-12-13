"use client"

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
  chartColors,
  gridProps,
  tooltipProps,
} from "@/lib/chartTheme"
import type { TopicPoint } from "@/lib/radar"

interface TopicBarChartProps {
  data: TopicPoint[]
  title?: string
  description?: string
  height?: ChartHeight
  className?: string
}

/** Horizontal bars: share of sessions (0-100 %) in which each topic came up. */
export function TopicBarChart({
  data,
  title = "Topic detection (% of sessions)",
  description,
  height = "sm",
  className,
}: TopicBarChartProps) {
  const compact = useMediaQuery("(max-width: 639px)")
  const tick = axisTickStyle(compact)

  return (
    <ChartCard
      title={title}
      description={description}
      height={height}
      className={className}
      empty={data.length === 0}
      emptyMessage="No topic data yet."
      ariaLabel={`Bar chart of the percentage of sessions covering each topic: ${data
        .map((d) => `${d.topic} ${d.pct}%`)
        .join(", ")}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            unit="%"
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
          />
          <YAxis
            type="category"
            dataKey="topic"
            width={compact ? 78 : 96}
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
          />
          <Tooltip {...tooltipProps} formatter={(value: number) => `${value}%`} />
          <Bar
            dataKey="pct"
            name="Sessions"
            fill={chartColors.customer}
            radius={[0, 6, 6, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
