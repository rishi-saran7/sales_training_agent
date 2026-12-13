import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

interface ChatBubbleProps {
  /** "you" = the trainee (right), "them" = the AI customer (left). */
  side: "you" | "them"
  /** Name line above the bubble (text or e.g. a badge + email). Omit to hide it. */
  label?: ReactNode
  text: string
  /** `partial` = live transcript still being spoken (dashed, italic). */
  variant?: "final" | "partial"
  /** Small line under the text, e.g. a timestamp or "Coach hint". */
  meta?: string
  className?: string
}

export function ChatBubble({
  side,
  label,
  text,
  variant = "final",
  meta,
  className,
}: ChatBubbleProps) {
  const isYou = side === "you"
  const isPartial = variant === "partial"

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-1",
        isYou ? "items-end" : "items-start",
        className
      )}
    >
      {label ? (
        <div
          className={cn(
            "flex max-w-full items-center gap-2 px-1 text-sm font-semibold",
            isYou ? "text-text-secondary" : "text-customer-fg"
          )}
        >
          {label}
        </div>
      ) : null}
      <div
        className={cn(
          "max-w-[88%] rounded-2xl px-4 py-3 text-lg text-foreground sm:max-w-[80%] md:text-base",
          "break-words",
          isYou
            ? "rounded-br-md bg-you-bubble"
            : "rounded-bl-md bg-customer-bubble",
          isPartial && "border border-dashed italic",
          isPartial && (isYou ? "border-primary bg-primary-soft" : "border-customer")
        )}
      >
        <p className="whitespace-pre-wrap">{text}</p>
      </div>
      {meta ? <p className="px-1 text-sm text-text-muted">{meta}</p> : null}
    </div>
  )
}
