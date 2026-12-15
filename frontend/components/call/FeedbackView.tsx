"use client"

import { useState } from "react"
import { ArrowLeft, Download, Loader2, Lightbulb, RotateCcw, Target, ThumbsUp, TrendingUp } from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { ScoreRing } from "@/components/call/ScoreRing"
import { ScoreBar } from "@/components/data/ScoreBar"
import { StatCard } from "@/components/data/StatCard"
import { PageHeader } from "@/components/layout/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDuration, mapNum, paceText } from "@/lib/format"
import type {
  FeedbackPayload,
  SessionAudioMetrics,
  SessionConversationMetrics,
} from "@/lib/types"

interface FeedbackViewProps {
  feedback: FeedbackPayload
  callMetrics: { duration: number; turns: number } | null
  sessionMetrics: SessionConversationMetrics | null
  sessionAudioMetrics: SessionAudioMetrics | null
  scenarioName: string
  difficultyLevel: string
  latestSessionId: string | number | null
  onBack: () => void
  onNewCall: () => void
  onDownload: (sessionId: string | number) => Promise<void>
}

interface ListCardProps {
  title: string
  description: string
  icon: LucideIcon
  tone: string
  items: string[]
}

function ListCard({ title, description, icon: Icon, tone, items }: ListCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          <Icon className={`h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex gap-3 text-lg text-foreground md:text-base">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-text-muted" aria-hidden="true" />
              <span className="min-w-0 break-words">{item}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

/** Post-call screen (shown when `callEnded && feedback`). Same data as before, new layout. */
export function FeedbackView({
  feedback,
  callMetrics,
  sessionMetrics,
  sessionAudioMetrics,
  scenarioName,
  difficultyLevel,
  latestSessionId,
  onBack,
  onNewCall,
  onDownload,
}: FeedbackViewProps) {
  const [downloading, setDownloading] = useState<boolean>(false)

  async function handleDownload() {
    if (latestSessionId === null) return
    setDownloading(true)
    try {
      await onDownload(latestSessionId)
    } finally {
      setDownloading(false)
    }
  }

  // PHASE5-FIX-2: the duration is formatted with formatDuration (m s); it used to be whole minutes ("0 min" for short calls).
  const meta = [
    scenarioName,
    formatDuration(callMetrics?.duration || 0),
    `${callMetrics?.turns || 0} turns`,
    difficultyLevel ? `Difficulty ${difficultyLevel}` : "",
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <div className="mx-auto w-full max-w-[1120px] space-y-6 lg:space-y-8">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-3" onClick={onBack}>
          <ArrowLeft aria-hidden="true" /> Back to practice
        </Button>
        <PageHeader
          title="Call feedback"
          description={meta}
          actions={
            <>
              {latestSessionId ? (
                <Button variant="outline" onClick={handleDownload} disabled={downloading}>
                  {downloading ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download aria-hidden="true" />
                  )}
                  Download PDF report
                </Button>
              ) : null}
              <Button onClick={onNewCall}>
                <RotateCcw aria-hidden="true" /> Start new call
              </Button>
            </>
          }
        />
      </div>

      <Card>
        <CardContent className="flex flex-col items-center gap-6 p-5 md:flex-row md:items-center md:gap-10 md:p-6">
          <ScoreRing value={feedback.overall_score} />
          <div className="w-full min-w-0 flex-1 space-y-4">
            <ScoreBar label="Objection handling" value={feedback.objection_handling} />
            <ScoreBar label="Communication clarity" value={feedback.communication_clarity} />
            <ScoreBar label="Confidence (rating)" value={feedback.confidence} />
          </div>
        </CardContent>
      </Card>

      {sessionMetrics ? (
        <section aria-labelledby="conversation-intel-heading" className="space-y-3">
          <h2 id="conversation-intel-heading" className="font-grotesk text-xl font-semibold text-foreground">
            Conversation intelligence
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Talk ratio" value={mapNum(sessionMetrics.talk_ratio, (v) => (v * 100).toFixed(0))} suffix="%" />
            <StatCard label="Engagement" value={sessionMetrics.engagement_score} suffix="/10" />
            <StatCard label="Questions asked" value={sessionMetrics.user_questions_asked} />
            <StatCard
              label="Filler words"
              value={sessionMetrics.filler_word_count}
              sub={
                sessionMetrics.hesitation_sound_count != null && sessionMetrics.discourse_filler_count != null
                  ? `${sessionMetrics.filler_word_rate}% of your words · ${sessionMetrics.hesitation_sound_count} um/uh + ${sessionMetrics.discourse_filler_count} like/you know/etc.`
                  : `${sessionMetrics.filler_word_rate}% of your words · includes um/uh`
              }
            />
            <StatCard label="Interruptions" value={sessionMetrics.interruption_count} />
            <StatCard
              label="Pace (whole call)"
              value={sessionMetrics.user_words_per_minute}
              suffix="wpm"
              sub="Your words ÷ total call time"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {sessionMetrics.customer_raised_objection ? (
              <Badge variant="destructive">Objections raised</Badge>
            ) : null}
            {sessionMetrics.pricing_discussed ? <Badge variant="default">Pricing discussed</Badge> : null}
            {sessionMetrics.competitor_mentioned ? (
              <Badge variant="warning">Competitors mentioned</Badge>
            ) : null}
            {sessionMetrics.closing_attempted ? <Badge variant="success">Closing attempted</Badge> : null}
            {sessionMetrics.rapport_building_phrases > 0 ? (
              <Badge variant="customer">Rapport: {sessionMetrics.rapport_building_phrases} phrases</Badge>
            ) : null}
          </div>
        </section>
      ) : null}

      {sessionAudioMetrics ? (
        <section aria-labelledby="voice-intel-heading" className="space-y-3">
          <h2 id="voice-intel-heading" className="font-grotesk text-xl font-semibold text-foreground">
            Voice intelligence
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Vocal confidence" value={sessionAudioMetrics.confidence_score} suffix="/10" />
            <StatCard label="Vocal clarity" value={sessionAudioMetrics.vocal_clarity_score} suffix="/10" />
            <StatCard label="Energy" value={sessionAudioMetrics.energy_score} suffix="/10" />
            <StatCard
              label="Speaking rate (while talking)"
              value={sessionAudioMetrics.speaking_rate_wpm}
              suffix="wpm"
              sub={paceText(sessionAudioMetrics.pace_label)}
            />
            <StatCard
              label="Hesitations (um/uh)"
              value={sessionAudioMetrics.hesitation_count}
              sub={mapNum(sessionAudioMetrics.hesitation_rate, (v) => `${v}% of your words · also counted in filler words`) ?? undefined}
            />
            <StatCard
              label="Pause time"
              value={mapNum(sessionAudioMetrics.silence_duration_ms, (v) => (v / 1000).toFixed(1))}
              suffix="s"
              sub={mapNum(sessionAudioMetrics.avg_pause_ms, (v) => `avg pause ${(v / 1000).toFixed(1)}s`) ?? undefined}
            />
          </div>
          {sessionAudioMetrics.avg_stt_confidence != null ? (
            <p className="text-base text-text-secondary">
              Speech recognition confidence: {(sessionAudioMetrics.avg_stt_confidence * 100).toFixed(0)}%
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {feedback.strengths.length > 0 ? (
          <ListCard
            title="Strengths"
            description="What worked well on this call."
            icon={ThumbsUp}
            tone="text-success-fg"
            items={feedback.strengths}
          />
        ) : null}
        {feedback.weaknesses.length > 0 ? (
          <ListCard
            title="Areas to improve"
            description="Where to focus next."
            icon={TrendingUp}
            tone="text-danger-fg"
            items={feedback.weaknesses}
          />
        ) : null}
        {feedback.missed_opportunities.length > 0 ? (
          <ListCard
            title="Missed opportunities"
            description="Moments you could have used."
            icon={Target}
            tone="text-warning-fg"
            items={feedback.missed_opportunities}
          />
        ) : null}
        {feedback.actionable_suggestions.length > 0 ? (
          <ListCard
            title="Actionable suggestions"
            description="Try these on your next call."
            icon={Lightbulb}
            tone="text-customer-fg"
            items={feedback.actionable_suggestions}
          />
        ) : null}
      </div>
    </div>
  )
}
