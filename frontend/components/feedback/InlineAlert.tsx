import type { ReactNode } from "react"
import { AlertTriangle, Info } from "lucide-react"

import { cn } from "@/lib/utils"

interface InlineAlertProps {
  tone?: "danger" | "warning"
  children: ReactNode
  /** Right-aligned action (e.g. a Reload button). */
  action?: ReactNode
  className?: string
}

/** Non-overlapping inline alert (replaces fixed top banners). Announced to assistive tech via role="alert". */
export function InlineAlert({ tone = "danger", children, action, className }: InlineAlertProps) {
  const Icon = tone === "danger" ? AlertTriangle : Info
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-3 text-base",
        tone === "danger"
          ? "border-danger-line bg-danger-soft text-danger-fg"
          : "border-warning-line bg-warning-soft text-warning-fg",
        className
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 break-words">{children}</p>
      {action}
    </div>
  )
}
