"use client"

import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { authFetch } from "@/lib/api"
import type { TraineeItem } from "@/lib/types"

interface ComplaintDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  authToken: string
  /**
   * Trainers can optionally file the complaint against one of their trainees. When true and
   * `trainees` is not supplied, the list is fetched from `GET /api/scenarios/trainee-list` on open.
   */
  allowAgainstTrainee?: boolean
  trainees?: TraineeItem[]
  /** Called after the complaint was accepted by the server. */
  onSubmitted?: () => void
}

/** "Report an issue" dialog shared by `/` and `/analytics`. `POST /api/complaints`, same payload as before. */
export function ComplaintDialog({
  open,
  onOpenChange,
  authToken,
  allowAgainstTrainee = false,
  trainees,
  onSubmitted,
}: ComplaintDialogProps) {
  const { toast } = useToast()
  const [subject, setSubject] = useState("")
  const [message, setMessage] = useState("")
  const [against, setAgainst] = useState("")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const [fetchedTrainees, setFetchedTrainees] = useState<TraineeItem[]>([])

  const traineeOptions = trainees ?? fetchedTrainees

  useEffect(() => {
    if (!open || !allowAgainstTrainee || trainees || !authToken) return
    let active = true
    authFetch(authToken, "/api/scenarios/trainee-list")
      .then(async (res) => {
        if (!res.ok) return
        const payload = await res.json()
        if (active) {
          setFetchedTrainees(Array.isArray(payload?.trainees) ? payload.trainees : [])
        }
      })
      .catch(() => {
        // The select is optional; without the list the form still works.
      })
    return () => {
      active = false
    }
  }, [open, allowAgainstTrainee, trainees, authToken])

  function handleOpenChange(next: boolean) {
    if (sending) return
    if (!next) setError("")
    onOpenChange(next)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending) return
    if (!subject.trim() || !message.trim()) {
      setError("Subject and message are required.")
      return
    }
    setSending(true)
    setError("")
    try {
      const body: Record<string, string> = {
        subject: subject.trim(),
        message: message.trim(),
      }
      if (against) body.againstUserId = against
      const res = await authFetch(authToken, "/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error("Failed")
      setSubject("")
      setMessage("")
      setAgainst("")
      toast({
        variant: "success",
        title: "Complaint submitted",
        description: "The administrator has been notified.",
      })
      onSubmitted?.()
      onOpenChange(false)
    } catch {
      setError("Failed to submit complaint. Please try again.")
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Report an issue</DialogTitle>
            <DialogDescription>
              {allowAgainstTrainee
                ? "File a complaint about a trainee. This will be sent to the administrator."
                : "Describe the problem and it will be sent to the administrator."}
            </DialogDescription>
          </DialogHeader>

          {allowAgainstTrainee && traineeOptions.length > 0 ? (
            <div className="grid gap-2">
              <Label htmlFor="complaint-against">Trainee (optional)</Label>
              {/* Native select: reliable on mobile and keeps the value in the form. */}
              <select
                id="complaint-against"
                value={against}
                onChange={(e) => setAgainst(e.target.value)}
                className="min-h-11 w-full rounded-md border border-input bg-inset px-3 py-2 text-lg text-foreground md:min-h-10 md:text-base"
              >
                <option value="">Select trainee (optional)</option>
                {traineeOptions.map((t) => (
                  <option key={t.user_id} value={t.user_id}>
                    {t.email}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid gap-2">
            <Label htmlFor="complaint-subject">Subject</Label>
            <Input
              id="complaint-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "complaint-error" : undefined}
              autoComplete="off"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="complaint-message">What happened?</Label>
            <Textarea
              id="complaint-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "complaint-error" : undefined}
            />
          </div>

          {error ? (
            <p id="complaint-error" role="alert" className="text-base text-danger-fg">
              {error}
            </p>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={sending}>
              {sending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {sending ? "Sending…" : "Submit complaint"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
