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
import type { TeamMember } from "@/lib/types"

interface TeamBarChartProps {
  members: TeamMember[]
  title?: string
  description?: string
  /** Fixed height class; defaults to a height that grows with the number of trainees. */
  height?: ChartHeight
  className?: string
}

/**
 * Horizontal bars: average overall score per trainee. Long emails truncate on the axis; the tooltip
 * (hover or tap) shows the full address.
 */
export function TeamBarChart({
  members,
  title = "Team average score",
  description,
  height = "md",
  className,
}: TeamBarChartProps) {
  const compact = useMediaQuery("(max-width: 639px)")

  const rows = useMemo(
    () =>
      members
        .filter((member) => member.avgOverallScore !== null && member.avgOverallScore !== undefined)
        .map((member) => ({
          name: member.email,
          avgOverallScore: Number(Number(member.avgOverallScore).toFixed(2)),
        })),
    [members]
  )

  const charWidth = compact ? 5.5 : 6.2
  const yWidth = useMemo(
    () =>
      categoryAxisWidth(
        rows.map((r) => r.name),
        { charWidth, min: 64, max: compact ? 112 : 200 }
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
      emptyMessage="No trainees have completed a session yet."
      ariaLabel={`Bar chart of average overall score (0 to 10) for ${rows.length} trainees.`}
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
            dataKey="name"
            width={yWidth}
            interval={0}
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
            tickFormatter={(value: string) => truncateLabel(value, maxChars)}
          />
          <Tooltip {...tooltipProps} />
          <Bar
            dataKey="avgOverallScore"
            name="Avg score"
            fill={chartColors.primary}
            radius={[0, 6, 6, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
