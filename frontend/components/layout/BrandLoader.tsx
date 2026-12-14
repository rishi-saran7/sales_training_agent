import { Loader2 } from "lucide-react"

import { Logo } from "@/components/brand/Logo"

interface BrandLoaderProps {
  /** Screen-reader label (also shown under the spinner). */
  label?: string
}

/**
 * Full-screen branded loader (logo + spinner on the page background). It is the only thing a
 * protected route renders until the session and role are known, so there is nothing to flash and
 * nothing to shift when the real page replaces it.
 */
export function BrandLoader({ label = "Loading…" }: BrandLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-4 text-text-secondary"
    >
      <Logo />
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  )
}
