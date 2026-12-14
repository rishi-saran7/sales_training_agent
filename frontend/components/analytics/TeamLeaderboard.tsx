import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { ScoreBadge } from "@/components/ui/score-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { TeamMember } from "@/lib/types"

interface TeamLeaderboardProps {
  /** Already sorted best-first by the page. */
  members: TeamMember[]
}

const viewLinkClass =
  "inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-md px-2 text-base font-semibold text-primary underline-offset-4 hover:underline md:min-h-9"

/** Ranked table (>= 768px) / card list (below). Scores show one decimal. */
/** One decimal, or "—" for a trainee with no scored session (never a 0 that looks like a real score). */
function orDash(value: number | null): string {
  return value === null || value === undefined ? "—" : value.toFixed(1)
}

export function TeamLeaderboard({ members }: TeamLeaderboardProps) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-12">Rank</TableHead>
              <TableHead>Trainee</TableHead>
              <TableHead className="text-right">Sessions</TableHead>
              <TableHead>Overall</TableHead>
              <TableHead className="text-right">Objection</TableHead>
              <TableHead className="text-right">Clarity</TableHead>
              <TableHead className="text-right">Confidence</TableHead>
              <TableHead>
                <span className="sr-only">Details</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member, index) => (
              <TableRow key={member.user_id}>
                <TableCell className="tabular-nums text-text-secondary">{index + 1}</TableCell>
                <TableCell className="max-w-[260px] break-all font-medium text-foreground">
                  {member.email}
                </TableCell>
                <TableCell className="text-right tabular-nums">{member.sessionCount}</TableCell>
                <TableCell>
                  <ScoreBadge score={member.avgOverallScore} digits={1} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {orDash(member.avgObjectionHandling)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {orDash(member.avgCommunicationClarity)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {orDash(member.avgConfidence)}
                </TableCell>
                <TableCell className="text-right">
                  <Link
                    href={`/analytics/trainee/${member.user_id}`}
                    className={viewLinkClass}
                    aria-label={`View ${member.email}`}
                  >
                    View <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ol className="space-y-3 md:hidden" aria-label="Leaderboard">
        {members.map((member, index) => (
          <li
            key={member.user_id}
            className="space-y-3 rounded-xl border border-border bg-surface-2 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-all text-base font-semibold text-foreground">
                <span className="mr-2 tabular-nums text-text-muted">#{index + 1}</span>
                {member.email}
              </p>
              <ScoreBadge score={member.avgOverallScore} digits={1} />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm min-[480px]:grid-cols-4">
              {[
                ["Sessions", String(member.sessionCount)],
                ["Objection", orDash(member.avgObjectionHandling)],
                ["Clarity", orDash(member.avgCommunicationClarity)],
                ["Confidence", orDash(member.avgConfidence)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-text-muted">{label}</dt>
                  <dd className="font-semibold tabular-nums text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
            <Link href={`/analytics/trainee/${member.user_id}`} className={viewLinkClass}>
              View <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
    </>
  )
}
