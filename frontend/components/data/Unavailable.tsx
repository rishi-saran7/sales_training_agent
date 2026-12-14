"use client"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export const UNAVAILABLE_TEXT = "Not available for this session"

/** "—" with a tooltip, shown wherever a figure could not be measured (never a misleading 0). */
export function Unavailable({
  className,
  text = UNAVAILABLE_TEXT,
}: {
  className?: string
  text?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={text}
          className={cn(
            "cursor-help rounded-sm text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className
          )}
        >
          —
        </span>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}

/** True for null / undefined / NaN (a value that was not measured). */
export function isMissing(value: unknown): value is null | undefined {
  return value === null || value === undefined || (typeof value === "number" && Number.isNaN(value))
}
