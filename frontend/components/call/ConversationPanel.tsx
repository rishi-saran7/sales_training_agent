"use client"

import { useEffect, useRef } from "react"
import { Lightbulb, Loader2, Mic, MessageSquare, Square, Volume2, X } from "lucide-react"

import { ChatBubble } from "@/components/call/ChatBubble"
import { MicLevelBars } from "@/components/call/MicLevelBars"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { formatClock } from "@/hooks/useElapsedSeconds"
import type { ChatMessage, ConnectionStatus, MicStatus } from "@/lib/types"

export interface ConversationPanelProps {
  scenarioName: string
  scenarioSubtitle: string
  status: ConnectionStatus
  micStatus: MicStatus
  agentSpeaking: boolean
  recordingSeconds: number
  conversation: ChatMessage[]
  partialTranscript: string
  /** Coach hint text to show, or empty when hidden. */
  coachHint: string
  audioEnabled: boolean
  generatingFeedback: boolean
  /** Same expression the old End Call button used, plus "feedback already requested". */
  endDisabled: boolean
  onSpeak: () => void
  onStop: () => void
  onEndCall: () => void
  onDismissHint: () => void
  onEnableAudio: () => void
}

/** The live conversation: header, thread, coach hint, audio notice, control dock and the feedback overlay. */
export function ConversationPanel({
  scenarioName,
  scenarioSubtitle,
  status,
  micStatus,
  agentSpeaking,
  recordingSeconds,
  conversation,
  partialTranscript,
  coachHint,
  audioEnabled,
  generatingFeedback,
  endDisabled,
  onSpeak,
  onStop,
  onEndCall,
  onDismissHint,
  onEnableAudio,
}: ConversationPanelProps) {
  const scrollRootRef = useRef<HTMLDivElement>(null)
  const recording = micStatus === "recording"

  // Keep the newest message in view (scroll the thread only, never the page).
  useEffect(() => {
    const viewport = scrollRootRef.current?.querySelector<HTMLElement>(
      "[data-radix-scroll-area-viewport]"
    )
    if (viewport) viewport.scrollTop = viewport.scrollHeight
  }, [conversation, partialTranscript, agentSpeaking, coachHint])

  // Disabled expressions are the original ones, unchanged.
  const speakDisabled = status !== "connected" || (recording && !agentSpeaking)
  const stopDisabled = micStatus !== "recording"

  const showInterrupt = agentSpeaking
  const primaryIsStop = recording && !agentSpeaking

  return (
    <section
      aria-labelledby="conversation-heading"
      aria-busy={generatingFeedback}
      className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card"
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-4 md:px-5">
        <Avatar className="h-10 w-10 shrink-0">
          <AvatarFallback className="bg-customer-soft font-semibold uppercase text-customer-fg">
            {(scenarioName.trim().charAt(0) || "C").toUpperCase()}
          </AvatarFallback>
        </Avatar>
        {/* basis-40 lets the recording pill drop to its own row on narrow screens instead of squeezing the title. */}
        <div className="min-w-0 flex-1 basis-40">
          <h2
            id="conversation-heading"
            className="truncate font-grotesk text-lg font-semibold text-foreground"
            title={scenarioName}
          >
            {scenarioName}
          </h2>
          <p className="truncate text-base text-text-secondary">{scenarioSubtitle}</p>
        </div>
        {recording ? (
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full border border-danger-line bg-danger-soft px-3 py-1 text-sm font-semibold text-danger-fg"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-danger" aria-hidden="true" />
            <span>Recording</span>
            <span className="tabular-nums">{formatClock(recordingSeconds)}</span>
          </span>
        ) : null}
      </header>

      <ScrollArea ref={scrollRootRef} className="h-[360px] sm:h-[420px] lg:h-[500px]">
        <div className="flex min-h-full flex-col gap-4 px-4 py-4 md:px-5">
          {conversation.length === 0 && !partialTranscript ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-text-secondary">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="max-w-xs text-lg text-text-secondary md:text-base">
                Pick a scenario, then press Start speaking.
              </p>
            </div>
          ) : (
            <div
              role="log"
              // Focusable so keyboard users can scroll a long thread with the arrow keys.
              tabIndex={0}
              aria-live="polite"
              aria-relevant="additions"
              aria-label="Conversation"
              className="flex flex-col gap-4"
            >
              {conversation.map((message, idx) => (
                <ChatBubble
                  key={`${message.speaker}-${idx}-${message.text.slice(0, 12)}`}
                  side={message.speaker === "customer" ? "them" : "you"}
                  label={message.speaker === "customer" ? "Customer" : "You"}
                  text={message.text}
                />
              ))}
            </div>
          )}

          {partialTranscript ? (
            <div aria-hidden="true">
              <ChatBubble side="you" label="You · listening…" variant="partial" text={partialTranscript} />
            </div>
          ) : null}

          {agentSpeaking ? (
            <div role="status" className="flex flex-col items-start gap-1">
              <span className="px-1 text-sm font-semibold text-customer-fg">Customer speaking…</span>
              <span
                className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-customer-bubble px-4 py-3"
                aria-hidden="true"
              >
                <span className="h-2 w-2 animate-bounce rounded-full bg-customer-fg" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-customer-fg [animation-delay:150ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-customer-fg [animation-delay:300ms]" />
              </span>
            </div>
          ) : null}
        </div>
      </ScrollArea>

      {coachHint ? (
        <div
          role="status"
          className="mx-4 mb-3 flex items-start gap-3 rounded-xl border border-warning-line bg-warning-soft px-4 py-3 md:mx-5"
        >
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-warning-fg" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold uppercase tracking-wider text-warning-fg">Coach hint</p>
            <p className="mt-1 break-words text-base text-foreground">{coachHint}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="-mr-2 -mt-1.5 shrink-0"
            aria-label="Dismiss hint"
            onClick={onDismissHint}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      {!audioEnabled ? (
        <div className="mx-4 mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-2 px-4 py-3 md:mx-5">
          <Volume2 className="h-4 w-4 shrink-0 text-text-secondary" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-base text-text-secondary">
            Your browser needs permission to play the customer&apos;s voice.
          </p>
          <Button variant="secondary" size="sm" onClick={onEnableAudio}>
            Enable audio
          </Button>
        </div>
      ) : null}

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-4 py-4 md:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {primaryIsStop ? (
            <Button
              variant="destructive"
              size="lg"
              className="rounded-full px-6"
              onClick={onStop}
              disabled={stopDisabled}
            >
              <Square aria-hidden="true" /> Stop speaking
            </Button>
          ) : (
            <Button
              size="lg"
              className="rounded-full px-6"
              onClick={onSpeak}
              disabled={speakDisabled}
            >
              <Mic aria-hidden="true" /> {showInterrupt ? "Interrupt & speak" : "Start speaking"}
            </Button>
          )}
          {recording && agentSpeaking ? (
            <Button
              variant="destructive"
              size="lg"
              className="rounded-full px-6"
              onClick={onStop}
              disabled={stopDisabled}
            >
              <Square aria-hidden="true" /> Stop speaking
            </Button>
          ) : null}
          {recording ? <MicLevelBars /> : null}
        </div>
        <Button variant="danger-soft" size="lg" onClick={onEndCall} disabled={endDisabled}>
          End call
        </Button>
      </div>

      {generatingFeedback ? (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-card/95 px-6 text-center"
        >
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <p className="font-grotesk text-xl font-semibold text-foreground">Generating your feedback…</p>
          <p className="max-w-xs text-base text-text-secondary">
            This usually takes a few seconds. Please keep this page open.
          </p>
        </div>
      ) : null}
    </section>
  )
}
