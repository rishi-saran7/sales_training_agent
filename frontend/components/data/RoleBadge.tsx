import { Badge } from "@/components/ui/badge"

type KnownRole = "admin" | "trainer" | "trainee"

const CONFIG: Record<KnownRole, { label: string; variant: "customer" | "default" | "secondary" }> = {
  admin: { label: "Admin", variant: "customer" },
  trainer: { label: "Trainer", variant: "default" },
  trainee: { label: "Trainee", variant: "secondary" },
}

interface RoleBadgeProps {
  role: string
  className?: string
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const known = CONFIG[role as KnownRole]
  if (!known) {
    return (
      <Badge variant="secondary" className={className}>
        {role || "Unknown"}
      </Badge>
    )
  }
  return (
    <Badge variant={known.variant} className={className}>
      {known.label}
    </Badge>
  )
}
