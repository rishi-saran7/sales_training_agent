"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Flag,
  BarChart3,
  Users,
  TriangleAlert,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { Logo } from "@/components/brand/Logo"
import { ComplaintDialog } from "@/components/complaints/ComplaintDialog"
import { RoleBadge } from "@/components/data/RoleBadge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useConversations } from "@/components/session/ConversationsProvider"
import { useSessionContext } from "@/components/session/SessionProvider"
import { useLeaveGuardContext } from "@/components/session/LeaveGuardProvider"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import type { Role } from "@/hooks/useRole"
import type { TraineeItem } from "@/lib/types"
import { supabase } from "@/lib/supabaseClient"
import { cn } from "@/lib/utils"

interface NavItem {
  label: string
  /** Path without hash. */
  path: string
  /** Optional hash (e.g. "#scenarios") that must be present for the item to be active. */
  hash?: string
  /** Item is inactive while this hash is present (the sibling item owns it). */
  notHash?: string
  match: "exact" | "prefix"
  icon: LucideIcon
  isMessages?: boolean
}

const MESSAGES: NavItem = {
  label: "Messages",
  path: "/messages",
  match: "prefix",
  icon: MessageSquare,
  isMessages: true,
}

const NAV: Record<Exclude<Role, "unknown">, NavItem[]> = {
  trainee: [
    { label: "Practice", path: "/", match: "exact", icon: Mic },
    { label: "Analytics", path: "/analytics", match: "prefix", icon: BarChart3 },
    MESSAGES,
  ],
  trainer: [
    { label: "Team", path: "/analytics", match: "prefix", notHash: "#scenarios", icon: Users },
    {
      label: "Scenarios",
      path: "/analytics",
      hash: "#scenarios",
      match: "prefix",
      icon: ClipboardList,
    },
    MESSAGES,
  ],
  admin: [
    { label: "Console", path: "/admin", match: "exact", icon: LayoutDashboard },
    { label: "Complaints", path: "/admin/complaints", match: "prefix", icon: Flag },
    MESSAGES,
  ],
}

function hrefOf(item: NavItem): string {
  return item.hash ? `${item.path}${item.hash}` : item.path
}

function isActive(item: NavItem, pathname: string, hash: string): boolean {
  const pathMatches =
    item.match === "exact"
      ? pathname === item.path
      : pathname === item.path || pathname.startsWith(`${item.path}/`)
  if (!pathMatches) return false
  if (item.hash) return hash === item.hash
  if (item.notHash && hash === item.notHash) return false
  return true
}

export interface AppShellProps {
  children: ReactNode
  /** From `useRole`. While `"unknown"` the sidebar shows a skeleton, never a guessed menu. */
  role: Role
  email: string
  organizationName?: string
  /** Shown on the user card for trainees. */
  trainerEmail?: string
  authToken: string
  /** Trainees already loaded by the page; skips the "Report an issue" dialog's own fetch. */
  trainees?: TraineeItem[]
  /** Remove the page padding so the page can fill the frame (e.g. master-detail layouts). */
  bleed?: boolean
}

interface SidebarContentProps extends Omit<AppShellProps, "children"> {
  /** Unread count badge on "Messages" (from the shared conversations source). */
  unreadMessages?: number
  pathname: string
  hash: string
  /** Fired when a nav link is chosen (closes the drawer, tracks hash-only navigation). */
  onNavigate: (item: NavItem) => void
  /** Closes the mobile drawer (used before a "leave this call?" confirmation opens). */
  onCloseDrawer: () => void
  onReport: () => void
}

function NavSkeleton() {
  return (
    <div className="space-y-2" role="status" aria-label="Loading navigation">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-11 w-full" />
      ))}
    </div>
  )
}

