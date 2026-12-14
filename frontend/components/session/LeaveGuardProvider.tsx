"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"

import { ConfirmDialog } from "@/components/feedback/ConfirmDialog"
import { useToast } from "@/hooks/use-toast"

/** What a page registers while it has something that must not be abandoned silently (a live call). */
export interface LeaveGuard {
  /** True while leaving would lose work. Read at click time, so it may be a plain ref read. */
  isActive: () => boolean
  /**
   * Finish the work before leaving (for a call: send call.end and wait for the feedback). Resolves `true` when it
   * is saved, `false` when it could not be confirmed in time (it keeps being saved server-side).
   */
  leave: () => Promise<boolean>
}

interface LeaveGuardContextValue {
  /** Page side: register (or clear with `null`) the guard. */
  register: (guard: LeaveGuard | null) => void
  /**
   * Navigation side: call instead of navigating. Runs `proceed` immediately when nothing is active (returns true),
   * otherwise opens the confirmation and runs `proceed` only after the user confirms and the guard has finished.
   */
  attemptNavigation: (proceed: () => void) => boolean
  /** True while a guard is registered and active (used to skip the prompt for same-page clicks). */
  isGuardActive: () => boolean
}

const LeaveGuardContext = createContext<LeaveGuardContextValue | null>(null)

export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast()
  const guardRef = useRef<LeaveGuard | null>(null)
  const [pending, setPending] = useState<(() => void) | null>(null)
  const [busy, setBusy] = useState(false)

  const register = useCallback((guard: LeaveGuard | null) => {
    guardRef.current = guard
  }, [])

  const isGuardActive = useCallback(() => Boolean(guardRef.current?.isActive()), [])

  const attemptNavigation = useCallback((proceed: () => void) => {
    if (!guardRef.current?.isActive()) {
      proceed()
      return true
    }
    setPending(() => proceed)
    return false
  }, [])

  async function confirmLeave() {
    const proceed = pending
    const guard = guardRef.current
    if (!proceed) return
    setBusy(true)
    let saved = false
    try {
      saved = guard ? await guard.leave() : true
    } finally {
      setBusy(false)
    }
    proceed()
    toast(
      saved
        ? { title: "Call saved", description: "View it in Recent sessions." }
        : {
            title: "Ending your call",
            description: "Feedback is still being prepared. The call will appear in Recent sessions shortly.",
          }
    )
  }

  const value = useMemo(
    () => ({ register, attemptNavigation, isGuardActive }),
    [register, attemptNavigation, isGuardActive]
  )

  return (
    <LeaveGuardContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        title="Leave this call?"
        description="Your call will end and we'll save it with feedback."
        confirmLabel="End call & leave"
        cancelLabel="Stay on call"
        tone="danger"
        loading={busy}
        onConfirm={confirmLeave}
      />
    </LeaveGuardContext.Provider>
  )
}

export function useLeaveGuardContext(): LeaveGuardContextValue {
  const value = useContext(LeaveGuardContext)
  if (!value) throw new Error("useLeaveGuardContext must be used inside <LeaveGuardProvider>")
  return value
}

/** Registers `guard` for as long as the calling page is mounted. Pass stable closures or refs. */
export function useRegisterLeaveGuard(guard: LeaveGuard) {
  const { register } = useLeaveGuardContext()
  const guardRef = useRef(guard)
  guardRef.current = guard
  useEffect(() => {
    register({ isActive: () => guardRef.current.isActive(), leave: () => guardRef.current.leave() })
    return () => register(null)
  }, [register])
}
