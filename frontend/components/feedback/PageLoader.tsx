import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

interface PageLoaderProps {
  label?: string
  /** Fill the viewport height (full-page auth/route loading). Default: sized to its content area. */
  fullScreen?: boolean
  className?: string
}

export function PageLoader({ label = "Loading…", fullScreen = false, className }: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-text-secondary",
        fullScreen ? "min-h-dvh" : "min-h-[40vh]",
        className
      )}
    >
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <span className="text-base">{label}</span>
    </div>
  )
}
