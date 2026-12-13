"use client"

import type { ReactNode } from "react"
import { Loader2 } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: "default" | "danger"
  /** Disables both buttons and shows a spinner while the confirmed action runs. */
  loading?: boolean
  /**
   * Runs when the user confirms. The dialog closes after it resolves; if it throws, the dialog
   * stays open (handle and report your own errors, e.g. with a toast).
   */
  onConfirm: () => void | Promise<void>
}

/** Accessible replacement for `window.confirm` and inline "Are you sure?" rows (Radix AlertDialog). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  async function handleConfirm(event: React.MouseEvent<HTMLButtonElement>) {
    // Radix closes on Action click; keep it open until the action has settled.
    event.preventDefault()
    if (loading) return
    try {
      await onConfirm()
      onOpenChange(false)
    } catch {
      // Stay open so the caller's error handling stays visible.
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (loading ? undefined : onOpenChange(next))}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            disabled={loading}
            onClick={handleConfirm}
            className={cn(buttonVariants({ variant: tone === "danger" ? "destructive" : "default" }))}
          >
            {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
