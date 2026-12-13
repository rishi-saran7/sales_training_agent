import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  [
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold",
    "transition-colors duration-150",
    "disabled:pointer-events-none disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:brightness-110 active:brightness-95",
        secondary:
          "border border-border-strong bg-secondary text-secondary-foreground hover:bg-accent",
        outline:
          "border border-input bg-transparent text-foreground hover:bg-accent",
        ghost: "text-text-secondary hover:bg-accent hover:text-accent-foreground",
        destructive:
          "bg-destructive text-destructive-foreground hover:brightness-110 active:brightness-95",
        "danger-soft":
          "border border-danger-line bg-danger-soft text-danger-fg hover:border-danger",
        accent: "bg-customer text-primary-foreground hover:brightness-110 active:brightness-95",
        success: "bg-success text-primary-fg hover:brightness-110 active:brightness-95",
        link: "min-h-0 px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        // 44px minimum on small screens and touch devices; tighter with a desktop pointer.
        default: "min-h-11 rounded-lg px-4 text-base md:min-h-10 coarse:min-h-11",
        sm: "min-h-11 rounded-md px-3 text-sm md:min-h-9 coarse:min-h-11",
        lg: "min-h-11 rounded-lg px-5 text-lg md:min-h-12",
        icon: "h-11 w-11 rounded-lg md:h-10 md:w-10 coarse:h-11 coarse:w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        // Default to type="button" so buttons never submit a form by accident.
        {...(asChild ? {} : { type: type ?? "button" })}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
