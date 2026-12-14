import { ScenarioName } from "@/components/data/ScenarioName"
import { Download, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ScoreBadge } from "@/components/ui/score-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate, formatDuration } from "@/lib/format"
import type { SessionRow } from "@/lib/types"

interface SessionHistoryProps {
  sessions: SessionRow[]
  /** Id of the session whose report is being downloaded (disables its button). */
  downloadingId: string | null
  onDownload: (sessionId: string) => void
}

function DownloadButton({
  session,
  downloadingId,
  onDownload,
}: {
  session: SessionRow
  downloadingId: string | null
  onDownload: (sessionId: string) => void
}) {
  const busy = downloadingId === String(session.id)
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => onDownload(session.id)}
      disabled={busy}
      aria-label={`Download report for ${session.scenario}`}
    >
      {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
      {busy ? "Downloading..." : "Download report"}
    </Button>
  )
}

/** Session history: table (>= 768px) / card list (below). */
export function SessionHistory({ sessions, downloadingId, onDownload }: SessionHistoryProps) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Scenario</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Score</TableHead>
              <TableHead>
                <span className="sr-only">Report</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sessions.map((session) => (
              <TableRow key={session.id}>
                <TableCell className="font-medium text-foreground"><ScenarioName scenario={session.scenario} /></TableCell>
                <TableCell className="whitespace-nowrap text-text-secondary">
                  {formatDate(session.created_at)}
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums text-text-secondary">
                  {formatDuration(Number(session.call_duration) || 0)}
                </TableCell>
                <TableCell>
                  <ScoreBadge score={session.overall_score} />
                </TableCell>
                <TableCell className="text-right">
                  <DownloadButton session={session} downloadingId={downloadingId} onDownload={onDownload} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="space-y-3 md:hidden">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="space-y-3 rounded-xl border border-border bg-surface-2 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words text-base font-semibold text-foreground">
                <ScenarioName scenario={session.scenario} />
              </p>
              <ScoreBadge score={session.overall_score} />
            </div>
            <p className="text-sm text-text-secondary">
              {formatDate(session.created_at)} ·{" "}
              <span className="tabular-nums">{formatDuration(Number(session.call_duration) || 0)}</span>
            </p>
            <DownloadButton session={session} downloadingId={downloadingId} onDownload={onDownload} />
          </li>
        ))}
      </ul>
    </>
  )
}