function SidebarContent({
  role,
  email,
  organizationName,
  trainerEmail,
  unreadMessages,
  pathname,
  hash,
  onNavigate,
  onCloseDrawer,
  onReport,
}: SidebarContentProps) {
  const router = useRouter()
  const { attemptNavigation, isGuardActive } = useLeaveGuardContext()
  const [loggingOut, setLoggingOut] = useState(false)
  const items = role === "unknown" ? null : NAV[role]
  const canReport = role === "trainee" || role === "trainer"

  function handleLogoutClick() {
    // Logging out mid-call also leaves the call: ask first, end + save it, then log out.
    if (isGuardActive()) {
      onCloseDrawer()
      attemptNavigation(() => void handleLogout())
      return
    }
    void handleLogout()
  }

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await supabase.auth.signOut()
      router.push("/login")
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="px-5 pb-4 pt-5">
        <Logo />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
        {items === null ? (
          <NavSkeleton />
        ) : (
          <ul className="space-y-1">
            {items.map((item) => {
              const active = isActive(item, pathname, hash)
              const Icon = item.icon
              const unread = item.isMessages ? unreadMessages ?? 0 : 0
              return (
                <li key={item.label}>
                  <Link
                    href={hrefOf(item)}
                    onClick={(event) => {
                      const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
                      const samePage = item.path === pathname && !item.hash
                      if (modified || samePage || !isGuardActive()) {
                        onNavigate(item)
                        return
                      }
                      // A live call is open: confirm before leaving (the call is ended and saved first).
                      event.preventDefault()
                      onCloseDrawer()
                      attemptNavigation(() => {
                        onNavigate(item)
                        router.push(hrefOf(item))
                      })
                    }}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-medium transition-colors",
                      active
                        ? "bg-nav-active text-foreground"
                        : "text-text-secondary hover:bg-surface-2 hover:text-foreground"
                    )}
                  >
                    <Icon
                      className={cn("h-[18px] w-[18px] shrink-0", active && "text-primary")}
                      aria-hidden="true"
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {unread > 0 ? (
                      <Badge variant="default" className="px-2">
                        <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>
                        <span className="sr-only">{unread} unread</span>
                      </Badge>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </nav>

      <div className="space-y-3 border-t border-border px-3 py-4">
        {canReport ? (
          <Button variant="ghost" className="w-full justify-start gap-3" onClick={onReport}>
            <TriangleAlert aria-hidden="true" />
            Report an issue
          </Button>
        ) : null}

        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface px-3 py-3">
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarFallback className="bg-primary-soft font-semibold uppercase text-primary">
              {(email.trim().charAt(0) || "?").toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-base font-medium text-foreground" title={email}>
              {email || "Signed in"}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {role === "unknown" ? (
                <Skeleton className="h-5 w-16" />
              ) : (
                <RoleBadge role={role} />
              )}
              {organizationName ? (
                <span className="truncate text-sm text-text-secondary" title={organizationName}>
                  {organizationName}
                </span>
              ) : null}
            </div>
            {role === "trainee" && trainerEmail ? (
              <p className="truncate text-sm text-text-muted" title={trainerEmail}>
                Trainer: {trainerEmail}
              </p>
            ) : null}
          </div>
        </div>

        <Button
          variant="outline"
          className="w-full justify-start gap-3"
          onClick={handleLogoutClick}
          disabled={loggingOut}
        >
          <LogOut aria-hidden="true" />
          Log out
        </Button>
      </div>
    </div>
  )
}

/**
 * Responsive application frame: fixed sidebar from 1024px, top bar + slide-in drawer below.
 *
 * `children` always render in the same place in the tree. Only the sidebar chrome changes with
 * the viewport (pure CSS plus a separate drawer), so resizing never unmounts page state
 * (e.g. a live call, see 07 R5). Never move `children` inside the Sheet.
 */
export function AppShell({
  children,
  role,
  email,
  organizationName,
  trainerEmail,
  authToken,
  trainees,
  bleed = false,
}: AppShellProps) {
  const pathname = usePathname()
  // One shared source for the unread badge (the provider owns the only poller).
  const { unreadTotal: unreadMessages } = useConversations()
  const session = useSessionContext()
  // Every page gets the trainer and organization from the shared session; a page may still pass its own.
  const sidebarTrainerEmail = trainerEmail ?? session.trainerEmail
  const sidebarOrganizationName = organizationName || session.organizationName
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const reportFromDrawer = useRef(false)

  // The issue dialog opened from the drawer has no trigger left to return focus to (the drawer closed), so closing it
  // hands focus back to the menu button instead of dropping it on the page body.
  const handleReportOpenChange = useCallback((open: boolean) => {
    setReportOpen(open)
    if (!open && reportFromDrawer.current) {
      reportFromDrawer.current = false
      window.setTimeout(() => menuButtonRef.current?.focus(), 60)
    }
  }, [])
  const [hash, setHash] = useState("")
  const isDesktop = useMediaQuery("(min-width: 1024px)")

  // Track the URL hash (Next's <Link> hash navigation does not fire `hashchange`).
  useEffect(() => {
    const read = () => setHash(window.location.hash)
    read()
    window.addEventListener("hashchange", read)
    window.addEventListener("popstate", read)
    return () => {
      window.removeEventListener("hashchange", read)
      window.removeEventListener("popstate", read)
    }
  }, [pathname])

  // Close the drawer on route change and when the viewport grows into the desktop layout.
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])
  useEffect(() => {
    if (isDesktop) setDrawerOpen(false)
  }, [isDesktop])

  const handleNavigate = useCallback((item: NavItem) => {
    setHash(item.hash ?? "")
    setDrawerOpen(false)
  }, [])

  const sidebarProps = {
    role,
    email,
    organizationName: sidebarOrganizationName,
    trainerEmail: sidebarTrainerEmail,
    authToken,
    unreadMessages,
    pathname,
    hash,
    onNavigate: handleNavigate,
    onCloseDrawer: () => setDrawerOpen(false),
  }

  return (
    <div className="min-h-dvh bg-background text-foreground lg:flex">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-md bg-primary px-4 py-2 text-base font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className="hidden w-64 shrink-0 border-r border-border bg-sidebar lg:sticky lg:top-0 lg:block lg:h-dvh">
        <SidebarContent {...sidebarProps} onReport={() => setReportOpen(true)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-sidebar px-4 lg:hidden">
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <Menu aria-hidden="true" />
          </Button>
          <Logo />
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className={cn("min-w-0 flex-1 outline-none", !bleed && "px-4 py-4 lg:px-8 lg:py-7")}
        >
          {children}
        </main>
      </div>

      {/* Navigation drawer only. Page content is never rendered in here. */}
      <Sheet open={drawerOpen && !isDesktop} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-72 max-w-[85vw] bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          <SheetDescription className="sr-only">
            Main navigation, account and log out.
          </SheetDescription>
          <SidebarContent
            {...sidebarProps}
            onReport={() => {
              reportFromDrawer.current = true
              setDrawerOpen(false)
              setReportOpen(true)
            }}
          />
        </SheetContent>
      </Sheet>

      <ComplaintDialog
        open={reportOpen}
        onOpenChange={handleReportOpenChange}
        authToken={authToken}
        allowAgainstTrainee={role === "trainer"}
        trainees={trainees}
      />
    </div>
  )
}
