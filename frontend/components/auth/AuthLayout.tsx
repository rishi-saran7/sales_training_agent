import type { ReactNode } from "react"
import { Mic, BarChart3, Users } from "lucide-react"

import { Logo } from "@/components/brand/Logo"

const FEATURES = [
  { icon: Mic, text: "Talk to a realistic AI customer by voice, any time." },
  { icon: BarChart3, text: "Get instant scores and coaching on every call." },
  { icon: Users, text: "Trainers track progress and assign custom scenarios." },
] as const

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

/** Shared frame for /login and /signup: brand panel (>= 1024px) + form column (max 380px). */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-md bg-primary px-4 py-2 text-base font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <aside className="hidden flex-col justify-between border-r border-border bg-sidebar p-12 lg:flex">
        <Logo />
        <div className="max-w-md space-y-8">
          <h2 className="font-grotesk text-[2.25rem] font-bold leading-tight">
            Practice real sales calls with an AI customer.
          </h2>
          <ul className="space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-lg text-text-secondary">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-text-muted">Sales Voice Agent</p>
      </aside>

      <main id="main-content" tabIndex={-1} className="flex min-h-dvh items-center justify-center px-4 py-10 outline-none sm:px-8">
        <div className="w-full max-w-[380px] space-y-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-grotesk text-2xl font-bold">{title}</h1>
            <p className="text-lg text-text-secondary md:text-base">{subtitle}</p>
          </div>
          {children}
          {footer ? <div className="text-base text-text-secondary">{footer}</div> : null}
        </div>
      </main>
    </div>
  )
}
