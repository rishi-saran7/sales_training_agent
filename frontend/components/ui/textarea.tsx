import * as React from "react"

import { cn } from "@/lib/utils"

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-md border border-input bg-inset px-3 py-2 text-lg text-foreground transition-colors duration-150 md:text-base coarse:text-lg",
        "placeholder:text-muted-foreground hover:border-text-muted focus-visible:border-primary",
        "disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger",
        className
      )}
      ref={ref}
      {...props}
    />
  )
})
Textarea.displayName = "Textarea"

export { Textarea }
