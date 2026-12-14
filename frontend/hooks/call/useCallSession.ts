"use client";

import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";

import type {
  ChatMessage,
  ConnectionStatus,
  CustomScenarioItem,
  FeedbackPayload,
  MicStatus,
  SessionAudioMetrics,
  SessionConversationMetrics,
} from "@/lib/types";
import { MESSAGE_TYPES } from "@/lib/wsMessages";

import { SCENARIOS } from "./constants";

/** If the backend never answers `call.end`, give the user their controls back after this long. */
const FEEDBACK_TIMEOUT_MS = 90_000;
import type { CallRefs, RecordingHandles } from "./types";
import { useAgentPlayback } from "./useAgentPlayback";
import { useAgentSocket, useSocketSenders } from "./useAgentSocket";
import { useCallAuth } from "./useCallAuth";
import { useCoachHint } from "./useCoachHint";
import { useCustomScenarios } from "./useCustomScenarios";
import { useMicCapture } from "./useMicCapture";
import { usePastSessions } from "./usePastSessions";

/**
 * Page-level container for the trainee call screen (Phase 5 Part A: behaviour-neutral extraction of app/page.tsx).
 *
 * Call this from the page component itself. It creates every ref and all state shared between audio, microphone and
 * WebSocket, then composes the feature hooks (playback, mic, socket, coach hint, past sessions, auth, custom scenarios,
 * complaint). Feature-private state (coach hint card, past-sessions list, complaint modal, auth identity, custom
 * scenario list) lives in its feature hook, but that hook is instantiated here, in the page component — so the
 * WebSocket, the AudioContext and the mic handles never belong to anything that can unmount while the call is open.
 *
 * Do NOT move this into a child component. Do NOT create the AudioContext / call getUserMedia outside a click handler.
 */
export interface CallSessionIdentity {
  /** Latest access token, resolved by the route gate before the call screen mounts (never empty). */
  authToken: string;
  /** Always holds the latest token; read by the socket handlers. */
  authTokenRef: MutableRefObject<string>;
}

