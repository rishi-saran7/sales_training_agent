import * as React from "react"

import { cn } from "@/lib/utils"

// 16px on small screens (prevents iOS focus-zoom), 14px from md up. 44px min height on touch.
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex min-h-11 w-full rounded-md border border-input bg-inset px-3 py-2 text-lg text-foreground transition-colors duration-150 md:min-h-10 md:text-base coarse:min-h-11 coarse:text-lg",
          "file:border-0 file:bg-transparent file:text-base file:font-medium file:text-foreground",
          "placeholder:text-muted-foreground hover:border-text-muted focus-visible:border-primary",
          "disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
