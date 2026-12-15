import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Native <select> styled like <Input>. Use with a bound <Label htmlFor>. Chosen over the Radix Select
 * for simple option lists because it behaves natively on mobile and keeps forms keyboard-friendly.
 */
const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "min-h-11 w-full rounded-md border border-input bg-inset px-3 py-2 text-lg text-foreground transition-colors duration-150 md:min-h-10 md:text-base coarse:min-h-11 coarse:text-lg",
        "hover:border-text-muted focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger",
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
)
NativeSelect.displayName = "NativeSelect"

export { NativeSelect }
