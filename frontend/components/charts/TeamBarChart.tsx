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
  height?: ChartHeight
  className?: string
}

/** Vertical bars: average overall score per trainee. Emails truncate (and rotate on small screens). */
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
      members.map((member) => ({
        name: member.email,
        avgOverallScore: Number(member.avgOverallScore.toFixed(2)),
      })),
    [members]
  )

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
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} vertical={false} />
          <XAxis
            dataKey="name"
            interval={0}
            height={compact ? 56 : 32}
            angle={compact ? -40 : 0}
            textAnchor={compact ? "end" : "middle"}
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
            tickFormatter={(value: string) => truncateLabel(value, compact ? 10 : 16)}
          />
          <YAxis
            domain={[0, 10]}
            tick={tick}
            tickLine={false}
            axisLine={axisLineProps}
            width={compact ? 28 : 36}
          />
          <Tooltip {...tooltipProps} />
          <Bar
            dataKey="avgOverallScore"
            name="Avg score"
            fill={chartColors.primary}
            radius={[6, 6, 0, 0]}
            maxBarSize={48}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
