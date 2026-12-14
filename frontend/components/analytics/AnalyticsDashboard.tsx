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
import { mapNum } from "@/lib/format"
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
function scoreTone(score: number | null): StatTone {
  if (score === null || score === undefined) return "default"
  if (score >= 7.5) return "success"
  if (score >= 5) return "warning"
  return "danger"
}

function Section({
  title,
  id,
  basis,
  children,
}: {
  title: string
  id: string
  /** What the averages are based on, e.g. "Avg of 12 sessions". */
  basis?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="font-grotesk text-xl font-semibold text-foreground">
          {title}
        </h2>
        {basis ? <p className="text-sm text-text-muted">{basis}</p> : null}
      </div>
      {children}
    </section>
  )
}

interface Tile {
  label: string
  /** `null` = not measured: shown as "—". */
  value: string | null
  sub?: string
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
  /** "Avg per session" plus the basis when some sessions lack the field: "· 9 of 12 sessions". */
  const basis = (
    metrics: { total_sessions: number; session_counts?: Record<string, number> },
    key: string,
    sub: string
  ): string => {
    const n = metrics.session_counts?.[key]
    return n !== undefined && n < metrics.total_sessions ? `${sub} · ${n} of ${metrics.total_sessions} sessions` : sub
  }
  const MISSING_AVG = "No session has this yet"

  const conversationTiles: Tile[] = conversationMetrics
    ? [
        { label: "Talk ratio", value: mapNum(conversationMetrics.avg_talk_ratio, (v) => `${(v * 100).toFixed(0)}%`), sub: basis(conversationMetrics, "avg_talk_ratio", "Trainee speaking share") },
        { label: "Engagement", value: mapNum(conversationMetrics.avg_engagement_score, (v) => `${v}/10`), sub: basis(conversationMetrics, "avg_engagement_score", "Composite score") },
        { label: "Questions asked", value: mapNum(conversationMetrics.avg_user_questions, (v) => `${v}`), sub: basis(conversationMetrics, "avg_user_questions", "Avg per session") },
        { label: "Filler rate", value: mapNum(conversationMetrics.avg_filler_word_rate, (v) => `${v}%`), sub: basis(conversationMetrics, "avg_filler_word_rate", "Of your words, incl. um/uh") },
        { label: "Interruptions", value: mapNum(conversationMetrics.avg_interruption_count, (v) => `${v}`), sub: basis(conversationMetrics, "avg_interruption_count", "Avg per session") },
        { label: "Avg turn length", value: mapNum(conversationMetrics.avg_turn_length, (v) => `${v} words`), sub: basis(conversationMetrics, "avg_turn_length", "Per trainee turn") },
        { label: "Pace (whole call)", value: mapNum(conversationMetrics.avg_words_per_minute, (v) => `${v} wpm`), sub: basis(conversationMetrics, "avg_words_per_minute", "Words ÷ total call time") },
        { label: "Response latency", value: mapNum(conversationMetrics.avg_response_latency_ms, (v) => `${(v / 1000).toFixed(1)}s`), sub: basis(conversationMetrics, "avg_response_latency_ms", "Avg delay") },
      ]
    : []

  const voiceTiles: Tile[] = voiceMetrics
    ? [
        { label: "Confidence", value: mapNum(voiceMetrics.avg_confidence_score, (v) => `${v}/10`), sub: basis(voiceMetrics, "avg_confidence_score", "Proxy from audio") },
        { label: "Vocal clarity", value: mapNum(voiceMetrics.avg_vocal_clarity_score, (v) => `${v}/10`), sub: basis(voiceMetrics, "avg_vocal_clarity_score", "Speech recognition quality") },
        { label: "Energy", value: mapNum(voiceMetrics.avg_energy_score, (v) => `${v}/10`), sub: basis(voiceMetrics, "avg_energy_score", "Speaking engagement") },
        { label: "Speaking rate (while talking)", value: mapNum(voiceMetrics.avg_speaking_rate_wpm, (v) => `${v} wpm`), sub: basis(voiceMetrics, "avg_speaking_rate_wpm", "Words per minute of talking") },
        { label: "Hesitations (um/uh)", value: mapNum(voiceMetrics.avg_hesitation_count, (v) => `${v}`), sub: mapNum(voiceMetrics.avg_hesitation_rate, (v) => `${v}% of words · also in filler words`) ?? undefined },
        { label: "Avg pause", value: mapNum(voiceMetrics.avg_pause_ms, (v) => `${(v / 1000).toFixed(1)}s`), sub: basis(voiceMetrics, "avg_pause_ms", "Within a trainee turn") },
        { label: "Pause time", value: mapNum(voiceMetrics.avg_silence_duration_ms, (v) => `${(v / 1000).toFixed(1)}s`), sub: basis(voiceMetrics, "avg_silence_duration_ms", "Total per session") },
        { label: "STT confidence", value: mapNum(voiceMetrics.avg_stt_confidence, (v) => `${(v * 100).toFixed(0)}%`), sub: basis(voiceMetrics, "avg_stt_confidence", "Deepgram recognition") },
      ]
    : []

  return (
    <div className="space-y-8">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <MetricTile label="Total calls" value={summary.totalSessions} size="lg" />
        <MetricTile
          label="Average score"
          value={mapNum(summary.avgOverallScore, (v) => v.toFixed(1))}
          suffix="/10"
          sub={`Avg of ${summary.scoredSessions ?? summary.totalSessions} sessions`}
          tone={scoreTone(summary.avgOverallScore)}
          size="lg"
        />
        <MetricTile
          label="Best"
          value={mapNum(summary.bestScore, (v) => v.toFixed(1))}
          suffix="/10"
          tone={scoreTone(summary.bestScore)}
          size="lg"
        />
        <MetricTile
          label="Worst"
          value={mapNum(summary.worstScore, (v) => v.toFixed(1))}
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
        <Section
          title="Conversation intelligence"
          id="conversation-intelligence"
          basis={`Avg of ${conversationMetrics.total_sessions} sessions`}
        >
          <div className={TILE_GRID}>
            {conversationTiles.map((tile) => (
              <MetricTile key={tile.label} label={tile.label} value={tile.value} sub={tile.sub} missingText={MISSING_AVG} />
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
        <Section
          title="Voice intelligence"
          id="voice-intelligence"
          basis={`Avg of ${voiceMetrics.total_sessions} sessions`}
        >
          <div className={TILE_GRID}>
            {voiceTiles.map((tile) => (
              <MetricTile key={tile.label} label={tile.label} value={tile.value} sub={tile.sub} missingText={MISSING_AVG} />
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
