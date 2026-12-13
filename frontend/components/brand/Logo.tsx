import { cn } from "@/lib/utils"

interface LogoProps {
  className?: string
  /** Hide the wordmark (mark only). */
  markOnly?: boolean
}

/** Brand mark (rounded square with five equaliser bars) + "Sales Voice Agent" wordmark. */
export function Logo({ className, markOnly = false }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 64 64"
        className="h-8 w-8 shrink-0"
        aria-hidden="true"
        focusable="false"
      >
        <rect width="64" height="64" rx="14" className="fill-primary" />
        <g className="fill-primary-fg">
          <rect x="12" y="26" width="6" height="12" rx="3" />
          <rect x="21.5" y="18" width="6" height="28" rx="3" />
          <rect x="31" y="10" width="6" height="44" rx="3" />
          <rect x="40.5" y="20" width="6" height="24" rx="3" />
          <rect x="50" y="27" width="6" height="10" rx="3" />
        </g>
      </svg>
      {markOnly ? null : (
        <span className="font-grotesk text-lg font-semibold leading-tight text-foreground">
          Sales Voice Agent
        </span>
      )}
    </span>
  )
}
