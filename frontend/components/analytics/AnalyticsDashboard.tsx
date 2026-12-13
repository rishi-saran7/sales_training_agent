"use client"

import type { ReactNode } from "react"

import { RadarChartCard } from "@/components/charts/RadarChartCard"
import { ScenarioBarChart } from "@/components/charts/ScenarioBarChart"
import { ScoreTrendChart } from "@/components/charts/ScoreTrendChart"
import { TopicBarChart } from "@/components/charts/TopicBarChart"
import { MetricTile, type StatTone } from "@/components/data/StatCard"
import { ChartSkeleton, StatSkeleton } from "@/components/feedback/Skeletons"
import { Skeleton } from "@/components/ui/skeleton"
import { chartColors } from "@/lib/chartTheme"
import {
  conversationRadar,
  topicDetection,
  voiceRadar,
  type SkillPoint,
} from "@/lib/radar"
import type {
  AnalyticsSummary,
  ConversationMetrics,
  ScenarioChartPoint,
  TrendChartPoint,
  VoiceMetrics,
} from "@/lib/types"

export interface AnalyticsDashboardProps {
  summary: AnalyticsSummary
  trendData: TrendChartPoint[]
  scenarioData: ScenarioChartPoint[]
  /** `skillBreakdown(summary)` from lib/radar.ts, memoised by the page. */
  radarData: SkillPoint[]
  conversationMetrics?: ConversationMetrics | null
  voiceMetrics?: VoiceMetrics | null
  showSkillRadar?: boolean
}

/** Score colour rule shared with ScoreBadge: >= 7.5 success, >= 5 warning, < 5 danger. */
function scoreTone(score: number): StatTone {
  if (score >= 7.5) return "success"
  if (score >= 5) return "warning"
  return "danger"
}

function Section({
  title,
  id,
  children,
}: {
  title: string
  id: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="font-grotesk text-xl font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

const TILE_GRID = "grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3 md:gap-4"
const TWO_COLUMNS = "grid gap-4 lg:grid-cols-2 lg:gap-6"

export function AnalyticsDashboard({
  summary,
  trendData,
  scenarioData,
  radarData,
  conversationMetrics,
  voiceMetrics,
  showSkillRadar = true,
}: AnalyticsDashboardProps) {
  const conversationTiles = conversationMetrics
    ? [
        { label: "Talk ratio", value: `${(conversationMetrics.avg_talk_ratio * 100).toFixed(0)}%`, sub: "Trainee speaking share" },
        { label: "Engagement", value: `${conversationMetrics.avg_engagement_score}/10`, sub: "Composite score" },
        { label: "Questions asked", value: `${conversationMetrics.avg_user_questions}`, sub: "Avg per session" },
        { label: "Filler rate", value: `${conversationMetrics.avg_filler_word_rate}%`, sub: "Of total words" },
        { label: "Interruptions", value: `${conversationMetrics.avg_interruption_count}`, sub: "Avg per session" },
        { label: "Avg turn length", value: `${conversationMetrics.avg_turn_length} words`, sub: "Per trainee turn" },
        { label: "Speaking pace", value: `${conversationMetrics.avg_words_per_minute} wpm`, sub: "Words per minute" },
        {
          label: "Response latency",
          value:
            conversationMetrics.avg_response_latency_ms != null
              ? `${(conversationMetrics.avg_response_latency_ms / 1000).toFixed(1)}s`
              : "N/A",
          sub: "Avg delay",
        },
      ]
    : []

  const voiceTiles = voiceMetrics
    ? [
        { label: "Confidence", value: `${voiceMetrics.avg_confidence_score}/10`, sub: "Proxy from audio" },
        { label: "Vocal clarity", value: `${voiceMetrics.avg_vocal_clarity_score}/10`, sub: "Speech recognition quality" },
        { label: "Energy", value: `${voiceMetrics.avg_energy_score}/10`, sub: "Speaking engagement" },
        { label: "Speaking rate", value: `${voiceMetrics.avg_speaking_rate_wpm} wpm`, sub: "Words per minute" },
        { label: "Hesitations", value: `${voiceMetrics.avg_hesitation_count}`, sub: `${voiceMetrics.avg_hesitation_rate}% of words` },
        { label: "Avg pause", value: `${(voiceMetrics.avg_pause_ms / 1000).toFixed(1)}s`, sub: "Between segments" },
        { label: "Silence", value: `${(voiceMetrics.avg_silence_duration_ms / 1000).toFixed(1)}s`, sub: "Total per session" },
        ...(voiceMetrics.avg_stt_confidence != null
          ? [
              {
                label: "STT confidence",
                value: `${(voiceMetrics.avg_stt_confidence * 100).toFixed(0)}%`,
                sub: "Deepgram recognition",
              },
            ]
          : []),
      ]
    : []

  return (
    <div className="space-y-8">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <MetricTile label="Total calls" value={summary.totalSessions} size="lg" />
        <MetricTile
          label="Average score"
          value={summary.avgOverallScore.toFixed(1)}
          suffix="/10"
          tone={scoreTone(summary.avgOverallScore)}
          size="lg"
        />
        <MetricTile
          label="Best"
          value={summary.bestScore.toFixed(1)}
          suffix="/10"
          tone={scoreTone(summary.bestScore)}
          size="lg"
        />
        <MetricTile
          label="Worst"
          value={summary.worstScore.toFixed(1)}
          suffix="/10"
          tone={scoreTone(summary.worstScore)}
          size="lg"
        />
      </section>

      <section aria-label="Performance charts" className={TWO_COLUMNS}>
        <ScoreTrendChart data={trendData} title="Score trend" description="Overall score per completed call." />
        <ScenarioBarChart data={scenarioData} title="Average by scenario" description="Mean overall score for each scenario." />
        {showSkillRadar ? (
          <RadarChartCard
            data={radarData}
            labelKey="skill"
            valueKey="score"
            title="Skill breakdown"
            description="Averages across all completed calls."
          />
        ) : null}
      </section>

      {conversationMetrics ? (
        <Section title="Conversation intelligence" id="conversation-intelligence">
          <div className={TILE_GRID}>
            {conversationTiles.map((tile) => (
              <MetricTile key={tile.label} label={tile.label} value={tile.value} sub={tile.sub} />
            ))}
          </div>
          <div className={TWO_COLUMNS}>
            <TopicBarChart data={topicDetection(conversationMetrics)} />
            <RadarChartCard
              data={conversationRadar(conversationMetrics)}
              labelKey="metric"
              valueKey="value"
              title="Conversation quality"
              color={chartColors.customer}
            />
          </div>
        </Section>
      ) : null}

      {voiceMetrics ? (
        <Section title="Voice intelligence" id="voice-intelligence">
          <div className={TILE_GRID}>
            {voiceTiles.map((tile) => (
              <MetricTile key={tile.label} label={tile.label} value={tile.value} sub={tile.sub} />
            ))}
          </div>
          <div className={TWO_COLUMNS}>
            <RadarChartCard
              data={voiceRadar(voiceMetrics)}
              labelKey="metric"
              valueKey="value"
              title="Voice quality"
              color={chartColors.success}
            />
          </div>
        </Section>
      ) : null}
    </div>
  )
}

/** Placeholder with the same grid as the dashboard (KPIs + charts). */
export function AnalyticsDashboardSkeleton() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading analytics">
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <StatSkeleton key={i} />
        ))}
      </div>
      <div className={TWO_COLUMNS}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <Skeleton className="h-5 w-1/3" />
            <ChartSkeleton />
          </div>
        ))}
      </div>
    </div>
  )
}
