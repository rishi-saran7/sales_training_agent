"use client";

import { useEffect, useRef } from "react";

import { ConnectionPill } from "@/components/call/ConnectionPill";
import { ConversationPanel } from "@/components/call/ConversationPanel";
import { FeedbackView } from "@/components/call/FeedbackView";
import { RecentSessionsCard } from "@/components/call/RecentSessionsCard";
import { ScenarioCard } from "@/components/call/ScenarioCard";
import { SessionSettingsCard } from "@/components/call/SessionSettingsCard";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { RouteGate } from "@/components/layout/RouteGate";
import { useRegisterLeaveGuard } from "@/components/session/LeaveGuardProvider";
import type { GateSession } from "@/components/layout/RouteGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MAX_RECONNECT_ATTEMPTS, MIC_ALLOW_HINT, MIC_DENIED_MESSAGE, SCENARIOS } from "@/hooks/call/constants";
import { useCallSession } from "@/hooks/call/useCallSession";
import { useToast } from "@/hooks/use-toast";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";

/** How long "End call & leave" waits for the feedback before navigating anyway. */
const LEAVE_FEEDBACK_TIMEOUT_MS = 15_000;

/**
 * Trainee call screen. Everything that owns the call (WebSocket, AudioContext, mic, all call state) lives in
 * `useCallSession`, which is called here in `TraineeCall`: the one component that stays mounted for as long as
 * the call screen is open. It is only mounted once the route gate has confirmed a signed-in trainee, so no socket
 * is ever opened for a signed-out user, an admin or a trainer who is about to be redirected.
 */