export function useCallSession({ authToken, authTokenRef }: CallSessionIdentity) {
  // ── Shared state ───────────────────────────────────────────────────────────
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [latency, setLatency] = useState<number | null>(null);
  const [micStatus, setMicStatus] = useState<MicStatus>("idle");
  const [partialTranscript, setPartialTranscript] = useState<string>("");
  const [conversation, setConversation] = useState<ChatMessage[]>([]);
  const [agentSpeaking, setAgentSpeaking] = useState<boolean>(false);
  const [callEnded, setCallEnded] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<FeedbackPayload | null>(null);
  const [callMetrics, setCallMetrics] = useState<{ duration: number; turns: number } | null>(null);
  const [sessionMetrics, setSessionMetrics] = useState<SessionConversationMetrics | null>(null);
  const [sessionAudioMetrics, setSessionAudioMetrics] = useState<SessionAudioMetrics | null>(null);
  const [scenarioId, setScenarioId] = useState<string>(SCENARIOS[0]?.id || "");
  const [scenarioLocked, setScenarioLocked] = useState<boolean>(false);
  const [selectedCustomScenario, setSelectedCustomScenario] = useState<CustomScenarioItem | null>(null);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [difficultyLevel, setDifficultyLevel] = useState<string>("");
  const [autoDifficultyEnabled, setAutoDifficultyEnabled] = useState<boolean>(true);

  // ── Error / reconnection banner state ──────────────────────────────────────
  const [errorBanner, setErrorBanner] = useState<string>("");
  const [successBanner, setSuccessBanner] = useState<string>("");
  // UI mirrors (Part B): reconnect attempts as state (the Reload button re-renders) and "feedback requested".
  const [reconnectAttempts, setReconnectAttempts] = useState<number>(0);
  const [generatingFeedback, setGeneratingFeedback] = useState<boolean>(false);

  // ── Refs (one owner for the whole call) ────────────────────────────────────
  const reconnectAttemptRef = useRef<number>(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordingRef = useRef<RecordingHandles | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<AudioBuffer[]>([]);
  const isPlayingRef = useRef<boolean>(false);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null); // Ref to currently playing source for barge-in stop.
  const agentSpeakingRef = useRef<boolean>(false); // Ref mirror of agentSpeaking for use inside worklet callback.
  const ignoreAgentAudioRef = useRef<boolean>(false); // Ignore incoming agent audio after barge-in.
  const bargeInCooldownRef = useRef<boolean>(false); // Prevent repeated interrupt spam per utterance.
  const bargeInHitCountRef = useRef<number>(0); // Count consecutive frames over threshold.
  const bargeInTriggeredRef = useRef<boolean>(false); // Track if barge-in actually fired for this utterance.
  const bargeInEnableAtRef = useRef<number>(0); // Timestamp after which barge-in is allowed for this utterance.
  const autoDifficultyEnabledRef = useRef<boolean>(true);

  const refs: CallRefs = {
    reconnectAttemptRef,
    reconnectTimerRef,
    recordingRef,
    socketRef,
    audioContextRef,
    audioQueueRef,
    isPlayingRef,
    currentSourceRef,
    agentSpeakingRef,
    ignoreAgentAudioRef,
    bargeInCooldownRef,
    bargeInHitCountRef,
    bargeInTriggeredRef,
    bargeInEnableAtRef,
    autoDifficultyEnabledRef,
    authTokenRef,
  };

  // ── Feature hooks ──────────────────────────────────────────────────────────
  const {
    isAgentAudioActive,
    base64ToFloat32Array,
    stopAgentPlayback,
    playAudioQueue,
    ensurePlaybackContextReady,
    enableAudio,
  } = useAgentPlayback({ refs, setAgentSpeaking, setAudioEnabled });

  const {
    coachHint,
    coachHintVisible,
    coachHintsEnabled,
    coachHintsEnabledRef,
    clearCoachHint,
    showCoachHint,
    toggleCoachHints,
  } = useCoachHint();

  useEffect(() => {
    autoDifficultyEnabledRef.current = autoDifficultyEnabled;
  }, [autoDifficultyEnabled]);

  const { sendAuthToken, sendDifficultyMode } = useSocketSenders(socketRef);

  const { trainerEmail, organizationName } = useCallAuth({ authToken, sendAuthToken });

  const { customScenarios } = useCustomScenarios({ authToken });

  const {
    latestSessionId,
    setLatestSessionId,
    pastSessions,
    sessionsLoading,
    sessionsError,
    sessionsVisible,
    loadPastSessions,
    fetchLatestSessionId,
    downloadReport,
  } = usePastSessions({ authTokenRef });

  const activeStandardScenario = SCENARIOS.find((scenario) => scenario.id === scenarioId) || SCENARIOS[0];
  const activeScenario = selectedCustomScenario
    ? { id: selectedCustomScenario.id, name: selectedCustomScenario.title, description: selectedCustomScenario.persona_situation || "" }
    : activeStandardScenario;

  const { startRecording, stopRecording } = useMicCapture({
    refs,
    micStatus,
    agentSpeaking,
    scenarioLocked,
    selectedCustomScenario,
    activeStandardScenario,
    setMicStatus,
    setPartialTranscript,
    setErrorBanner,
    setScenarioLocked,
    enableAudio,
    stopAgentPlayback,
    isAgentAudioActive,
    sendAuthToken,
  });

  useAgentSocket({
    refs,
    coachHintsEnabledRef,
    setReconnectAttempts,
    setStatus,
    setErrorBanner,
    setSuccessBanner,
    setDifficultyLevel,
    setAutoDifficultyEnabled,
    setLatency,
    setAgentSpeaking,
    setPartialTranscript,
    setConversation,
    setFeedback,
    setCallMetrics,
    setSessionMetrics,
    setSessionAudioMetrics,
    setCallEnded,
    setLatestSessionId,
    ensurePlaybackContextReady,
    base64ToFloat32Array,
    playAudioQueue,
    stopAgentPlayback,
    showCoachHint,
    clearCoachHint,
    fetchLatestSessionId,
    sendAuthToken,
    sendDifficultyMode,
    stopRecording,
  });

  // The "Generating your feedback…" overlay ends when the feedback arrives or the connection drops, and never
  // hangs forever if the backend does not answer.
  useEffect(() => {
    if (feedback || status !== "connected") setGeneratingFeedback(false);
  }, [feedback, status]);
  useEffect(() => {
    if (!generatingFeedback) return;
    const timer = window.setTimeout(() => setGeneratingFeedback(false), FEEDBACK_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [generatingFeedback]);

  // ── Call controls (click handlers) ─────────────────────────────────────────
  function handleSpeakButton() {
    if (status !== "connected") return;
    if (agentSpeaking) {
      console.log("[barge-in] Manual interrupt requested");
      bargeInTriggeredRef.current = true;
      stopAgentPlayback();
      socketRef.current?.send(
        JSON.stringify({ type: MESSAGE_TYPES.USER_INTERRUPT })
      );
      return;
    }
    startRecording({ allowImmediateInterrupt: true, reason: "manual" });
  }

  function endCall() {
    if (callEnded) return;
    // Stop any active recording.
    if (micStatus === "recording") {
      stopRecording();
    }
    stopAgentPlayback();
    if (authTokenRef.current) {
      sendAuthToken(authTokenRef.current);
    }
    // Request feedback from backend.
    socketRef.current?.send(JSON.stringify({ type: MESSAGE_TYPES.CALL_END }));
    if (status === "connected") setGeneratingFeedback(true);
    console.log("End call requested");
  }

  function resetCall() {
    stopAgentPlayback();
    setCallEnded(false);
    setFeedback(null);
    setCallMetrics(null);
    setSessionMetrics(null);
    setSessionAudioMetrics(null);
    setConversation([]);
    setPartialTranscript("");
    setAgentSpeaking(false);
    setScenarioLocked(false);
    setSelectedCustomScenario(null);
    clearCoachHint();
    setGeneratingFeedback(false);
    socketRef.current?.send(JSON.stringify({ type: MESSAGE_TYPES.CALL_RESET }));
    console.log("Call reset");
  }

  function toggleAutoDifficulty() {
    setAutoDifficultyEnabled((prev) => {
      const next = !prev;
      sendDifficultyMode(next);
      return next;
    });
  }

  return {
    // connection / banners
    status,
    latency,
    errorBanner,
    setErrorBanner,
    successBanner,
    reconnectAttemptRef,
    reconnectAttempts,
    // identity extras (trainer / organisation shown in the sidebar)
    trainerEmail,
    organizationName,
    // call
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
    // scenarios
    scenarioId,
    setScenarioId,
    scenarioLocked,
    customScenarios,
    selectedCustomScenario,
    setSelectedCustomScenario,
    activeScenario,
    // coach hint
    coachHint,
    coachHintVisible,
    coachHintsEnabled,
    clearCoachHint,
    toggleCoachHints,
    // past sessions / report
    latestSessionId,
    pastSessions,
    sessionsLoading,
    sessionsError,
    sessionsVisible,
    loadPastSessions,
    downloadReport,
    // controls
    enableAudio,
    stopRecording,
    handleSpeakButton,
    endCall,
    resetCall,
    toggleAutoDifficulty,
  };
}
