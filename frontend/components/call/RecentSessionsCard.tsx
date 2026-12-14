"use client"

import { ScenarioName } from "@/components/data/ScenarioName"
import { scenarioDisplayText } from "@/lib/scenarioName"
import { useState } from "react"
import { Download, Loader2 } from "lucide-react"

import { EmptyState } from "@/components/feedback/EmptyState"
import { InlineAlert } from "@/components/feedback/InlineAlert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScoreBadge } from "@/components/ui/score-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDate, formatDuration } from "@/lib/format"
import type { PastSession } from "@/lib/types"

const PAGE_SIZE = 5

interface RecentSessionsCardProps {
  sessions: PastSession[]
  loading: boolean
  /** True once the first load finished (success or empty); false before. */
  loaded: boolean
  error: string
  onDownload: (sessionId: string | number) => Promise<void>
}

export function RecentSessionsCard({
  sessions,
  loading,
  loaded,
  error,
  onDownload,
}: RecentSessionsCardProps) {
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE)
  const [downloadingId, setDownloadingId] = useState<string | number | null>(null)

  async function handleDownload(sessionId: string | number) {
    setDownloadingId(sessionId)
    try {
      await onDownload(sessionId)
    } finally {
      setDownloadingId(null)
    }
  }

  const showSkeleton = sessions.length === 0 && (loading || (!loaded && !error))
  const shown = sessions.slice(0, visibleCount)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>
          <h2>Recent sessions</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? <InlineAlert>{error}</InlineAlert> : null}

        {showSkeleton ? (
          <div role="status" aria-label="Loading recent sessions" className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          error ? null : (
            <EmptyState
              title="No sessions yet"
              description="Finish a call and it will show up here."
              className="px-4 py-6"
            />
          )
        ) : (
          <>
            <ul className="divide-y divide-border">
              {shown.map((session) => (
                <li key={session.id} className="flex items-center gap-3 py-3">
                  <ScoreBadge score={session.overall_score} className="min-w-11 justify-center" />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium text-foreground">
                      <ScenarioName scenario={session.scenario} truncate />
                    </p>
                    <p className="truncate text-sm text-text-secondary">
                      {session.created_at ? formatDate(session.created_at) : "Unknown"} ·{" "}
                      {formatDuration(Number(session.call_duration) || 0)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Download report for ${scenarioDisplayText(session.scenario)}`}
                    onClick={() => handleDownload(session.id)}
                    disabled={downloadingId === session.id}
                  >
                    {downloadingId === session.id ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Download aria-hidden="true" />
                    )}
                  </Button>
                </li>
              ))}
            </ul>
            {sessions.length > visibleCount ? (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                Show more
              </Button>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
