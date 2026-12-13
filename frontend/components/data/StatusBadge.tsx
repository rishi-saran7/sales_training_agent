import { Badge, type BadgeProps } from "@/components/ui/badge"
import { formatStatus } from "@/lib/format"

type BadgeVariant = NonNullable<BadgeProps["variant"]>

// Complaint statuses use the dedicated status-* token pairs; scenario / user statuses map to
// the semantic variants. Anything unrecognised falls back to the neutral badge.
const VARIANTS: Record<string, BadgeVariant> = {
  // complaints
  open: "status-open",
  in_progress: "status-progress",
  resolved: "status-resolved",
  closed: "status-closed",
  // scenarios
  active: "success",
  archived: "secondary",
  inactive: "secondary",
  draft: "warning",
  // users
  assigned: "success",
  unassigned: "warning",
  pending: "warning",
}

interface StatusBadgeProps {
  status: string
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const variant = VARIANTS[status] ?? "secondary"
  return (
    <Badge variant={variant} className={className}>
      {formatStatus(status)}
    </Badge>
  )
}
