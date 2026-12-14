"use client"

import type { ReactNode } from "react"

import { ConversationsProvider } from "@/components/session/ConversationsProvider"
import { LeaveGuardProvider } from "@/components/session/LeaveGuardProvider"
import { SessionProvider } from "@/components/session/SessionProvider"
import { Toaster } from "@/components/ui/toaster"
import { TooltipProvider } from "@/components/ui/tooltip"

interface ProvidersProps {
  children: ReactNode
}

/** Client-side providers, kept separate so the root layout stays a server component. */
export function Providers({ children }: ProvidersProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <SessionProvider>
        <ConversationsProvider>
          <LeaveGuardProvider>{children}</LeaveGuardProvider>
        </ConversationsProvider>
      </SessionProvider>
      <Toaster />
    </TooltipProvider>
  )
}