function TraineeCall({ session }: { session: GateSession }) {
  const { toast } = useToast();
  const {
    status,
    latency,
    errorBanner,
    setErrorBanner,
    successBanner,
    reconnectAttempts,
    trainerEmail,
    organizationName,
    micStatus,
    partialTranscript,
    conversation,
    agentSpeaking,
    callEnded,
    generatingFeedback,
    feedback,
    callMetrics,
    sessionMetrics,
    sessionAudioMetrics,
    difficultyLevel,
    autoDifficultyEnabled,
    audioEnabled,
    scenarioId,
    setScenarioId,
    scenarioLocked,
    customScenarios,
    selectedCustomScenario,
    setSelectedCustomScenario,
    activeScenario,
    reconnectAttemptRef,
    coachHint,
    coachHintVisible,
    coachHintsEnabled,
    clearCoachHint,
    toggleCoachHints,
    latestSessionId,
    pastSessions,
    sessionsLoading,
    sessionsError,
    sessionsVisible,
    loadPastSessions,
    downloadReport,
    enableAudio,
    stopRecording,
    handleSpeakButton,
    endCall,
    resetCall,
    toggleAutoDifficulty,
  } = useCallSession({ authToken: session.authToken, authTokenRef: session.authTokenRef });

  const recordingSeconds = useElapsedSeconds(micStatus === "recording");

  // The effects below react to ONE value changing but need the latest toast / status / loader. Reading them from
  // a ref keeps the dependency arrays honest without making the effects re-run when those change.
  const latest = useRef({ toast, status, loadPastSessions });
  latest.current = { toast, status, loadPastSessions };

  // "Connected to server" is a toast, but only for a RE-connect: the first connect is already visible in the
  // connection pill, so announcing it on every page load was noise.
  const connectedBefore = useRef<boolean>(false);
  useEffect(() => {
    if (!successBanner) return;
    if (connectedBefore.current) latest.current.toast({ variant: "success", title: successBanner });
    connectedBefore.current = true;
  }, [successBanner]);

  // The overlay gave up waiting (the backend never answered `call.end`): tell the user they can try again.
  const wasGenerating = useRef<boolean>(false);
  useEffect(() => {
    if (wasGenerating.current && !generatingFeedback && !feedback && latest.current.status === "connected") {
      latest.current.toast({
        variant: "destructive",
        title: "Feedback is taking longer than expected",
        description: "Press End call to try again.",
      });
    }
    wasGenerating.current = generatingFeedback;
    // Only the overlay going away matters here, so `feedback` is read but deliberately not a trigger.
  }, [generatingFeedback, feedback]);

  // Coming back from the feedback screen: refresh "Recent sessions" so the finished call is listed.
  const wasEnded = useRef<boolean>(false);
  useEffect(() => {
    if (wasEnded.current && !callEnded) void latest.current.loadPastSessions();
    wasEnded.current = callEnded;
  }, [callEnded]);

  // ── Leaving mid-call ────────────────────────────────────────────────────────
  // A call is "active" while the mic is on, the customer is speaking, or at least one turn has been exchanged and
  // the call has not ended. Sidebar links / log out then ask first (LeaveGuardProvider); the browser asks before a
  // tab close or reload. Confirming ends the call through the normal End call flow and waits for the feedback
  // (saved by the backend like any ended call) before navigating. A live call is never resumed after leaving.
  const callActive =
    !callEnded && !generatingFeedback && (micStatus === "recording" || agentSpeaking || conversation.length > 0);
  const callActiveRef = useRef<boolean>(false);
  callActiveRef.current = callActive;
  const latestCall = useRef({ endCall, status });
  latestCall.current = { endCall, status };
  const feedbackWaiters = useRef<Array<() => void>>([]);
  useEffect(() => {
    if (feedback) feedbackWaiters.current.splice(0).forEach((resolve) => resolve());
  }, [feedback]);

  useRegisterLeaveGuard({
    isActive: () => callActiveRef.current,
    leave: () => {
      const { endCall: end, status: socketStatus } = latestCall.current;
      // Not connected: call.end cannot be sent; the backend saves the call when it notices the socket closing.
      if (socketStatus !== "connected") return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        const timer = window.setTimeout(() => resolve(false), LEAVE_FEEDBACK_TIMEOUT_MS);
        feedbackWaiters.current.push(() => {
          window.clearTimeout(timer);
          resolve(true);
        });
        end();
      });
    },
  });

  useEffect(() => {
    if (!callActive) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = ""; // the browser shows its own "Leave site?" prompt
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [callActive]);

  function handleStandardChange(id: string) {
    setScenarioId(id);
    setSelectedCustomScenario(null);
  }

  function handleCustomChange(id: string) {
    if (id === "") {
      setSelectedCustomScenario(null);
    } else {
      const found = customScenarios.find((cs) => cs.id === id) ?? null;
      setSelectedCustomScenario(found);
      setScenarioId(SCENARIOS[0]?.id || "");
    }
  }

  const isCustom = selectedCustomScenario !== null;
  const scenarioSubtitle = isCustom
    ? selectedCustomScenario.assigned_to !== null
      ? "Custom scenario · Assigned to you"
      : "Custom scenario"
    : "Standard scenario";
  const scenarioDescription = isCustom
    ? selectedCustomScenario.persona_situation || ""
    : activeScenario?.description || "";

  const reachedMaxAttempts = reconnectAttempts >= MAX_RECONNECT_ATTEMPTS;
  const connectionProblem = status !== "connected";

  function handleReload() {
    reconnectAttemptRef.current = 0;
    setErrorBanner("");
    window.location.reload();
  }

  const showFeedback = callEnded && feedback;

  return (
    <AppShell
      role="trainee"
      email={session.authEmail}
      organizationName={organizationName || session.organizationName}
      trainerEmail={trainerEmail}
      authToken={session.authToken}
    >
      {showFeedback ? (
        <FeedbackView
          feedback={feedback}
          callMetrics={callMetrics}
          sessionMetrics={sessionMetrics}
          sessionAudioMetrics={sessionAudioMetrics}
          scenarioName={activeScenario?.name || "Call"}
          difficultyLevel={difficultyLevel}
          latestSessionId={latestSessionId}
          onBack={resetCall}
          onNewCall={resetCall}
          onDownload={downloadReport}
        />
      ) : (
        <div className="mx-auto w-full max-w-[1280px] space-y-5 lg:space-y-6">
          <PageHeader
            title="Live role-play call"
            actions={
              <>
                <ConnectionPill status={status} latency={latency} />
                {difficultyLevel ? (
                  <Badge variant="secondary" className="px-3 py-1 text-sm">
                    Difficulty · {difficultyLevel}
                  </Badge>
                ) : null}
              </>
            }
          />

          {errorBanner ? (
            <InlineAlert
              tone={connectionProblem && !reachedMaxAttempts ? "warning" : "danger"}
              action={
                reachedMaxAttempts ? (
                  <Button variant="outline" size="sm" onClick={handleReload}>
                    Reload
                  </Button>
                ) : null
              }
            >
              {errorBanner}
              {errorBanner === MIC_DENIED_MESSAGE ? (
                <span className="mt-1 block text-sm">{MIC_ALLOW_HINT}</span>
              ) : null}
            </InlineAlert>
          ) : null}

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
            <ConversationPanel
              scenarioName={activeScenario?.name || "Scenario"}
              scenarioSubtitle={scenarioSubtitle}
              status={status}
              micStatus={micStatus}
              agentSpeaking={agentSpeaking}
              recordingSeconds={recordingSeconds}
              conversation={conversation}
              partialTranscript={partialTranscript}
              coachHint={coachHintVisible && coachHint ? coachHint : ""}
              audioEnabled={audioEnabled}
              generatingFeedback={generatingFeedback}
              endDisabled={callEnded || conversation.length === 0 || generatingFeedback}
              onSpeak={handleSpeakButton}
              onStop={stopRecording}
              onEndCall={endCall}
              onDismissHint={clearCoachHint}
              onEnableAudio={enableAudio}
            />

            <div className="min-w-0 space-y-5">
              <ScenarioCard
                standardScenarios={SCENARIOS}
                scenarioId={scenarioId}
                customScenarios={customScenarios}
                selectedCustomScenario={selectedCustomScenario}
                description={scenarioDescription}
                locked={scenarioLocked}
                onStandardChange={handleStandardChange}
                onCustomChange={handleCustomChange}
              />
              <SessionSettingsCard
                coachHintsEnabled={coachHintsEnabled}
                autoDifficultyEnabled={autoDifficultyEnabled}
                onToggleCoachHints={toggleCoachHints}
                onToggleAutoDifficulty={toggleAutoDifficulty}
              />
              <RecentSessionsCard
                sessions={pastSessions}
                loading={sessionsLoading}
                loaded={sessionsVisible}
                error={sessionsError}
                onDownload={downloadReport}
              />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

/** Trainee only: an admin goes to /admin, a trainer to /analytics, no session to /login (same destinations as before). */
export default function HomePage() {
  return (
    <RouteGate allow={["trainee"]} redirects={{ admin: "/admin", trainer: "/analytics" }}>
      {(session) => <TraineeCall session={session} />}
    </RouteGate>
  );
}
