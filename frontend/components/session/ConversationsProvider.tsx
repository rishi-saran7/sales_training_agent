"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"

import { useSessionContext } from "@/components/session/SessionProvider"
import { authFetch } from "@/lib/api"
import type { Conversation } from "@/lib/types"

/** Same cadence the Messages page always used. */
export const CONVERSATIONS_POLL_MS = 10_000

export interface ConversationsContextValue {
  conversations: Conversation[]
  /** Sum of unread messages over all conversations (drives the sidebar badge). */
  unreadTotal: number
  /** True once the first list has arrived. */
  loaded: boolean
  /**
   * Reload the list. A reload that finished less than `maxAgeMs` ago is skipped, so a page that mounts right after
   * the poller does not repeat the request. Resolves when the data is current.
   */
  refresh: (maxAgeMs?: number) => Promise<void>
}

const ConversationsContext = createContext<ConversationsContextValue | null>(null)

/**
 * The single source of the conversation list and the unread count. It owns the only poller for
 * `GET /api/conversations` (every 10 s while the tab is visible, nothing while it is hidden, an immediate refresh
 * when the tab becomes visible again); the sidebar badge and the Messages page both read from here.
 */
export function ConversationsProvider({ children }: { children: ReactNode }) {
  const { authToken, authTokenRef, role } = useSessionContext()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [loaded, setLoaded] = useState(false)
  const lastLoadedAt = useRef(0)
  const active = authToken !== "" && role !== "unknown"

  const load = useCallback(async () => {
    const token = authTokenRef.current
    if (!token) return
    try {
      const res = await authFetch(token, "/api/conversations")
      if (!res.ok) return // 429 / errors: keep what we have, the next tick tries again
      const data = await res.json()
      setConversations(Array.isArray(data?.conversations) ? data.conversations : [])
      lastLoadedAt.current = Date.now()
      setLoaded(true)
    } catch {
      // Offline or the backend is down: keep the last list.
    }
  }, [authTokenRef])

  useEffect(() => {
    if (!active) {
      setConversations([])
      setLoaded(false)
      lastLoadedAt.current = 0
      return
    }

    let timer: ReturnType<typeof setInterval> | undefined
    const start = () => {
      if (timer) return
      void load()
      timer = setInterval(() => void load(), CONVERSATIONS_POLL_MS)
    }
    const stop = () => {
      if (timer) clearInterval(timer)
      timer = undefined
    }
    const onVisibility = () => {
      if (document.visibilityState === "visible") start()
      else stop()
    }

    if (document.visibilityState === "visible") start()
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      stop()
    }
  }, [active, load])

  const refresh = useCallback(
    async (maxAgeMs = 0) => {
      if (maxAgeMs > 0 && Date.now() - lastLoadedAt.current < maxAgeMs) return
      await load()
    },
    [load]
  )

  const unreadTotal = useMemo(
    () => conversations.reduce((sum, conversation) => sum + (conversation.unreadCount || 0), 0),
    [conversations]
  )

  const value = useMemo<ConversationsContextValue>(
    () => ({ conversations, unreadTotal, loaded, refresh }),
    [conversations, unreadTotal, loaded, refresh]
  )

  return <ConversationsContext.Provider value={value}>{children}</ConversationsContext.Provider>
}

export function useConversations(): ConversationsContextValue {
  const value = useContext(ConversationsContext)
  if (!value) throw new Error("useConversations must be used inside <ConversationsProvider>")
  return value
}
