"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { MAX_RECONNECT_ATTEMPTS, SCENARIOS } from "@/hooks/call/constants";
import { useCallSession } from "@/hooks/call/useCallSession";
import { formatDuration } from "@/lib/format";
import { supabase } from "@/lib/supabaseClient";

export default function HomePage() {
  const router = useRouter();
  // All call state, refs and handlers live in useCallSession (hooks/call/). It is called here, in the page
  // component, so the WebSocket / AudioContext / mic owner never unmounts while the call screen is open.
  const {
    status,
    latency,
    errorBanner,
    setErrorBanner,
    successBanner,
    reconnectAttemptRef,
    authLoading,
    roleChecking,
    authEmail,
    trainerEmail,
    organizationName,
    micStatus,
    partialTranscript,
    conversation,
    agentSpeaking,
    callEnded,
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
    complaint,
    enableAudio,
    stopRecording,
    handleSpeakButton,
    endCall,
    resetCall,
    toggleAutoDifficulty,
  } = useCallSession();
  const {
    showComplaintModal,
    complaintSubject,
    setComplaintSubject,
    complaintMessage,
    setComplaintMessage,
    complaintSending,
    complaintSuccess,
    complaintError,
    openComplaintModal,
    closeComplaintModal,
    submitComplaint,
  } = complaint;

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  const statusLabel = (() => {
    if (status === "connected") return "Connected to agent";
    if (status === "disconnected") return "Connection lost";
    return "Connecting...";
  })();

  if (authLoading || roleChecking) {
    return (
      <main
        data-legacy
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0c1b33, #0f2740)",
          color: "#e8eef5",
          fontFamily: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
        }}
      >
        Loading...
      </main>
    );
  }

  return (
    <main
      data-legacy
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0c1b33, #0f2740)",
        color: "#e8eef5",
        fontFamily: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
        flexDirection: "column",
      }}
    >
      {/* ── Success Banner ── */}
      {successBanner && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 10000,
            background: "linear-gradient(90deg, #22c55e, #16a34a)",
            color: "#fff",
            padding: "10px 20px",
            textAlign: "center",
            fontSize: "0.9rem",
            fontWeight: 600,
            letterSpacing: "0.02em",
            boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
          }}
        >
          {successBanner}
        </div>
      )}
      {/* ── Error / Reconnection Banner ── */}
      {errorBanner && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9999,
            background: "linear-gradient(90deg, #b91c1c, #dc2626)",
            color: "#fff",
            padding: "10px 20px",
            textAlign: "center",
            fontSize: "0.9rem",
            fontWeight: 600,
            letterSpacing: "0.02em",
            boxShadow: "0 2px 12px rgba(0,0,0,0.4)",
          }}
        >
          {errorBanner}
          {reconnectAttemptRef.current >= MAX_RECONNECT_ATTEMPTS && (
            <button
              onClick={() => { reconnectAttemptRef.current = 0; setErrorBanner(""); window.location.reload(); }}
              style={{
                marginLeft: "16px",
                padding: "4px 14px",
                borderRadius: "6px",
                border: "1px solid rgba(255,255,255,0.5)",
                background: "transparent",
                color: "#fff",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "0.85rem",
              }}
            >
              Reload
            </button>
          )}
        </div>
      )}
      {callEnded && feedback ? (
        // Feedback Screen
        <div
          style={{
            padding: "2.5rem 3rem",
            background: "rgba(255, 255, 255, 0.04)",
            borderRadius: "18px",
            boxShadow: "0 15px 40px rgba(0, 0, 0, 0.35)",
            backdropFilter: "blur(6px)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            maxWidth: "700px",
            width: "100%",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "2rem", fontWeight: 600, marginBottom: "1rem" }}>
            Call Feedback
          </h1>
          <div style={{ marginBottom: "1.5rem", opacity: 0.8, fontSize: "0.9rem" }}>
            {/* PHASE5-FIX-2: was Math.round(duration / 60000) + " min", which showed "0 min" for calls under 30 s */}
            <p style={{ margin: 0 }}>Duration: {formatDuration(callMetrics?.duration || 0)}</p>
            <p style={{ margin: "0.25rem 0 0" }}>Turns: {callMetrics?.turns || 0}</p>
          </div>

          <div
            style={{
              padding: "1.5rem",
              background: "rgba(31, 111, 235, 0.15)",
              borderRadius: "12px",
              marginBottom: "1.5rem",
              textAlign: "center",
            }}
          >
            <p style={{ margin: 0, fontSize: "0.9rem", opacity: 0.8 }}>Overall Score</p>
            <p style={{ margin: "0.5rem 0 0", fontSize: "3rem", fontWeight: 700 }}>
              {feedback.overall_score}/10
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
            <div style={{ padding: "1rem", background: "rgba(255,255,255,0.05)", borderRadius: "10px" }}>
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.7 }}>Objection Handling</p>
              <p style={{ margin: "0.5rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>
                {feedback.objection_handling}/10
              </p>
            </div>
            <div style={{ padding: "1rem", background: "rgba(255,255,255,0.05)", borderRadius: "10px" }}>
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.7 }}>Clarity</p>
              <p style={{ margin: "0.5rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>
                {feedback.communication_clarity}/10
              </p>
            </div>
            <div style={{ padding: "1rem", background: "rgba(255,255,255,0.05)", borderRadius: "10px" }}>
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.7 }}>Confidence</p>
              <p style={{ margin: "0.5rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>
                {feedback.confidence}/10
              </p>
            </div>
          </div>

          {/* Conversation Intelligence Metrics */}
          {sessionMetrics && (
            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem", color: "#a78bfa" }}>Conversation Intelligence</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
                <div style={{ padding: "0.75rem", background: "rgba(167,139,250,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Talk Ratio</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{(sessionMetrics.talk_ratio * 100).toFixed(0)}%</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(167,139,250,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Engagement</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionMetrics.engagement_score}/10</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(167,139,250,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Questions</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionMetrics.user_questions_asked}</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(167,139,250,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Filler Words</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionMetrics.filler_word_count}</p>
                  <p style={{ margin: 0, fontSize: "0.65rem", opacity: 0.5 }}>{sessionMetrics.filler_word_rate}% of words</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(167,139,250,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Interruptions</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionMetrics.interruption_count}</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(167,139,250,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Pace</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionMetrics.user_words_per_minute} wpm</p>
                </div>
              </div>
              {/* Topic Tags */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {sessionMetrics.customer_raised_objection && (
                  <span style={{ padding: "0.3rem 0.65rem", borderRadius: "999px", background: "rgba(239,68,68,0.2)", fontSize: "0.75rem", border: "1px solid rgba(239,68,68,0.3)" }}>Objections Raised</span>
                )}
                {sessionMetrics.pricing_discussed && (
                  <span style={{ padding: "0.3rem 0.65rem", borderRadius: "999px", background: "rgba(34,211,238,0.2)", fontSize: "0.75rem", border: "1px solid rgba(34,211,238,0.3)" }}>Pricing Discussed</span>
                )}
                {sessionMetrics.competitor_mentioned && (
                  <span style={{ padding: "0.3rem 0.65rem", borderRadius: "999px", background: "rgba(251,191,36,0.2)", fontSize: "0.75rem", border: "1px solid rgba(251,191,36,0.3)" }}>Competitors Mentioned</span>
                )}
                {sessionMetrics.closing_attempted && (
                  <span style={{ padding: "0.3rem 0.65rem", borderRadius: "999px", background: "rgba(16,185,129,0.2)", fontSize: "0.75rem", border: "1px solid rgba(16,185,129,0.3)" }}>Closing Attempted</span>
                )}
                {sessionMetrics.rapport_building_phrases > 0 && (
                  <span style={{ padding: "0.3rem 0.65rem", borderRadius: "999px", background: "rgba(167,139,250,0.2)", fontSize: "0.75rem", border: "1px solid rgba(167,139,250,0.3)" }}>Rapport: {sessionMetrics.rapport_building_phrases} phrases</span>
                )}
              </div>
            </div>
          )}

          {/* Voice Intelligence Metrics */}
          {sessionAudioMetrics && (
            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem", color: "#22d3ee" }}>Voice Intelligence</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
                <div style={{ padding: "0.75rem", background: "rgba(34,211,238,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Confidence</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionAudioMetrics.confidence_score}/10</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(34,211,238,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Vocal Clarity</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionAudioMetrics.vocal_clarity_score}/10</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(34,211,238,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Energy</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionAudioMetrics.energy_score}/10</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(34,211,238,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Speaking Rate</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionAudioMetrics.speaking_rate_wpm} wpm</p>
                  <p style={{ margin: 0, fontSize: "0.65rem", opacity: 0.5 }}>{sessionAudioMetrics.pace_label}</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(34,211,238,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Hesitations</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{sessionAudioMetrics.hesitation_count}</p>
                  <p style={{ margin: 0, fontSize: "0.65rem", opacity: 0.5 }}>{sessionAudioMetrics.hesitation_rate}% of words</p>
                </div>
                <div style={{ padding: "0.75rem", background: "rgba(34,211,238,0.1)", borderRadius: "10px" }}>
                  <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6 }}>Silence</p>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "1.3rem", fontWeight: 700 }}>{(sessionAudioMetrics.silence_duration_ms / 1000).toFixed(1)}s</p>
                  <p style={{ margin: 0, fontSize: "0.65rem", opacity: 0.5 }}>avg pause {(sessionAudioMetrics.avg_pause_ms / 1000).toFixed(1)}s</p>
                </div>
              </div>
              {sessionAudioMetrics.avg_stt_confidence != null && (
                <p style={{ margin: "0.25rem 0", fontSize: "0.8rem", opacity: 0.6 }}>STT Confidence: {(sessionAudioMetrics.avg_stt_confidence * 100).toFixed(0)}%</p>
              )}
            </div>
          )}

          {feedback.strengths.length > 0 && (
            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem", color: "#10b981" }}>Strengths</h3>
              <ul style={{ margin: 0, paddingLeft: "1.5rem" }}>
                {feedback.strengths.map((item, idx) => (
                  <li key={idx} style={{ marginBottom: "0.5rem" }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {feedback.weaknesses.length > 0 && (
            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem", color: "#ef4444" }}>Areas for Improvement</h3>
              <ul style={{ margin: 0, paddingLeft: "1.5rem" }}>
                {feedback.weaknesses.map((item, idx) => (
                  <li key={idx} style={{ marginBottom: "0.5rem" }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {feedback.missed_opportunities.length > 0 && (
            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem", color: "#f59e0b" }}>Missed Opportunities</h3>
              <ul style={{ margin: 0, paddingLeft: "1.5rem" }}>
                {feedback.missed_opportunities.map((item, idx) => (
                  <li key={idx} style={{ marginBottom: "0.5rem" }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {feedback.actionable_suggestions.length > 0 && (
            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem", color: "#8b5cf6" }}>Actionable Suggestions</h3>
              <ul style={{ margin: 0, paddingLeft: "1.5rem" }}>
                {feedback.actionable_suggestions.map((item, idx) => (
                  <li key={idx} style={{ marginBottom: "0.5rem" }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            onClick={resetCall}
            style={{
              padding: "0.75rem 1.5rem",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: "#1f6feb",
              color: "white",
              cursor: "pointer",
              fontWeight: 600,
              width: "100%",
            }}
          >
            Start New Call
          </button>
          {latestSessionId && (
            <button
              onClick={() => downloadReport(latestSessionId)}
              style={{
                marginTop: "0.75rem",
                padding: "0.75rem 1.5rem",
                borderRadius: "10px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(14, 165, 233, 0.2)",
                color: "#e8eef5",
                cursor: "pointer",
                fontWeight: 600,
                width: "100%",
              }}
            >
              Download Report
            </button>
          )}
        </div>
      ) : (
        // Main Call Screen
        <div
        style={{
          padding: "2.5rem 3rem",
          background: "rgba(255, 255, 255, 0.04)",
          borderRadius: "18px",
          boxShadow: "0 15px 40px rgba(0, 0, 0, 0.35)",
          backdropFilter: "blur(6px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <p style={{ margin: 0, fontSize: "0.95rem", letterSpacing: "0.04em" }}>
          Live training agent status
        </p>
        <h1 style={{ margin: "0.4rem 0 0", fontSize: "2rem", fontWeight: 600 }}>
          {statusLabel}
        </h1>
        {activeScenario && (
          <p style={{ margin: "0.5rem 0 0", fontSize: "0.95rem", opacity: 0.9 }}>
            Scenario: {activeScenario.name}
          </p>
        )}
        {latency !== null && (
          <p style={{ margin: "0.5rem 0 0", fontSize: "0.95rem", opacity: 0.9 }}>
            Latency: ~{latency} ms
          </p>
        )}
        <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
          <Link
            href="/analytics"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.45rem 0.85rem",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(14, 165, 233, 0.15)",
              color: "#e8eef5",
              textDecoration: "none",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            View Analytics
          </Link>
          {!audioEnabled && (
            <button
              onClick={enableAudio}
              style={{
                padding: "0.45rem 0.85rem",
                borderRadius: "999px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(148, 163, 184, 0.15)",
                color: "#e8eef5",
                cursor: "pointer",
                fontSize: "0.85rem",
                fontWeight: 600,
              }}
            >
              Enable Audio
            </button>
          )}
          <button
            onClick={toggleCoachHints}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: coachHintsEnabled ? "rgba(16, 185, 129, 0.2)" : "rgba(148, 163, 184, 0.15)",
              color: "#e8eef5",
              cursor: "pointer",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            {coachHintsEnabled ? "Coach Hints: On" : "Coach Hints: Off"}
          </button>
          <button
            onClick={handleLogout}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(239, 68, 68, 0.2)",
              color: "#e8eef5",
              cursor: "pointer",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            Log Out
          </button>
          {authEmail && (
            <span style={{ fontSize: "0.8rem", opacity: 0.75 }}>{authEmail}</span>
          )}
          {trainerEmail && (
            <span style={{ fontSize: "0.8rem", opacity: 0.7 }}>Trainer: {trainerEmail}</span>
          )}
          {organizationName && (
            <span style={{ fontSize: "0.8rem", opacity: 0.7 }}>Org: {organizationName}</span>
          )}
          <a
            href="/messages"
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "999px",
              border: "1px solid rgba(14,165,233,0.3)",
              background: "rgba(14, 165, 233, 0.15)",
              color: "#93c5fd",
              textDecoration: "none",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            Messages
          </a>
          <button
            onClick={openComplaintModal}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "999px",
              border: "1px solid rgba(239,68,68,0.3)",
              background: "rgba(239, 68, 68, 0.2)",
              color: "#fca5a5",
              cursor: "pointer",
              fontSize: "0.85rem",
              fontWeight: 600,
            }}
          >
            Report Issue
          </button>
        </div>
        <div style={{ marginTop: "1rem", display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <button
            onClick={loadPastSessions}
            disabled={sessionsLoading}
            style={{
              padding: "0.6rem 1rem",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: sessionsLoading ? "#4b5563" : "#0ea5e9",
              color: "white",
              cursor: sessionsLoading ? "not-allowed" : "pointer",
              fontWeight: 600,
            }}
          >
            {sessionsLoading ? "Loading Sessions..." : "View Past Sessions"}
          </button>
          {sessionsError && (
            <span style={{ fontSize: "0.85rem", color: "#fca5a5" }}>{sessionsError}</span>
          )}
        </div>
        <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <div
            style={{
              padding: "0.4rem 0.75rem",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.15)",
              background: "rgba(148, 163, 184, 0.15)",
              fontSize: "0.8rem",
              fontWeight: 600,
            }}
          >
            Difficulty: {difficultyLevel || "Pending"}
          </div>
          <button
            onClick={toggleAutoDifficulty}
            style={{
              padding: "0.4rem 0.75rem",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: autoDifficultyEnabled ? "rgba(16, 185, 129, 0.2)" : "rgba(148, 163, 184, 0.2)",
              color: "#e8eef5",
              cursor: "pointer",
              fontSize: "0.8rem",
              fontWeight: 600,
            }}
          >
            Auto Difficulty: {autoDifficultyEnabled ? "On" : "Off"}
          </button>
        </div>
        <div style={{ marginTop: "1rem" }}>
          <label style={{ display: "block", fontSize: "0.85rem", opacity: 0.8, marginBottom: "0.35rem" }}>
            Standard Scenarios
          </label>
          <select
            value={scenarioId}
            onChange={(event) => {
              setScenarioId(event.target.value);
              setSelectedCustomScenario(null);
            }}
            disabled={scenarioLocked}
            style={{
              width: "100%",
              padding: "0.6rem 0.75rem",
              borderRadius: "8px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: scenarioLocked ? "#1f2937" : "#0f1e36",
              color: "#e8eef5",
              cursor: scenarioLocked ? "not-allowed" : "pointer",
            }}
          >
            {SCENARIOS.map((scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.name}
              </option>
            ))}
          </select>
          {!selectedCustomScenario && activeScenario?.description && (
            <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", opacity: 0.75 }}>
              {activeScenario.description}
            </p>
          )}
          {customScenarios.length > 0 && (
            <div style={{ marginTop: "1rem" }}>
              <label style={{ display: "block", fontSize: "0.85rem", opacity: 0.8, marginBottom: "0.35rem" }}>
                Custom Scenarios
              </label>
              <select
                value={selectedCustomScenario?.id ?? ""}
                onChange={(event) => {
                  const val = event.target.value;
                  if (val === "") {
                    setSelectedCustomScenario(null);
                  } else {
                    const found = customScenarios.find((cs) => cs.id === val) ?? null;
                    setSelectedCustomScenario(found);
                    setScenarioId(SCENARIOS[0]?.id || "");
                  }
                }}
                disabled={scenarioLocked}
                style={{
                  width: "100%",
                  padding: "0.6rem 0.75rem",
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: scenarioLocked ? "#1f2937" : "#0f1e36",
                  color: "#e8eef5",
                  cursor: scenarioLocked ? "not-allowed" : "pointer",
                }}
              >
                <option value="">Select a custom scenario</option>
                {customScenarios.map((cs) => (
                  <option key={cs.id} value={cs.id}>
                    {cs.title}{cs.assigned_to !== null ? " (Assigned to you)" : ""}
                  </option>
                ))}
              </select>
              {selectedCustomScenario?.persona_situation && (
                <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", opacity: 0.75 }}>
                  {selectedCustomScenario.persona_situation}
                </p>
              )}
            </div>
          )}
        </div>
        <div style={{ marginTop: "1.5rem", display: "flex", gap: "0.75rem" }}>
          <button
            onClick={handleSpeakButton}
            disabled={status !== "connected" || (micStatus === "recording" && !agentSpeaking)}
            style={{
              padding: "0.75rem 1.2rem",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: micStatus === "recording" ? "#4b5563" : "#1f6feb",
              color: "white",
              cursor: status !== "connected" || (micStatus === "recording" && !agentSpeaking) ? "not-allowed" : "pointer",
              fontWeight: 600,
            }}
          >
            {agentSpeaking ? "Interrupt & Speak" : "Start Speaking"}
          </button>
          <button
            onClick={stopRecording}
            disabled={micStatus !== "recording"}
            style={{
              padding: "0.75rem 1.2rem",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: micStatus === "recording" ? "#dc2626" : "#4b5563",
              color: "white",
              cursor: micStatus !== "recording" ? "not-allowed" : "pointer",
              fontWeight: 600,
            }}
          >
            Stop Speaking
          </button>
          <button
            onClick={endCall}
            disabled={callEnded || conversation.length === 0}
            style={{
              padding: "0.75rem 1.2rem",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: callEnded || conversation.length === 0 ? "#4b5563" : "#dc2626",
              color: "white",
              cursor: callEnded || conversation.length === 0 ? "not-allowed" : "pointer",
              fontWeight: 600,
            }}
          >
            End Call
          </button>
        </div>
        <p style={{ margin: "0.75rem 0 0", fontSize: "0.95rem", opacity: 0.95 }}>
          Mic status: {micStatus === "recording" ? "Recording" : micStatus === "error" ? "Error" : "Idle"}
        </p>
        {agentSpeaking && (
          <p style={{ margin: "0.5rem 0 0", fontSize: "0.95rem", opacity: 0.95, color: "#ec4899" }}>
            Customer speaking...
          </p>
        )}

        {/* Conversation timeline */}
        <div style={{ marginTop: "1.5rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {conversation.map((message, idx) => {
            const isCustomer = message.speaker === "customer";
            return (
              <div
                key={`${message.speaker}-${idx}-${message.text.slice(0, 12)}`}
                style={{
                  padding: "0.85rem 1rem",
                  background: isCustomer ? "rgba(236, 72, 153, 0.12)" : "rgba(31, 111, 235, 0.12)",
                  border: isCustomer
                    ? "1px solid rgba(236, 72, 153, 0.25)"
                    : "1px solid rgba(31, 111, 235, 0.25)",
                  borderRadius: "10px",
                }}
              >
                <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.7, marginBottom: "0.35rem" }}>
                  {isCustomer ? "Customer" : "You"}
                </p>
                <p style={{ margin: 0, fontSize: "1rem", lineHeight: 1.5 }}>{message.text}</p>
              </div>
            );
          })}

          {partialTranscript && (
            <div
              style={{
                padding: "0.85rem 1rem",
                background: "rgba(31, 111, 235, 0.08)",
                border: "1px dashed rgba(31, 111, 235, 0.4)",
                borderRadius: "10px",
                fontStyle: "italic",
              }}
            >
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.7, marginBottom: "0.35rem" }}>
                Listening...
              </p>
              <p style={{ margin: 0, fontSize: "1rem", lineHeight: 1.5 }}>{partialTranscript}</p>
            </div>
          )}
        </div>

        {coachHintVisible && coachHint && (
          <div
            style={{
              position: "fixed",
              right: "2rem",
              bottom: "2rem",
              maxWidth: "320px",
              padding: "1rem 1.1rem",
              borderRadius: "14px",
              background: "rgba(15, 23, 42, 0.92)",
              border: "1px solid rgba(56, 189, 248, 0.4)",
              boxShadow: "0 12px 24px rgba(0, 0, 0, 0.35)",
              zIndex: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <p style={{ margin: 0, fontSize: "0.85rem", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Coach Hint
              </p>
              <button
                onClick={clearCoachHint}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#94a3b8",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
                aria-label="Dismiss hint"
              >
                ×
              </button>
            </div>
            <p style={{ margin: "0.5rem 0 0", fontSize: "0.95rem", lineHeight: 1.5, color: "#e2e8f0" }}>
              {coachHint}
            </p>
          </div>
        )}

        {/* TODO: Add pagination for session history. */}
        {/* TODO: Add session detail view with transcript and feedback. */}
        {/* TODO: Add analytics dashboard for aggregate coaching metrics. */}
        {sessionsVisible && (
          <div style={{ marginTop: "1.75rem" }}>
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem" }}>Past Sessions</h3>
            {pastSessions.length === 0 ? (
              <p style={{ margin: 0, opacity: 0.75 }}>No sessions yet.</p>
            ) : (
              <div style={{ display: "grid", gap: "0.65rem" }}>
                {pastSessions.map((session) => (
                  <div
                    key={session.id}
                    style={{
                      padding: "0.85rem 1rem",
                      background: "rgba(255,255,255,0.05)",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <p style={{ margin: 0, fontSize: "0.95rem", fontWeight: 600 }}>
                      {session.scenario}
                    </p>
                    <p style={{ margin: "0.35rem 0 0", fontSize: "0.85rem", opacity: 0.8 }}>
                      Overall Score: {session.overall_score ?? "N/A"}
                    </p>
                    <p style={{ margin: "0.25rem 0 0", fontSize: "0.85rem", opacity: 0.8 }}>
                      Duration: {formatDuration(Number(session.call_duration) || 0)}
                    </p>
                    <p style={{ margin: "0.25rem 0 0", fontSize: "0.85rem", opacity: 0.8 }}>
                      Date: {session.created_at ? new Date(session.created_at).toLocaleString() : "Unknown"}
                    </p>
                    <button
                      onClick={() => downloadReport(session.id)}
                      style={{
                        marginTop: "0.6rem",
                        padding: "0.4rem 0.75rem",
                        borderRadius: "8px",
                        border: "1px solid rgba(255,255,255,0.2)",
                        background: "rgba(14, 165, 233, 0.2)",
                        color: "#e8eef5",
                        cursor: "pointer",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                      }}
                    >
                      Download Report
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Complaint Modal */}
      {showComplaintModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
          onClick={closeComplaintModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "90%",
              maxWidth: "500px",
              padding: "2rem",
              borderRadius: "18px",
              background: "#0f172a",
              border: "1px solid rgba(239,68,68,0.25)",
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 700, color: "#fca5a5" }}>Report Issue to Admin</h2>
            <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.65 }}>This complaint will be sent directly to the administrator.</p>
            <input
              type="text"
              value={complaintSubject}
              onChange={(e) => setComplaintSubject(e.target.value)}
              placeholder="Subject"
              style={{
                padding: "0.6rem 0.9rem",
                borderRadius: "10px",
                border: "1px solid rgba(148,163,184,0.2)",
                background: "rgba(2,6,23,0.6)",
                color: "#e2e8f0",
                fontSize: "0.9rem",
                outline: "none",
              }}
            />
            <textarea
              value={complaintMessage}
              onChange={(e) => setComplaintMessage(e.target.value)}
              placeholder="Describe the issue..."
              rows={4}
              style={{
                padding: "0.6rem 0.9rem",
                borderRadius: "10px",
                border: "1px solid rgba(148,163,184,0.2)",
                background: "rgba(2,6,23,0.6)",
                color: "#e2e8f0",
                fontSize: "0.9rem",
                resize: "vertical",
                outline: "none",
              }}
            />
            {complaintError && <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.85rem" }}>{complaintError}</p>}
            {complaintSuccess && <p style={{ margin: 0, color: "#86efac", fontSize: "0.85rem" }}>{complaintSuccess}</p>}
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
              <button
                onClick={closeComplaintModal}
                style={{
                  padding: "0.5rem 1rem",
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "transparent",
                  color: "#e2e8f0",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                onClick={submitComplaint}
                disabled={complaintSending}
                style={{
                  padding: "0.5rem 1rem",
                  borderRadius: "10px",
                  border: "none",
                  background: complaintSending ? "#374151" : "#ef4444",
                  color: "white",
                  cursor: complaintSending ? "not-allowed" : "pointer",
                  fontWeight: 600,
                }}
              >
                {complaintSending ? "Sending..." : "Submit Complaint"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
